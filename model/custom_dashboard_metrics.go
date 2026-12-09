package model

import "github.com/QuantumNous/new-api/common"

type DashboardQuotaGroupRow struct {
	GroupName           string `gorm:"column:group_name"`
	RequestCount        int64  `gorm:"column:request_count"`
	Quota               int64  `gorm:"column:quota"`
	TokenUsed           int64  `gorm:"column:token_used"`
	CacheReadTokens     int64  `gorm:"column:cache_read_tokens"`
	CacheCreationTokens int64  `gorm:"column:cache_creation_tokens"`
}

type DashboardLogGroupRow struct {
	GroupName        string `gorm:"column:group_name"`
	RequestCount     int64  `gorm:"column:request_count"`
	PromptTokens     int64  `gorm:"column:prompt_tokens"`
	CompletionTokens int64  `gorm:"column:completion_tokens"`
	TpsOutputTokens  int64  `gorm:"column:tps_output_tokens"`
	TpsDurationSec   int64  `gorm:"column:tps_duration_sec"`
}

type DashboardPerfGroupRow struct {
	GroupName    string `gorm:"column:group_name"`
	RequestCount int64  `gorm:"column:request_count"`
	OutputTokens int64  `gorm:"column:output_tokens"`
	GenerationMs int64  `gorm:"column:generation_ms"`
	TtftSumMs    int64  `gorm:"column:ttft_sum_ms"`
	TtftCount    int64  `gorm:"column:ttft_count"`
}

type DashboardLogFrtRow struct {
	GroupName string `gorm:"column:group_name"`
	Other     string `gorm:"column:other"`
}

func resolveMainGroupCol() string {
	if commonGroupCol != "" {
		return commonGroupCol
	}
	if common.UsingMainDatabase(common.DatabaseTypePostgreSQL) {
		return `"group"`
	}
	return "`group`"
}

func resolveLogGroupCol() string {
	if logGroupCol != "" {
		return logGroupCol
	}
	if common.LogDatabaseType() == common.DatabaseTypePostgreSQL {
		return `"group"`
	}
	return "`group`"
}

func GetDashboardQuotaByGroup(startTime, endTime int64, username string, userID int) ([]DashboardQuotaGroupRow, error) {
	if DB == nil {
		return nil, nil
	}
	query := DB.Table("quota_data").
		Select("use_group AS group_name, COALESCE(SUM(count), 0) AS request_count, COALESCE(SUM(quota), 0) AS quota, COALESCE(SUM(token_used), 0) AS token_used, COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens, COALESCE(SUM(cache_creation_tokens), 0) AS cache_creation_tokens")
	if startTime > 0 {
		query = query.Where("created_at >= ?", startTime)
	}
	if endTime > 0 {
		query = query.Where("created_at <= ?", endTime)
	}
	if userID > 0 {
		query = query.Where("user_id = ?", userID)
	} else if username != "" {
		query = query.Where("username = ?", username)
	}
	var rows []DashboardQuotaGroupRow
	err := query.Group("use_group").Find(&rows).Error
	return rows, err
}

func GetDashboardLogsByGroup(startTime, endTime int64, username string, userID int) ([]DashboardLogGroupRow, error) {
	if LOG_DB == nil {
		return nil, nil
	}
	groupCol := resolveLogGroupCol()
	query := LOG_DB.Table("logs").
		Select(groupCol+" AS group_name, COUNT(*) AS request_count, COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens, COALESCE(SUM(completion_tokens), 0) AS completion_tokens, COALESCE(SUM(CASE WHEN use_time > 0 AND completion_tokens > 0 THEN completion_tokens ELSE 0 END), 0) AS tps_output_tokens, COALESCE(SUM(CASE WHEN use_time > 0 AND completion_tokens > 0 THEN use_time ELSE 0 END), 0) AS tps_duration_sec").
		Where("type = ?", LogTypeConsume)
	if startTime > 0 {
		query = query.Where("created_at >= ?", startTime)
	}
	if endTime > 0 {
		query = query.Where("created_at <= ?", endTime)
	}
	if userID > 0 {
		query = query.Where("user_id = ?", userID)
	} else if username != "" {
		query = query.Where("username = ?", username)
	}
	var rows []DashboardLogGroupRow
	err := query.Group(groupCol).Find(&rows).Error
	return rows, err
}

func GetDashboardPerfByGroup(startTime, endTime int64) ([]DashboardPerfGroupRow, error) {
	if DB == nil {
		return nil, nil
	}
	groupCol := resolveMainGroupCol()
	query := DB.Model(&PerfMetric{}).
		Select(groupCol + " AS group_name, COALESCE(SUM(request_count), 0) AS request_count, COALESCE(SUM(output_tokens), 0) AS output_tokens, COALESCE(SUM(generation_ms), 0) AS generation_ms, COALESCE(SUM(ttft_sum_ms), 0) AS ttft_sum_ms, COALESCE(SUM(ttft_count), 0) AS ttft_count")
	if startTime > 0 {
		hourStart := startTime - (startTime % 3600)
		query = query.Where("bucket_ts >= ?", hourStart)
	}
	if endTime > 0 {
		query = query.Where("bucket_ts <= ?", endTime)
	}
	var rows []DashboardPerfGroupRow
	err := query.Group(groupCol).Having("SUM(request_count) > 0").Find(&rows).Error
	return rows, err
}

func GetDashboardLogFrtSamples(startTime, endTime int64, username string, userID int, limit int) ([]DashboardLogFrtRow, error) {
	if LOG_DB == nil {
		return nil, nil
	}
	if limit <= 0 {
		limit = 10000
	}
	groupCol := resolveLogGroupCol()
	query := LOG_DB.Table("logs").
		Select(groupCol+" AS group_name, other").
		Where("type = ? AND other <> ''", LogTypeConsume)
	if startTime > 0 {
		query = query.Where("created_at >= ?", startTime)
	}
	if endTime > 0 {
		query = query.Where("created_at <= ?", endTime)
	}
	if userID > 0 {
		query = query.Where("user_id = ?", userID)
	} else if username != "" {
		query = query.Where("username = ?", username)
	}
	var rows []DashboardLogFrtRow
	err := query.Order("created_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

func GetChannelCacheStatsByRange(startTs, endTs int64) ([]ChannelCacheStat, error) {
	if DB == nil {
		return nil, nil
	}
	query := DB.Model(&ChannelCacheStat{}).
		Select("group_name, COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens, COALESCE(SUM(total_input_tokens), 0) AS total_input_tokens, COALESCE(SUM(request_count), 0) AS request_count")
	if startTs > 0 {
		query = query.Where("bucket_ts >= ?", startTs)
	}
	if endTs > 0 {
		query = query.Where("bucket_ts <= ?", endTs)
	}
	var stats []ChannelCacheStat
	err := query.Group("group_name").Find(&stats).Error
	return stats, err
}
