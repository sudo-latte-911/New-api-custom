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
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useHomePageContent } from '@/features/home/hooks'
import { usePricingData } from '@/features/pricing/hooks'
import { resolveThemeFont, THEME_PRESETS } from '@/lib/theme-customization'

import { AstraInteractiveConsole } from '../components/astra-interactive-console'
import { AstraModelMatrix } from '../components/astra-model-matrix'
import { AstraRoutingTopology } from '../components/astra-routing-topology'
import { AstraSpotlightBento } from '../components/astra-spotlight-bento'
import { CustomHome } from '../index'

vi.mock('@/features/home/hooks', () => ({
  useHomePageContent: vi.fn(),
}))

vi.mock('@/features/pricing/hooks', () => ({
  usePricingData: vi.fn(),
}))

const mockedUseHomePageContent = vi.mocked(useHomePageContent)
const mockedUsePricingData = vi.mocked(usePricingData)

async function renderWithRouter(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => ui,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ldls-astra theme preset', () => {
  it('registers ldls-astra preset and resolves default font to sans', () => {
    const preset = THEME_PRESETS.find((item) => item.value === 'ldls-astra')

    expect(preset).toBeDefined()
    expect(preset?.name).toBe('LDLS Astra')
    expect(resolveThemeFont('default', 'ldls-astra')).toBe('sans')
  })
})

describe('AstraInteractiveConsole', () => {
  it('switches capability tabs, toggles reasoning trace, and exposes SDK code copy button', async () => {
    const user = userEvent.setup()
    render(<AstraInteractiveConsole brandName='LDLS' />)

    const codingTab = screen.getByRole('tab', { name: 'Code Synthesis' })
    await user.click(codingTab)
    expect(codingTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('claude-opus-4-6')).toBeInTheDocument()

    const traceBtn = screen.getByRole('button', { name: /Reasoning Trace/i })
    expect(traceBtn).toHaveAttribute('aria-expanded', 'true')
    await user.click(traceBtn)
    expect(traceBtn).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: /SDK Code/i }))
    await user.click(screen.getByRole('button', { name: 'Python' }))
    expect(screen.getByText(/from openai import OpenAI/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy/i })).toBeInTheDocument()
  })
})

describe('AstraModelMatrix', () => {
  it('switches benchmark metric tabs and displays live pricing models', async () => {
    mockedUsePricingData.mockReturnValue({
      models: [
        {
          id: 1,
          model_name: 'gpt-5.4-astra',
          quota_type: 0,
          model_ratio: 1,
          completion_ratio: 2,
          enable_groups: ['default'],
          group_ratio: { default: 1 },
        },
        {
          id: 2,
          model_name: 'claude-opus-4-6',
          quota_type: 0,
          model_ratio: 2,
          completion_ratio: 4,
          enable_groups: ['default'],
          group_ratio: { default: 1 },
        },
      ],
      vendors: [],
      groupRatio: {},
      usableGroup: {},
      endpointMap: {},
      autoGroups: [],
      modelOrder: undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      priceRate: 1,
      usdExchangeRate: 1,
    })

    const user = userEvent.setup()
    await renderWithRouter(<AstraModelMatrix />)

    expect(screen.getByText('2 Live Online Models')).toBeInTheDocument()
    expect(screen.getByText('gpt-5.4-astra')).toBeInTheDocument()

    const throughputTab = screen.getByRole('tab', {
      name: 'Streaming Throughput',
    })
    await user.click(throughputTab)
    expect(throughputTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText(/185 tok\/s/)).toBeInTheDocument()
  })
})

describe('AstraRoutingTopology and AstraSpotlightBento', () => {
  it('updates active routing path when selecting client and upstream nodes', async () => {
    const user = userEvent.setup()
    render(<AstraRoutingTopology brandName='LDLS' />)

    const claudeCodeBtn = screen.getByRole('button', { name: /Claude Code/i })
    const geminiBtn = screen.getByRole('button', { name: /Gemini.*14\s*ms/i })

    await user.click(claudeCodeBtn)
    await user.click(geminiBtn)

    expect(claudeCodeBtn).toHaveAttribute('aria-pressed', 'true')
    expect(geminiBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Claude Code → LDLS → Gemini')).toBeInTheDocument()
  })

  it('runs interactive 429 failover simulation and toggles token policies', async () => {
    const user = userEvent.setup()
    render(<AstraSpotlightBento />)

    await user.click(
      screen.getByRole('button', { name: 'Simulate 429 Failover' })
    )
    expect(screen.getByText('429 Rate Limit')).toBeInTheDocument()
    expect(screen.getByText('11ms -> Rerouted')).toBeInTheDocument()

    const allowlistBtn = screen.getByRole('button', { name: 'Model Allowlist' })
    expect(allowlistBtn).toHaveAttribute('aria-pressed', 'true')
    await user.click(allowlistBtn)
    expect(allowlistBtn).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('CustomHome', () => {
  it('renders LDLS Astra experience and preserves protected New API attribution', async () => {
    mockedUseHomePageContent.mockReturnValue({
      content: '',
      isLoaded: true,
      isUrl: false,
    })
    mockedUsePricingData.mockReturnValue({
      models: [],
      vendors: [],
      groupRatio: {},
      usableGroup: {},
      endpointMap: {},
      autoGroups: [],
      modelOrder: undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      priceRate: 1,
      usdExchangeRate: 1,
    })

    await renderWithRouter(<CustomHome />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'LDLS' })
    ).toBeInTheDocument()
    expect(screen.getByText('LDLS Core')).toBeInTheDocument()
    expect(
      screen.getByText('Deploy Frontier Intelligence with LDLS')
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New API' })).toBeInTheDocument()
  })

  it('delegates to custom Markdown content when configured in admin settings', async () => {
    mockedUseHomePageContent.mockReturnValue({
      content: '# Custom Admin Markdown Banner',
      isLoaded: true,
      isUrl: false,
    })

    await renderWithRouter(<CustomHome />)

    expect(screen.getByText('Custom Admin Markdown Banner')).toBeInTheDocument()
  })
})
