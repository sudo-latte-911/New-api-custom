package controller

import (
	"fmt"
	"path/filepath"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/channel_status_setting"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func fmtFrtOther(ms float64) string {
	return fmt.Sprintf(`{"frt":%v}`, ms)
}

func setupDashboardMetricsTestDB(t *testing.T) int64 {
	t.Helper()

	dbPath := filepath.Join(t.TempDir(), "dashboard_metrics_test.db")
	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)

	prevDB := model.DB
	prevLogDB := model.LOG_DB
	prevType := common.MainDatabaseType()
	prevLogType := common.LogDatabaseType()
	prevSetting := channel_status_setting.GetSetting()

	model.DB = db
	model.LOG_DB = db
	common.SetMainDatabaseType(common.DatabaseTypeSQLite)
	common.SetLogDatabaseType(common.DatabaseTypeSQLite)
	channel_status_setting.SetSettingForTest(channel_status_setting.ChannelStatusSetting{
		CacheHitRateEnabled: true,
		CacheHitRateMinutes: 60,
	})

	t.Cleanup(func() {
		_, _ = service.ClearChannelCacheStats(0)
		channel_status_setting.SetSettingForTest(prevSetting)
		model.DB = prevDB
		model.LOG_DB = prevLogDB
		common.SetMainDatabaseType(prevType)
		common.SetLogDatabaseType(prevLogType)
		_ = sqlDB.Close()
	})

	require.NoError(t, db.AutoMigrate(
		&model.QuotaData{},
		&model.Log{},
		&model.PerfMetric{},
		&model.ChannelCacheStat{},
	))

	now := time.Now().Unix()
	hourBucket := now - (now % 3600)
	return hourBucket
}

