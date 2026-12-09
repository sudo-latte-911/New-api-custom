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
import { useReducedMotion } from 'motion/react'
import type { RefObject } from 'react'

import { cn } from '@/lib/utils'

interface AstraParticleTitleProps {
  text: string
  wordmarkRef?: RefObject<HTMLHeadingElement | null>
  className?: string
}

export function AstraParticleTitle(props: AstraParticleTitleProps) {
  const prefersReduced = useReducedMotion()

  return (
    <h1
      ref={props.wordmarkRef}
      className={cn(
        'relative mx-auto flex h-[220px] w-full max-w-5xl items-center justify-center select-none sm:h-[300px] md:h-[370px]',
        props.className
      )}
    >
      <span className='sr-only'>{props.text}</span>
      {prefersReduced && (
        <span
          aria-hidden='true'
          className="bg-gradient-to-b from-white via-sky-200 to-amber-200 bg-clip-text font-['Didot','Bodoni_MT','Cormorant_Garamond','Georgia',serif] text-[clamp(4.5rem,13vw,9.5rem)] leading-none font-normal tracking-[0.1em] text-transparent italic"
        >
          {props.text}
        </span>
      )}
    </h1>
  )
}
