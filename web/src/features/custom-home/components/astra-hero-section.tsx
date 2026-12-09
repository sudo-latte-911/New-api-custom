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
import { ArrowRight, Play, RotateCcw, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { MOTION_TRANSITION } from '@/lib/motion'

import { AstraInteractiveConsole } from './astra-interactive-console'
import { AstraParticleTitle } from './astra-particle-title'

interface AstraHeroSectionProps {
  brandName: string
  isAuthenticated: boolean
  wordmarkRef?: RefObject<HTMLHeadingElement | null>
  onReplayParticles?: () => void
}

const TELEMETRY_PILLARS = [
  { id: 'providers', value: '50+', labelKey: 'Upstream Providers' },
  { id: 'latency', value: '< 15ms', labelKey: 'Gateway Latency' },
  { id: 'failover', value: '99.99%', labelKey: 'Smart Failover SLA' },
  { id: 'protocols', value: '4', labelKey: 'Native Protocols' },
]

export function AstraHeroSection(props: AstraHeroSectionProps) {
  const { t } = useTranslation()
  const prefersReduced = useReducedMotion()

  const primaryHref = props.isAuthenticated ? '/dashboard' : '/sign-in'
  const primaryLabel = props.isAuthenticated
    ? t('Open Console')
    : t('Start Building')

  return (
    <section className='relative z-10 px-4 pt-24 pb-16 sm:px-6 md:pt-28 md:pb-24'>
      <div className='mx-auto max-w-6xl text-center'>
        <div className='flex min-h-[74svh] flex-col items-center justify-center'>
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={MOTION_TRANSITION.default}
            className='inline-flex items-center'
          >
            <Link
              to='/pricing'
              className='group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-white/85 backdrop-blur-xl transition-colors hover:border-white/25 hover:bg-white/10'
            >
              <span className='relative flex size-2'>
                <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75' />
                <span className='relative inline-flex size-2 rounded-full bg-sky-300' />
              </span>
              <span>
                {t('{{brand}} · Unified Frontier Intelligence', {
                  brand: props.brandName,
                })}
              </span>
              <Sparkles
                aria-hidden='true'
                className='size-3.5 text-amber-300/90 transition-transform group-hover:rotate-12'
              />
            </Link>
          </motion.div>

          <AstraParticleTitle
            text={props.brandName}
            wordmarkRef={props.wordmarkRef}
          />

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...MOTION_TRANSITION.slow, delay: 0.12 }}
            className='mx-auto mt-2 max-w-2xl text-base leading-relaxed text-white/65 sm:text-lg'
          >
            {t(
              'One unified endpoint for GPT, Claude, Gemini, and DeepSeek. Real-time streaming, intelligent failover, and transparent quota telemetry engineered for {{brand}}.',
              { brand: props.brandName }
            )}
          </motion.p>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...MOTION_TRANSITION.slow, delay: 0.18 }}
            className='mt-8 flex flex-wrap items-center justify-center gap-3'
          >
            <Button
              render={<Link to={primaryHref} />}
              className='h-11 rounded-full bg-white px-6 text-sm font-semibold text-black shadow-[0_0_32px_-8px_rgba(255,255,255,0.65)] transition-all hover:bg-white/90'
            >
              {primaryLabel}
              <ArrowRight aria-hidden='true' className='ml-1.5 size-4' />
            </Button>
            <Button
              variant='outline'
              render={<Link to='/pricing' />}
              className='h-11 rounded-full border-white/15 bg-white/[0.05] px-6 text-sm font-medium text-white backdrop-blur-xl hover:border-white/30 hover:bg-white/10 hover:text-white'
            >
              {t('Explore Model Square')}
            </Button>
            <Button
              variant='ghost'
              render={<Link to='/playground' />}
              className='h-11 rounded-full px-5 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white'
            >
              <Play aria-hidden='true' className='mr-1.5 size-3.5' />
              {t('Playground')}
            </Button>
            {props.onReplayParticles && (
              <button
                type='button'
                onClick={props.onReplayParticles}
                aria-label={t('Replay')}
                title={t('Replay')}
                className='inline-flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white/80 backdrop-blur-xl transition-colors hover:bg-white/20 hover:text-white'
              >
                <RotateCcw aria-hidden='true' className='size-4' />
              </button>
            )}
          </motion.div>
        </div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...MOTION_TRANSITION.slow, delay: 0.24 }}
        >
          <AstraInteractiveConsole brandName={props.brandName} />
        </motion.div>

        <div className='mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4'>
          {TELEMETRY_PILLARS.map((item) => (
            <div
              key={item.id}
              className='rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-3.5 backdrop-blur-md'
            >
              <div className='font-mono text-xl font-semibold tracking-tight text-white tabular-nums'>
                {item.value}
              </div>
              <div className='mt-1 text-xs text-white/55'>
                {t(item.labelKey)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
