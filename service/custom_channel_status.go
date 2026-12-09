package service

import (
	"cmp"
	"math"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/channel_status_setting"
)

const (
	ChannelStatusOverallHealthy   = "healthy"
	ChannelStatusOverallPartial   = "partial"
	ChannelStatusOverallUnhealthy = "unhealthy"
	ChannelStatusOverallUnknown   = "unknown"

	ChannelGroupStatusHealthy   = "healthy"
	ChannelGroupStatusDegraded  = "degraded"
	ChannelGroupStatusUnhealthy = "unhealthy"
	ChannelGroupStatusUnknown   = "unknown"
)

type ChannelStatusHourlySlot struct {
	BucketTs     int64    `json:"bucket_ts"`
	Status       string   `json:"status"`
	AvgLatencyMs *int64   `json:"avg_latency_ms"`
	SuccessRate  *float64 `json:"success_rate"`
	CacheHitRate *float64 `json:"cache_hit_rate"`
}

type ChannelStatusGroupItem struct {
	Group         string                    `json:"group"`
	Description   string                    `json:"description"`
	Status        string                    `json:"status"`
	Platform      string                    `json:"platform"`
	PlatformLabel string                    `json:"platform_label"`
	IconKey       string                    `json:"icon_key"`
	Ratio         float64                   `json:"ratio"`
	Model         string                    `json:"model"`
	Models        []string                  `json:"models"`
	ModelCount    int                       `json:"model_count"`
	AvgLatencyMs  *int64                    `json:"avg_latency_ms"`
	SuccessRate   *float64                  `json:"success_rate"`
	CacheHitRate  *float64                  `json:"cache_hit_rate"`
	LastCheckedAt int64                     `json:"last_checked_at"`
	Hourly        []ChannelStatusHourlySlot `json:"hourly"`
}

type ChannelStatusPlatformSummary struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	IconKey string `json:"icon_key"`
	Count   int    `json:"count"`
}

type ChannelStatusSnapshot struct {
	OverallStatus        string                         `json:"overall_status"`
	GeneratedAt          int64                          `json:"generated_at"`
	CacheHitRateEnabled  bool                           `json:"cache_hit_rate_enabled"`
	CacheHitRateMinutes  int                            `json:"cache_hit_rate_minutes"`
	ProbeEnabled         bool                           `json:"probe_enabled"`
	ProbeIntervalMinutes int                            `json:"probe_interval_minutes"`
	Platforms            []ChannelStatusPlatformSummary `json:"platforms"`
	Groups               []ChannelStatusGroupItem       `json:"groups"`
}

type cacheStatKey struct {
	group    string
	bucketTs int64
}

type cacheStatDelta struct {
	cacheReadTokens  int64
	totalInputTokens int64
	requestCount     int64
}

var (
	channelCacheMu       sync.Mutex
	pendingCacheStats    = make(map[cacheStatKey]*cacheStatDelta)
	channelStatusInitOne sync.Once
)

// InitCustomChannelStatus wires consume-log cache sampling and starts the background
// flush and retention loop once at process startup.
func InitCustomChannelStatus() {
	model.OnConsumeLogCacheSample = RecordChannelCacheSample
	channelStatusInitOne.Do(func() {
		go channelStatusBackgroundLoop()
	})
}

func channelStatusBackgroundLoop() {
	flushTicker := time.NewTicker(15 * time.Second)
	cleanupTicker := time.NewTicker(10 * time.Minute)
	defer flushTicker.Stop()
	defer cleanupTicker.Stop()

	for {
		select {
		case <-flushTicker.C:
			FlushChannelCacheStats()
		case <-cleanupTicker.C:
			PruneExpiredChannelStatusData(time.Now())
		}
	}
}

