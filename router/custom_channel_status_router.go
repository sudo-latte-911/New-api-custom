package router

import (
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"

	"github.com/gin-gonic/gin"
)

func registerCustomChannelStatusRoutes(apiRouter *gin.RouterGroup) {
	apiRouter.GET("/channel-status", middleware.DisableCache(), middleware.HeaderNavModuleAuth("groupHealth"), controller.GetChannelStatus)

	channelStatusOptionRoute := apiRouter.Group("/option/channel_status")
	channelStatusOptionRoute.Use(middleware.RootAuth())
	{
		channelStatusOptionRoute.POST("/cache/clear", controller.ClearChannelStatusCache)
		channelStatusOptionRoute.POST("/probe/run", controller.RunChannelStatusProbeNow)
		channelStatusOptionRoute.GET("/probe/status", controller.GetChannelStatusProbeStatus)
	}
}
