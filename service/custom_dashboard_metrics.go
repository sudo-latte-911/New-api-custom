package service

import (
	"math"
	"sort"
	"strings"

	"github.com/QuantumNous/new-api/model"
	"github.com/tidwall/gjson"
)

type DashboardGroupMetricItem struct {
	Group               string   `json:"group"`
	RequestCount        int64    `json:"request_count"`
	TokenUsed           int64    `json:"token_used"`
	CacheReadTokens     int64    `json:"cache_read_tokens"`
	CacheCreationTokens int64    `json:"cache_creation_tokens"`
	CacheHitRate        *float64 `json:"cache_hit_rate"`
	OutputTokens        int64    `json:"output_tokens"`
	Tps                 *float64 `json:"tps"`
	TtftP90Ms           *float64 `json:"ttft_p90_ms"`
}

type DashboardGroupMetricsResult struct {
	OverallCacheHitRate *float64                   `json:"overall_cache_hit_rate"`
	OverallTps          *float64                   `json:"overall_tps"`
	OverallTtftP90Ms    *float64                   `json:"overall_ttft_p90_ms"`
	Groups              []DashboardGroupMetricItem `json:"groups"`
}

type groupAccumulator struct {
	quota          model.DashboardQuotaGroupRow
	log            model.DashboardLogGroupRow
	perf           model.DashboardPerfGroupRow
	cacheRead      int64
	cacheInput     int64
	hasCacheBucket bool
	frtSamples     []float64
}

func normalizeDashboardGroupName(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "default"
	}
	return trimmed
}

func clampPercent(v float64) float64 {
	if v < 0 {
		return 0
	}
	if v > 100 {
		return 100
	}
	return roundTwoDecimals(v)
}

func computePercentileMs(samples []float64, percentile float64) *float64 {
	if len(samples) == 0 {
		return nil
	}
	sorted := make([]float64, len(samples))
	copy(sorted, samples)
	sort.Float64s(sorted)

	idx := int(math.Ceil(percentile*float64(len(sorted)))) - 1
	if idx < 0 {
		idx = 0
	}
	if idx >= len(sorted) {
		idx = len(sorted) - 1
	}
	val := math.Round(sorted[idx])
	return &val
}