func TestCustomDashboardGroupMetricsSiteWideAndUserFallback(t *testing.T) {
	hourBucket := setupDashboardMetricsTestDB(t)
	startTs := hourBucket - 3600
	endTs := hourBucket + 3599

	// Seed quota_data for 3 groups: vip (alice + bob), claude (alice), zero-speed (bob)
	require.NoError(t, model.DB.Table("quota_data").Create(&model.QuotaData{
		UserID:              1,
		Username:            "alice",
		ModelName:           "gpt-4o",
		CreatedAt:           hourBucket,
		UseGroup:            "vip",
		Count:               2,
		Quota:               200,
		TokenUsed:           2400,
		CacheReadTokens:     600,
		CacheCreationTokens: 0,
	}).Error)
	require.NoError(t, model.DB.Table("quota_data").Create(&model.QuotaData{
		UserID:              2,
		Username:            "bob",
		ModelName:           "gpt-4o",
		CreatedAt:           hourBucket,
		UseGroup:            "vip",
		Count:               1,
		Quota:               100,
		TokenUsed:           1000,
		CacheReadTokens:     0,
		CacheCreationTokens: 0,
	}).Error)
	require.NoError(t, model.DB.Table("quota_data").Create(&model.QuotaData{
		UserID:              1,
		Username:            "alice",
		ModelName:           "claude-3-7-sonnet",
		CreatedAt:           hourBucket,
		UseGroup:            "claude",
		Count:               1,
		Quota:               300,
		TokenUsed:           1200,
		CacheReadTokens:     0,
		CacheCreationTokens: 500,
	}).Error)
	// Empty group normalizes to "default"
	require.NoError(t, model.DB.Table("quota_data").Create(&model.QuotaData{
		UserID:    2,
		Username:  "bob",
		ModelName: "text-embedding-3-small",
		CreatedAt: hourBucket,
		UseGroup:  "",
		Count:     1,
		Quota:     20,
		TokenUsed: 200,
	}).Error)

	// Seed consume logs for user-scoped / username-scoped fallback (CompletionTokens / UseTime & FRT P90).
	for i := 1; i <= 8; i++ {
		useTime := 0
		compTok := 0
		if i == 1 {
			useTime = 4
			compTok = 200
		} else if i == 2 {
			useTime = 0
			compTok = 200
		}
		promptTok := 0
		if i <= 2 {
			promptTok = 1000
		}
		require.NoError(t, model.LOG_DB.Table("logs").Create(&model.Log{
			UserId:           1,
			Username:         "alice",
			CreatedAt:        hourBucket + int64(i*10),
			Type:             model.LogTypeConsume,
			Group:            "vip",
			ModelName:        "gpt-4o",
			PromptTokens:     promptTok,
			CompletionTokens: compTok,
			UseTime:          useTime,
			Other:            fmtFrtOther(float64(i * 100)),
		}).Error)
	}
	require.NoError(t, model.LOG_DB.Table("logs").Create(&model.Log{
		UserId:           1,
		Username:         "alice",
		CreatedAt:        hourBucket + 180,
		Type:             model.LogTypeConsume,
		Group:            "claude",
		ModelName:        "claude-3-7-sonnet",
		PromptTokens:     500, // equals write-only cache_creation -> write-only cold omission
		CompletionTokens: 300,
		UseTime:          0,              // no UseTime -> nil TPS for alice's claude
		Other:            `{"frt":-500}`, // negative FRT must be ignored
	}).Error)
	// Bob contributes 900ms and 1000ms to vip so site-wide vip has [100..1000] -> P90 = 900ms
	require.NoError(t, model.LOG_DB.Table("logs").Create(&model.Log{
		UserId:           2,
		Username:         "bob",
		CreatedAt:        hourBucket + 240,
		Type:             model.LogTypeConsume,
		Group:            "vip",
		ModelName:        "gpt-4o",
		PromptTokens:     800,
		CompletionTokens: 200,
		UseTime:          2,
		Other:            `{"frt":900}`,
	}).Error)
	require.NoError(t, model.LOG_DB.Table("logs").Create(&model.Log{
		UserId:    2,
		Username:  "bob",
		CreatedAt: hourBucket + 250,
		Type:      model.LogTypeConsume,
		Group:     "vip",
		ModelName: "gpt-4o",
		Other:     `{"frt":1000}`,
	}).Error)

	// Seed site-wide perf_metrics + channel_cache_stats (persisted + pending delta).
	require.NoError(t, model.UpsertPerfMetric(&model.PerfMetric{
		ModelName:    "gpt-4o",
		Group:        "vip",
		BucketTs:     hourBucket,
		RequestCount: 3,
		SuccessCount: 3,
		OutputTokens: 600,
		GenerationMs: 10_000, // 60.0 t/s
		TtftSumMs:    1500,
		TtftCount:    3,
	}))
	require.NoError(t, model.UpsertPerfMetric(&model.PerfMetric{
		ModelName:    "claude-3-7-sonnet",
		Group:        "claude",
		BucketTs:     hourBucket,
		RequestCount: 1,
		SuccessCount: 1,
		OutputTokens: 300,
		GenerationMs: 3_000, // 100.0 t/s
		TtftSumMs:    450,
		TtftCount:    1,
	}))
	require.NoError(t, model.UpsertChannelCacheStat(&model.ChannelCacheStat{
		GroupName:        "vip",
		BucketTs:         hourBucket + 60,
		CacheReadTokens:  750,
		TotalInputTokens: 1000,
		RequestCount:     2,
	}))
	// Pending unflushed cache sample in claude: 200 / 1000 = 20%
	service.RecordChannelCacheSample("claude", hourBucket+120, 1000, 200, 0, 0, false)

	// 1. Site-wide metrics should prefer perf_metrics + channel_cache_stats (persisted + pending).
	siteWide, err := service.BuildDashboardGroupMetrics(startTs, endTs, "", 0)
	require.NoError(t, err)
	require.Len(t, siteWide.Groups, 3)

	// Sorted by TokenUsed DESC: vip (3400), claude (1200), default (200)
	assert.Equal(t, "vip", siteWide.Groups[0].Group)
	assert.Equal(t, int64(3400), siteWide.Groups[0].TokenUsed)
	require.NotNil(t, siteWide.Groups[0].CacheHitRate)
	assert.InDelta(t, 75.0, *siteWide.Groups[0].CacheHitRate, 0.01)
	require.NotNil(t, siteWide.Groups[0].Tps)
	assert.InDelta(t, 60.0, *siteWide.Groups[0].Tps, 0.01)
	require.NotNil(t, siteWide.Groups[0].TtftP90Ms)
	assert.InDelta(t, 900.0, *siteWide.Groups[0].TtftP90Ms, 0.01)

	assert.Equal(t, "claude", siteWide.Groups[1].Group)
	require.NotNil(t, siteWide.Groups[1].CacheHitRate)
	assert.InDelta(t, 20.0, *siteWide.Groups[1].CacheHitRate, 0.01)
	require.NotNil(t, siteWide.Groups[1].Tps)
	assert.InDelta(t, 100.0, *siteWide.Groups[1].Tps, 0.01)
	// claude only had negative FRT log -> falls back to perf_metrics TtftSumMs/TtftCount = 450ms
	require.NotNil(t, siteWide.Groups[1].TtftP90Ms)
	assert.InDelta(t, 450.0, *siteWide.Groups[1].TtftP90Ms, 0.01)

	assert.Equal(t, "default", siteWide.Groups[2].Group)
	assert.Nil(t, siteWide.Groups[2].Tps)
	assert.Nil(t, siteWide.Groups[2].TtftP90Ms)

	// Overall weighted cache rate across all groups: (750 + 200 + 0) / (1000 + 1000 + 200) = 43.18%
	require.NotNil(t, siteWide.OverallCacheHitRate)
	assert.InDelta(t, 43.18, *siteWide.OverallCacheHitRate, 0.02)
	// Overall weighted TPS: (600 + 300) / (10 + 3) = 69.23 t/s
	require.NotNil(t, siteWide.OverallTps)
	assert.InDelta(t, 69.23, *siteWide.OverallTps, 0.02)
	// Overall P90 across 10 valid frt samples [100..1000] = 900ms
	require.NotNil(t, siteWide.OverallTtftP90Ms)
	assert.InDelta(t, 900.0, *siteWide.OverallTtftP90Ms, 0.01)

	// 2. User-scoped (alice, userID=1) isolates away bob and uses logs CompletionTokens/UseTime fallback.
	aliceRes, err := service.BuildDashboardGroupMetrics(startTs, endTs, "", 1)
	require.NoError(t, err)
	require.Len(t, aliceRes.Groups, 2)

	assert.Equal(t, "vip", aliceRes.Groups[0].Group)
	assert.Equal(t, int64(2400), aliceRes.Groups[0].TokenUsed)
	// alice vip cache: 600 / 2000 prompt tokens = 30.0%
	require.NotNil(t, aliceRes.Groups[0].CacheHitRate)
	assert.InDelta(t, 30.0, *aliceRes.Groups[0].CacheHitRate, 0.01)
	// alice vip TPS: 200 / 4 = 50.0 t/s (row with UseTime=0 ignored)
	require.NotNil(t, aliceRes.Groups[0].Tps)
	assert.InDelta(t, 50.0, *aliceRes.Groups[0].Tps, 0.01)
	// alice vip has [100..800] (8 samples) -> ceil(0.9*8)-1 = 7 -> 800ms
	require.NotNil(t, aliceRes.Groups[0].TtftP90Ms)
	assert.InDelta(t, 800.0, *aliceRes.Groups[0].TtftP90Ms, 0.01)

	// alice claude write-only cold request -> nil CacheHitRate, UseTime=0 -> nil Tps, negative frt -> nil TtftP90Ms
	assert.Equal(t, "claude", aliceRes.Groups[1].Group)
	assert.Nil(t, aliceRes.Groups[1].CacheHitRate)
	assert.Nil(t, aliceRes.Groups[1].Tps)
	assert.Nil(t, aliceRes.Groups[1].TtftP90Ms)

	// 3. Username filter matches same user isolation without leaking bob's default group
	aliceByName, err := service.BuildDashboardGroupMetrics(startTs, endTs, "alice", 0)
	require.NoError(t, err)
	require.Len(t, aliceByName.Groups, 2)
}
