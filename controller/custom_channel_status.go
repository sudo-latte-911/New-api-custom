package controller

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/channel_status_setting"

	"github.com/gin-gonic/gin"
)

func resolveChannelProbeModel(channel *model.Channel) string {
	if channel == nil {
		return ""
	}
	if channel.TestModel != nil && strings.TrimSpace(*channel.TestModel) != "" {
		return strings.TrimSpace(*channel.TestModel)
	}
	models := channel.GetModels()
	if len(models) > 0 && strings.TrimSpace(models[0]) != "" {
		return strings.TrimSpace(models[0])
	}
	return "gpt-4o-mini"
}

func recordChannelStatusProbeFromHealthCheck(channel *model.Channel, ok bool, latencyMs int64) {
	if channel == nil {
		return
	}
	service.RecordChannelProbeSample(
		channel.GetGroups(),
		channel.Id,
		resolveChannelProbeModel(channel),
		ok,
		latencyMs,
		time.Now().Unix(),
	)
}

func GetChannelStatus(c *gin.Context) {
	userGroup := ""
	if userID := c.GetInt("id"); userID > 0 {
		userGroup, _ = model.GetUserGroup(userID, false)
	}
	snapshot, err := service.BuildChannelStatusSnapshot(userGroup, time.Now())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    snapshot,
	})
}

func ClearChannelStatusCache(c *gin.Context) {
	var req struct {
		Before int64 `json:"before"`
	}
	if c.Request != nil && c.Request.ContentLength > 0 {
		if err := common.DecodeJson(c.Request.Body, &req); err != nil {
			common.ApiError(c, err)
			return
		}
	}
	deleted, err := service.ClearChannelCacheStats(req.Before)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data": gin.H{
			"deleted": deleted,
		},
	})
}

func RunChannelStatusProbeNow(c *gin.Context) {
	task, created, err := service.EnqueueSystemTask(model.SystemTaskTypeChannelStatusProbe, nil)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !created {
		msg := common.NewMessage("A channel status probe task is already running or queued.")
		common.ApiErrorStatus(c, http.StatusConflict, msg, gin.H{"data": gin.H{
			"task_id": task.TaskID,
			"status":  task.Status,
			"type":    task.Type,
		}})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data": gin.H{
			"task_id": task.TaskID,
			"status":  task.Status,
		},
	})
}

func GetChannelStatusProbeStatus(c *gin.Context) {
	task, err := model.GetLatestSystemTask(model.SystemTaskTypeChannelStatusProbe)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if task == nil {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "",
			"data":    nil,
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    task.ToResponse(),
	})
}

type channelStatusProbeHandler struct{}

func (channelStatusProbeHandler) Type() string {
	return model.SystemTaskTypeChannelStatusProbe
}

func (channelStatusProbeHandler) Enabled() bool {
	return channel_status_setting.GetSetting().ProbeEnabled
}

func (channelStatusProbeHandler) Interval() time.Duration {
	minutes := channel_status_setting.GetSetting().ProbeIntervalMinutes
	return time.Duration(minutes) * time.Minute
}

func (channelStatusProbeHandler) Run(ctx context.Context, task *model.SystemTask, runnerID string) {
	summary, err := runChannelStatusProbeTask(ctx, service.NewSystemTaskProgressReporter(task, runnerID))
	if err != nil {
		finishSystemTaskHandler(task, runnerID, model.SystemTaskStatusFailed, summary, err)
		return
	}
	finishSystemTaskHandler(task, runnerID, model.SystemTaskStatusSucceeded, summary, nil)
}

func runChannelStatusProbeTask(ctx context.Context, report func(processed, total int)) (channelTestSummary, error) {
	testUserID, err := resolveChannelTestUserID(nil)
	if err != nil {
		return channelTestSummary{}, err
	}
	channels, err := model.GetAllChannels(0, 0, true, false)
	if err != nil {
		return channelTestSummary{}, err
	}

	candidates := make([]*model.Channel, 0, len(channels))
	for _, ch := range channels {
		if ch == nil || ch.Status == common.ChannelStatusManuallyDisabled {
			continue
		}
		candidates = append(candidates, ch)
	}

	cfg := channel_status_setting.GetSetting()
	timeout := time.Duration(cfg.ProbeTimeoutSeconds) * time.Second

	summary := runChannelTestWorkers(
		ctx,
		candidates,
		cfg.ProbeConcurrency,
		func(workerCtx context.Context, ch *model.Channel) channelTestSummary {
			probeCtx, cancel := context.WithTimeout(workerCtx, timeout)
			defer cancel()

			tik := time.Now()
			res := testChannel(probeCtx, ch, testUserID, "", "", shouldUseStreamForAutomaticChannelTest(ch))
			elapsedMs := time.Since(tik).Milliseconds()
			if workerCtx.Err() != nil {
				return channelTestSummary{}
			}

			ok := res.localErr == nil && res.newAPIError == nil
			service.RecordChannelProbeSample(
				ch.GetGroups(),
				ch.Id,
				resolveChannelProbeModel(ch),
				ok,
				elapsedMs,
				time.Now().Unix(),
			)
			ch.UpdateResponseTime(elapsedMs)

			out := channelTestSummary{Tested: 1}
			if ok {
				out.Succeeded = 1
			} else {
				out.Failed = 1
			}
			return out
		},
		report,
	)

	return summary, nil
}