// RecordChannelCacheSample accumulates cache read and total input tokens into 1-minute
// group buckets following sub2api V2 semantics (write-only requests with zero cache reads
// are omitted so cold writes do not dilute the cache hit rate).
func RecordChannelCacheSample(group string, createdAt int64, promptTokens int, cacheReadTokens int, cacheWriteTokens int, explicitInputTotal int, isClaude bool) {
	cfg := channel_status_setting.GetSetting()
	if !cfg.CacheHitRateEnabled {
		return
	}
	trimmedGroup := strings.TrimSpace(group)
	if trimmedGroup == "" {
		trimmedGroup = "default"
	}
	readTokens := int64(max(0, cacheReadTokens))
	writeTokens := int64(max(0, cacheWriteTokens))
	prompt := int64(max(0, promptTokens))
	explicitTotal := int64(max(0, explicitInputTotal))

	var totalInput int64
	switch {
	case isClaude:
		totalInput = prompt + writeTokens + readTokens
	case explicitTotal > 0:
		totalInput = max(explicitTotal, readTokens)
	default:
		totalInput = max(prompt, readTokens)
	}

	if totalInput <= 0 || (readTokens <= 0 && writeTokens > 0) {
		return
	}

	if createdAt <= 0 {
		createdAt = time.Now().Unix()
	}
	minuteBucket := createdAt - (createdAt % 60)
	key := cacheStatKey{group: trimmedGroup, bucketTs: minuteBucket}

	channelCacheMu.Lock()
	entry := pendingCacheStats[key]
	if entry == nil {
		entry = &cacheStatDelta{}
		pendingCacheStats[key] = entry
	}
	entry.cacheReadTokens += readTokens
	entry.totalInputTokens += totalInput
	entry.requestCount += 1
	channelCacheMu.Unlock()
}

func FlushChannelCacheStats() {
	channelCacheMu.Lock()
	if len(pendingCacheStats) == 0 {
		channelCacheMu.Unlock()
		return
	}
	snapshot := pendingCacheStats
	pendingCacheStats = make(map[cacheStatKey]*cacheStatDelta)
	channelCacheMu.Unlock()

	for key, delta := range snapshot {
		if delta == nil || delta.requestCount <= 0 {
			continue
		}
		err := model.UpsertChannelCacheStat(&model.ChannelCacheStat{
			GroupName:        key.group,
			BucketTs:         key.bucketTs,
			CacheReadTokens:  delta.cacheReadTokens,
			TotalInputTokens: delta.totalInputTokens,
			RequestCount:     delta.requestCount,
		})
		if err != nil {
			common.SysError(common.LogText("failed to flush channel cache stat: %s", err.Error()))
		}
	}
}

func snapshotPendingCacheStats(groups []string, startTs, endTs int64) []model.ChannelCacheStat {
	groupSet := make(map[string]struct{}, len(groups))
	for _, g := range groups {
		groupSet[g] = struct{}{}
	}
	channelCacheMu.Lock()
	defer channelCacheMu.Unlock()

	var out []model.ChannelCacheStat
	for key, delta := range pendingCacheStats {
		if delta == nil || delta.requestCount <= 0 {
			continue
		}
		if _, ok := groupSet[key.group]; !ok {
			continue
		}
		if key.bucketTs < startTs || key.bucketTs > endTs {
			continue
		}
		out = append(out, model.ChannelCacheStat{
			GroupName:        key.group,
			BucketTs:         key.bucketTs,
			CacheReadTokens:  delta.cacheReadTokens,
			TotalInputTokens: delta.totalInputTokens,
			RequestCount:     delta.requestCount,
		})
	}
	return out
}

func getPendingCacheTotalsByRange(startTs, endTs int64) map[string]cacheStatDelta {
	channelCacheMu.Lock()
	defer channelCacheMu.Unlock()

	totals := make(map[string]cacheStatDelta)
	for key, delta := range pendingCacheStats {
		if delta == nil || delta.requestCount <= 0 {
			continue
		}
		if startTs > 0 && key.bucketTs < startTs {
			continue
		}
		if endTs > 0 && key.bucketTs > endTs {
			continue
		}
		entry := totals[key.group]
		entry.cacheReadTokens += delta.cacheReadTokens
		entry.totalInputTokens += delta.totalInputTokens
		entry.requestCount += delta.requestCount
		totals[key.group] = entry
	}
	return totals
}

func ClearChannelCacheStats(beforeTs int64) (int64, error) {
	channelCacheMu.Lock()
	if beforeTs <= 0 {
		pendingCacheStats = make(map[cacheStatKey]*cacheStatDelta)
	} else {
		for k := range pendingCacheStats {
			if k.bucketTs < beforeTs {
				delete(pendingCacheStats, k)
			}
		}
	}
	channelCacheMu.Unlock()
	return model.DeleteChannelCacheStatsBefore(beforeTs)
}

