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
import { Link } from '@tanstack/react-router'
import { Activity, Clock, Database, KeyRound, List } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { dotColorMap, StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import {
  formatLatencyMs,
  formatRatePercent,
  formatRatioMultiplier,
  formatTimestamp,
  getGroupStatusMeta,
} from '../lib/format'
import type { ChannelStatusGroupItem } from '../types'
import { StatusTimelineBar } from './status-timeline-bar'

interface ChannelStatusCardProps {
  item: ChannelStatusGroupItem
  cacheHitRateEnabled: boolean
  cacheHitRateMinutes: number
  onOpenDetail: (item: ChannelStatusGroupItem) => void
  onOpenModels: (item: ChannelStatusGroupItem) => void
}

export function ChannelStatusCard({
  item,
  cacheHitRateEnabled,
  cacheHitRateMinutes,
  onOpenDetail,
  onOpenModels,
}: ChannelStatusCardProps) {
  const { t, i18n } = useTranslation()
  const statusMeta = getGroupStatusMeta(item.status)

  let successTextClass = ''
  if (item.success_rate !== null && item.success_rate !== undefined) {
    if (item.success_rate >= 95) {
      successTextClass = 'text-success'
    } else if (item.success_rate >= 50) {
      successTextClass = 'text-warning'
    } else {
      successTextClass = 'text-destructive'
    }
  }

  return (
    <div className='bg-card text-card-foreground ring-foreground/10 has-[>button:hover]:ring-foreground/20 has-[>button:focus-visible]:ring-ring relative flex min-w-0 flex-col gap-4 rounded-2xl p-4 ring-1 transition-shadow has-[>button:focus-visible]:ring-2 has-[>button:hover]:shadow-sm'>
      <button
        type='button'
        aria-label={t('View details for {{name}}', { name: item.group })}
        className='absolute inset-0 rounded-2xl outline-none'
        onClick={() => onOpenDetail(item)}
      />

      <div className='pointer-events-none flex min-w-0 items-start gap-3'>
        <span className='bg-muted/60 flex size-11 shrink-0 items-center justify-center rounded-full'>
          <span className='inline-flex shrink-0'>
            {getLobeIcon(item.icon_key, 24)}
          </span>
        </span>

        <div className='flex min-w-0 flex-1 flex-col gap-1.5'>
          <div className='flex min-w-0 items-start justify-between gap-2'>
            <span className='truncate text-base font-semibold'>
              {item.group}
            </span>
            <span className='inline-flex shrink-0 items-center gap-1.5'>
              <span
                className={cn(
                  'inline-block size-1.5 shrink-0 rounded-full',
                  dotColorMap[statusMeta.variant]
                )}
                aria-hidden='true'
              />
              <StatusBadge
                label={t(statusMeta.labelKey)}
                variant={statusMeta.variant}
                type='text'
                copyable={false}
                className='shrink-0'
              />
            </span>
          </div>

          <div className='flex min-w-0 flex-wrap items-center gap-1.5'>
            <Badge variant='secondary' className='shrink-0'>
              {item.platform_label}
            </Badge>
            <Badge variant='warning' className='shrink-0 tabular-nums'>
              {t('Ratio')} x{formatRatioMultiplier(item.ratio)}
            </Badge>
            {item.model && (
              <Badge
                variant='outline'
                className='max-w-full min-w-0 truncate font-mono'
              >
                {item.model}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div
        className={cn(
          'pointer-events-none grid gap-2',
          cacheHitRateEnabled ? 'grid-cols-3' : 'grid-cols-2'
        )}
      >
        <div className='bg-muted/30 flex min-w-0 flex-col gap-1 rounded-xl border px-3 py-2.5'>
          <span className='text-muted-foreground flex min-w-0 flex-col text-xs'>
            <span className='flex items-center gap-1.5'>
              <Clock aria-hidden='true' className='size-3.5 shrink-0' />
              <span className='truncate'>{t('Avg latency')}</span>
            </span>
            <span className='truncate text-[11px] opacity-80'>
              {t('Last 24h')}
            </span>
          </span>
          <span className='truncate text-lg font-semibold tabular-nums'>
            {formatLatencyMs(item.avg_latency_ms)}
          </span>
        </div>

        <div className='bg-muted/30 flex min-w-0 flex-col gap-1 rounded-xl border px-3 py-2.5'>
          <span className='text-muted-foreground flex min-w-0 flex-col text-xs'>
            <span className='flex items-center gap-1.5'>
              <Activity aria-hidden='true' className='size-3.5 shrink-0' />
              <span className='truncate'>{t('Success rate')}</span>
            </span>
            <span className='truncate text-[11px] opacity-80'>
              {t('Last 24h')}
            </span>
          </span>
          <span
            className={cn(
              'truncate text-lg font-semibold tabular-nums',
              successTextClass
            )}
          >
            {formatRatePercent(item.success_rate, i18n.language)}
          </span>
        </div>

        {cacheHitRateEnabled && (
          <div className='bg-muted/30 flex min-w-0 flex-col gap-1 rounded-xl border px-3 py-2.5'>
            <span className='text-muted-foreground flex min-w-0 flex-col text-xs'>
              <span className='flex items-center gap-1.5'>
                <Database aria-hidden='true' className='size-3.5 shrink-0' />
                <span className='truncate'>{t('Cache hit rate')}</span>
              </span>
              <span className='truncate text-[11px] opacity-80'>
                {t('Last {{minutes}} min', { minutes: cacheHitRateMinutes })}
              </span>
            </span>
            <span className='truncate text-lg font-semibold tabular-nums'>
              {formatRatePercent(item.cache_hit_rate, i18n.language)}
            </span>
          </div>
        )}
      </div>

      <div className='flex flex-col gap-2 border-t pt-3'>
        <div className='pointer-events-none flex flex-wrap items-start justify-between gap-2'>
          <div className='text-muted-foreground flex flex-col text-xs'>
            <span>{t('Last 24h')}</span>
            <span className='tabular-nums'>
              {formatTimestamp(item.last_checked_at, i18n.language)}
            </span>
          </div>

          <div className='pointer-events-auto relative ml-auto flex max-w-full min-w-0 flex-wrap justify-end gap-2'>
            <Button
              type='button'
              variant='outline'
              size='xs'
              className='h-7 rounded-full px-2.5 text-[0.8rem]'
              onClick={() => onOpenModels(item)}
            >
              <List aria-hidden='true' className='size-3.5' />
              {t('View models')}
            </Button>
            <Button
              variant='outline'
              size='xs'
              className='h-7 rounded-full px-2.5 text-[0.8rem]'
              render={<Link to='/keys' search={{ create: item.group }} />}
            >
              <KeyRound aria-hidden='true' className='size-3.5' />
              {t('Create API key')}
            </Button>
          </div>
        </div>

        <StatusTimelineBar
          hourly={item.hourly}
          showCacheHitRate={cacheHitRateEnabled}
        />
      </div>
    </div>
  )
}
