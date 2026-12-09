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
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { QuotaDataItem } from '@/features/dashboard/types'

import { ModelCharts } from '../model-charts'

vi.mock('@visactor/react-vchart', () => ({
  VChart: ({ spec }: { spec: { type?: string; yField?: string } }) => (
    <div
      data-testid='mock-vchart'
      data-chart-type={spec?.type ?? ''}
      data-y-field={spec?.yField ?? ''}
    />
  ),
}))

vi.mock('@visactor/vchart', () => ({
  ThemeManager: {
    setCurrentTheme: vi.fn(),
  },
}))

const SAMPLE_DATA: QuotaDataItem[] = [
  {
    created_at: 1_765_000_000,
    model_name: 'claude-3-7-sonnet',
    count: 12,
    quota: 500_000,
    token_used: 1_500_000,
    cache_read_tokens: 900_000,
    cache_creation_tokens: 100_000,
  },
]

describe('ModelCharts', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows Token Usage Trend with Token/Cost toggle and omits Call Count Ranking', async () => {
    render(<ModelCharts data={SAMPLE_DATA} timeGranularity='day' />)

    expect(
      screen.queryByRole('button', { name: /Call Count Ranking/i })
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: /Token Usage Trend/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Call Count Distribution/i })
    ).toBeInTheDocument()

    // Default Token mode renders Total in M and Token button pressed
    expect(screen.getByText(/1\.50M/)).toBeInTheDocument()
    const tokenBtn = screen.getByRole('button', { name: /^Token$/i })
    const costBtn = screen.getByRole('button', { name: /^Cost$/i })
    expect(tokenBtn).toHaveAttribute('aria-pressed', 'true')
    expect(costBtn).toHaveAttribute('aria-pressed', 'false')

    await waitFor(() => {
      const chart = screen.getByTestId('mock-vchart')
      expect(chart).toHaveAttribute('data-y-field', 'Tokens')
    })

    // Switch to Cost view
    fireEvent.click(costBtn)
    expect(costBtn).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => {
      const chart = screen.getByTestId('mock-vchart')
      expect(chart).toHaveAttribute('data-y-field', 'Cost')
    })

    // Switch to Call Count Distribution hides Token/Cost toggle
    fireEvent.click(
      screen.getByRole('button', { name: /Call Count Distribution/i })
    )
    expect(
      screen.queryByRole('button', { name: /^Token$/i })
    ).not.toBeInTheDocument()
    expect(screen.getByText(/\b12\b/)).toBeInTheDocument()
  })
})
