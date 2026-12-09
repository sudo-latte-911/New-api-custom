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
import { KeyRound, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { EmptyState } from '@/components/empty-state'
import { dotColorMap, StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import {
  formatHourSlotRange,
  formatLatencyMs,
  formatRatePercent,
  formatRatioMultiplier,
  formatTimestamp,
  getGroupStatusMeta,
} from '../lib/format'
import type { ChannelStatusGroupItem } from '../types'
import { StatusTimelineBar } from './status-timeline-bar'

interface GroupModelsDialogProps {
  group: ChannelStatusGroupItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function GroupModelsDialog({
  group,
  open,
  onOpenChange,
}: GroupModelsDialogProps) {
  const { t } = useTranslation()
  const [searchText, setSearchText] = useState('')

  const normalizedQuery = searchText.trim().toLowerCase()
  const models = group?.models ?? []
  const filteredModels = normalizedQuery
    ? models.filter((m) => m.toLowerCase().includes(normalizedQuery))
    : models

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setSearchText('')
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            {group && (
              <span className='inline-flex shrink-0'>
                {getLobeIcon(group.icon_key, 18)}
              </span>
            )}
            <span>
              {t('Models in {{group}}', { group: group?.group ?? '' })}
            </span>
          </DialogTitle>
          <DialogDescription>
            {t('{{count}} models available in this group.', {
              count: models.length,
            })}
          </DialogDescription>
        </DialogHeader>

        <div className='relative'>
          <Search
            aria-hidden='true'
            className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2'
          />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t('Search model name...')}
            className='pl-8'
          />
        </div>

        <div className='max-h-80 space-y-1.5 overflow-y-auto pr-1'>
          {filteredModels.length === 0 ? (
            <EmptyState title={t('No matching models')} className='py-6' />
          ) : (
            filteredModels.map((modelName) => (
              <div
                key={modelName}
                className='bg-muted/35 flex items-center justify-between gap-2 rounded-lg border px-3 py-2'
              >
                <span className='min-w-0 truncate font-mono text-xs'>
                  {modelName}
                </span>
                <CopyButton
                  value={modelName}
                  size='icon'
                  className='size-7'
                  tooltip={t('Copy model name')}
                />
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface GroupDetailDialogProps {
  group: ChannelStatusGroupItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  cacheHitRateEnabled: boolean
  cacheHitRateMinutes: number
  onOpenModels: (group: ChannelStatusGroupItem) => void
}

export function GroupDetailDialog({
  group,
  open,
  onOpenChange,
  cacheHitRateEnabled,
  cacheHitRateMinutes,
  onOpenModels,
}: GroupDetailDialogProps) {
  const { t, i18n } = useTranslation()

  if (!group) {
    return null
  }

  const statusMeta = getGroupStatusMeta(group.status)
  const reversedHourly = [...group.hourly].reverse()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <div className='flex items-start gap-3 pr-6'>
            <span className='bg-muted/60 flex size-10 shrink-0 items-center justify-center rounded-full'>
              {getLobeIcon(group.icon_key, 22)}
            </span>
            <div className='min-w-0 flex-1'>
              <DialogTitle className='flex flex-wrap items-center gap-2'>
                <span className='truncate'>{group.group}</span>
                <span className='inline-flex items-center gap-1.5'>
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
                  />
                </span>
              </DialogTitle>
              <DialogDescription className='mt-1 flex flex-wrap items-center gap-1.5'>
                <Badge variant='secondary'>{group.platform_label}</Badge>
                <Badge variant='warning' className='tabular-nums'>
                  {t('Ratio')} x{formatRatioMultiplier(group.ratio)}
                </Badge>
                <span className='text-muted-foreground text-xs tabular-nums'>
                  {t('Last updated')}:{' '}
                  {formatTimestamp(group.last_checked_at, i18n.language)}
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          className={cn(
            'grid gap-2.5',
            cacheHitRateEnabled ? 'grid-cols-3' : 'grid-cols-2'
          )}
        >
          <div className='bg-muted/30 rounded-xl border px-3 py-2.5'>
            <div className='text-muted-foreground text-xs'>
              {t('Avg latency')} ({t('Last 24h')})
            </div>
            <div className='mt-1 text-lg font-semibold tabular-nums'>
              {formatLatencyMs(group.avg_latency_ms)}
            </div>
          </div>
          <div className='bg-muted/30 rounded-xl border px-3 py-2.5'>
            <div className='text-muted-foreground text-xs'>
              {t('Success rate')} ({t('Last 24h')})
            </div>
            <div className='mt-1 text-lg font-semibold tabular-nums'>
              {formatRatePercent(group.success_rate, i18n.language)}
            </div>
          </div>
          {cacheHitRateEnabled && (
            <div className='bg-muted/30 rounded-xl border px-3 py-2.5'>
              <div className='text-muted-foreground text-xs'>
                {t('Cache hit rate')} (
                {t('Last {{minutes}} min', { minutes: cacheHitRateMinutes })})
              </div>
              <div className='mt-1 text-lg font-semibold tabular-nums'>
                {formatRatePercent(group.cache_hit_rate, i18n.language)}
              </div>
            </div>
          )}
        </div>

        <StatusTimelineBar
          hourly={group.hourly}
          showCacheHitRate={cacheHitRateEnabled}
        />

        <div className='max-h-60 overflow-y-auto rounded-lg border'>
          <table className='w-full text-left text-xs'>
            <thead className='bg-muted/50 text-muted-foreground sticky top-0'>
              <tr>
                <th className='px-3 py-2 font-medium'>{t('Time window')}</th>
                <th className='px-3 py-2 font-medium'>{t('Status')}</th>
                <th className='px-3 py-2 text-right font-medium'>
                  {t('Success rate')}
                </th>
                <th className='px-3 py-2 text-right font-medium'>
                  {t('Avg latency')}
                </th>
                {cacheHitRateEnabled && (
                  <th className='px-3 py-2 text-right font-medium'>
                    {t('Cache hit rate')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className='divide-y'>
              {reversedHourly.map((slot) => {
                const slotMeta = getGroupStatusMeta(slot.status)
                return (
                  <tr key={slot.bucket_ts} className='hover:bg-muted/25'>
                    <td className='px-3 py-2 tabular-nums'>
                      {formatHourSlotRange(slot.bucket_ts, i18n.language)}
                    </td>
                    <td className='px-3 py-2'>
                      <span className='inline-flex items-center gap-1.5'>
                        <span
                          className={cn(
                            'inline-block size-1.5 shrink-0 rounded-full',
                            dotColorMap[slotMeta.variant]
                          )}
                          aria-hidden='true'
                        />
                        <StatusBadge
                          label={t(slotMeta.labelKey)}
                          variant={slotMeta.variant}
                          type='text'
                          copyable={false}
                        />
                      </span>
                    </td>
                    <td className='px-3 py-2 text-right tabular-nums'>
                      {formatRatePercent(slot.success_rate, i18n.language)}
                    </td>
                    <td className='px-3 py-2 text-right tabular-nums'>
                      {formatLatencyMs(slot.avg_latency_ms)}
                    </td>
                    {cacheHitRateEnabled && (
                      <td className='px-3 py-2 text-right tabular-nums'>
                        {formatRatePercent(slot.cache_hit_rate, i18n.language)}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className='flex flex-wrap items-center justify-end gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => {
              onOpenChange(false)
              onOpenModels(group)
            }}
          >
            {t('View models')} ({group.model_count})
          </Button>
          <Button
            size='sm'
            render={<Link to='/keys' search={{ create: group.group }} />}
          >
            <KeyRound aria-hidden='true' className='size-4' />
            {t('Create API key')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
