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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { ChannelStatusPage } from '..'
import { sortGroupCards } from '../lib/format'
import type {
  ChannelStatusGroupItem,
  ChannelStatusHourlySlot,
  ChannelStatusSnapshot,
} from '../types'

function buildHourlySlots(
  baseBucket: number,
  status: ChannelStatusGroupItem['status'],
  latency: number | null,
  successRate: number | null,
  cacheHitRate: number | null
): ChannelStatusHourlySlot[] {
  const slots: ChannelStatusHourlySlot[] = []
  for (let i = 0; i < 24; i += 1) {
    slots.push({
      bucket_ts: baseBucket - (23 - i) * 3600,
      status: i === 23 ? status : 'healthy',
      avg_latency_ms: latency,
      success_rate: successRate,
      cache_hit_rate: cacheHitRate,
    })
  }
  return slots
}

function makeSnapshot(): ChannelStatusSnapshot {
  const baseBucket = 1_765_000_000
  const claudeHourly = buildHourlySlots(baseBucket, 'healthy', 320, 99.5, 84.2)
  const openaiHourly = buildHourlySlots(
    baseBucket,
    'degraded',
    1120,
    88.0,
    21.5
  )
  const geminiHourly = buildHourlySlots(
    baseBucket,
    'unhealthy',
    2400,
    32.0,
    null
  )

  return {
    overall_status: 'partial',
    generated_at: baseBucket + 120,
    cache_hit_rate_enabled: true,
    cache_hit_rate_minutes: 60,
    probe_enabled: true,
    probe_interval_minutes: 5,
    platforms: [
      { id: 'anthropic', label: 'Anthropic', icon_key: 'anthropic', count: 1 },
      { id: 'openai', label: 'OpenAI', icon_key: 'openai', count: 1 },
      { id: 'google', label: 'Google', icon_key: 'google', count: 1 },
    ],
    groups: [
      {
        group: 'claude-pro',
        description: 'Anthropic Claude cluster',
        status: 'healthy',
        platform: 'anthropic',
        platform_label: 'Anthropic',
        icon_key: 'anthropic',
        ratio: 1.5,
        model: 'claude-3-7-sonnet',
        models: ['claude-3-7-sonnet', 'claude-3-5-haiku'],
        model_count: 2,
        avg_latency_ms: 320,
        success_rate: 99.5,
        cache_hit_rate: 84.2,
        last_checked_at: baseBucket + 100,
        hourly: claudeHourly,
      },
      {
        group: 'gpt-vip',
        description: 'OpenAI primary cluster',
        status: 'degraded',
        platform: 'openai',
        platform_label: 'OpenAI',
        icon_key: 'openai',
        ratio: 0.8,
        model: 'gpt-4o',
        models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini'],
        model_count: 3,
        avg_latency_ms: 1120,
        success_rate: 88.0,
        cache_hit_rate: 21.5,
        last_checked_at: baseBucket + 90,
        hourly: openaiHourly,
      },
      {
        group: 'gemini-edge',
        description: 'Gemini fallback cluster',
        status: 'unhealthy',
        platform: 'google',
        platform_label: 'Google',
        icon_key: 'google',
        ratio: 2.2,
        model: 'gemini-2.5-pro',
        models: ['gemini-2.5-pro'],
        model_count: 1,
        avg_latency_ms: 2400,
        success_rate: 32.0,
        cache_hit_rate: null,
        last_checked_at: baseBucket + 80,
        hourly: geminiHourly,
      },
    ],
  }
}

async function renderChannelStatusPage(queryClient: QueryClient) {
  const root = createRootRoute()
  const routes = [
    createRoute({ getParentRoute: () => root, path: '/' }),
    createRoute({
      getParentRoute: () => root,
      path: '/channel-status/',
      component: ChannelStatusPage,
    }),
    createRoute({
      getParentRoute: () => root,
      path: '/health/',
      component: ChannelStatusPage,
    }),
    createRoute({ getParentRoute: () => root, path: '/keys' }),
    createRoute({ getParentRoute: () => root, path: '/pricing' }),
    createRoute({ getParentRoute: () => root, path: '/rankings' }),
    createRoute({ getParentRoute: () => root, path: '/about' }),
    createRoute({ getParentRoute: () => root, path: '/sign-in' }),
  ]

  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ['/channel-status'] }),
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  await act(() => router.load())
  return router
}

