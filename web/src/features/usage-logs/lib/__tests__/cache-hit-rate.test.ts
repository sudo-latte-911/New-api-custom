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
import { describe, expect, it } from 'vitest'

import {
  computeLogCacheHitRate,
  formatLogCacheHitRate,
  getLogCacheWriteTokens,
} from '../format'

describe('usage log cache hit rate helpers', () => {
  it('computes OpenAI standard cache hit rate using prompt_tokens', () => {
    expect(computeLogCacheHitRate(1000, { cache_tokens: 750 })).toBe(75)
  })

  it('prefers explicit input_tokens_total for non-Claude requests when present', () => {
    expect(
      computeLogCacheHitRate(500, {
        cache_tokens: 1000,
        input_tokens_total: 2000,
      })
    ).toBe(50)
  })

  it('sums prompt + cache write + cache read for Claude requests', () => {
    expect(
      computeLogCacheHitRate(100, {
        claude: true,
        cache_tokens: 700,
        cache_creation_tokens_5m: 200,
      })
    ).toBe(70)
  })

  it('omits cold write-only and uncached requests', () => {
    expect(
      computeLogCacheHitRate(500, {
        cache_tokens: 0,
        cache_creation_tokens: 500,
      })
    ).toBeNull()
    expect(computeLogCacheHitRate(500, null)).toBeNull()
    expect(computeLogCacheHitRate(0, { cache_tokens: 0 })).toBeNull()
  })

  it('clamps out-of-range ratios to 100% and formats decimals cleanly', () => {
    const rate = computeLogCacheHitRate(500, { cache_tokens: 800 })
    expect(rate).toBe(100)
    expect(formatLogCacheHitRate(rate)).toBe('100%')
    expect(formatLogCacheHitRate(81.26)).toBe('81.3%')
    expect(formatLogCacheHitRate(null)).toBeNull()
  })

  it('prefers explicit cache_write_tokens over split/legacy cache creation fields', () => {
    expect(
      getLogCacheWriteTokens({
        cache_write_tokens: 420,
        cache_creation_tokens_5m: 100,
        cache_creation_tokens: 99,
      })
    ).toBe(420)
    expect(
      getLogCacheWriteTokens({
        cache_creation_tokens_5m: 150,
        cache_creation_tokens_1h: 50,
      })
    ).toBe(200)
    expect(getLogCacheWriteTokens({ cache_creation_tokens: 80 })).toBe(80)
  })
})
