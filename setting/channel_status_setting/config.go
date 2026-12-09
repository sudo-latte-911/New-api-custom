package channel_status_setting

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/setting/config"
)

const (
	MinCacheHitRateMinutes  = 5
	MaxCacheHitRateMinutes  = 1440
	MinProbeIntervalMinutes = 1
	MaxProbeIntervalMinutes = 1440
	MinProbeConcurrency     = 1
	MaxProbeConcurrency     = 32
	MinProbeTimeoutSeconds  = 5
	MaxProbeTimeoutSeconds  = 120
	MinRetentionHours       = 24
	MaxRetentionHours       = 720
)

type ChannelStatusSetting struct {
	CacheHitRateEnabled  bool `json:"cache_hit_rate_enabled"`
	CacheHitRateMinutes  int  `json:"cache_hit_rate_minutes"`
	ProbeEnabled         bool `json:"probe_enabled"`
	ProbeIntervalMinutes int  `json:"probe_interval_minutes"`
	ProbeConcurrency     int  `json:"probe_concurrency"`
	ProbeTimeoutSeconds  int  `json:"probe_timeout_seconds"`
	RetentionHours       int  `json:"retention_hours"`
}

var channelStatusSetting = ChannelStatusSetting{
	CacheHitRateEnabled:  true,
	CacheHitRateMinutes:  60,
	ProbeEnabled:         true,
	ProbeIntervalMinutes: 10,
	ProbeConcurrency:     4,
	ProbeTimeoutSeconds:  30,
	RetentionHours:       72,
}

func init() {
	config.GlobalConfig.Register("channel_status_setting", &channelStatusSetting)
}

func clampInt(val, minVal, maxVal, fallback int) int {
	if val == 0 {
		return fallback
	}
	return min(max(val, minVal), maxVal)
}

func GetSetting() ChannelStatusSetting {
	s := channelStatusSetting
	s.CacheHitRateMinutes = clampInt(s.CacheHitRateMinutes, MinCacheHitRateMinutes, MaxCacheHitRateMinutes, 60)
	s.ProbeIntervalMinutes = clampInt(s.ProbeIntervalMinutes, MinProbeIntervalMinutes, MaxProbeIntervalMinutes, 10)
	s.ProbeConcurrency = clampInt(s.ProbeConcurrency, MinProbeConcurrency, MaxProbeConcurrency, 4)
	s.ProbeTimeoutSeconds = clampInt(s.ProbeTimeoutSeconds, MinProbeTimeoutSeconds, MaxProbeTimeoutSeconds, 30)
	s.RetentionHours = clampInt(s.RetentionHours, MinRetentionHours, MaxRetentionHours, 72)
	return s
}

func SetSettingForTest(s ChannelStatusSetting) {
	channelStatusSetting = s
}

func validateIntRange(value string, minVal, maxVal int, label string) error {
	trimmed := strings.TrimSpace(value)
	parsed, err := strconv.Atoi(trimmed)
	if err != nil || parsed < minVal || parsed > maxVal {
		return fmt.Errorf("%s must be an integer between %d and %d", label, minVal, maxVal)
	}
	return nil
}

func ValidateOption(key, value string) error {
	switch key {
	case "channel_status_setting.cache_hit_rate_minutes":
		return validateIntRange(value, MinCacheHitRateMinutes, MaxCacheHitRateMinutes, "Cache hit rate window (minutes)")
	case "channel_status_setting.probe_interval_minutes":
		return validateIntRange(value, MinProbeIntervalMinutes, MaxProbeIntervalMinutes, "Probe interval (minutes)")
	case "channel_status_setting.probe_concurrency":
		return validateIntRange(value, MinProbeConcurrency, MaxProbeConcurrency, "Probe concurrency")
	case "channel_status_setting.probe_timeout_seconds":
		return validateIntRange(value, MinProbeTimeoutSeconds, MaxProbeTimeoutSeconds, "Probe timeout (seconds)")
	case "channel_status_setting.retention_hours":
		return validateIntRange(value, MinRetentionHours, MaxRetentionHours, "Channel status retention (hours)")
	default:
		return nil
	}
}
