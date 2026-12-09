package model

import (
	"slices"
	"strings"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	SystemTaskTypeChannelStatusProbe = "channel_status_probe"

	ChannelProbeStatusHealthy = 1
	ChannelProbeStatusError   = 2
)

// ChannelStatusProbe records hourly aggregated active probe telemetry per group & channel.
type ChannelStatusProbe struct {
	Id             int    `json:"id" gorm:"primaryKey"`
	GroupName      string `json:"group_name" gorm:"size:64;uniqueIndex:idx_cs_probe_grp_ch_ts,priority:1;index:idx_cs_probe_grp_ts,priority:1"`
	ChannelId      int    `json:"channel_id" gorm:"uniqueIndex:idx_cs_probe_grp_ch_ts,priority:2"`
	BucketTs       int64  `json:"bucket_ts" gorm:"bigint;uniqueIndex:idx_cs_probe_grp_ch_ts,priority:3;index:idx_cs_probe_grp_ts,priority:2;index:idx_cs_probe_ts"`
	ModelName      string `json:"model_name" gorm:"size:128;default:''"`
	TotalChecks    int64  `json:"total_checks" gorm:"default:0"`
	SuccessChecks  int64  `json:"success_checks" gorm:"default:0"`
	TotalLatencyMs int64  `json:"total_latency_ms" gorm:"default:0"`
	LastLatencyMs  int64  `json:"last_latency_ms" gorm:"default:0"`
	LastStatus     int    `json:"last_status" gorm:"default:0"`
	LastCheckedAt  int64  `json:"last_checked_at" gorm:"bigint;default:0"`
}

func (ChannelStatusProbe) TableName() string {
	return "channel_status_probes"
}

// ChannelCacheStat records minute-bucketed cache token counters per group.
type ChannelCacheStat struct {
	Id               int    `json:"id" gorm:"primaryKey"`
	GroupName        string `json:"group_name" gorm:"size:64;uniqueIndex:idx_cs_cache_grp_ts,priority:1"`
	BucketTs         int64  `json:"bucket_ts" gorm:"bigint;uniqueIndex:idx_cs_cache_grp_ts,priority:2;index:idx_cs_cache_ts"`
	CacheReadTokens  int64  `json:"cache_read_tokens" gorm:"bigint;default:0"`
	TotalInputTokens int64  `json:"total_input_tokens" gorm:"bigint;default:0"`
	RequestCount     int64  `json:"request_count" gorm:"bigint;default:0"`
}

func (ChannelCacheStat) TableName() string {
	return "channel_cache_stats"
}

type GroupPerfBucket struct {
	GroupName      string `json:"group_name"`
	BucketTs       int64  `json:"bucket_ts"`
	RequestCount   int64  `json:"request_count"`
	SuccessCount   int64  `json:"success_count"`
	TotalLatencyMs int64  `json:"total_latency_ms"`
}

// OnConsumeLogCacheSample decouples model.RecordConsumeLog from the service cache accumulator.
var OnConsumeLogCacheSample func(group string, createdAt int64, promptTokens int, cacheReadTokens int, cacheWriteTokens int, explicitInputTotal int, isClaude bool)

func logPublicInt(m map[string]any, key string) int {
	if m == nil {
		return 0
	}
	switch v := m[key].(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		return int(v)
	default:
		return 0
	}
}

func notifyConsumeLogCacheSample(group string, createdAt int64, promptTokens int, other *LogOther) {
	if OnConsumeLogCacheSample == nil || other == nil {
		return
	}
	pub := other.public
	cacheReadTokens := logPublicInt(pub, "cache_tokens")
	cacheWriteTokens := logPublicInt(pub, "cache_write_tokens")
	if cacheWriteTokens == 0 {
		cacheWriteTokens = logPublicInt(pub, "cache_creation_tokens")
	}
	explicitInputTotal := logPublicInt(pub, "input_tokens_total")
	isClaude, _ := pub["claude"].(bool)
	OnConsumeLogCacheSample(group, createdAt, promptTokens, cacheReadTokens, cacheWriteTokens, explicitInputTotal, isClaude)
}