func BuildDashboardGroupMetrics(startTime, endTime int64, username string, userID int) (*DashboardGroupMetricsResult, error) {
	trimmedUsername := strings.TrimSpace(username)
	isSiteWide := userID == 0 && trimmedUsername == ""

	quotaRows, err := model.GetDashboardQuotaByGroup(startTime, endTime, trimmedUsername, userID)
	if err != nil {
		return nil, err
	}
	logRows, err := model.GetDashboardLogsByGroup(startTime, endTime, trimmedUsername, userID)
	if err != nil {
		return nil, err
	}
	frtRows, err := model.GetDashboardLogFrtSamples(startTime, endTime, trimmedUsername, userID, 10000)
	if err != nil {
		return nil, err
	}

	byGroup := make(map[string]*groupAccumulator)
	getOrCreate := func(rawGroup string) *groupAccumulator {
		name := normalizeDashboardGroupName(rawGroup)
		acc, ok := byGroup[name]
		if !ok {
			acc = &groupAccumulator{}
			byGroup[name] = acc
		}
		return acc
	}

	for _, row := range quotaRows {
		acc := getOrCreate(row.GroupName)
		acc.quota.RequestCount += max(0, row.RequestCount)
		acc.quota.Quota += max(0, row.Quota)
		acc.quota.TokenUsed += max(0, row.TokenUsed)
		acc.quota.CacheReadTokens += max(0, row.CacheReadTokens)
		acc.quota.CacheCreationTokens += max(0, row.CacheCreationTokens)
	}

	for _, row := range logRows {
		acc := getOrCreate(row.GroupName)
		acc.log.RequestCount += max(0, row.RequestCount)
		acc.log.PromptTokens += max(0, row.PromptTokens)
		acc.log.CompletionTokens += max(0, row.CompletionTokens)
		acc.log.TpsOutputTokens += max(0, row.TpsOutputTokens)
		acc.log.TpsDurationSec += max(0, row.TpsDurationSec)
	}

	var allFrtSamples []float64
	for _, row := range frtRows {
		res := gjson.Get(row.Other, "frt")
		if !res.Exists() {
			continue
		}
		v := res.Float()
		if math.IsNaN(v) || math.IsInf(v, 0) || v <= 0 || v >= 3_600_000 {
			continue
		}
		acc := getOrCreate(row.GroupName)
		acc.frtSamples = append(acc.frtSamples, v)
		allFrtSamples = append(allFrtSamples, v)
	}

	var overallPerfTtftSumMs int64
	var overallPerfTtftCount int64

	if isSiteWide {
		perfRows, err := model.GetDashboardPerfByGroup(startTime, endTime)
		if err != nil {
			return nil, err
		}
		for _, row := range perfRows {
			acc := getOrCreate(row.GroupName)
			acc.perf.RequestCount += max(0, row.RequestCount)
			acc.perf.OutputTokens += max(0, row.OutputTokens)
			acc.perf.GenerationMs += max(0, row.GenerationMs)
			acc.perf.TtftSumMs += max(0, row.TtftSumMs)
			acc.perf.TtftCount += max(0, row.TtftCount)
			overallPerfTtftSumMs += max(0, row.TtftSumMs)
			overallPerfTtftCount += max(0, row.TtftCount)
		}

		cacheStats, err := model.GetChannelCacheStatsByRange(startTime, endTime)
		if err != nil {
			return nil, err
		}
		for _, stat := range cacheStats {
			if stat.TotalInputTokens <= 0 {
				continue
			}
			acc := getOrCreate(stat.GroupName)
			acc.cacheRead += max(0, stat.CacheReadTokens)
			acc.cacheInput += max(0, stat.TotalInputTokens)
			acc.hasCacheBucket = true
		}

		for groupName, pending := range getPendingCacheTotalsByRange(startTime, endTime) {
			if pending.totalInputTokens <= 0 {
				continue
			}
			acc := getOrCreate(groupName)
			acc.cacheRead += max(0, pending.cacheReadTokens)
			acc.cacheInput += max(0, pending.totalInputTokens)
			acc.hasCacheBucket = true
		}
	}

	result := &DashboardGroupMetricsResult{
		Groups: make([]DashboardGroupMetricItem, 0, len(byGroup)),
	}

	var overallCacheRead float64
	var overallCacheInput float64
	var overallTpsTokens float64
	var overallTpsSec float64

	for groupName, acc := range byGroup {
		reqCount := max(acc.quota.RequestCount, acc.log.RequestCount)
		tokenUsed := max(acc.quota.TokenUsed, acc.log.PromptTokens+acc.log.CompletionTokens)
		readTokens := max(acc.quota.CacheReadTokens, acc.cacheRead)
		writeTokens := acc.quota.CacheCreationTokens

		var cacheHitRate *float64
		if isSiteWide && acc.hasCacheBucket && acc.cacheInput > 0 {
			rate := clampPercent(float64(acc.cacheRead) * 100.0 / float64(acc.cacheInput))
			cacheHitRate = &rate
			overallCacheRead += float64(min(acc.cacheRead, acc.cacheInput))
			overallCacheInput += float64(acc.cacheInput)
		} else {
			denom := max(acc.log.PromptTokens, acc.quota.CacheReadTokens+acc.quota.CacheCreationTokens)
			if denom <= 0 {
				denom = max(acc.quota.TokenUsed, acc.quota.CacheReadTokens+acc.quota.CacheCreationTokens)
			}
			writeOnlyCold := acc.quota.CacheReadTokens == 0 && acc.quota.CacheCreationTokens > 0 && acc.log.PromptTokens <= acc.quota.CacheCreationTokens
			if denom > 0 && !writeOnlyCold {
				rate := clampPercent(float64(acc.quota.CacheReadTokens) * 100.0 / float64(denom))
				cacheHitRate = &rate
				overallCacheRead += float64(min(acc.quota.CacheReadTokens, denom))
				overallCacheInput += float64(denom)
			}
		}

		var outputTokens int64
		var tps *float64
		if isSiteWide && acc.perf.GenerationMs > 0 && acc.perf.OutputTokens > 0 {
			outputTokens = acc.perf.OutputTokens
			val := roundTwoDecimals(float64(acc.perf.OutputTokens) * 1000.0 / float64(acc.perf.GenerationMs))
			tps = &val
			overallTpsTokens += float64(acc.perf.OutputTokens)
			overallTpsSec += float64(acc.perf.GenerationMs) / 1000.0
		} else if acc.log.TpsDurationSec > 0 && acc.log.TpsOutputTokens > 0 {
			outputTokens = acc.log.TpsOutputTokens
			val := roundTwoDecimals(float64(acc.log.TpsOutputTokens) / float64(acc.log.TpsDurationSec))
			tps = &val
			overallTpsTokens += float64(acc.log.TpsOutputTokens)
			overallTpsSec += float64(acc.log.TpsDurationSec)
		}

		var ttftP90Ms *float64
		if len(acc.frtSamples) > 0 {
			ttftP90Ms = computePercentileMs(acc.frtSamples, 0.90)
		} else if isSiteWide && acc.perf.TtftCount > 0 && acc.perf.TtftSumMs > 0 {
			val := math.Round(float64(acc.perf.TtftSumMs) / float64(acc.perf.TtftCount))
			ttftP90Ms = &val
		}

		result.Groups = append(result.Groups, DashboardGroupMetricItem{
			Group:               groupName,
			RequestCount:        reqCount,
			TokenUsed:           tokenUsed,
			CacheReadTokens:     readTokens,
			CacheCreationTokens: writeTokens,
			CacheHitRate:        cacheHitRate,
			OutputTokens:        outputTokens,
			Tps:                 tps,
			TtftP90Ms:           ttftP90Ms,
		})
	}

	sort.Slice(result.Groups, func(i, j int) bool {
		if result.Groups[i].TokenUsed != result.Groups[j].TokenUsed {
			return result.Groups[i].TokenUsed > result.Groups[j].TokenUsed
		}
		if result.Groups[i].RequestCount != result.Groups[j].RequestCount {
			return result.Groups[i].RequestCount > result.Groups[j].RequestCount
		}
		return result.Groups[i].Group < result.Groups[j].Group
	})

	if overallCacheInput > 0 {
		overallRate := clampPercent(overallCacheRead * 100.0 / overallCacheInput)
		result.OverallCacheHitRate = &overallRate
	}
	if overallTpsSec > 0 && overallTpsTokens > 0 {
		overallTps := roundTwoDecimals(overallTpsTokens / overallTpsSec)
		result.OverallTps = &overallTps
	}
	if len(allFrtSamples) > 0 {
		result.OverallTtftP90Ms = computePercentileMs(allFrtSamples, 0.90)
	} else if isSiteWide && overallPerfTtftCount > 0 && overallPerfTtftSumMs > 0 {
		val := math.Round(float64(overallPerfTtftSumMs) / float64(overallPerfTtftCount))
		result.OverallTtftP90Ms = &val
	}

	return result, nil
}
