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
import { Cpu } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import { TOPOLOGY_CLIENTS, TOPOLOGY_UPSTREAMS } from '../constants'
import {
  computeTopologyGeometry,
  FALLBACK_TOPOLOGY_GEOMETRY,
  type RectLike,
  type TopologyGeometry,
} from '../lib/topology-geometry'

interface AstraRoutingTopologyProps {
  brandName: string
}

const CLIENT_IDS = TOPOLOGY_CLIENTS.map((c) => c.id)
const UPSTREAM_IDS = TOPOLOGY_UPSTREAMS.map((u) => u.id)

export function AstraRoutingTopology(props: AstraRoutingTopologyProps) {
  const { t, i18n } = useTranslation()
  const intlLocale = toIntlLocale(i18n.language)
  const [selectedClientId, setSelectedClientId] = useState(
    TOPOLOGY_CLIENTS[0].id
  )
  const [selectedUpstreamId, setSelectedUpstreamId] = useState(
    TOPOLOGY_UPSTREAMS[0].id
  )
  const [geometry, setGeometry] = useState<TopologyGeometry>(
    FALLBACK_TOPOLOGY_GEOMETRY
  )

  const stageRef = useRef<HTMLDivElement>(null)
  const coreRef = useRef<HTMLDivElement>(null)
  const clientRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const upstreamRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  useEffect(() => {
    const measure = () => {
      const stageEl = stageRef.current
      const coreEl = coreRef.current
      if (!stageEl || !coreEl) return

      const clients: Record<string, RectLike> = {}
      for (const id of CLIENT_IDS) {
        const el = clientRefs.current[id]
        if (el) clients[id] = el.getBoundingClientRect()
      }
      const upstreams: Record<string, RectLike> = {}
      for (const id of UPSTREAM_IDS) {
        const el = upstreamRefs.current[id]
        if (el) upstreams[id] = el.getBoundingClientRect()
      }

      const next = computeTopologyGeometry({
        stage: stageEl.getBoundingClientRect(),
        core: coreEl.getBoundingClientRect(),
        clients,
        upstreams,
        clientIds: CLIENT_IDS,
        upstreamIds: UPSTREAM_IDS,
      })
      if (next) setGeometry(next)
    }

    const frameId = window.requestAnimationFrame(measure)
    window.addEventListener('resize', measure, { passive: true })

    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      if (stageRef.current) observer.observe(stageRef.current)
      if (coreRef.current) observer.observe(coreRef.current)
    }

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [i18n.language])

  const activeClient = useMemo(
    () =>
      TOPOLOGY_CLIENTS.find((c) => c.id === selectedClientId) ??
      TOPOLOGY_CLIENTS[0],
    [selectedClientId]
  )
  const activeUpstream = useMemo(
    () =>
      TOPOLOGY_UPSTREAMS.find((u) => u.id === selectedUpstreamId) ??
      TOPOLOGY_UPSTREAMS[0],
    [selectedUpstreamId]
  )

  const activeClientSeg = geometry.clientPaths.find(
    (seg) => seg.id === activeClient.id
  )
  const activeUpstreamSeg = geometry.upstreamPaths.find(
    (seg) => seg.id === activeUpstream.id
  )

  return (
    <section className='relative z-10 px-4 py-16 sm:px-6 md:py-24'>
      <div className='mx-auto max-w-6xl'>
        <div className='max-w-2xl'>
          <p className='font-mono text-xs tracking-[0.2em] text-sky-300/80 uppercase'>
            {t('Intelligent Neural Mesh')}
          </p>
          <h2 className='mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl'>
            {t('Interactive Routing Topology')}
          </h2>
          <p className='mt-3 text-sm leading-relaxed text-white/60 sm:text-base'>
            {t(
              'Select any client app and upstream provider to inspect protocol normalization, low-latency core dispatch, and automatic failover telemetry.'
            )}
          </p>
        </div>

        <div className='mt-8 rounded-3xl border border-white/10 bg-white/[0.025] p-5 backdrop-blur-xl sm:p-8'>
          <div
            ref={stageRef}
            className='relative grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_240px_minmax(0,1fr)] lg:gap-0'
          >
            <svg
              aria-hidden='true'
              viewBox={`0 0 ${geometry.width} ${geometry.height}`}
              className='pointer-events-none absolute inset-0 z-0 hidden h-full w-full lg:block'
            >
              <defs>
                <linearGradient id='astra-flow-grad' x1='0%' x2='100%'>
                  <stop offset='0%' stopColor='#818CF8' />
                  <stop offset='50%' stopColor='#38BDF8' />
                  <stop offset='100%' stopColor='#FBBF24' />
                </linearGradient>
              </defs>
              {geometry.clientPaths.map((seg) => (
                <path
                  key={`c-idle-${seg.id}`}
                  d={seg.d}
                  fill='none'
                  stroke='rgba(255,255,255,0.11)'
                  strokeWidth={1.2}
                />
              ))}
              {geometry.upstreamPaths.map((seg) => (
                <path
                  key={`u-idle-${seg.id}`}
                  d={seg.d}
                  fill='none'
                  stroke='rgba(255,255,255,0.11)'
                  strokeWidth={1.2}
                />
              ))}
              {activeClientSeg && (
                <g>
                  <path
                    d={activeClientSeg.d}
                    fill='none'
                    stroke='url(#astra-flow-grad)'
                    strokeOpacity={0.22}
                    strokeWidth={5}
                  />
                  <path
                    d={activeClientSeg.d}
                    fill='none'
                    stroke='url(#astra-flow-grad)'
                    strokeWidth={2.2}
                    className='astra-beam-path'
                  />
                  <circle
                    cx={activeClientSeg.start.x}
                    cy={activeClientSeg.start.y}
                    r={3.2}
                    fill='#818CF8'
                  />
                  <circle
                    cx={activeClientSeg.end.x}
                    cy={activeClientSeg.end.y}
                    r={3.2}
                    fill='#38BDF8'
                  />
                </g>
              )}
              {activeUpstreamSeg && (
                <g>
                  <path
                    d={activeUpstreamSeg.d}
                    fill='none'
                    stroke='url(#astra-flow-grad)'
                    strokeOpacity={0.22}
                    strokeWidth={5}
                  />
                  <path
                    d={activeUpstreamSeg.d}
                    fill='none'
                    stroke='url(#astra-flow-grad)'
                    strokeWidth={2.2}
                    className='astra-beam-path'
                  />
                  <circle
                    cx={activeUpstreamSeg.start.x}
                    cy={activeUpstreamSeg.start.y}
                    r={3.2}
                    fill='#38BDF8'
                  />
                  <circle
                    cx={activeUpstreamSeg.end.x}
                    cy={activeUpstreamSeg.end.y}
                    r={3.2}
                    fill='#FBBF24'
                  />
                </g>
              )}
            </svg>

            <div className='relative z-10 space-y-2.5'>
              {TOPOLOGY_CLIENTS.map((client) => {
                const selected = client.id === activeClient.id
                return (
                  <button
                    key={client.id}
                    ref={(el) => {
                      clientRefs.current[client.id] = el
                    }}
                    type='button'
                    aria-pressed={selected}
                    onMouseEnter={() => setSelectedClientId(client.id)}
                    onClick={() => setSelectedClientId(client.id)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-all',
                      selected
                        ? 'border-indigo-400/60 bg-[#13152B]/95 text-white shadow-[0_0_24px_-8px_rgba(129,140,248,0.65)]'
                        : 'border-white/10 bg-[#0B0C14]/95 text-white/75 hover:border-white/25 hover:text-white'
                    )}
                  >
                    <div>
                      <div className='text-sm font-medium'>
                        {t(client.labelKey)}
                      </div>
                      <div className='text-xs text-white/50'>
                        {t(client.subtitleKey)}
                      </div>
                    </div>
                    <span className='font-mono text-[11px] text-sky-300/80'>
                      {client.endpoint}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className='relative z-10 flex flex-col items-center justify-center py-4'>
              <div
                ref={coreRef}
                className='relative flex size-32 flex-col items-center justify-center rounded-full border border-indigo-300/40 bg-[#0D0E18] shadow-[0_0_64px_-12px_rgba(124,58,237,0.7)]'
              >
                <Cpu aria-hidden='true' className='size-7 text-sky-300' />
                <span className='mt-1.5 text-xs font-semibold tracking-wider text-white uppercase'>
                  {props.brandName} Core
                </span>
                <span className='font-mono text-[10px] text-white/55'>
                  {t('Zero-Hop Router')}
                </span>
              </div>
            </div>

            <div className='relative z-10 space-y-2'>
              {TOPOLOGY_UPSTREAMS.map((upstream) => {
                const selected = upstream.id === activeUpstream.id
                return (
                  <button
                    key={upstream.id}
                    ref={(el) => {
                      upstreamRefs.current[upstream.id] = el
                    }}
                    type='button'
                    aria-pressed={selected}
                    onMouseEnter={() => setSelectedUpstreamId(upstream.id)}
                    onClick={() => setSelectedUpstreamId(upstream.id)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-2xl border px-4 py-2.5 text-left transition-all',
                      selected
                        ? 'border-sky-300/60 bg-[#0D1B2A]/95 text-white shadow-[0_0_24px_-8px_rgba(56,189,248,0.55)]'
                        : 'border-white/10 bg-[#0B0C14]/95 text-white/75 hover:border-white/25 hover:text-white'
                    )}
                  >
                    <div className='flex items-center gap-2.5'>
                      <span aria-hidden='true'>
                        {getLobeIcon(upstream.iconKey, 18)}
                      </span>
                      <span className='text-sm font-medium'>
                        {upstream.label}
                      </span>
                    </div>
                    <span className='font-mono text-xs text-white/55 tabular-nums'>
                      {formatNumber(upstream.latencyMs, intlLocale)}ms
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className='mt-7 grid grid-cols-1 gap-3 border-t border-white/10 pt-5 text-xs sm:grid-cols-3'>
            <div className='rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3'>
              <div className='text-white/45'>{t('Active Route')}</div>
              <div className='mt-1 font-mono text-white'>
                {t(activeClient.labelKey)} → {props.brandName} →{' '}
                {activeUpstream.label}
              </div>
            </div>
            <div className='rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3'>
              <div className='text-white/45'>{t('Protocol Mapping')}</div>
              <div className='mt-1 font-mono text-sky-200'>
                {activeClient.endpoint} · {t(activeUpstream.protocolKey)}
              </div>
            </div>
            <div className='rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3'>
              <div className='text-white/45'>{t('Settlement & SLA')}</div>
              <div className='mt-1 font-mono text-emerald-300'>
                {formatNumber(activeUpstream.latencyMs, intlLocale)}ms ·{' '}
                {t('Unified Quota Ledger')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
