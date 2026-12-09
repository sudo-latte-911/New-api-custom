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
import type { QuotaDataItem } from '@/features/dashboard/types'

/**
 * Safe division: handles NaN and Infinity cases
 */
export function safeDivide(
  value: number,
  divisor: number,
  precision: number = 3
): number {
  const result = value / divisor
  if (Number.isNaN(result) || !Number.isFinite(result)) return 0
  const factor = Math.pow(10, precision)
  return Math.round(result * factor) / factor
}

export function formatTokensInMillions(
  tokens: number,
  locale?: Intl.LocalesArgument
): string {
  if (!Number.isFinite(tokens) || tokens <= 0) {
    return '0M'
  }
  const millions = tokens / 1_000_000
  const maxDigits = millions < 0.01 ? 4 : 2
  const formatted = Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDigits,
  }).format(millions)
  return `${formatted}M`
}

export function formatDashboardPercent(
  value: number | null | undefined,
  locale?: Intl.LocalesArgument
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  const formatted = Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
  return `${formatted}%`
}

export function formatDashboardTps(tps: number | null | undefined): string {
  if (tps === null || tps === undefined || !Number.isFinite(tps) || tps <= 0) {
    return '--'
  }
  if (tps >= 1_000) {
    return `${(tps / 1_000).toFixed(1)}K t/s`
  }
  return `${tps.toFixed(tps < 10 ? 2 : 1)} t/s`
}

export function formatDashboardTtftMs(
  ms: number | null | undefined,
  locale?: Intl.LocalesArgument
): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
    return '--'
  }
  const formatted = Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(Math.round(ms))
  return `${formatted} ms`
}

/**
 * Calculate aggregated statistics from quota data
 */
export function calculateDashboardStats(data: QuotaDataItem[]) {
  return data.reduce(
    (acc, item) => {
      const cacheRead = item.cache_read_tokens ?? 0
      const cacheCreation = item.cache_creation_tokens ?? 0
      return {
        totalQuota: acc.totalQuota + (Number(item.quota) || 0),
        totalCount: acc.totalCount + (Number(item.count) || 0),
        totalTokens: acc.totalTokens + (Number(item.token_used) || 0),
        totalCacheReadTokens:
          acc.totalCacheReadTokens +
          (Number.isFinite(cacheRead) ? Math.max(0, cacheRead) : 0),
        totalCacheCreationTokens:
          acc.totalCacheCreationTokens +
          (Number.isFinite(cacheCreation) ? Math.max(0, cacheCreation) : 0),
      }
    },
    {
      totalQuota: 0,
      totalCount: 0,
      totalTokens: 0,
      totalCacheReadTokens: 0,
      totalCacheCreationTokens: 0,
    }
  )
}