func UpsertChannelStatusProbe(probe *ChannelStatusProbe) error {
	if probe == nil || probe.GroupName == "" || probe.TotalChecks <= 0 {
		return nil
	}
	assignments := map[string]any{
		"total_checks":     gorm.Expr("total_checks + ?", probe.TotalChecks),
		"success_checks":   gorm.Expr("success_checks + ?", probe.SuccessChecks),
		"total_latency_ms": gorm.Expr("total_latency_ms + ?", probe.TotalLatencyMs),
		"last_latency_ms":  probe.LastLatencyMs,
		"last_status":      probe.LastStatus,
		"last_checked_at":  probe.LastCheckedAt,
	}
	if strings.TrimSpace(probe.ModelName) != "" {
		assignments["model_name"] = strings.TrimSpace(probe.ModelName)
	}
	return DB.Clauses(clause.OnConflict{
		Columns: []clause.Column{
			{Name: "group_name"},
			{Name: "channel_id"},
			{Name: "bucket_ts"},
		},
		DoUpdates: clause.Assignments(assignments),
	}).Create(probe).Error
}

func UpsertChannelCacheStat(stat *ChannelCacheStat) error {
	if stat == nil || stat.GroupName == "" || stat.RequestCount <= 0 {
		return nil
	}
	return DB.Clauses(clause.OnConflict{
		Columns: []clause.Column{
			{Name: "group_name"},
			{Name: "bucket_ts"},
		},
		DoUpdates: clause.Assignments(map[string]any{
			"cache_read_tokens":  gorm.Expr("cache_read_tokens + ?", stat.CacheReadTokens),
			"total_input_tokens": gorm.Expr("total_input_tokens + ?", stat.TotalInputTokens),
			"request_count":      gorm.Expr("request_count + ?", stat.RequestCount),
		}),
	}).Create(stat).Error
}

func GetChannelStatusProbesByGroups(groups []string, startTs, endTs int64) ([]ChannelStatusProbe, error) {
	if len(groups) == 0 {
		return nil, nil
	}
	var probes []ChannelStatusProbe
	err := DB.Model(&ChannelStatusProbe{}).
		Where("group_name IN ? AND bucket_ts >= ? AND bucket_ts <= ?", groups, startTs, endTs).
		Order("bucket_ts ASC").
		Find(&probes).Error
	return probes, err
}

func GetChannelCacheStatsByGroups(groups []string, startTs, endTs int64) ([]ChannelCacheStat, error) {
	if len(groups) == 0 {
		return nil, nil
	}
	var stats []ChannelCacheStat
	err := DB.Model(&ChannelCacheStat{}).
		Where("group_name IN ? AND bucket_ts >= ? AND bucket_ts <= ?", groups, startTs, endTs).
		Order("bucket_ts ASC").
		Find(&stats).Error
	return stats, err
}

func GetPerfMetricBucketsByGroups(groups []string, startTs, endTs int64) ([]GroupPerfBucket, error) {
	if len(groups) == 0 {
		return nil, nil
	}
	groupCol := commonGroupCol
	if groupCol == "" {
		groupCol = "`group`"
	}
	const hourBucket = "bucket_ts - (bucket_ts % 3600)"
	var rows []GroupPerfBucket
	err := DB.Model(&PerfMetric{}).
		Select(groupCol+" AS group_name, "+hourBucket+" AS bucket_ts, SUM(request_count) AS request_count, SUM(success_count) AS success_count, SUM(total_latency_ms) AS total_latency_ms").
		Where(groupCol+" IN ? AND bucket_ts >= ? AND bucket_ts <= ? AND request_count > 0", groups, startTs, endTs).
		Group(groupCol + ", " + hourBucket).
		Order("bucket_ts ASC").
		Find(&rows).Error
	return rows, err
}

func DeleteChannelCacheStatsBefore(beforeTs int64) (int64, error) {
	var res *gorm.DB
	if beforeTs <= 0 {
		res = DB.Where("1 = 1").Delete(&ChannelCacheStat{})
	} else {
		res = DB.Where("bucket_ts < ?", beforeTs).Delete(&ChannelCacheStat{})
	}
	return res.RowsAffected, res.Error
}

func DeleteChannelStatusProbesBefore(beforeTs int64) error {
	if beforeTs <= 0 {
		return nil
	}
	return DB.Where("bucket_ts < ?", beforeTs).Delete(&ChannelStatusProbe{}).Error
}

func DedupeNonEmptyStrings(items []string) []string {
	out := make([]string, 0, len(items))
	for _, raw := range items {
		trimmed := strings.TrimSpace(raw)
		if trimmed == "" || slices.Contains(out, trimmed) {
			continue
		}
		out = append(out, trimmed)
	}
	return out
}
