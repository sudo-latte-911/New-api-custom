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
import { Activity, Layers, ShieldCheck, Zap } from 'lucide-react'
import { useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

const PROTOCOLS = [
  '/v1/chat/completions',
  '/v1/responses',
  '/v1/messages',
  '/v1beta/models',
]

const TOKEN_POLICIES = [
  { id: 'allowlist', labelKey: 'Model Allowlist', defaultEnabled: true },
  { id: 'cidr', labelKey: 'IP CIDR Restriction', defaultEnabled: true },
  { id: 'quota', labelKey: 'Sub-Key Quota Cap', defaultEnabled: true },
  { id: 'expiry', labelKey: 'Auto Expiration', defaultEnabled: false },
]

const MODALITIES = [
  { id: 'chat', labelKey: 'Reasoning', statusKey: 'SSE Stream Active' },
  { id: 'image', labelKey: 'HD Image', statusKey: 'Async Queue · 2.4s' },
  { id: 'video', labelKey: 'Video Gen', statusKey: 'Webhook Verified' },
  { id: 'audio', labelKey: 'Realtime', statusKey: 'WebSocket Ready' },
]

function updateSpotlight(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  event.currentTarget.style.setProperty('--spot-x', `${x}px`)
  event.currentTarget.style.setProperty('--spot-y', `${y}px`)
}

export function AstraSpotlightBento() {
  const { t } = useTranslation()
  const [failoverState, setFailoverState] = useState<'healthy' | 'rerouted'>(
    'healthy'
  )
  const [selectedProtocol, setSelectedProtocol] = useState(PROTOCOLS[0])
  const [policies, setPolicies] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(TOKEN_POLICIES.map((p) => [p.id, p.defaultEnabled]))
  )
  const [selectedModality, setSelectedModality] = useState(MODALITIES[0].id)

  const togglePolicy = (id: string) => {
    setPolicies((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const activeModality =
    MODALITIES.find((item) => item.id === selectedModality) ?? MODALITIES[0]

  return (
    <section className='relative z-10 px-4 py-16 sm:px-6 md:py-24'>
      <div className='mx-auto max-w-6xl'>
        <div className='max-w-2xl'>
          <p className='font-mono text-xs tracking-[0.2em] text-amber-200/80 uppercase'>
            {t('Infrastructure Capabilities')}
          </p>
          <h2 className='mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl'>
            {t('Engineered for Production Reliability')}
          </h2>
        </div>

        <div className='mt-8 grid grid-cols-1 gap-4 md:grid-cols-12'>
          <div
            onPointerMove={updateSpotlight}
            className='ldls-spotlight-card rounded-3xl p-6 md:col-span-7'
          >
            <div className='flex items-center justify-between gap-3'>
              <div className='inline-flex items-center gap-2 text-sm font-semibold text-white'>
                <Zap aria-hidden='true' className='size-4 text-amber-300' />
                {t('Millisecond Auto-Failover')}
              </div>
              <button
                type='button'
                onClick={() =>
                  setFailoverState((s) =>
                    s === 'healthy' ? 'rerouted' : 'healthy'
                  )
                }
                className='rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20'
              >
                {failoverState === 'healthy'
                  ? t('Simulate 429 Failover')
                  : t('Reset Primary Node')}
              </button>
            </div>
            <p className='mt-2.5 text-sm leading-relaxed text-white/60'>
              {t(
                'When an upstream channel hits rate limits or transient timeouts, traffic transparently shifts to the highest-priority healthy node.'
              )}
            </p>
            <div className='mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3'>
              <div className='rounded-xl border border-white/10 bg-black/30 p-3 text-xs'>
                <div className='text-white/45'>{t('Primary Channel')}</div>
                <div
                  className={cn(
                    'mt-1 font-mono font-medium',
                    failoverState === 'healthy'
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  )}
                >
                  {failoverState === 'healthy'
                    ? '200 OK · Tokyo-A'
                    : '429 Rate Limit'}
                </div>
              </div>
              <div className='rounded-xl border border-white/10 bg-black/30 p-3 text-xs'>
                <div className='text-white/45'>{t('Decision Time')}</div>
                <div className='mt-1 font-mono text-sky-300'>
                  {failoverState === 'healthy' ? '0ms' : '11ms -> Rerouted'}
                </div>
              </div>
              <div className='rounded-xl border border-white/10 bg-black/30 p-3 text-xs'>
                <div className='text-white/45'>{t('Client Stream')}</div>
                <div className='mt-1 font-mono text-emerald-300'>
                  200 OK ·{' '}
                  {failoverState === 'healthy'
                    ? t('Active')
                    : t('Seamless Backup')}
                </div>
              </div>
            </div>
          </div>

          <div
            onPointerMove={updateSpotlight}
            className='ldls-spotlight-card rounded-3xl p-6 md:col-span-5'
          >
            <div className='inline-flex items-center gap-2 text-sm font-semibold text-white'>
              <Activity aria-hidden='true' className='size-4 text-sky-300' />
              {t('Native Multi-Protocol Gateway')}
            </div>
            <p className='mt-2.5 text-sm leading-relaxed text-white/60'>
              {t(
                'Zero SDK rewrites across OpenAI Responses, Chat Completions, Anthropic Messages, and Gemini native endpoints.'
              )}
            </p>
            <div className='mt-5 flex flex-wrap gap-2'>
              {PROTOCOLS.map((endpoint) => (
                <button
                  key={endpoint}
                  type='button'
                  aria-pressed={selectedProtocol === endpoint}
                  onClick={() => setSelectedProtocol(endpoint)}
                  className={cn(
                    'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                    selectedProtocol === endpoint
                      ? 'border-white bg-white text-black'
                      : 'border-white/15 bg-white/5 text-white/75 hover:border-white/30'
                  )}
                >
                  {endpoint}
                </button>
              ))}
            </div>
          </div>

          <div
            onPointerMove={updateSpotlight}
            className='ldls-spotlight-card rounded-3xl p-6 md:col-span-5'
          >
            <div className='inline-flex items-center gap-2 text-sm font-semibold text-white'>
              <ShieldCheck
                aria-hidden='true'
                className='size-4 text-emerald-300'
              />
              {t('Fine-Grained Token Controls')}
            </div>
            <p className='mt-2.5 text-sm leading-relaxed text-white/60'>
              {t(
                'Scope API keys by model allowlist, CIDR subnet, group multiplier, and expiration timestamps.'
              )}
            </p>
            <div className='mt-4 grid grid-cols-2 gap-2'>
              {TOKEN_POLICIES.map((policy) => {
                const active = Boolean(policies[policy.id])
                return (
                  <button
                    key={policy.id}
                    type='button'
                    aria-pressed={active}
                    onClick={() => togglePolicy(policy.id)}
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                      active
                        ? 'border-emerald-400/40 bg-emerald-400/10 text-white'
                        : 'border-white/10 bg-white/[0.02] text-white/55'
                    )}
                  >
                    <span className='truncate'>{t(policy.labelKey)}</span>
                    <span
                      aria-hidden='true'
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        active ? 'bg-emerald-400' : 'bg-white/25'
                      )}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          <div
            onPointerMove={updateSpotlight}
            className='ldls-spotlight-card rounded-3xl p-6 md:col-span-7'
          >
            <div className='inline-flex items-center gap-2 text-sm font-semibold text-white'>
              <Layers aria-hidden='true' className='size-4 text-indigo-300' />
              {t('Unified Multimodal & Async Engine')}
            </div>
            <p className='mt-2.5 text-sm leading-relaxed text-white/60'>
              {t(
                'Handle synchronous token streams and long-running image or video synthesis jobs inside one unified quota ledger.'
              )}
            </p>
            <div className='mt-5 flex flex-wrap items-center gap-2'>
              {MODALITIES.map((item) => (
                <button
                  key={item.id}
                  type='button'
                  aria-pressed={selectedModality === item.id}
                  onClick={() => setSelectedModality(item.id)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    selectedModality === item.id
                      ? 'border-indigo-300 bg-indigo-400/20 text-white'
                      : 'border-white/10 bg-white/5 text-white/65 hover:text-white'
                  )}
                >
                  {t(item.labelKey)}
                </button>
              ))}
              <span className='ml-auto font-mono text-xs text-sky-300'>
                {t(activeModality.statusKey)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
