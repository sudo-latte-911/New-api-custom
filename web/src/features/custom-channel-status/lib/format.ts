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
import type { StatusVariant } from '@/components/status-badge'
import { toIntlLocale } from '@/i18n/languages'

import type {
  ChannelStatusGroupItem,
  ChannelStatusSortDirection,
  ChannelStatusSortField,
  GroupHealthStatus,
  OverallHealthStatus,
} from '../types'

export function formatLatencyMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '--'
  }
  if (ms < 1) {
    return '< 1ms'
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`
  }
  return `${(ms / 1000).toFixed(2)}s`
}

export function formatRatePercent(
  value: number | null | undefined,
  language?: string
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  const locale = language ? toIntlLocale(language) : undefined
  const formatted = Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
  return `${formatted}%`
}

export function formatRatioMultiplier(ratio: number): string {
  if (!Number.isFinite(ratio)) {
    return '1'
  }
  return Number(ratio.toFixed(4)).toString()
}

export function formatTimestamp(unixSec: number, language: string): string {
  if (!unixSec || unixSec <= 0) {
    return '--'
  }
  const date = new Date(unixSec * 1000)
  return date.toLocaleString(toIntlLocale(language), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function formatHourSlotRange(
  bucketTs: number,
  language: string
): string {
  if (!bucketTs || bucketTs <= 0) {
    return '--'
  }
  const locale = toIntlLocale(language)
  const start = new Date(bucketTs * 1000)
  const end = new Date((bucketTs + 3600) * 1000)
  const datePart = start.toLocaleDateString(locale, {
    month: '2-digit',
    day: '2-digit',
  })
  const startTime = start.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const endTime = end.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  return `${datePart} ${startTime}–${endTime}`
}

export function getGroupStatusMeta(status: GroupHealthStatus): {
  labelKey: string
  variant: StatusVariant
  barClass: string
} {
  switch (status) {
    case 'healthy':
      return {
        labelKey: 'Healthy',
        variant: 'success',
        barClass: 'bg-success',
      }
    case 'degraded':
      return {
        labelKey: 'Degraded',
        variant: 'warning',
        barClass: 'bg-warning',
      }
    case 'unhealthy':
      return {
        labelKey: 'Unhealthy',
        variant: 'danger',
        barClass: 'bg-destructive',
      }
    default:
      return {
        labelKey: 'No data',
        variant: 'neutral',
        barClass: 'bg-muted',
      }
  }
}

export function getOverallStatusMeta(status: OverallHealthStatus): {
  labelKey: string
  variant: StatusVariant
} {
  switch (status) {
    case 'healthy':
      return { labelKey: 'All operational', variant: 'success' }
    case 'partial':
      return { labelKey: 'Partially degraded', variant: 'danger' }
    case 'unhealthy':
      return { labelKey: 'Service outage', variant: 'danger' }
    default:
      return { labelKey: 'Pending check', variant: 'neutral' }
  }
}

const GROUP_STATUS_ORDER: Record<GroupHealthStatus, number> = {
  healthy: 0,
  degraded: 1,
  unhealthy: 2,
  unknown: 3,
}

function compareNullableMetric(
  a: number | null | undefined,
  b: number | null | undefined,
  dir: ChannelStatusSortDirection
): number {
  const aValid = a !== null && a !== undefined && Number.isFinite(a)
  const bValid = b !== null && b !== undefined && Number.isFinite(b)
  if (!aValid && !bValid) return 0
  if (!aValid) return 1
  if (!bValid) return -1
  return dir === 'asc' ? a - b : b - a
}

export function sortGroupCards(
  groups: ChannelStatusGroupItem[],
  sortBy: ChannelStatusSortField,
  sortDir: ChannelStatusSortDirection
): ChannelStatusGroupItem[] {
  const copy = [...groups]
  copy.sort((a, b) => {
    let cmp = 0
    switch (sortBy) {
      case 'ratio':
        cmp = sortDir === 'asc' ? a.ratio - b.ratio : b.ratio - a.ratio
        break
      case 'success_rate':
        cmp = compareNullableMetric(a.success_rate, b.success_rate, sortDir)
        break
      case 'cache_hit_rate':
        cmp = compareNullableMetric(a.cache_hit_rate, b.cache_hit_rate, sortDir)
        break
      case 'avg_latency':
        cmp = compareNullableMetric(a.avg_latency_ms, b.avg_latency_ms, sortDir)
        break
      case 'status': {
        const diff = GROUP_STATUS_ORDER[a.status] - GROUP_STATUS_ORDER[b.status]
        cmp = sortDir === 'asc' ? diff : -diff
        break
      }
    }
    if (cmp !== 0) return cmp
    const ratioDiff = a.ratio - b.ratio
    if (ratioDiff !== 0) return ratioDiff
    return a.group.localeCompare(b.group)
  })
  return copy
}
