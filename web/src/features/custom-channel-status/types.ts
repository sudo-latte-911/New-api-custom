/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
export type GroupHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown'

export type OverallHealthStatus =
  | 'healthy'
  | 'partial'
  | 'unhealthy'
  | 'unknown'

export type ChannelStatusSortField =
  | 'ratio'
  | 'success_rate'
  | 'cache_hit_rate'
  | 'avg_latency'
  | 'status'

export type ChannelStatusSortDirection = 'asc' | 'desc'

export interface ChannelStatusHourlySlot {
  bucket_ts: number
  status: GroupHealthStatus
  avg_latency_ms: number | null
  success_rate: number | null
  cache_hit_rate: number | null
}

export interface ChannelStatusGroupItem {
  group: string
  description: string
  status: GroupHealthStatus
  platform: string
  platform_label: string
  icon_key: string
  ratio: number
  model: string
  models: string[]
  model_count: number
  avg_latency_ms: number | null
  success_rate: number | null
  cache_hit_rate: number | null
  last_checked_at: number
  hourly: ChannelStatusHourlySlot[]
}

export interface ChannelStatusPlatformSummary {
  id: string
  label: string
  icon_key: string
  count: number
}

export interface ChannelStatusSnapshot {
  overall_status: OverallHealthStatus
  generated_at: number
  cache_hit_rate_enabled: boolean
  cache_hit_rate_minutes: number
  probe_enabled: boolean
  probe_interval_minutes: number
  platforms: ChannelStatusPlatformSummary[]
  groups: ChannelStatusGroupItem[]
}

export interface ChannelStatusProbeTaskResponse {
  id: number
  task_id: string
  type: string
  status: 'pending' | 'running' | 'succeeded' | 'failed'
  state?: {
    processed?: number
    total?: number
    progress?: number
  } | null
  result?: {
    tested?: number
    succeeded?: number
    failed?: number
  } | null
  error?: string
  created_at: number
  updated_at: number
}
