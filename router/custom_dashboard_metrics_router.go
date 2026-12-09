package router

import (
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-gonic/gin"
)

func registerCustomDashboardMetricsRoutes(dataRoute *gin.RouterGroup) {
	dataRoute.GET("/group-metrics", middleware.DisableCache(), middleware.AdminAuth(), controller.GetAllDashboardGroupMetrics)
	dataRoute.GET("/group-metrics/self", middleware.DisableCache(), middleware.UserAuth(), controller.GetUserDashboardGroupMetrics)
}
