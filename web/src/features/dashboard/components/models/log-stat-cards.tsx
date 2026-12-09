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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconBadge } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getDashboardGroupMetrics,
  getUserQuotaDates,
} from '@/features/dashboard/api'
import { useModelStatCardsConfig } from '@/features/dashboard/hooks/use-dashboard-config'
import {
  buildQueryParams,
  calculateDashboardStats,
  formatDashboardPercent,
  formatDashboardTps,
  formatDashboardTtftMs,
  formatTokensInMillions,
  getDefaultDays,
} from '@/features/dashboard/lib'
import type {
  DashboardFilters,
  DashboardGroupMetricsResult,
  QuotaDataItem,
} from '@/features/dashboard/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatCompactNumber, formatNumber, formatQuota } from '@/lib/format'
import { computeTimeRange } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

interface LogStatCardsProps {
  filters?: DashboardFilters
  refreshKey?: number
  onDataUpdate?: (data: QuotaDataItem[], loading: boolean) => void
}

const MAX_INLINE_STAT_CHARS = 7
const DEFAULT_VISIBLE_GROUPS = 6

function formatStatNumber(value: number, locale: Intl.LocalesArgument) {
  const fullValue = formatNumber(value, locale)
  const displayValue =
    fullValue.length > MAX_INLINE_STAT_CHARS
      ? formatCompactNumber(value, locale)
      : fullValue

  return {
    displayValue,
    fullValue,
  }
}

