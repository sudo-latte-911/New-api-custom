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
import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { usePricingData } from '@/features/pricing/hooks'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getLobeIcon } from '@/lib/lobe-icon'
import { MOTION_TRANSITION } from '@/lib/motion'
import { cn } from '@/lib/utils'

import { BENCHMARK_MODELS } from '../constants'
import type { BenchmarkMetricId, BenchmarkModelItem } from '../types'

interface MetricOption {
  id: BenchmarkMetricId
  labelKey: string
  unit: string
  maxValue: number
}

const METRIC_OPTIONS: MetricOption[] = [
  {
    id: 'intelligence',
    labelKey: 'Reasoning & Coding',
    unit: 'pts',
    maxValue: 100,
  },
  {
    id: 'throughput',
    labelKey: 'Streaming Throughput',
    unit: 'tok/s',
    maxValue: 200,
  },
  {
    id: 'context',
    labelKey: 'Context Capacity',
    unit: 'K',
    maxValue: 1000,
  },
]

function getMetricValue(
  model: BenchmarkModelItem,
  metric: BenchmarkMetricId
): number {
  if (metric === 'intelligence') return model.intelligence
  if (metric === 'throughput') return model.throughput
  return model.contextK
}

export function AstraModelMatrix() {
  const { t, i18n } = useTranslation()
  const intlLocale = toIntlLocale(i18n.language)
  const prefersReduced = useReducedMotion()
  const [metric, setMetric] = useState<BenchmarkMetricId>('intelligence')
  const { models: liveModels } = usePricingData(true)

  const currentMetric = useMemo(
    () =>
      METRIC_OPTIONS.find((item) => item.id === metric) ?? METRIC_OPTIONS[0],
    [metric]
  )

  const sortedModels = useMemo(
    () =>
      [...BENCHMARK_MODELS].sort(
        (a, b) => getMetricValue(b, metric) - getMetricValue(a, metric)
      ),
    [metric]
  )

  const featuredLiveModels = useMemo(() => liveModels.slice(0, 8), [liveModels])

  return (
    <section className='relative z-10 px-4 py-16 sm:px-6 md:py-24'>
      <div className='mx-auto max-w-6xl'>
        <div className='flex flex-col justify-between gap-6 md:flex-row md:items-end'>
          <div className='max-w-2xl'>
            <p className='font-mono text-xs tracking-[0.2em] text-indigo-300/80 uppercase'>
              {t('Model Benchmarks & Live Matrix')}
            </p>
            <h2 className='mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl'>
              {t('Compare Frontier Models in Real Time')}
            </h2>
            <p className='mt-3 text-sm leading-relaxed text-white/60 sm:text-base'>
              {t(
                'Switch capability dimensions to inspect reasoning quality, streaming speed, and context windows across every connected upstream model.'
              )}
            </p>
          </div>

          <div
            role='tablist'
            aria-label={t('Benchmark metric selector')}
            className='inline-flex flex-wrap gap-1.5 rounded-full border border-white/10 bg-white/[0.04] p-1'
          >
            {METRIC_OPTIONS.map((option) => {
              const selected = option.id === metric
              return (
                <button
                  key={option.id}
                  type='button'
                  role='tab'
                  aria-selected={selected}
                  onClick={() => setMetric(option.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                    selected
                      ? 'bg-white text-black shadow-xs'
                      : 'text-white/65 hover:text-white'
                  )}
                >
                  {t(option.labelKey)}
                </button>
              )
            })}
          </div>
        </div>

        <div className='mt-8 rounded-3xl border border-white/10 bg-white/[0.025] p-5 backdrop-blur-xl sm:p-7'>
          <div className='space-y-4'>
            {sortedModels.map((model, rank) => {
              const value = getMetricValue(model, metric)
              const widthPct = Math.max(
                10,
                Math.min(100, (value / currentMetric.maxValue) * 100)
              )
              const isLeader = rank === 0

              return (
                <div key={model.id} className='space-y-1.5'>
                  <div className='flex items-center justify-between gap-4 text-sm'>
                    <div className='flex min-w-0 items-center gap-2.5'>
                      <span aria-hidden='true' className='shrink-0'>
                        {getLobeIcon(model.iconKey, 18)}
                      </span>
                      <span className='truncate font-medium text-white'>
                        {model.name}
                      </span>
                      <span className='hidden text-xs text-white/45 sm:inline'>
                        {model.provider}
                      </span>
                    </div>
                    <span className='font-mono text-xs font-medium text-white/85 tabular-nums'>
                      {formatNumber(value, intlLocale)} {currentMetric.unit}
                    </span>
                  </div>

                  <div className='h-2.5 overflow-hidden rounded-full bg-white/[0.06]'>
                    <motion.div
                      initial={false}
                      animate={{ width: `${widthPct}%` }}
                      transition={
                        prefersReduced
                          ? MOTION_TRANSITION.none
                          : { type: 'spring', stiffness: 180, damping: 26 }
                      }
                      className={cn(
                        'h-full rounded-full',
                        isLeader
                          ? 'bg-gradient-to-r from-indigo-400 via-sky-300 to-amber-200'
                          : 'bg-white/30'
                      )}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className='mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='inline-flex items-center gap-1.5 text-xs font-medium text-white/70'>
                <span
                  aria-hidden='true'
                  className='size-1.5 rounded-full bg-emerald-400'
                />
                {liveModels.length > 0
                  ? t('{{count}} Live Online Models', {
                      count: liveModels.length,
                    })
                  : t('Ready for Model Configuration')}
              </span>
              {featuredLiveModels.map((item) => (
                <Badge
                  key={item.model_name}
                  variant='outline'
                  className='border-white/10 bg-white/[0.04] font-mono text-[11px] text-white/80'
                >
                  {item.model_name}
                </Badge>
              ))}
            </div>

            <Link
              to='/pricing'
              className='inline-flex items-center gap-1 text-xs font-medium text-white/80 transition-colors hover:text-white'
            >
              {t('View Full Pricing & Quotas')}
              <ArrowUpRight aria-hidden='true' className='size-3.5' />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
