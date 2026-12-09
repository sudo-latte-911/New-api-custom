package router

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestCustomDashboardMetricsRoutesPreserveDataRedirectAndAuth(t *testing.T) {
	gin.SetMode(gin.TestMode)

	engine := gin.New()
	api := engine.Group("/api")
	dataRoute := api.Group("/data")
	dataRoute.GET("/", middleware.AdminAuth(), controller.GetAllQuotaDates)
	dataRoute.GET("/self", middleware.UserAuth(), controller.GetUserQuotaDates)
	registerCustomDashboardMetricsRoutes(dataRoute)
	engine.NoRoute(controller.RelayNotFound)

	// /api/data still redirects to /api/data/ rather than hitting 404.
	recDataNoSlash := httptest.NewRecorder()
	engine.ServeHTTP(recDataNoSlash, httptest.NewRequest(http.MethodGet, "/api/data", nil))
	assert.Equal(t, http.StatusMovedPermanently, recDataNoSlash.Code)
	assert.Equal(t, "/api/data/", recDataNoSlash.Header().Get("Location"))

	// Both group metrics routes resolve cleanly and enforce auth (401, not 404).
	recAdmin := httptest.NewRecorder()
	engine.ServeHTTP(recAdmin, httptest.NewRequest(http.MethodGet, "/api/data/group-metrics", nil))
	assert.Equal(t, http.StatusUnauthorized, recAdmin.Code)

	recSelf := httptest.NewRecorder()
	engine.ServeHTTP(recSelf, httptest.NewRequest(http.MethodGet, "/api/data/group-metrics/self", nil))
	assert.Equal(t, http.StatusUnauthorized, recSelf.Code)
}
