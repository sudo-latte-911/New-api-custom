package router

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestCustomChannelStatusRoutesPreserveChannelTrailingSlashRedirect(t *testing.T) {
	gin.SetMode(gin.TestMode)

	dbPath := filepath.Join(t.TempDir(), "router_channel_status_test.db")
	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)

	require.NoError(t, db.AutoMigrate(&model.Channel{}, &model.ChannelStatusProbe{}, &model.ChannelCacheStat{}, &model.PerfMetric{}))

	prevDB := model.DB
	prevType := common.MainDatabaseType()
	model.DB = db
	common.SetMainDatabaseType(common.DatabaseTypeSQLite)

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
		model.DB = prevDB
		common.SetMainDatabaseType(prevType)
		_ = sqlDB.Close()
	})

	setHeaderNavOption(`{"groupHealth":{"enabled":true,"requireAuth":false}}`, true)

	engine := gin.New()
	api := engine.Group("/api")
	api.GET("/status", controller.GetStatus)
	api.GET("/status/test", func(c *gin.Context) { c.Status(http.StatusOK) })
	registerChannelRoutes(api)
	registerCustomChannelStatusRoutes(api)
	engine.NoRoute(controller.RelayNotFound)

	// Without trailing slash, /api/channel must redirect to /api/channel/ instead of 404 Invalid URL.
	recGetNoSlash := httptest.NewRecorder()
	engine.ServeHTTP(recGetNoSlash, httptest.NewRequest(http.MethodGet, "/api/channel", nil))
	assert.Equal(t, http.StatusMovedPermanently, recGetNoSlash.Code)
	assert.Equal(t, "/api/channel/", recGetNoSlash.Header().Get("Location"))

	recPostNoSlash := httptest.NewRecorder()
	engine.ServeHTTP(recPostNoSlash, httptest.NewRequest(http.MethodPost, "/api/channel", nil))
	assert.Equal(t, http.StatusTemporaryRedirect, recPostNoSlash.Code)
	assert.Equal(t, "/api/channel/", recPostNoSlash.Header().Get("Location"))

	// With trailing slash, /api/channel/ hits AdminAuth (401), never 404 Invalid URL.
	recGetSlash := httptest.NewRecorder()
	engine.ServeHTTP(recGetSlash, httptest.NewRequest(http.MethodGet, "/api/channel/", nil))
	assert.Equal(t, http.StatusUnauthorized, recGetSlash.Code)

	// Custom channel status overview route resolves cleanly under /api/status/channels.
	recChannelStatus := httptest.NewRecorder()
	engine.ServeHTTP(recChannelStatus, httptest.NewRequest(http.MethodGet, "/api/status/channels", nil))
	assert.Equal(t, http.StatusOK, recChannelStatus.Code)
	assert.Contains(t, recChannelStatus.Body.String(), `"success":true`)
}