func PruneExpiredChannelStatusData(now time.Time) {
	cfg := channel_status_setting.GetSetting()
	nowUnix := now.Unix()
	probeCutoff := nowUnix - int64(cfg.RetentionHours)*3600
	if err := model.DeleteChannelStatusProbesBefore(probeCutoff); err != nil {
		common.SysError(common.LogText("failed to prune channel status probes: %s", err.Error()))
	}

	// Retain at least the longer of CacheHitRateMinutes or the current 24h detail window.
	retainMinutes := max(cfg.CacheHitRateMinutes, 24*60)
	currentHourStart := nowUnix - (nowUnix % 3600)
	cacheCutoff := min(currentHourStart-23*3600, nowUnix-int64(retainMinutes)*60)
	if _, err := model.DeleteChannelCacheStatsBefore(cacheCutoff); err != nil {
		common.SysError(common.LogText("failed to prune channel cache stats: %s", err.Error()))
	}
}

func RecordChannelProbeSample(groups []string, channelId int, modelName string, ok bool, latencyMs int64, checkedAt int64) {
	deduped := model.DedupeNonEmptyStrings(groups)
	if len(deduped) == 0 {
		return
	}
	if checkedAt <= 0 {
		checkedAt = time.Now().Unix()
	}
	if latencyMs < 0 {
		latencyMs = 0
	}
	hourBucket := checkedAt - (checkedAt % 3600)
	var succ int64
	lastStatus := model.ChannelProbeStatusError
	if ok {
		succ = 1
		lastStatus = model.ChannelProbeStatusHealthy
	}

	for _, group := range deduped {
		err := model.UpsertChannelStatusProbe(&model.ChannelStatusProbe{
			GroupName:      group,
			ChannelId:      channelId,
			BucketTs:       hourBucket,
			ModelName:      modelName,
			TotalChecks:    1,
			SuccessChecks:  succ,
			TotalLatencyMs: latencyMs,
			LastLatencyMs:  latencyMs,
			LastStatus:     lastStatus,
			LastCheckedAt:  checkedAt,
		})
		if err != nil {
			common.SysError(common.LogText("failed to record channel status probe: %s", err.Error()))
		}
	}
}

func roundTwoDecimals(v float64) float64 {
	return math.Round(v*100) / 100
}

type platformSpec struct {
	id      string
	label   string
	iconKey string
}

var (
	platformAnthropic = platformSpec{id: "anthropic", label: "Anthropic", iconKey: "Claude.Color"}
	platformOpenAI    = platformSpec{id: "openai", label: "OpenAI", iconKey: "OpenAI"}
	platformGemini    = platformSpec{id: "gemini", label: "Gemini", iconKey: "Gemini.Color"}
	platformZhipu     = platformSpec{id: "zhipu", label: "智谱GLM", iconKey: "Zhipu.Color"}
	platformDeepSeek  = platformSpec{id: "deepseek", label: "DeepSeek", iconKey: "DeepSeek.Color"}
	platformMoonshot  = platformSpec{id: "moonshot", label: "Moonshot", iconKey: "Moonshot"}
	platformXAI       = platformSpec{id: "xai", label: "xAI", iconKey: "Grok"}
	platformAzure     = platformSpec{id: "azure", label: "Azure", iconKey: "Azure.Color"}
	platformMiniMax   = platformSpec{id: "minimax", label: "MiniMax", iconKey: "Minimax.Color"}
	platformQwen      = platformSpec{id: "qwen", label: "通义千问", iconKey: "Qwen.Color"}
	platformOther     = platformSpec{id: "other", label: "Other", iconKey: "OpenRouter"}
)

func platformFromChannelType(channelType int) (platformSpec, bool) {
	switch channelType {
	case constant.ChannelTypeAnthropic, constant.ChannelTypeAws:
		return platformAnthropic, true
	case constant.ChannelTypeOpenAI, constant.ChannelTypeOpenAIMax, constant.ChannelTypeCodex:
		return platformOpenAI, true
	case constant.ChannelTypeAzure:
		return platformAzure, true
	case constant.ChannelTypeGemini, constant.ChannelTypeVertexAi, constant.ChannelTypePaLM:
		return platformGemini, true
	case constant.ChannelTypeZhipu, constant.ChannelTypeZhipu_v4:
		return platformZhipu, true
	case constant.ChannelTypeDeepSeek:
		return platformDeepSeek, true
	case constant.ChannelTypeMoonshot:
		return platformMoonshot, true
	case constant.ChannelTypeXai:
		return platformXAI, true
	case constant.ChannelTypeMiniMax:
		return platformMiniMax, true
	case constant.ChannelTypeAli:
		return platformQwen, true
	default:
		return platformSpec{}, false
	}
}

