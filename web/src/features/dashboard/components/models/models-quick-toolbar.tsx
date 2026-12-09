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

import { Button } from '@/components/ui/button'
import { TIME_RANGE_PRESETS } from '@/features/dashboard/constants'
import { detectQuickRangeDays } from '@/features/dashboard/lib'
import type { DashboardFilters } from '@/features/dashboard/types'
import { cn } from '@/lib/utils'

interface ModelsQuickToolbarProps {
  currentFilters: DashboardFilters
  loading: boolean
  onSelectRange: (days: number) => void
  onRefresh: () => void
}

export function ModelsQuickToolbar(props: ModelsQuickToolbarProps) {
  const { t } = useTranslation()
  const activeDays = detectQuickRangeDays(props.currentFilters)

  return (
    <>
      <div
        role='group'
        aria-label={t('Quick Range')}
        className='bg-muted/50 inline-flex items-center rounded-md border p-0.5'
      >
        {TIME_RANGE_PRESETS.map((preset) => {
          const isActive = activeDays === preset.days
          return (
            <button
              key={preset.days}
              type='button'
              aria-pressed={isActive}
              onClick={() => props.onSelectRange(preset.days)}
              className={cn(
                'rounded-sm px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors',
                isActive
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(preset.label)}
            </button>
          )
        })}
      </div>
      <Button
        type='button'
        variant='outline'
        size='sm'
        onClick={props.onRefresh}
        disabled={props.loading}
        aria-label={t('Refresh')}
      >
        <RefreshCw
          className={cn('size-3.5', props.loading && 'animate-spin')}
          aria-hidden='true'
        />
        <span className='hidden sm:inline'>{t('Refresh')}</span>
      </Button>
    </>
  )
}
