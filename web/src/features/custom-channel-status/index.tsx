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
import { useQuery } from '@tanstack/react-query'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { PublicLayout, SectionPageLayout } from '@/components/layout'
import { AuthenticatedLayout } from '@/components/layout/components/authenticated-layout'
import { Skeleton } from '@/components/ui/skeleton'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/auth-store'

import { fetchChannelStatus } from './api'
import { ChannelStatusCard } from './components/channel-status-card'
import {
  GroupDetailDialog,
  GroupModelsDialog,
} from './components/channel-status-dialogs'
import {
  ChannelStatusToolbar,
  type PollIntervalOption,
} from './components/channel-status-toolbar'
import { sortGroupCards } from './lib/format'
import type {
  ChannelStatusGroupItem,
  ChannelStatusSortDirection,
  ChannelStatusSortField,
} from './types'

const POLL_STORAGE_KEY = 'newapi:channel-status:poll-interval'

function readStoredPollInterval(): PollIntervalOption {
  try {
    const val = window.localStorage.getItem(POLL_STORAGE_KEY)
    if (val === '30' || val === '60' || val === '120' || val === 'off') {
      return val
    }
  } catch {
    // ignore storage errors
  }
  return '60'
}

function ChannelStatusSkeletonGrid() {
  return (
    <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
      {['s1', 's2', 's3', 's4', 's5', 's6'].map((key) => (
        <div
          key={key}
          className='bg-card ring-foreground/10 flex flex-col gap-4 rounded-2xl p-4 ring-1'
        >
          <div className='flex items-start gap-3'>
            <Skeleton className='size-11 rounded-full' />
            <div className='flex-1 space-y-2'>
              <Skeleton className='h-5 w-36' />
              <Skeleton className='h-4 w-44' />
            </div>
          </div>
          <div className='grid grid-cols-3 gap-2'>
            <Skeleton className='h-16 rounded-xl' />
            <Skeleton className='h-16 rounded-xl' />
            <Skeleton className='h-16 rounded-xl' />
          </div>
          <Skeleton className='h-12 rounded-lg' />
        </div>
      ))}
    </div>
  )
}