func platformFromModelName(modelName string) (platformSpec, bool) {
	lower := strings.ToLower(strings.TrimSpace(modelName))
	if lower == "" {
		return platformSpec{}, false
	}
	if _, after, ok := strings.Cut(lower, "/"); ok {
		lower = after
	}
	switch {
	case strings.Contains(lower, "claude"):
		return platformAnthropic, true
	case strings.HasPrefix(lower, "gpt-"), strings.HasPrefix(lower, "o1"), strings.HasPrefix(lower, "o3"), strings.HasPrefix(lower, "o4"), strings.Contains(lower, "chatgpt"):
		return platformOpenAI, true
	case strings.Contains(lower, "gemini"):
		return platformGemini, true
	case strings.Contains(lower, "glm") || strings.Contains(lower, "chatglm"):
		return platformZhipu, true
	case strings.Contains(lower, "deepseek"):
		return platformDeepSeek, true
	case strings.Contains(lower, "kimi") || strings.Contains(lower, "moonshot"):
		return platformMoonshot, true
	case strings.Contains(lower, "grok"):
		return platformXAI, true
	case strings.Contains(lower, "minimax"):
		return platformMiniMax, true
	case strings.Contains(lower, "qwen"):
		return platformQwen, true
	default:
		return platformSpec{}, false
	}
}

// InferChannelStatusPlatform chooses the canonical platform summary for a group
// by voting across its channels' provider types and representative model prefixes.
func InferChannelStatusPlatform(channels []*model.Channel, models []string) (id, label, iconKey string) {
	type weightedSpec struct {
		spec  platformSpec
		score int
	}
	scores := make(map[string]*weightedSpec)
	addVote := func(spec platformSpec, weight int) {
		cur := scores[spec.id]
		if cur == nil {
			cur = &weightedSpec{spec: spec}
			scores[spec.id] = cur
		}
		cur.score += weight
	}

	for _, ch := range channels {
		if spec, ok := platformFromChannelType(ch.Type); ok {
			weight := 2
			if ch.Status == common.ChannelStatusEnabled {
				weight = 4
			}
			addVote(spec, weight)
			continue
		}
		if ch.TestModel != nil {
			if spec, ok := platformFromModelName(*ch.TestModel); ok {
				addVote(spec, 2)
			}
		}
	}

	if len(scores) == 0 {
		for _, m := range models {
			if spec, ok := platformFromModelName(m); ok {
				addVote(spec, 1)
			}
		}
	}

	if len(scores) == 0 {
		return platformOther.id, platformOther.label, platformOther.iconKey
	}

	best := platformOther
	bestScore := -1
	for _, entry := range scores {
		if entry.score > bestScore || (entry.score == bestScore && entry.spec.id < best.id) {
			best = entry.spec
			bestScore = entry.score
		}
	}
	return best.id, best.label, best.iconKey
}

type hourAccumulator struct {
	totalChecks int64
	succChecks  int64
	latencySum  int64
	cacheRead   int64
	cacheInput  int64
}

