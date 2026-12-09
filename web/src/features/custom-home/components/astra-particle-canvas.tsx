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
import { type RefObject, useEffect, useRef } from 'react'

import { buildLdlsRibbonLUTs } from '../lib/ldls-ribbon-paths'
import {
  createAstraStarField,
  createInitialSimState,
  restartAstraIntro,
  stepAstraSimulation,
  triggerParticleBurst,
} from '../lib/particle-engine'
import { createAstraStarSprites } from '../lib/particle-sampler'
import {
  ASTRA_PALETTE_RGB,
  type AstraSimState,
  type AstraStar,
  type PointerLensState,
} from '../lib/particle-types'

interface AstraParticleCanvasProps {
  anchorRef: RefObject<HTMLElement | null>
  replayKey?: number
}

export function AstraParticleCanvas(props: AstraParticleCanvasProps) {
  const prefersReduced = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const starsRef = useRef<AstraStar[]>([])
  const simRef = useRef<AstraSimState>(createInitialSimState())
  const pointerRef = useRef<PointerLensState>({
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    active: false,
    pressed: false,
    repelRadius: 156,
    lensRadius: 176,
  })

  useEffect(() => {
    if (props.replayKey && props.replayKey > 0) {
      restartAstraIntro(simRef.current)
    }
  }, [props.replayKey])

  useEffect(() => {
    if (prefersReduced) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const strands = buildLdlsRibbonLUTs()
    if (starsRef.current.length === 0) {
      starsRef.current = createAstraStarField(strands)
    }
    const sprites = createAstraStarSprites()

    let viewportW = Math.max(320, window.innerWidth)
    let viewportH = Math.max(320, window.innerHeight)
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0
    let lastTime = performance.now()

    const resizeCanvas = () => {
      viewportW = Math.max(320, window.innerWidth)
      viewportH = Math.max(320, window.innerHeight)
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(viewportW * dpr)
      canvas.height = Math.floor(viewportH * dpr)
    }

    resizeCanvas()

    const handlePointerMove = (event: PointerEvent) => {
      const p = pointerRef.current
      if (!p.active) {
        p.prevX = event.clientX
        p.prevY = event.clientY
      }
      p.x = event.clientX
      p.y = event.clientY
      p.active = true
      p.pressed = event.buttons > 0
    }

    const handlePointerLeave = () => {
      pointerRef.current.active = false
      pointerRef.current.pressed = false
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (
        target instanceof Element &&
        target.closest(
          'button, a, input, textarea, select, [role="tab"], [role="button"]'
        )
      ) {
        return
      }
      triggerParticleBurst(starsRef.current, event.clientX, event.clientY, 240)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerout', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    window.addEventListener('resize', resizeCanvas, { passive: true })

    const renderLoop = (now: number) => {
      const dt = (now - lastTime) / 1000
      lastTime = now

      const scrollY = window.scrollY || 0
      const rect = props.anchorRef.current?.getBoundingClientRect()
      const anchorX = rect ? rect.left + rect.width / 2 : viewportW / 2
      const anchorY = rect ? rect.top + rect.height / 2 : viewportH * 0.36
      const glyphHalfW = Math.min(viewportW * 0.44, (rect?.width ?? 900) * 0.48)

      const pointer = pointerRef.current
      const sim = simRef.current

      stepAstraSimulation(
        starsRef.current,
        strands,
        pointer,
        sim,
        viewportW,
        viewportH,
        anchorX,
        anchorY,
        glyphHalfW,
        scrollY,
        dt
      )

      pointer.prevX = pointer.x
      pointer.prevY = pointer.y

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, viewportW, viewportH)
      ctx.globalCompositeOperation = 'lighter'

      for (const s of starsRef.current) {
        if (s.rAlpha <= 0.01) continue
        if (s.rx < -28 || s.rx > viewportW + 28) continue
        if (s.ry < -28 || s.ry > viewportH + 28) continue

        const sheet = s.isHero ? sprites.flare : sprites.soft
        const sprite = sheet[s.colorIndex]
        if (sprite) {
          ctx.globalAlpha = s.rAlpha
          const drawSize = s.rSize * (s.isHero ? 3.15 : 2.15)
          ctx.drawImage(
            sprite,
            s.rx - drawSize * 0.5,
            s.ry - drawSize * 0.5,
            drawSize,
            drawSize
          )
        } else {
          const rgb = ASTRA_PALETTE_RGB[s.colorIndex]
          ctx.globalAlpha = 1
          ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${s.rAlpha.toFixed(3)})`
          ctx.beginPath()
          ctx.arc(s.rx, s.ry, s.rSize * 0.55, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      rafId = window.requestAnimationFrame(renderLoop)
    }

    rafId = window.requestAnimationFrame(renderLoop)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerout', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', resizeCanvas)
    }
  }, [prefersReduced, props.anchorRef])

  if (prefersReduced) {
    return null
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 z-[5] h-screen w-screen'
    />
  )
}