export function ChannelStatusPage() {
  const { t } = useTranslation()
  const isAuthenticated = useAuthStore((s) => !!s.auth.user)

  const [selectedPlatform, setSelectedPlatform] = useState('all')
  const [sortBy, setSortBy] = useState<ChannelStatusSortField>('cache_hit_rate')
  const [sortDir, setSortDir] = useState<ChannelStatusSortDirection>('desc')
  const [pollInterval, setPollInterval] = useState<PollIntervalOption>(
    readStoredPollInterval
  )
  const [refreshResetKey, setRefreshResetKey] = useState(0)
  const [countdownSeconds, setCountdownSeconds] = useState(() =>
    pollInterval === 'off' ? 0 : Number(pollInterval)
  )
  const [detailGroup, setDetailGroup] = useState<ChannelStatusGroupItem | null>(
    null
  )
  const [modelsGroup, setModelsGroup] = useState<ChannelStatusGroupItem | null>(
    null
  )

  const statusQuery = useQuery({
    queryKey: ['group-health'],
    queryFn: fetchChannelStatus,
  })

  const snapshot = statusQuery.data

  const { refetch } = statusQuery

  const handlePollIntervalChange = useCallback((next: PollIntervalOption) => {
    setPollInterval(next)
    setCountdownSeconds(next === 'off' ? 0 : Number(next))
    try {
      window.localStorage.setItem(POLL_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const handleManualRefresh = useCallback(() => {
    void refetch()
    if (pollInterval !== 'off') {
      setCountdownSeconds(Number(pollInterval))
      setRefreshResetKey((n) => n + 1)
    }
  }, [pollInterval, refetch])

  useEffect(() => {
    if (pollInterval === 'off') return
    const total = Number(pollInterval)
    let remaining = total
    const timer = window.setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        remaining = total
        void refetch()
      }
      setCountdownSeconds(remaining)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [pollInterval, refetch, refreshResetKey])

  const effectiveSortBy =
    snapshot && !snapshot.cache_hit_rate_enabled && sortBy === 'cache_hit_rate'
      ? 'success_rate'
      : sortBy

  const filteredAndSortedGroups = useMemo(() => {
    const raw = snapshot?.groups ?? []
    const byPlatform =
      selectedPlatform === 'all'
        ? raw
        : raw.filter((g) => g.platform === selectedPlatform)
    return sortGroupCards(byPlatform, effectiveSortBy, sortDir)
  }, [snapshot?.groups, selectedPlatform, effectiveSortBy, sortDir])

  let gridContent: ReactNode
  if (statusQuery.isLoading) {
    gridContent = <ChannelStatusSkeletonGrid />
  } else if (statusQuery.isError && !snapshot) {
    gridContent = (
      <ErrorState
        title={t('Failed to load channel status')}
        onRetry={() => void statusQuery.refetch()}
      />
    )
  } else if (filteredAndSortedGroups.length === 0) {
    gridContent = (
      <EmptyState
        title={t('No groups available')}
        description={t('No monitored channel groups match this filter.')}
        className='py-12'
      />
    )
  } else {
    gridContent = (
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
        {filteredAndSortedGroups.map((item) => (
          <ChannelStatusCard
            key={item.group}
            item={item}
            cacheHitRateEnabled={snapshot?.cache_hit_rate_enabled ?? true}
            cacheHitRateMinutes={snapshot?.cache_hit_rate_minutes ?? 60}
            onOpenDetail={setDetailGroup}
            onOpenModels={setModelsGroup}
          />
        ))}
      </div>
    )
  }

  const body = (
    <TooltipProvider>
      <div className='flex flex-col gap-4'>
        <ChannelStatusToolbar
          overallStatus={snapshot?.overall_status ?? 'unknown'}
          totalGroups={snapshot?.groups.length ?? 0}
          platforms={snapshot?.platforms ?? []}
          selectedPlatform={selectedPlatform}
          onSelectPlatform={setSelectedPlatform}
          sortBy={effectiveSortBy}
          sortDir={sortDir}
          onSortChange={(nextField, nextDir) => {
            setSortBy(nextField)
            setSortDir(nextDir)
          }}
          pollInterval={pollInterval}
          onPollIntervalChange={handlePollIntervalChange}
          countdownSeconds={countdownSeconds}
          isRefreshing={statusQuery.isFetching}
          onRefresh={handleManualRefresh}
          cacheHitRateEnabled={snapshot?.cache_hit_rate_enabled ?? true}
        />

        {gridContent}
      </div>

      <GroupModelsDialog
        group={modelsGroup}
        open={Boolean(modelsGroup)}
        onOpenChange={(open) => {
          if (!open) setModelsGroup(null)
        }}
      />

      <GroupDetailDialog
        group={detailGroup}
        open={Boolean(detailGroup)}
        onOpenChange={(open) => {
          if (!open) setDetailGroup(null)
        }}
        cacheHitRateEnabled={snapshot?.cache_hit_rate_enabled ?? true}
        cacheHitRateMinutes={snapshot?.cache_hit_rate_minutes ?? 60}
        onOpenModels={setModelsGroup}
      />
    </TooltipProvider>
  )

  if (isAuthenticated) {
    return (
      <AuthenticatedLayout>
        <SectionPageLayout fixedContent>
          <SectionPageLayout.Title>
            {t('Channel Status')}
          </SectionPageLayout.Title>
          <SectionPageLayout.Content>{body}</SectionPageLayout.Content>
        </SectionPageLayout>
      </AuthenticatedLayout>
    )
  }

  return (
    <PublicLayout>
      <div className='mx-auto w-full max-w-[1440px] px-3 pt-16 pb-10 sm:px-6 sm:pt-20 sm:pb-12'>
        <div className='mb-4'>
          <h1 className='text-xl font-bold tracking-tight sm:text-2xl'>
            {t('Channel Status')}
          </h1>
        </div>
        {body}
      </div>
    </PublicLayout>
  )
}
