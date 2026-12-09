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
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

interface AstraCtaSectionProps {
  brandName: string
  isAuthenticated: boolean
}

export function AstraCtaSection(props: AstraCtaSectionProps) {
  const { t } = useTranslation()

  const primaryHref = props.isAuthenticated ? '/dashboard' : '/sign-in'
  const primaryLabel = props.isAuthenticated
    ? t('Open Console')
    : t('Start Building')

  return (
    <section className='relative z-10 overflow-hidden px-4 py-20 sm:px-6 md:py-28'>
      <div className='relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-white/15 bg-white/[0.03] px-6 py-14 text-center backdrop-blur-2xl sm:px-12 sm:py-20'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -bottom-28 left-1/2 h-64 w-[80%] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500/35 via-sky-400/25 to-amber-300/20 blur-3xl'
        />

        <p className='relative z-10 font-mono text-xs tracking-[0.22em] text-indigo-300/85 uppercase'>
          {t('Ready for Production')}
        </p>
        <h2 className='relative z-10 mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-5xl'>
          {t('Deploy Frontier Intelligence with {{brand}}', {
            brand: props.brandName,
          })}
        </h2>
        <p className='relative z-10 mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base'>
          {t(
            'Create an API key in seconds, unify upstream model billing, and inspect real-time request telemetry from one monochrome console.'
          )}
        </p>

        <div className='relative z-10 mt-8 flex flex-wrap items-center justify-center gap-3'>
          <Button
            render={<Link to={primaryHref} />}
            className='h-11 rounded-full bg-white px-7 text-sm font-semibold text-black hover:bg-white/90'
          >
            {primaryLabel}
            <ArrowRight aria-hidden='true' className='ml-1.5 size-4' />
          </Button>
          <Button
            variant='outline'
            render={<Link to='/pricing' />}
            className='h-11 rounded-full border-white/15 bg-white/[0.05] px-7 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10 hover:text-white'
          >
            {t('Explore Model Square')}
          </Button>
        </div>
      </div>
    </section>
  )
}
