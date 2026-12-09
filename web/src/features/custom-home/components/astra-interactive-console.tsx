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
import { ChevronDown, RotateCcw, Sparkles, Terminal } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import { buildSdkSnippet, CAPABILITY_SCENARIOS } from '../constants'
import type { CapabilityModeId, ConsoleTab, SdkLanguage } from '../types'

interface AstraInteractiveConsoleProps {
  brandName: string
}

const SDK_LANGUAGES: { id: SdkLanguage; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'typescript', label: 'TypeScript' },
]

export function AstraInteractiveConsole(props: AstraInteractiveConsoleProps) {
  const { t, i18n } = useTranslation()
  const intlLocale = toIntlLocale(i18n.language)
  const [activeMode, setActiveMode] = useState<CapabilityModeId>('reasoning')
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('preview')
  const [sdkLang, setSdkLang] = useState<SdkLanguage>('curl')
  const [traceOpen, setTraceOpen] = useState(true)
  const [visibleLines, setVisibleLines] = useState(3)
  const [replaySeed, setReplaySeed] = useState(0)

  const scenario = useMemo(
    () =>
      CAPABILITY_SCENARIOS.find((item) => item.id === activeMode) ??
      CAPABILITY_SCENARIOS[0],
    [activeMode]
  )

  const baseUrl =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://api.ldls.ai'

  const sdkCode = useMemo(
    () => buildSdkSnippet(sdkLang, baseUrl, scenario.model),
    [sdkLang, baseUrl, scenario.model]
  )

  const startStreamFromLineOne = () => {
    setVisibleLines(1)
    setReplaySeed((v) => v + 1)
  }

  useEffect(() => {
    if (consoleTab !== 'preview') return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      const timerAll = window.setTimeout(
        () => setVisibleLines(scenario.answerLinesKeys.length),
        0
      )
      return () => window.clearTimeout(timerAll)
    }

    const timerA = window.setTimeout(() => setVisibleLines(2), 260)
    const timerB = window.setTimeout(() => setVisibleLines(3), 560)
    return () => {
      window.clearTimeout(timerA)
      window.clearTimeout(timerB)
    }
  }, [activeMode, consoleTab, replaySeed, scenario.answerLinesKeys.length])

  return (
    <div className='mx-auto mt-10 w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0F]/85 text-left shadow-[0_28px_80px_-24px_rgba(79,70,229,0.35)] backdrop-blur-2xl'>
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5'>
        <div
          role='tablist'
          aria-label={t('Interactive capability modes')}
          className='flex flex-wrap items-center gap-1.5'
        >
          {CAPABILITY_SCENARIOS.map((item) => {
            const isSelected = item.id === activeMode
            return (
              <button
                key={item.id}
                type='button'
                role='tab'
                aria-selected={isSelected}
                onClick={() => {
                  setActiveMode(item.id)
                  startStreamFromLineOne()
                }}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-all',
                  isSelected
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:bg-white/10 hover:text-white'
                )}
              >
                {t(item.labelKey)}
              </button>
            )
          })}
        </div>

        <div className='flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-0.5'>
          <button
            type='button'
            aria-pressed={consoleTab === 'preview'}
            onClick={() => setConsoleTab('preview')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              consoleTab === 'preview'
                ? 'bg-white/15 text-white'
                : 'text-white/55 hover:text-white'
            )}
          >
            <Sparkles className='size-3.5' aria-hidden='true' />
            {t('Live Stream')}
          </button>
          <button
            type='button'
            aria-pressed={consoleTab === 'sdk'}
            onClick={() => setConsoleTab('sdk')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              consoleTab === 'sdk'
                ? 'bg-white/15 text-white'
                : 'text-white/55 hover:text-white'
            )}
          >
            <Terminal className='size-3.5' aria-hidden='true' />
            {t('SDK Code')}
          </button>
        </div>
      </div>

      {consoleTab === 'preview' ? (
        <div className='space-y-4 p-4 sm:p-6'>
          <div className='flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3'>
            <div className='min-w-0'>
              <span className='font-mono text-[11px] tracking-wider text-white/45 uppercase'>
                {t('Prompt')}
              </span>
              <p className='mt-1 text-sm leading-relaxed text-white/90'>
                {t(scenario.promptKey)}
              </p>
            </div>
            <button
              type='button'
              onClick={startStreamFromLineOne}
              className='inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/75 transition-colors hover:bg-white/10 hover:text-white'
            >
              <RotateCcw className='size-3' aria-hidden='true' />
              {t('Replay')}
            </button>
          </div>

          <div className='rounded-xl border border-white/10 bg-white/[0.02]'>
            <button
              type='button'
              aria-expanded={traceOpen}
              onClick={() => setTraceOpen((prev) => !prev)}
              className='flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-white/70 transition-colors hover:text-white'
            >
              <span className='inline-flex items-center gap-2'>
                <span
                  aria-hidden='true'
                  className='size-1.5 rounded-full bg-indigo-400'
                />
                {t('Reasoning Trace')} ({scenario.reasoningSeconds}s)
              </span>
              <ChevronDown
                aria-hidden='true'
                className={cn(
                  'size-3.5 transition-transform duration-200',
                  traceOpen && 'rotate-180'
                )}
              />
            </button>
            {traceOpen && (
              <div className='space-y-1.5 border-t border-white/10 px-4 py-3 font-mono text-xs text-white/55'>
                {scenario.traceKeys.map((traceKey) => (
                  <div key={traceKey} className='flex items-start gap-2'>
                    <span className='text-indigo-400'>›</span>
                    <span>{t(traceKey)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className='space-y-2 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.04] p-4'>
            <div className='flex items-center justify-between text-xs text-white/50'>
              <span className='font-medium text-white/80'>
                {props.brandName} {t('Stream Output')}
              </span>
              <span className='font-mono'>{scenario.endpoint}</span>
            </div>
            <div className='space-y-1.5 font-mono text-xs leading-relaxed text-white/90 sm:text-[13px]'>
              {scenario.answerLinesKeys
                .slice(0, visibleLines)
                .map((lineKey) => (
                  <p key={lineKey}>{t(lineKey)}</p>
                ))}
            </div>
          </div>
        </div>
      ) : (
        <div className='space-y-3 p-4 sm:p-6'>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-1.5'>
              {SDK_LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type='button'
                  aria-pressed={sdkLang === item.id}
                  onClick={() => setSdkLang(item.id)}
                  className={cn(
                    'rounded-full px-3 py-1 font-mono text-xs transition-colors',
                    sdkLang === item.id
                      ? 'bg-white text-black'
                      : 'border border-white/10 text-white/65 hover:text-white'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <CopyButton
              value={sdkCode}
              variant='outline'
              size='sm'
              className='rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10'
            >
              <span className='text-xs'>{t('Copy')}</span>
            </CopyButton>
          </div>
          <pre className='overflow-x-auto rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs leading-relaxed text-sky-200'>
            <code>{sdkCode}</code>
          </pre>
        </div>
      )}

      <div className='flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-white/60 sm:px-5'>
        <div className='flex items-center gap-2'>
          <span aria-hidden='true'>{getLobeIcon(scenario.iconKey, 15)}</span>
          <span className='font-mono text-white/85'>{scenario.model}</span>
        </div>
        <div className='flex flex-wrap items-center gap-4 font-mono tabular-nums'>
          <span>TTFT: {formatNumber(scenario.ttftMs, intlLocale)}ms</span>
          <span>{formatNumber(scenario.tokensPerSec, intlLocale)} tok/s</span>
          <span className='inline-flex items-center gap-1.5 text-emerald-400'>
            <span
              aria-hidden='true'
              className='size-1.5 rounded-full bg-emerald-400'
            />
            200 OK
          </span>
        </div>
      </div>
    </div>
  )
}
