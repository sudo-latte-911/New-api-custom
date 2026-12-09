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
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'
import { RichContent } from '@/components/rich-content'
import { useTheme } from '@/context/theme-provider'
import { useHomePageContent } from '@/features/home/hooks'
import { useSystemConfig } from '@/hooks/use-system-config'
import { DEFAULT_SYSTEM_NAME } from '@/lib/constants'
import { isLikelyHtml } from '@/lib/content-format'
import { useAuthStore } from '@/stores/auth-store'

import { AstraCtaSection } from './components/astra-cta-section'
import { AstraHeroSection } from './components/astra-hero-section'
import { AstraModelMatrix } from './components/astra-model-matrix'
import { AstraNebulaBackdrop } from './components/astra-nebula-backdrop'
import { AstraParticleCanvas } from './components/astra-particle-canvas'
import { AstraRoutingTopology } from './components/astra-routing-topology'
import { AstraSpotlightBento } from './components/astra-spotlight-bento'

export function CustomHome() {
  const { i18n, t } = useTranslation()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const heroWordmarkRef = useRef<HTMLHeadingElement>(null)
  const [replayKey, setReplayKey] = useState(0)
  const { resolvedTheme } = useTheme()
  const isAuthenticated = useAuthStore((s) => !!s.auth.user)
  const { systemName } = useSystemConfig()
  const { content, isLoaded, isUrl } = useHomePageContent()

  const brandName =
    systemName && systemName !== DEFAULT_SYSTEM_NAME ? systemName : 'LDLS'

  const syncIframePreferences = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { themeMode: resolvedTheme },
        '*'
      )
      iframeRef.current?.contentWindow?.postMessage(
        { lang: i18n.language },
        '*'
      )
    } catch {
      // Cross-origin frames may reject access while navigating.
    }
  }, [i18n.language, resolvedTheme])

  useEffect(() => {
    if (isUrl) {
      syncIframePreferences()
    }
  }, [isUrl, syncIframePreferences])

  if (!isLoaded) {
    return (
      <div className='dark ldls-astra-home bg-background text-foreground'>
        <PublicLayout
          showMainContainer={false}
          showThemeSwitch={false}
          siteName={brandName}
        >
          <main className='flex min-h-screen items-center justify-center'>
            <div className='text-muted-foreground text-sm'>
              {t('Loading...')}
            </div>
          </main>
        </PublicLayout>
      </div>
    )
  }

  if (content) {
    if (isUrl) {
      return (
        <PublicLayout showMainContainer={false} siteName={brandName}>
          <iframe
            ref={iframeRef}
            src={content}
            className='h-screen w-full border-none'
            title={t('Custom Home Page')}
            sandbox='allow-forms allow-popups allow-popups-to-escape-sandbox allow-scripts allow-top-navigation-by-user-activation'
            onLoad={syncIframePreferences}
          />
        </PublicLayout>
      )
    }

    if (isLikelyHtml(content)) {
      return (
        <PublicLayout showMainContainer={false} siteName={brandName}>
          <RichContent
            mode='html'
            htmlVariant='isolated'
            content={content}
            className='custom-home-content'
          />
        </PublicLayout>
      )
    }

    return (
      <PublicLayout siteName={brandName}>
        <div className='mx-auto max-w-6xl px-4 py-8'>
          <RichContent
            mode='markdown'
            content={content}
            className='custom-home-content'
          />
        </div>
      </PublicLayout>
    )
  }

  return (
    <div className='dark ldls-astra-home bg-background text-foreground'>
      <PublicLayout
        showMainContainer={false}
        showThemeSwitch={false}
        siteName={brandName}
      >
        <AstraNebulaBackdrop />
        <AstraParticleCanvas
          anchorRef={heroWordmarkRef}
          replayKey={replayKey}
        />
        <main className='relative z-10'>
          <AstraHeroSection
            brandName={brandName}
            isAuthenticated={isAuthenticated}
            wordmarkRef={heroWordmarkRef}
            onReplayParticles={() => setReplayKey((v) => v + 1)}
          />
          <AstraModelMatrix />
          <AstraRoutingTopology brandName={brandName} />
          <AstraSpotlightBento />
          <AstraCtaSection
            brandName={brandName}
            isAuthenticated={isAuthenticated}
          />
        </main>
        <Footer name={brandName} />
      </PublicLayout>
    </div>
  )
}