export function LogStatCards(props: LogStatCardsProps) {
  const { t, i18n } = useTranslation()
  const statCardsConfig = useModelStatCardsConfig()
  const user = useAuthStore((state) => state.auth.user)
  const isAdmin = !!(user?.role && user.role >= 10)
  const [stats, setStats] = useState<ReturnType<
    typeof calculateDashboardStats
  > | null>(null)
  const [groupMetrics, setGroupMetrics] =
    useState<DashboardGroupMetricsResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [showAllGroups, setShowAllGroups] = useState(false)

  const [timeRangeMinutes, setTimeRangeMinutes] = useState(0)

  const { filters, onDataUpdate, refreshKey = 0 } = props

  useEffect(() => {
    if (refreshKey < 0) return
    const abortController = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)

    setError(false)
    onDataUpdate?.([], true)

    const timeRange = computeTimeRange(
      getDefaultDays(filters?.time_granularity),
      filters?.start_timestamp,
      filters?.end_timestamp
    )
    const timeDiff = (timeRange.end_timestamp - timeRange.start_timestamp) / 60
    setTimeRangeMinutes(timeDiff)

    const queryParams = buildQueryParams(timeRange, filters)

    void Promise.allSettled([
      getUserQuotaDates(queryParams, isAdmin),
      getDashboardGroupMetrics(queryParams, isAdmin),
    ])
      .then(([quotaRes, groupRes]) => {
        if (abortController.signal.aborted) return

        if (quotaRes.status === 'fulfilled') {
          const data = quotaRes.value?.data || []
          setStats(calculateDashboardStats(data))
          onDataUpdate?.(data, false)
        } else {
          setStats(null)
          setError(true)
          onDataUpdate?.([], false)
        }

        if (groupRes.status === 'fulfilled' && groupRes.value?.success) {
          setGroupMetrics(groupRes.value.data ?? null)
        } else {
          setGroupMetrics(null)
        }
      })
      .finally(() => {
        if (!abortController.signal.aborted) {
          setLoading(false)
        }
      })

    return () => {
      abortController.abort()
    }
  }, [filters, isAdmin, onDataUpdate, refreshKey])

  const adaptedStats: Record<string, number | null> = {
    rpm: stats?.totalCount ?? 0,
    quota: stats?.totalQuota ?? 0,
    tpm: stats?.totalTokens ?? 0,
    cacheHitRate: groupMetrics?.overall_cache_hit_rate ?? null,
    avgTps: groupMetrics?.overall_tps ?? null,
    ttftP90: groupMetrics?.overall_ttft_p90_ms ?? null,
  }

  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)

  const items = statCardsConfig.map((config) => {
    const rawValue = config.getValue(adaptedStats, timeRangeMinutes)
    let formatted: { displayValue: string; fullValue: string }
    if (config.key === 'quota') {
      const q = formatQuota(rawValue ?? 0)
      formatted = { displayValue: q, fullValue: q }
    } else if (config.key === 'tokens') {
      const raw = rawValue ?? 0
      const inMillions = formatTokensInMillions(raw, locale)
      formatted = {
        displayValue: inMillions,
        fullValue: `${formatNumber(raw, locale)} (${inMillions})`,
      }
    } else if (config.key === 'cacheHitRate') {
      const pct = formatDashboardPercent(rawValue, locale)
      formatted = { displayValue: pct, fullValue: pct }
    } else if (config.key === 'avgTps') {
      const tpsDisplay = formatDashboardTps(rawValue)
      formatted = { displayValue: tpsDisplay, fullValue: tpsDisplay }
    } else if (config.key === 'ttftP90') {
      const ttftDisplay = formatDashboardTtftMs(rawValue, locale)
      formatted = { displayValue: ttftDisplay, fullValue: ttftDisplay }
    } else {
      formatted = formatStatNumber(rawValue ?? 0, locale)
    }

    return {
      key: config.key,
      title: config.title,
      value: formatted.displayValue,
      fullValue: formatted.fullValue,
      desc: config.description,
      icon: config.icon,
      iconTone: config.iconTone,
    }
  })

  const groups = groupMetrics?.groups ?? []
  const hasMoreGroups = groups.length > DEFAULT_VISIBLE_GROUPS
  const visibleGroups = showAllGroups
    ? groups
    : groups.slice(0, DEFAULT_VISIBLE_GROUPS)

  return (
    <div className='overflow-hidden rounded-lg border'>
      <div className='divide-border/60 grid min-w-0 grid-cols-2 divide-x sm:grid-cols-3 lg:grid-cols-7'>
        {items.map((it, idx) => {
          const Icon = it.icon
          let valueContent
          if (loading) {
            valueContent = (
              <div className='mt-1 flex flex-col gap-1 sm:mt-2 sm:gap-1.5'>
                <Skeleton className='h-5 w-16 sm:h-7 sm:w-20' />
                <Skeleton className='hidden h-3.5 w-28 md:block' />
              </div>
            )
          } else if (error) {
            valueContent = (
              <>
                <div className='text-muted-foreground mt-1 font-mono text-base leading-tight font-bold tracking-tight tabular-nums sm:mt-2 sm:text-2xl sm:leading-normal'>
                  --
                </div>
                <div className='text-muted-foreground/40 mt-1 hidden text-xs md:block'>
                  {it.desc}
                </div>
              </>
            )
          } else {
            valueContent = (
              <>
                <div
                  className='text-foreground mt-1 max-w-full truncate font-mono text-base leading-tight font-bold tracking-tight tabular-nums sm:mt-2 sm:text-2xl sm:leading-normal'
                  title={it.fullValue}
                >
                  {it.value}
                </div>
                <div className='text-muted-foreground/60 mt-1 hidden text-xs md:block'>
                  {it.desc}
                </div>
              </>
            )
          }

          return (
            <div
              key={it.key}
              role='group'
              aria-label={it.title}
              aria-busy={loading}
              className={cn(
                'min-w-0 px-2.5 py-1.5 sm:px-3 sm:py-4 xl:px-4',
                idx === items.length - 1 &&
                  items.length % 2 !== 0 &&
                  'col-span-2 sm:col-span-1'
              )}
            >
              <div className='flex min-w-0 items-center gap-1.5 sm:gap-2'>
                <IconBadge
                  tone={it.iconTone}
                  size='stat'
                  className='size-4 rounded-sm sm:size-7 sm:rounded-md [&>svg]:size-2.5 sm:[&>svg]:size-3.5'
                >
                  <Icon />
                </IconBadge>
                <div
                  className='text-muted-foreground truncate text-[11px] leading-4 font-medium tracking-wide uppercase sm:text-xs sm:tracking-wider'
                  title={it.title}
                >
                  {it.title}
                </div>
              </div>

              {valueContent}
            </div>
          )
        })}
      </div>

      {!loading && !error && groups.length > 0 && (
        <div className='bg-muted/15 border-t px-3 py-3 sm:px-4'>
          <div className='mb-2.5 flex flex-wrap items-center justify-between gap-2'>
            <div className='flex items-center gap-2'>
              <span className='text-xs font-semibold'>
                {t('Group cache rate, TPS & TTFT [P90]')}
              </span>
              <Badge variant='secondary' className='tabular-nums'>
                {groups.length}
              </Badge>
            </div>
            {hasMoreGroups && (
              <Button
                type='button'
                variant='ghost'
                size='xs'
                onClick={() => setShowAllGroups((prev) => !prev)}
              >
                {showAllGroups
                  ? t('Collapse')
                  : t('Show all ({{count}})', { count: groups.length })}
              </Button>
            )}
          </div>

          <div className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {visibleGroups.map((group) => (
              <div
                key={group.group}
                className='bg-card/80 flex min-w-0 flex-col gap-1.5 rounded-lg border px-3 py-2'
              >
                <div className='flex items-center justify-between gap-2'>
                  <span className='truncate text-xs font-semibold'>
                    {group.group}
                  </span>
                  <span className='text-muted-foreground shrink-0 font-mono text-[11px] tabular-nums'>
                    {formatTokensInMillions(group.token_used, locale)}
                  </span>
                </div>
                <div className='grid grid-cols-3 gap-2 text-xs'>
                  <div className='flex flex-col'>
                    <span className='text-muted-foreground text-[11px]'>
                      {t('Cache hit rate')}
                    </span>
                    <span className='font-mono font-semibold tabular-nums'>
                      {formatDashboardPercent(group.cache_hit_rate, locale)}
                    </span>
                  </div>
                  <div className='flex flex-col'>
                    <span className='text-muted-foreground text-[11px]'>
                      {t('TPS')}
                    </span>
                    <span className='font-mono font-semibold tabular-nums'>
                      {formatDashboardTps(group.tps)}
                    </span>
                  </div>
                  <div className='flex flex-col'>
                    <span className='text-muted-foreground text-[11px]'>
                      {t('TTFT [P90]')}
                    </span>
                    <span className='font-mono font-semibold tabular-nums'>
                      {formatDashboardTtftMs(group.ttft_p90_ms, locale)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
