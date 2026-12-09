package controller

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/channel_status_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func setupChannelStatusTestDB(t *testing.T) {
	t.Helper()

	dbPath := filepath.Join(t.TempDir(), "channel_status_test.db")
	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)

	prevDB := model.DB
	prevType := common.MainDatabaseType()
	prevSetting := channel_status_setting.GetSetting()
	prevGroups := setting.UserUsableGroups2JSONString()
	prevRatios := ratio_setting.GroupRatio2JSONString()

	model.DB = db
	common.SetMainDatabaseType(common.DatabaseTypeSQLite)

	require.NoError(t, setting.UpdateUserUsableGroupsByJSONString(`{"default":"Default","vip":"VIP","claude-group":"Claude Relay"}`))
	require.NoError(t, ratio_setting.UpdateGroupRatioByJSONString(`{"default":1,"vip":1.5,"claude-group":2.0}`))
	channel_status_setting.SetSettingForTest(channel_status_setting.ChannelStatusSetting{
		CacheHitRateEnabled:  true,
		CacheHitRateMinutes:  60,
		ProbeEnabled:         true,
		ProbeIntervalMinutes: 10,
		ProbeConcurrency:     4,
		ProbeTimeoutSeconds:  30,
		RetentionHours:       72,
	})

	t.Cleanup(func() {
		_, _ = service.ClearChannelCacheStats(0)
		channel_status_setting.SetSettingForTest(prevSetting)
		_ = setting.UpdateUserUsableGroupsByJSONString(prevGroups)
		_ = ratio_setting.UpdateGroupRatioByJSONString(prevRatios)
		model.DB = prevDB
		common.SetMainDatabaseType(prevType)
		_ = sqlDB.Close()
	})

	// Migrate twice to verify idempotency on fresh and existing schemas.
	for range 2 {
		require.NoError(t, db.AutoMigrate(
			&model.Channel{},
			&model.Ability{},
			&model.PerfMetric{},
			&model.ChannelStatusProbe{},
			&model.ChannelCacheStat{},
		))
	}
}

