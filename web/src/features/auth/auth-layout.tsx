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
import { useTranslation } from 'react-i18next'

import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'
import { DEFAULT_SYSTEM_NAME } from '@/lib/constants'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()
  const { systemName, logo, loading } = useSystemConfig()
  const displayBrandName =
    systemName && systemName !== DEFAULT_SYSTEM_NAME ? systemName : 'LDLS'

  return (
    <div className='relative grid h-svh max-w-none overflow-hidden'>
      <div
        aria-hidden='true'
        className='ldls-astra-auth-backdrop pointer-events-none fixed inset-0'
      />
      <div
        aria-hidden='true'
        className='ldls-astra-grid pointer-events-none fixed inset-0 opacity-70'
      />
      <Link
        to='/'
        className='relative z-10 flex items-center gap-2 transition-opacity hover:opacity-80 sm:absolute sm:top-8 sm:left-8'
      >
        <div className='relative m-4 flex h-8 w-8 sm:m-0'>
          {loading ? (
            <Skeleton className='absolute inset-0 rounded-full' />
          ) : (
            <img
              src={logo}
              alt={t('Logo')}
              className='h-8 w-8 rounded-full object-cover'
            />
          )}
        </div>
        {loading ? (
          <Skeleton className='h-6 w-24' />
        ) : (
          <h1 className='text-xl font-medium tracking-tight'>
            {displayBrandName}
          </h1>
        )}
      </Link>
      <div className='relative z-10 container flex items-center pt-4 sm:pt-0'>
        <div className='ldls-astra-auth-card mx-auto flex w-full flex-col justify-center space-y-2 rounded-3xl px-5 py-8 sm:w-[460px] sm:p-9'>
          {children}
        </div>
      </div>
    </div>
  )
}
