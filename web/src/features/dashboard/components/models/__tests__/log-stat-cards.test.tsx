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
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  formatDashboardPercent,
  formatDashboardTps,
  formatDashboardTtftMs,
  formatTokensInMillions,
} from '@/features/dashboard/lib'
import type { DashboardGroupMetricItem } from '@/features/dashboard/types'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { LogStatCards } from '../log-stat-cards'

function makeGroupMetric(
  group: string,
  tokenUsed: number,
  cacheHitRate: number | null,
  tps: number | null,
  ttftP90Ms: number | null
): DashboardGroupMetricItem {
  return {
    group,
    request_count: 10,
    token_used: tokenUsed,
    cache_read_tokens: 1000,
    cache_creation_tokens: 0,
    cache_hit_rate: cacheHitRate,
    output_tokens: 500,
    tps,
    ttft_p90_ms: ttftP90Ms,
  }
}

describe('dashboard formatting helpers', () => {
  it('formats token totals in millions (M)', () => {
    expect(formatTokensInMillions(0, 'en-US')).toBe('0M')
    expect(formatTokensInMillions(4500, 'en-US')).toBe('0.0045M')
    expect(formatTokensInMillions(12_345_678, 'en-US')).toBe('12.35M')
  })

  it('formats cache percentages, TPS, and TTFT P90 in ms safely', () => {
    expect(formatDashboardPercent(null, 'en-US')).toBe('--')
    expect(formatDashboardPercent(68.42, 'en-US')).toBe('68.42%')
    expect(formatDashboardTps(null)).toBe('--')
    expect(formatDashboardTps(62.5)).toBe('62.5 t/s')
    expect(formatDashboardTps(1450)).toBe('1.4K t/s')
    expect(formatDashboardTtftMs(null, 'en-US')).toBe('--')
    expect(formatDashboardTtftMs(420, 'en-US')).toBe('420 ms')
    expect(formatDashboardTtftMs(2903, 'en-US')).toBe('2,903 ms')
  })
})

describe('LogStatCards', () => {
  beforeEach(() => {
    useAuthStore.getState().auth.setUser({
      id: 1,
      username: 'root',
      display_name: 'Root',
      role: 100,
      status: 1,
      quota: 0,
      used_quota: 0,
      request_count: 0,
      group: 'default',
    } as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    useAuthStore.getState().auth.reset()
    cleanup()
  })

  it('renders tokens in M, unified cache hit rate, average TPS, TTFT P90, and expandable per-group breakdown', async () => {
    const groups = [
      makeGroupMetric('claude-pro', 12_000_000, 81.25, 92.4, 412),
      makeGroupMetric('gpt-vip', 345_678, 42.1, 61.5, 890),
      makeGroupMetric('gemini-edge', 200_000, null, 45.2, 650),
      makeGroupMetric('deepseek', 150_000, 15.0, 38.0, 1250),
      makeGroupMetric('qwen', 120_000, 22.5, 41.1, null),
      makeGroupMetric('default', 90_000, 10.0, 30.0, 310),
      makeGroupMetric('glm-backup', 50_000, 5.5, 25.0, 740),
    ]

    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/api/data') {
        return {
          data: {
            success: true,
            data: [
              {
                created_at: 1_765_000_000,
                model_name: 'claude-3-7-sonnet',
                count: 50,
                quota: 500_000,
                token_used: 12_345_678,
                cache_read_tokens: 1_000_000,
                cache_creation_tokens: 0,
              },
            ],
          },
        }
      }
      if (url === '/api/data/group-metrics') {
        return {
          data: {
            success: true,
            data: {
              overall_cache_hit_rate: 76.42,
              overall_tps: 74.8,
              overall_ttft_p90_ms: 890,
              groups,
            },
          },
        }
      }
      return { data: { success: true, data: {} } }
    })

    render(<LogStatCards />)

    expect(await screen.findByText('12.35M')).toBeInTheDocument()
    expect(screen.getByText('76.42%')).toBeInTheDocument()
    expect(screen.getByText('74.8 t/s')).toBeInTheDocument()
    expect(screen.getByText('First-token latency [P90]')).toBeInTheDocument()
    expect(screen.getAllByText('890 ms').length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getByText('Group cache rate, TPS & TTFT [P90]')
    ).toBeInTheDocument()

    // Separate Cache Read / Cache Write and Average TPM cards should no longer appear.
    expect(screen.queryByText('Cache Read')).not.toBeInTheDocument()
    expect(screen.queryByText('Cache Write')).not.toBeInTheDocument()
    expect(screen.queryByText('Average TPM')).not.toBeInTheDocument()

    // Top 6 groups are visible initially; 7th group appears after expanding.
    expect(screen.getByText('claude-pro')).toBeInTheDocument()
    expect(screen.getByText('81.25%')).toBeInTheDocument()
    expect(screen.getByText('92.4 t/s')).toBeInTheDocument()
    expect(screen.queryByText('glm-backup')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Show all \(7\)/i }))
    await waitFor(() => {
      expect(screen.getByText('glm-backup')).toBeInTheDocument()
    })
  })

  it('refetches dashboard data when refreshKey increments', async () => {
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/api/data') {
        return {
          data: {
            success: true,
            data: [],
          },
        }
      }
      if (url === '/api/data/group-metrics') {
        return {
          data: {
            success: true,
            data: {
              overall_cache_hit_rate: null,
              overall_tps: null,
              overall_ttft_p90_ms: null,
              groups: [],
            },
          },
        }
      }
      return { data: { success: true, data: {} } }
    })

    const { rerender } = render(<LogStatCards refreshKey={0} />)
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(2)
    })

    rerender(<LogStatCards refreshKey={1} />)
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(4)
    })
  })
})