func TestCustomChannelStatusCacheRateFusionAndPrivacy(t *testing.T) {
	setupChannelStatusTestDB(t)
	service.InitCustomChannelStatus()

	now := time.Unix(1765260000, 0) // aligned boundary for deterministic 1h/1m buckets
	nowUnix := now.Unix()
	hourBucket := nowUnix - (nowUnix % 3600)

	testModelClaude := "claude-sonnet-5-5"
	testModelOpenAI := "gpt-5"
	ch1 := model.Channel{
		Name:      "Internal-Claude-Secret-Name",
		Type:      constant.ChannelTypeAnthropic,
		Key:       "sk-secret-key-should-never-leak",
		Status:    common.ChannelStatusEnabled,
		Models:    "claude-sonnet-5-5,claude-opus-5-5",
		Group:     "claude-group",
		TestModel: &testModelClaude,
	}
	ch2 := model.Channel{
		Name:      "Internal-OpenAI-Secret-Name",
		Type:      constant.ChannelTypeOpenAI,
		Key:       "sk-secret-key-2",
		Status:    common.ChannelStatusEnabled,
		Models:    "gpt-5,gpt-4o-mini",
		Group:     "default",
		TestModel: &testModelOpenAI,
	}
	require.NoError(t, model.DB.Create(&ch1).Error)
	require.NoError(t, model.DB.Create(&ch2).Error)

	// Record Claude cache read + write: 1500 / (200 + 300 + 1500) = 75.00%
	service.RecordChannelCacheSample("claude-group", nowUnix-120, 200, 1500, 300, 0, true)
	// Record cold cache write-only sample (cacheRead == 0 && cacheWrite > 0): must be excluded!
	service.RecordChannelCacheSample("claude-group", nowUnix-90, 500, 0, 5000, 0, true)

	// Record OpenAI cache hit: 800 / 1000 = 80.00%
	service.RecordChannelCacheSample("default", nowUnix-60, 1000, 800, 0, 1000, false)

	service.FlushChannelCacheStats()

	// Record probe samples + perf metrics for fusion.
	service.RecordChannelProbeSample([]string{"claude-group"}, ch1.Id, testModelClaude, true, 400, nowUnix-30)
	service.RecordChannelProbeSample([]string{"default"}, ch2.Id, testModelOpenAI, false, 900, nowUnix-20)

	require.NoError(t, model.UpsertPerfMetric(&model.PerfMetric{
		ModelName:      testModelClaude,
		Group:          "claude-group",
		BucketTs:       hourBucket,
		RequestCount:   1,
		SuccessCount:   1,
		TotalLatencyMs: 600,
	}))

	snap, err := service.BuildChannelStatusSnapshot("", now)
	require.NoError(t, err)
	assert.Equal(t, service.ChannelStatusOverallPartial, snap.OverallStatus)
	assert.True(t, snap.CacheHitRateEnabled)
	assert.Equal(t, 60, snap.CacheHitRateMinutes)
	require.Len(t, snap.Groups, 2)

	var claudeItem, defaultItem *service.ChannelStatusGroupItem
	for i := range snap.Groups {
		switch snap.Groups[i].Group {
		case "claude-group":
			claudeItem = &snap.Groups[i]
		case "default":
			defaultItem = &snap.Groups[i]
		}
	}
	require.NotNil(t, claudeItem)
	require.NotNil(t, defaultItem)

	assert.Equal(t, "anthropic", claudeItem.Platform)
	assert.Equal(t, service.ChannelGroupStatusHealthy, claudeItem.Status)
	assert.Equal(t, 2.0, claudeItem.Ratio)
	require.NotNil(t, claudeItem.AvgLatencyMs)
	assert.Equal(t, int64(500), *claudeItem.AvgLatencyMs)
	require.NotNil(t, claudeItem.SuccessRate)
	assert.InDelta(t, 100.0, *claudeItem.SuccessRate, 0.01)
	require.NotNil(t, claudeItem.CacheHitRate)
	assert.InDelta(t, 75.0, *claudeItem.CacheHitRate, 0.01)
	assert.Len(t, claudeItem.Hourly, 24)

	assert.Equal(t, "openai", defaultItem.Platform)
	assert.Equal(t, service.ChannelGroupStatusUnhealthy, defaultItem.Status)
	require.NotNil(t, defaultItem.CacheHitRate)
	assert.InDelta(t, 80.0, *defaultItem.CacheHitRate, 0.01)

	// Verify clear cache records respects timestamp and full-clear semantics.
	deletedPartial, err := service.ClearChannelCacheStats(nowUnix - 75)
	require.NoError(t, err)
	assert.Equal(t, int64(1), deletedPartial)

	snapAfterPartial, err := service.BuildChannelStatusSnapshot("", now)
	require.NoError(t, err)
	for _, g := range snapAfterPartial.Groups {
		if g.Group == "claude-group" {
			assert.Nil(t, g.CacheHitRate)
		} else if g.Group == "default" {
			require.NotNil(t, g.CacheHitRate)
			assert.InDelta(t, 80.0, *g.CacheHitRate, 0.01)
		}
	}

	deletedAll, err := service.ClearChannelCacheStats(0)
	require.NoError(t, err)
	assert.Equal(t, int64(1), deletedAll)

	// Verify HTTP handler privacy & HeaderNavModules enforcement.
	gin.SetMode(gin.TestMode)
	setHeaderNavOption := func(val string, exists bool) {
		common.OptionMapRWMutex.Lock()
		defer common.OptionMapRWMutex.Unlock()
		if common.OptionMap == nil {
			common.OptionMap = make(map[string]string)
		}
		if exists {
			common.OptionMap["HeaderNavModules"] = val
		} else {
			delete(common.OptionMap, "HeaderNavModules")
		}
	}

	common.OptionMapRWMutex.RLock()
	prevHeaderNav, hadHeaderNav := common.OptionMap["HeaderNavModules"]
	common.OptionMapRWMutex.RUnlock()

	t.Cleanup(func() {
		setHeaderNavOption(prevHeaderNav, hadHeaderNav)
	})

	router := gin.New()
	router.GET("/api/status/channels", middleware.HeaderNavModuleAuth("groupHealth"), GetChannelStatus)

	setHeaderNavOption(`{"groupHealth":{"enabled":true,"requireAuth":false}}`, true)

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/status/channels", nil)
	router.ServeHTTP(rec, req)
	require.Equal(t, http.StatusOK, rec.Code)

	body := rec.Body.String()
	assert.NotContains(t, body, "channel_id")
	assert.NotContains(t, body, "channel_name")
	assert.NotContains(t, body, "request_count")
	assert.NotContains(t, body, "total_checks")
	assert.NotContains(t, body, "sk-secret-key")
	assert.NotContains(t, body, "Internal-Claude-Secret-Name")

	setHeaderNavOption(`{"groupHealth":{"enabled":false,"requireAuth":false}}`, true)

	recDisabled := httptest.NewRecorder()
	router.ServeHTTP(recDisabled, httptest.NewRequest(http.MethodGet, "/api/status/channels", nil))
	assert.Equal(t, http.StatusForbidden, recDisabled.Code)

	setHeaderNavOption(`{"groupHealth":{"enabled":true,"requireAuth":true}}`, true)

	recAuth := httptest.NewRecorder()
	router.ServeHTTP(recAuth, httptest.NewRequest(http.MethodGet, "/api/status/channels", nil))
	assert.Equal(t, http.StatusUnauthorized, recAuth.Code)
}
