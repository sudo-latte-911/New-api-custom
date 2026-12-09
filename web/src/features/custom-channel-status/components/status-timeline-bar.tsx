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
import { useTranslation } from 'react-i18next'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

import {
  formatHourSlotRange,
  formatLatencyMs,
  formatRatePercent,
  getGroupStatusMeta,
} from '../lib/format'
import type { ChannelStatusHourlySlot } from '../types'

interface StatusTimelineBarProps {
  hourly: ChannelStatusHourlySlot[]
  showCacheHitRate: boolean
}

export function StatusTimelineBar({
  hourly,
  showCacheHitRate,
}: StatusTimelineBarProps) {
  const { t, i18n } = useTranslation()

  return (
    <div className='relative flex flex-col gap-1'>
      <div className='flex h-6 items-stretch gap-[3px]'>
        {hourly.map((slot) => {
          const meta = getGroupStatusMeta(slot.status)
          return (
            <Tooltip key={slot.bucket_ts}>
              <TooltipTrigger
                render={
                  <div
                    className={cn(
                      'min-w-0 flex-1 rounded-full transition-opacity hover:opacity-75',
                      meta.barClass
                    )}
                    aria-label={`${formatHourSlotRange(slot.bucket_ts, i18n.language)} ${t(meta.labelKey)}`}
                  />
                }
              />
              <TooltipContent className='flex-col items-start gap-1 py-2'>
                <div className='font-medium tabular-nums'>
                  {formatHourSlotRange(slot.bucket_ts, i18n.language)}
                </div>
                <div className='flex items-center gap-2'>
                  <span className='opacity-75'>{t('Status')}:</span>
                  <span>{t(meta.labelKey)}</span>
                </div>
                <div className='flex items-center gap-2 tabular-nums'>
                  <span className='opacity-75'>{t('Success rate')}:</span>
                  <span>
                    {formatRatePercent(slot.success_rate, i18n.language)}
                  </span>
                </div>
                <div className='flex items-center gap-2 tabular-nums'>
                  <span className='opacity-75'>{t('Avg latency')}:</span>
                  <span>{formatLatencyMs(slot.avg_latency_ms)}</span>
                </div>
                {showCacheHitRate && (
                  <div className='flex items-center gap-2 tabular-nums'>
                    <span className='opacity-75'>{t('Cache hit rate')}:</span>
                    <span>
                      {formatRatePercent(slot.cache_hit_rate, i18n.language)}
                    </span>
                  </div>
                )}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      <div className='text-muted-foreground flex justify-between text-[11px]'>
        <span>{t('Past')}</span>
        <span>{t('Now')}</span>
      </div>
    </div>
  )
}