// BuildChannelStatusSnapshot constructs the privacy-safe channel health overview
// for the requester's visible groups by fusing active probes, perf metrics, and cache stats.
func BuildChannelStatusSnapshot(userGroup string, now time.Time) (ChannelStatusSnapshot, error) {
	cfg := channel_status_setting.GetSetting()
	nowUnix := now.Unix()
	currentHour := nowUnix - (nowUnix % 3600)
	startHour := currentHour - 23*3600

	snapshot := ChannelStatusSnapshot{
		OverallStatus:        ChannelStatusOverallUnknown,
		GeneratedAt:          nowUnix,
		CacheHitRateEnabled:  cfg.CacheHitRateEnabled,
		CacheHitRateMinutes:  cfg.CacheHitRateMinutes,
		ProbeEnabled:         cfg.ProbeEnabled,
		ProbeIntervalMinutes: cfg.ProbeIntervalMinutes,
		Platforms:            make([]ChannelStatusPlatformSummary, 0),
		Groups:               make([]ChannelStatusGroupItem, 0),
	}

	usableGroups := GetUserUsableGroups(userGroup)
	delete(usableGroups, "auto")
	if len(usableGroups) == 0 {
		return snapshot, nil
	}

	channels, err := model.GetAllChannels(0, 0, true, false)
	if err != nil {
		return snapshot, err
	}

	// Sort channels so enabled channels and higher-priority ones drive representative metadata.
	sortedChannels := slices.Clone(channels)
	slices.SortFunc(sortedChannels, func(a, b *model.Channel) int {
		if a.Status != b.Status {
			if a.Status == common.ChannelStatusEnabled {
				return -1
			}
			if b.Status == common.ChannelStatusEnabled {
				return 1
			}
		}
		if c := cmp.Compare(b.GetPriority(), a.GetPriority()); c != 0 {
			return c
		}
		return cmp.Compare(a.Id, b.Id)
	})

	channelsByGroup := make(map[string][]*model.Channel)
	for _, ch := range sortedChannels {
		if ch == nil || ch.Status == common.ChannelStatusManuallyDisabled {
			continue
		}
		for _, grp := range model.DedupeNonEmptyStrings(ch.GetGroups()) {
			if _, allowed := usableGroups[grp]; allowed {
				channelsByGroup[grp] = append(channelsByGroup[grp], ch)
			}
		}
	}

	visibleGroups := make([]string, 0, len(channelsByGroup))
	for grp := range channelsByGroup {
		visibleGroups = append(visibleGroups, grp)
	}
	slices.Sort(visibleGroups)
	if len(visibleGroups) == 0 {
		return snapshot, nil
	}

	probes, err := model.GetChannelStatusProbesByGroups(visibleGroups, startHour, nowUnix)
	if err != nil {
		return snapshot, err
	}
	perfRows, err := model.GetPerfMetricBucketsByGroups(visibleGroups, startHour, nowUnix)
	if err != nil {
		return snapshot, err
	}

	var cacheRows []model.ChannelCacheStat
	cacheWindowStart := nowUnix - int64(cfg.CacheHitRateMinutes)*60
	cacheQueryStart := min(startHour, cacheWindowStart)
	if cfg.CacheHitRateEnabled {
		dbCacheRows, err := model.GetChannelCacheStatsByGroups(visibleGroups, cacheQueryStart, nowUnix)
		if err != nil {
			return snapshot, err
		}
		cacheRows = append(cacheRows, dbCacheRows...)
		cacheRows = append(cacheRows, snapshotPendingCacheStats(visibleGroups, cacheQueryStart, nowUnix)...)
	}

	type groupBucketKey struct {
		group string
		hour  int64
	}
	hourlyData := make(map[groupBucketKey]*hourAccumulator)
	getAcc := func(group string, hour int64) *hourAccumulator {
		k := groupBucketKey{group: group, hour: hour}
		acc := hourlyData[k]
		if acc == nil {
			acc = &hourAccumulator{}
			hourlyData[k] = acc
		}
		return acc
	}

	latestProbeAt := make(map[string]int64)
	latestProbeStatus := make(map[string]int)
	latestProbeModel := make(map[string]string)
	latestProbeLat := make(map[string]int64)

	for _, p := range probes {
		hourTs := p.BucketTs - (p.BucketTs % 3600)
		acc := getAcc(p.GroupName, hourTs)
		acc.totalChecks += p.TotalChecks
		acc.succChecks += p.SuccessChecks
		acc.latencySum += p.TotalLatencyMs
		if p.LastCheckedAt >= latestProbeAt[p.GroupName] {
			latestProbeAt[p.GroupName] = p.LastCheckedAt
			latestProbeStatus[p.GroupName] = p.LastStatus
			if p.ModelName != "" {
				latestProbeModel[p.GroupName] = p.ModelName
			}
			if p.LastLatencyMs > 0 {
				latestProbeLat[p.GroupName] = p.LastLatencyMs
			}
		}
	}

	latestPerfAt := make(map[string]int64)
	for _, r := range perfRows {
		hourTs := r.BucketTs - (r.BucketTs % 3600)
		acc := getAcc(r.GroupName, hourTs)
		acc.totalChecks += r.RequestCount
		acc.succChecks += r.SuccessCount
		acc.latencySum += r.TotalLatencyMs
		if r.BucketTs > latestPerfAt[r.GroupName] {
			latestPerfAt[r.GroupName] = r.BucketTs
		}
	}

	type cacheWindowSum struct {
		read  int64
		input int64
	}
	windowCache := make(map[string]*cacheWindowSum)
	for _, cRow := range cacheRows {
		if cRow.BucketTs >= startHour {
			hourTs := cRow.BucketTs - (cRow.BucketTs % 3600)
			acc := getAcc(cRow.GroupName, hourTs)
			acc.cacheRead += cRow.CacheReadTokens
			acc.cacheInput += cRow.TotalInputTokens
		}
		if cRow.BucketTs >= cacheWindowStart {
			w := windowCache[cRow.GroupName]
			if w == nil {
				w = &cacheWindowSum{}
				windowCache[cRow.GroupName] = w
			}
			w.read += cRow.CacheReadTokens
			w.input += cRow.TotalInputTokens
		}
	}

	platformCounts := make(map[string]*ChannelStatusPlatformSummary)
	healthyGroups := 0
	unhealthyGroups := 0
	degradedGroups := 0

	for _, grp := range visibleGroups {
		grpChannels := channelsByGroup[grp]
		modelSet := make(map[string]struct{})
		models := make([]string, 0)
		repModel := latestProbeModel[grp]
		enabledCount := 0
		var maxTestTime int64
		var fallbackLat int64

		for _, ch := range grpChannels {
			if ch.Status == common.ChannelStatusEnabled {
				enabledCount++
			}
			if ch.TestTime > maxTestTime {
				maxTestTime = ch.TestTime
				if ch.ResponseTime > 0 {
					fallbackLat = int64(ch.ResponseTime)
				}
			}
			if repModel == "" && ch.TestModel != nil && strings.TrimSpace(*ch.TestModel) != "" {
				repModel = strings.TrimSpace(*ch.TestModel)
			}
			for _, m := range model.DedupeNonEmptyStrings(ch.GetModels()) {
				if _, seen := modelSet[m]; !seen {
					modelSet[m] = struct{}{}
					models = append(models, m)
				}
			}
		}
		if len(models) == 0 {
			models = model.DedupeNonEmptyStrings(model.GetGroupEnabledModels(grp))
		}
		if repModel == "" && len(models) > 0 {
			repModel = models[0]
		}

		pID, pLabel, pIcon := InferChannelStatusPlatform(grpChannels, models)
		pSummary := platformCounts[pID]
		if pSummary == nil {
			pSummary = &ChannelStatusPlatformSummary{
				ID:      pID,
				Label:   pLabel,
				IconKey: pIcon,
			}
			platformCounts[pID] = pSummary
		}
		pSummary.Count++

		hourlySlots := make([]ChannelStatusHourlySlot, 24)
		var total24h, succ24h, lat24h int64
		for idx := range 24 {
			slotTs := startHour + int64(idx)*3600
			slot := ChannelStatusHourlySlot{
				BucketTs: slotTs,
				Status:   ChannelGroupStatusUnknown,
			}
			if acc := hourlyData[groupBucketKey{group: grp, hour: slotTs}]; acc != nil {
				if acc.totalChecks > 0 {
					total24h += acc.totalChecks
					succ24h += acc.succChecks
					lat24h += acc.latencySum
					avg := acc.latencySum / acc.totalChecks
					rate := roundTwoDecimals(float64(acc.succChecks) / float64(acc.totalChecks) * 100)
					slot.AvgLatencyMs = &avg
					slot.SuccessRate = &rate
					switch {
					case rate >= 95:
						slot.Status = ChannelGroupStatusHealthy
					case rate >= 50:
						slot.Status = ChannelGroupStatusDegraded
					default:
						slot.Status = ChannelGroupStatusUnhealthy
					}
				}
				if cfg.CacheHitRateEnabled && acc.cacheInput > 0 {
					hit := roundTwoDecimals(min(100.0, float64(acc.cacheRead)/float64(acc.cacheInput)*100))
					slot.CacheHitRate = &hit
				}
			}
			hourlySlots[idx] = slot
		}

		var avgLatencyMs *int64
		var successRate *float64
		if total24h > 0 {
			avg := lat24h / total24h
			rate := roundTwoDecimals(float64(succ24h) / float64(total24h) * 100)
			avgLatencyMs = &avg
			successRate = &rate
		} else if lat := latestProbeLat[grp]; lat > 0 {
			avgLatencyMs = &lat
		} else if fallbackLat > 0 {
			avgLatencyMs = &fallbackLat
		}

		var cacheHitRate *float64
		if cfg.CacheHitRateEnabled {
			if w := windowCache[grp]; w != nil && w.input > 0 {
				hit := roundTwoDecimals(min(100.0, float64(w.read)/float64(w.input)*100))
				cacheHitRate = &hit
			}
		}

		groupStatus := ChannelGroupStatusUnknown
		switch {
		case enabledCount == 0 && len(grpChannels) > 0:
			groupStatus = ChannelGroupStatusUnhealthy
		case successRate != nil:
			switch {
			case *successRate >= 95:
				groupStatus = ChannelGroupStatusHealthy
			case *successRate >= 50:
				groupStatus = ChannelGroupStatusDegraded
			default:
				groupStatus = ChannelGroupStatusUnhealthy
			}
		case latestProbeStatus[grp] == model.ChannelProbeStatusHealthy:
			groupStatus = ChannelGroupStatusHealthy
		case latestProbeStatus[grp] == model.ChannelProbeStatusError:
			groupStatus = ChannelGroupStatusUnhealthy
		case maxTestTime > 0 && enabledCount > 0:
			groupStatus = ChannelGroupStatusHealthy
		}

		switch groupStatus {
		case ChannelGroupStatusHealthy:
			healthyGroups++
		case ChannelGroupStatusUnhealthy:
			unhealthyGroups++
		case ChannelGroupStatusDegraded:
			degradedGroups++
		}

		lastCheckedAt := max(latestProbeAt[grp], max(maxTestTime, latestPerfAt[grp]))
		desc := setting.GetUsableGroupDescription(grp)
		if usableDesc := strings.TrimSpace(usableGroups[grp]); usableDesc != "" {
			desc = usableDesc
		}

		snapshot.Groups = append(snapshot.Groups, ChannelStatusGroupItem{
			Group:         grp,
			Description:   desc,
			Status:        groupStatus,
			Platform:      pID,
			PlatformLabel: pLabel,
			IconKey:       pIcon,
			Ratio:         GetUserGroupRatio(userGroup, grp),
			Model:         repModel,
			Models:        models,
			ModelCount:    len(models),
			AvgLatencyMs:  avgLatencyMs,
			SuccessRate:   successRate,
			CacheHitRate:  cacheHitRate,
			LastCheckedAt: lastCheckedAt,
			Hourly:        hourlySlots,
		})
	}

	// Order platforms by descending group count, then id.
	for _, p := range platformCounts {
		snapshot.Platforms = append(snapshot.Platforms, *p)
	}
	slices.SortFunc(snapshot.Platforms, func(a, b ChannelStatusPlatformSummary) int {
		if c := cmp.Compare(b.Count, a.Count); c != 0 {
			return c
		}
		return cmp.Compare(a.ID, b.ID)
	})

	// Default group ordering matches user-facing cache/health priority: healthy -> degraded -> unhealthy -> unknown, then ratio asc, name asc.
	slices.SortFunc(snapshot.Groups, func(a, b ChannelStatusGroupItem) int {
		if c := cmp.Compare(groupStatusRank(a.Status), groupStatusRank(b.Status)); c != 0 {
			return c
		}
		if c := cmp.Compare(a.Ratio, b.Ratio); c != 0 {
			return c
		}
		return cmp.Compare(a.Group, b.Group)
	})

	knownTotal := healthyGroups + degradedGroups + unhealthyGroups
	switch {
	case knownTotal == 0:
		snapshot.OverallStatus = ChannelStatusOverallUnknown
	case unhealthyGroups == 0 && degradedGroups == 0:
		snapshot.OverallStatus = ChannelStatusOverallHealthy
	case healthyGroups == 0 && degradedGroups == 0:
		snapshot.OverallStatus = ChannelStatusOverallUnhealthy
	default:
		snapshot.OverallStatus = ChannelStatusOverallPartial
	}

	return snapshot, nil
}

func groupStatusRank(status string) int {
	switch status {
	case ChannelGroupStatusHealthy:
		return 0
	case ChannelGroupStatusDegraded:
		return 1
	case ChannelGroupStatusUnhealthy:
		return 2
	default:
		return 3
	}
}
