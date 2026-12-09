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
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import { useEffect } from 'react'

export function AstraNebulaBackdrop() {
  const prefersReduced = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const parallaxX = useSpring(rawX, { stiffness: 45, damping: 24 })
  const parallaxY = useSpring(rawY, { stiffness: 45, damping: 24 })

  useEffect(() => {
    if (prefersReduced) return

    const handleMove = (event: PointerEvent) => {
      const nx = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 28
      const ny = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 20
      rawX.set(nx)
      rawY.set(ny)
    }

    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [prefersReduced, rawX, rawY])

  return (
    <div
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black'
    >
      <motion.div
        className='absolute -inset-12'
        style={{
          x: prefersReduced ? 0 : parallaxX,
          y: prefersReduced ? 0 : parallaxY,
          background:
            'radial-gradient(ellipse farthest-corner at center, transparent 0%, rgba(35, 67, 95, 0.08) 28%, rgba(35, 67, 95, 0.25) 55%, rgba(35, 67, 95, 0.55) 100%)',
        }}
      />
      <div className='astra-nebula-layer-a absolute -top-48 -left-32 h-[560px] w-[68vw] max-w-[900px] rounded-full opacity-55 blur-[120px]' />
      <div className='astra-nebula-layer-b absolute -top-32 -right-32 h-[500px] w-[58vw] max-w-[780px] rounded-full opacity-45 blur-[120px]' />
      <div
        className='absolute inset-0'
        style={{
          background:
            'radial-gradient(circle, transparent 47%, rgba(0, 0, 0, 0.2) 72%, rgba(0, 0, 0, 0.8) 100%)',
        }}
      />
    </div>
  )
}
