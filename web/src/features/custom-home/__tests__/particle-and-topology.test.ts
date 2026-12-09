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
import { describe, expect, it } from 'vitest'

import { buildLdlsRibbonLUTs, sampleRibbonAt } from '../lib/ldls-ribbon-paths'
import {
  createAstraStarField,
  createInitialSimState,
  restartAstraIntro,
  stepAstraSimulation,
  triggerParticleBurst,
} from '../lib/particle-engine'
import {
  computeScrollDispersion,
  computeSpiralTiltAngle,
  type PointerLensState,
} from '../lib/particle-types'
import {
  computeTopologyGeometry,
  type RectLike,
} from '../lib/topology-geometry'

describe('computeTopologyGeometry', () => {
  it('anchors transmission lines strictly outside card and core borders', () => {
    const stage: RectLike = {
      left: 100,
      right: 1180,
      top: 200,
      width: 1080,
      height: 360,
    }
    const core: RectLike = {
      left: 576,
      right: 704,
      top: 316,
      width: 128,
      height: 128,
    }
    const clients: Record<string, RectLike> = {
      cursor: { left: 100, right: 420, top: 210, width: 320, height: 64 },
      'claude-code': {
        left: 100,
        right: 420,
        top: 290,
        width: 320,
        height: 64,
      },
    }
    const upstreams: Record<string, RectLike> = {
      openai: { left: 860, right: 1180, top: 210, width: 320, height: 52 },
      claude: { left: 860, right: 1180, top: 280, width: 320, height: 52 },
    }

    const geo = computeTopologyGeometry({
      stage,
      core,
      clients,
      upstreams,
      clientIds: ['cursor', 'claude-code'],
      upstreamIds: ['openai', 'claude'],
    })

    expect(geo).not.toBeNull()
    const clientRightEdgeInStage = 420 - 100
    const coreLeftEdgeInStage = 576 - 100
    const coreRightEdgeInStage = 704 - 100
    const upstreamLeftEdgeInStage = 860 - 100

    for (const seg of geo?.clientPaths ?? []) {
      expect(seg.start.x).toBeGreaterThan(clientRightEdgeInStage)
      expect(seg.end.x).toBeLessThan(coreLeftEdgeInStage)
    }

    for (const seg of geo?.upstreamPaths ?? []) {
      expect(seg.start.x).toBeGreaterThan(coreRightEdgeInStage)
      expect(seg.end.x).toBeLessThan(upstreamLeftEdgeInStage)
    }
  })
})

describe('buildLdlsRibbonLUTs and scroll helpers', () => {
  it('constructs 15 variable-width Serif Italic glyph strands and stardust wisps spanning LDLS', () => {
    const strands = buildLdlsRibbonLUTs()
    expect(strands).toHaveLength(15)

    const glyphStrands = strands.filter((s) => s.role === 'glyph')
    const wispStrands = strands.filter((s) => s.role === 'wisp')
    expect(glyphStrands).toHaveLength(11)
    expect(wispStrands).toHaveLength(4)

    let minX = Infinity
    let maxX = -Infinity
    let minHw = Infinity
    let maxHw = 0
    for (const lut of glyphStrands) {
      for (const x of lut.px) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
      }
      for (const hw of lut.hw) {
        if (hw < minHw) minHw = hw
        if (hw > maxHw) maxHw = hw
      }
    }
    expect(minX).toBeLessThan(-0.75)
    expect(maxX).toBeGreaterThan(0.75)
    expect(maxHw / Math.max(minHw, 1e-4)).toBeGreaterThan(4.5)
  })

  it('computes scroll dispersion and spiral tilt across scroll travel', () => {
    expect(computeScrollDispersion(0, 760)).toBe(0)
    expect(computeScrollDispersion(16, 760)).toBe(0)
    const mid = computeScrollDispersion(380, 760)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    expect(computeScrollDispersion(900, 760)).toBe(1)

    expect(computeSpiralTiltAngle(0)).toBe(0)
    expect(computeSpiralTiltAngle(0.5)).toBeLessThan(-0.5)
    expect(computeSpiralTiltAngle(1)).toBeCloseTo(0, 5)
  })
})