describe('sortGroupCards', () => {
  const groups = makeSnapshot().groups

  it('sorts across all 5 dimensions while keeping missing metrics last', () => {
    expect(sortGroupCards(groups, 'ratio', 'asc').map((g) => g.group)).toEqual([
      'gpt-vip',
      'claude-pro',
      'gemini-edge',
    ])
    expect(
      sortGroupCards(groups, 'success_rate', 'desc').map((g) => g.group)
    ).toEqual(['claude-pro', 'gpt-vip', 'gemini-edge'])
    expect(
      sortGroupCards(groups, 'cache_hit_rate', 'desc').map((g) => g.group)
    ).toEqual(['claude-pro', 'gpt-vip', 'gemini-edge'])
    expect(
      sortGroupCards(groups, 'avg_latency', 'asc').map((g) => g.group)
    ).toEqual(['claude-pro', 'gpt-vip', 'gemini-edge'])
    expect(
      sortGroupCards(groups, 'status', 'desc').map((g) => g.group)
    ).toEqual(['gemini-edge', 'gpt-vip', 'claude-pro'])
  })
})

describe('ChannelStatusPage', () => {
  let queryClient: QueryClient
  let snapshotCallCount: number

  beforeEach(() => {
    window.localStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    useAuthStore.getState().auth.reset()
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })
    snapshotCallCount = 0
    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/api/status/channels') {
        snapshotCallCount += 1
        return { data: { success: true, data: makeSnapshot() } }
      }
      if (url === '/api/notice') {
        return { data: { success: true, data: '' } }
      }
      return { data: { success: true, data: {} } }
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    cleanup()
  })

  it('renders KPI tiles, 24 timeline bars per card, platform filters, modals, and refresh controls', async () => {
    await renderChannelStatusPage(queryClient)

    expect(
      await screen.findByText(
        /Only shows service health overview; does not disclose site request counts/i
      )
    ).toBeInTheDocument()

    expect(screen.getByText('claude-pro')).toBeInTheDocument()
    expect(screen.getByText('gpt-vip')).toBeInTheDocument()
    expect(screen.getByText('gemini-edge')).toBeInTheDocument()

    expect(screen.getByText('320ms')).toBeInTheDocument()
    expect(screen.getByText('84.20%')).toBeInTheDocument()

    // Each of the 3 group cards has a 24-slot hourly bar grid.
    const timelineSlots = document.querySelectorAll('[aria-label*="–"]')
    expect(timelineSlots.length).toBe(72)

    // Filter by OpenAI platform chip
    fireEvent.click(screen.getByRole('button', { name: /OpenAI/i }))
    await waitFor(() => {
      expect(screen.queryByText('claude-pro')).not.toBeInTheDocument()
      expect(screen.getByText('gpt-vip')).toBeInTheDocument()
    })

    // Switch back to All platforms
    fireEvent.click(screen.getByRole('button', { name: /All platforms/i }))
    await waitFor(() => {
      expect(screen.getByText('claude-pro')).toBeInTheDocument()
    })

    // Open View models modal for gpt-vip (second card) & search within it
    const viewModelsButtons = screen.getAllByRole('button', {
      name: /View models/i,
    })
    fireEvent.click(viewModelsButtons[1])

    const modelsDialog = await screen.findByRole('dialog')
    expect(within(modelsDialog).getByText('gpt-4o-mini')).toBeInTheDocument()
    const modelSearch =
      within(modelsDialog).getByPlaceholderText(/Search model name/i)
    fireEvent.change(modelSearch, { target: { value: 'o3-mini' } })
    expect(
      within(modelsDialog).queryByText('gpt-4o-mini')
    ).not.toBeInTheDocument()
    expect(within(modelsDialog).getByText('o3-mini')).toBeInTheDocument()

    // Close models modal & open detail modal for claude-pro
    fireEvent.keyDown(modelsDialog, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    fireEvent.click(
      screen.getByRole('button', { name: /View details for claude-pro/i })
    )
    const detailDialog = await screen.findByRole('dialog')
    expect(within(detailDialog).getByText('Time window')).toBeInTheDocument()
    const createKeyLink = within(detailDialog).getByRole('button', {
      name: /Create API key/i,
    })
    expect(createKeyLink.getAttribute('href')).toContain(
      '/keys?create=claude-pro'
    )

    // Close detail modal before interacting with toolbar refresh
    fireEvent.click(
      within(detailDialog).getByRole('button', { name: /Close/i })
    )
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Manual refresh triggers an additional /api/channel-status call
    const beforeRefreshCalls = snapshotCallCount
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }))
    await waitFor(() => {
      expect(snapshotCallCount).toBeGreaterThan(beforeRefreshCalls)
    })
  })

  it('automatically polls when the 30s countdown reaches zero', async () => {
    window.localStorage.setItem('newapi:channel-status:poll-interval', '30')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await renderChannelStatusPage(queryClient)

    await waitFor(() => {
      expect(snapshotCallCount).toBeGreaterThanOrEqual(1)
    })
    const initialCalls = snapshotCallCount

    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000)
    })

    expect(snapshotCallCount).toBeGreaterThan(initialCalls)
  })
})
