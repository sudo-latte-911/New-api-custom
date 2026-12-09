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
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { dotColorMap, StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import { getOverallStatusMeta } from '../lib/format'
import type {
  ChannelStatusPlatformSummary,
  ChannelStatusSortDirection,
  ChannelStatusSortField,
  OverallHealthStatus,
} from '../types'

export type PollIntervalOption = '30' | '60' | '120' | 'off'

interface ChannelStatusToolbarProps {
  overallStatus: OverallHealthStatus
  totalGroups: number
  platforms: ChannelStatusPlatformSummary[]
  selectedPlatform: string
  onSelectPlatform: (platform: string) => void
  sortBy: ChannelStatusSortField
  sortDir: ChannelStatusSortDirection
  onSortChange: (
    field: ChannelStatusSortField,
    dir: ChannelStatusSortDirection
  ) => void
  pollInterval: PollIntervalOption
  onPollIntervalChange: (val: PollIntervalOption) => void
  countdownSeconds: number
  isRefreshing: boolean
  onRefresh: () => void
  cacheHitRateEnabled: boolean
}

const SORT_FIELDS: Array<{
  id: ChannelStatusSortField
  labelKey: string
  defaultDir: ChannelStatusSortDirection
  ascLabelKey: string
  descLabelKey: string
}> = [
  {
    id: 'ratio',
    labelKey: 'Ratio',
    defaultDir: 'asc',
    ascLabelKey: 'Low to high',
    descLabelKey: 'High to low',
  },
  {
    id: 'success_rate',
    labelKey: 'Success rate',
    defaultDir: 'desc',
    ascLabelKey: 'Low to high',
    descLabelKey: 'High to low',
  },
  {
    id: 'cache_hit_rate',
    labelKey: 'Cache hit rate',
    defaultDir: 'desc',
    ascLabelKey: 'Low to high',
    descLabelKey: 'High to low',
  },
  {
    id: 'avg_latency',
    labelKey: 'Avg latency',
    defaultDir: 'asc',
    ascLabelKey: 'Low to high',
    descLabelKey: 'High to low',
  },
  {
    id: 'status',
    labelKey: 'Status',
    defaultDir: 'asc',
    ascLabelKey: 'Healthy first',
    descLabelKey: 'Unhealthy first',
  },
]

export function ChannelStatusToolbar({
  overallStatus,
  totalGroups,
  platforms,
  selectedPlatform,
  onSelectPlatform,
  sortBy,
  sortDir,
  onSortChange,
  pollInterval,
  onPollIntervalChange,
  countdownSeconds,
  isRefreshing,
  onRefresh,
  cacheHitRateEnabled,
}: ChannelStatusToolbarProps) {
  const { t } = useTranslation()
  const overallMeta = getOverallStatusMeta(overallStatus)
  const visibleSortFields = cacheHitRateEnabled
    ? SORT_FIELDS
    : SORT_FIELDS.filter((f) => f.id !== 'cache_hit_rate')
  const currentSortMeta =
    SORT_FIELDS.find((f) => f.id === sortBy) ?? SORT_FIELDS[0]
  const pollIntervalLabel =
    pollInterval === 'off' ? t('Off') : `${pollInterval}s`

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex flex-col gap-1'>
          <p className='text-muted-foreground text-sm'>
            {t(
              'Only shows service health overview; does not disclose site request counts, per-request logs, or internal channel details.'
            )}
          </p>
        </div>

        <div className='flex items-center gap-2'>
          <span className='inline-flex items-center gap-1.5'>
            <span
              className={cn(
                'inline-block size-2 shrink-0 rounded-full',
                dotColorMap[overallMeta.variant]
              )}
              aria-hidden='true'
            />
            <StatusBadge
              label={t(overallMeta.labelKey)}
              variant={overallMeta.variant}
              type='text'
              copyable={false}
            />
          </span>
          <Button
            type='button'
            variant='outline'
            size='icon'
            className='size-7 rounded-md'
            aria-label={t('Refresh')}
            disabled={isRefreshing}
            onClick={onRefresh}
          >
            <RefreshCw
              aria-hidden='true'
              className={cn('size-4', isRefreshing && 'animate-spin')}
            />
          </Button>
          <Select
            value={pollInterval}
            onValueChange={(val) => {
              if (val) onPollIntervalChange(val as PollIntervalOption)
            }}
          >
            <SelectTrigger
              aria-label={t('Auto-refresh interval')}
              className='h-8 w-20'
            >
              <SelectValue>{pollIntervalLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='30'>30s</SelectItem>
              <SelectItem value='60'>60s</SelectItem>
              <SelectItem value='120'>120s</SelectItem>
              <SelectItem value='off'>{t('Off')}</SelectItem>
            </SelectContent>
          </Select>
          {pollInterval !== 'off' && (
            <span className='text-muted-foreground w-8 text-right text-xs tabular-nums'>
              {countdownSeconds}s
            </span>
          )}
        </div>
      </div>

      <ToggleGroup
        value={[selectedPlatform]}
        onValueChange={(values) => {
          const next = values.find((v) => v !== selectedPlatform)
          if (next) onSelectPlatform(next)
        }}
        variant='outline'
        size='sm'
        spacing={2}
        className='flex-wrap'
        aria-label={t('Filter by platform')}
      >
        <ToggleGroupItem value='all'>
          <span>{t('All platforms')}</span>
          <span className='text-muted-foreground tabular-nums'>
            {totalGroups}
          </span>
        </ToggleGroupItem>
        {platforms.map((platform) => (
          <ToggleGroupItem key={platform.id} value={platform.id}>
            <span className='inline-flex shrink-0'>
              {getLobeIcon(platform.icon_key, 14)}
            </span>
            <span>{platform.label}</span>
            <span className='text-muted-foreground tabular-nums'>
              {platform.count}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className='flex flex-wrap items-center gap-2'>
        <Select
          value={sortBy}
          onValueChange={(val) => {
            if (!val) return
            const nextField = val as ChannelStatusSortField
            const meta = SORT_FIELDS.find((f) => f.id === nextField)
            onSortChange(nextField, meta?.defaultDir ?? 'asc')
          }}
        >
          <SelectTrigger aria-label={t('Sort by')} className='h-8 w-36'>
            <SelectValue>{t(currentSortMeta.labelKey)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {visibleSortFields.map((field) => (
              <SelectItem key={field.id} value={field.id}>
                {t(field.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={sortDir}
          onValueChange={(val) => {
            if (val === 'asc' || val === 'desc') {
              onSortChange(sortBy, val)
            }
          }}
        >
          <SelectTrigger aria-label={t('Sort order')} className='h-8 w-32'>
            <SelectValue>
              {t(
                sortDir === 'asc'
                  ? currentSortMeta.ascLabelKey
                  : currentSortMeta.descLabelKey
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='asc'>
              {t(currentSortMeta.ascLabelKey)}
            </SelectItem>
            <SelectItem value='desc'>
              {t(currentSortMeta.descLabelKey)}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