describe('Astra 3D multi-ribbon starfield lifecycle', () => {
  it('converges on intro, disperses full-screen on scroll down, reconverges on scroll up, and coasts on pointer sweep', () => {
    const strands = buildLdlsRibbonLUTs()
    const stars = createAstraStarField(strands, 360, 0)
    const sim = createInitialSimState()
    const pointer: PointerLensState = {
      x: 640,
      y: 260,
      prevX: 640,
      prevY: 260,
      active: false,
      pressed: false,
      repelRadius: 156,
      lensRadius: 176,
    }

    const viewportW = 1280
    const viewportH = 800
    const anchorX = 640
    const anchorY = 260
    const glyphHalfW = 420

    const meanRibbonDist = () => {
      let total = 0
      let count = 0
      for (const s of stars) {
        const strand = strands[s.strandIndex]
        if (strand.role !== 'glyph') continue
        const prog =
          (((s.baseProgress + sim.elapsed * strand.flowSpeed) % 1) + 1) % 1
        const pt = sampleRibbonAt(strand, prog)
        const targetX = anchorX + pt.x * glyphHalfW
        const targetY = anchorY + pt.y * glyphHalfW
        total += Math.hypot(s.rx - targetX, s.ry - targetY)
        count += 1
      }
      return total / Math.max(1, count)
    }

    stepAstraSimulation(
      stars,
      strands,
      pointer,
      sim,
      viewportW,
      viewportH,
      anchorX,
      anchorY,
      glyphHalfW,
      0,
      0.016
    )
    const introScatterDist = meanRibbonDist()
    expect(introScatterDist).toBeGreaterThan(120)

    for (let i = 0; i < 160; i++) {
      stepAstraSimulation(
        stars,
        strands,
        pointer,
        sim,
        viewportW,
        viewportH,
        anchorX,
        anchorY,
        glyphHalfW,
        0,
        1 / 30
      )
    }
    const convergedDist = meanRibbonDist()
    expect(convergedDist).toBeLessThan(24)

    for (let i = 0; i < 60; i++) {
      stepAstraSimulation(
        stars,
        strands,
        pointer,
        sim,
        viewportW,
        viewportH,
        anchorX,
        anchorY,
        glyphHalfW,
        900,
        1 / 30
      )
    }
    expect(meanRibbonDist()).toBeGreaterThan(150)

    for (let i = 0; i < 75; i++) {
      stepAstraSimulation(
        stars,
        strands,
        pointer,
        sim,
        viewportW,
        viewportH,
        anchorX,
        anchorY,
        glyphHalfW,
        0,
        1 / 30
      )
    }
    expect(meanRibbonDist()).toBeLessThan(24)

    pointer.active = true
    pointer.prevX = anchorX - 60
    pointer.prevY = anchorY
    pointer.x = anchorX + 60
    pointer.y = anchorY + 12
    stepAstraSimulation(
      stars,
      strands,
      pointer,
      sim,
      viewportW,
      viewportH,
      anchorX,
      anchorY,
      glyphHalfW,
      0,
      1 / 30
    )
    const maxOffsetAfterSweep = Math.max(
      ...stars.map((s) => Math.hypot(s.offsetX, s.offsetY))
    )
    expect(maxOffsetAfterSweep).toBeGreaterThan(1.5)

    pointer.prevX = pointer.x
    pointer.prevY = pointer.y
    pointer.active = false
    for (let i = 0; i < 120; i++) {
      stepAstraSimulation(
        stars,
        strands,
        pointer,
        sim,
        viewportW,
        viewportH,
        anchorX,
        anchorY,
        glyphHalfW,
        0,
        1 / 30
      )
    }
    const maxOffsetAfterDecay = Math.max(
      ...stars.map((s) => Math.hypot(s.offsetX, s.offsetY))
    )
    expect(maxOffsetAfterDecay).toBeLessThan(0.5)

    triggerParticleBurst(stars, anchorX, anchorY, 240)
    const maxBurstVel = Math.max(
      ...stars.map((s) => Math.hypot(s.velX, s.velY))
    )
    expect(maxBurstVel).toBeGreaterThan(3)

    restartAstraIntro(sim)
    expect(sim.elapsed).toBe(0)
    expect(sim.introProgress).toBe(0)
  })
})
