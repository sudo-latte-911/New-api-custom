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
import { type RibbonStrandLUT, sampleRibbonAt } from './ldls-ribbon-paths'
import {
  type AstraSimState,
  type AstraStar,
  computeScrollDispersion,
  computeSpiralTiltAngle,
  dampValue,
  pickAstraColorIndex,
  type PointerLensState,
  smootherstep,
  smoothstep,
} from './particle-types'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000
  }
}

export function createInitialSimState(): AstraSimState {
  return {
    elapsed: 0,
    convergeDuration: 4.5,
    introProgress: 0,
    scrollProgress: 0,
    scatterProgress: 0,
    tiltAngle: 0,
    rotX: 0,
    rotY: 0,
    lensX: 0,
    lensY: 0,
    lensStrength: 0,
    railPresence: 0,
  }
}

export function restartAstraIntro(sim: AstraSimState): void {
  sim.elapsed = 0
  sim.introProgress = 0
}

export function createAstraStarField(
  strands: RibbonStrandLUT[],
  ribbonStarCount = 2900,
  backgroundStarCount = 240
): AstraStar[] {
  const rng = mulberry32(0x243f6a88)
  const colorRng = mulberry32(0xa4093822)
  const stars: AstraStar[] = []

  const weights = strands.map(
    (s) => s.totalArea * (s.role === 'wisp' ? 0.82 : 1.0)
  )
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1

  for (let i = 0; i < strands.length; i++) {
    const strand = strands[i]
    const count = Math.max(
      22,
      Math.round((weights[i] / totalWeight) * ribbonStarCount)
    )
    const isWisp = strand.role === 'wisp'
    let heroRate = 0
    if (isWisp) {
      heroRate = 0.032
    } else if (strand.meanHalfWidth >= 0.015) {
      heroRate = 0.048
    }

    for (let j = 0; j < count; j++) {
      const u = (j + 0.12 + 0.76 * rng()) / count
      const bell = Math.sin(u * Math.PI)
      const isHalo = isWisp || rng() < 0.15
      const acrossNorm = (rng() * 2 - 1) * (0.72 + 0.28 * rng())
      const haloSpan = isWisp ? 0.022 : 0.014
      const haloOffset = isHalo
        ? (rng() + rng() - 1) * haloSpan
        : (rng() - 0.5) * 0.002
      const depthOffset =
        (rng() + rng() - 1) * (strand.meanHalfWidth * 0.7 + 0.006)

      const isHero = rng() < heroRate * (0.35 + 0.65 * bell)
      const scale = isHero
        ? 0.85 + rng() * 0.95
        : 0.22 + Math.pow(rng(), 2.1) * 0.72

      let baseBrightness = 0.78 + rng() * 0.72
      if (isHero) {
        baseBrightness = 1.65 + rng() * 1.15
      } else if (isWisp) {
        baseBrightness = 0.55 + rng() * 0.65
      }
      const brightness = baseBrightness * (isHalo && !isHero ? 0.86 : 1)

      let opacity = 0.68 + rng() * 0.3
      if (isWisp) {
        opacity = 0.42 + rng() * 0.36
      } else if (isHalo && !isHero) {
        opacity = 0.44 + rng() * 0.36
      }

      stars.push({
        strandIndex: i,
        baseProgress: u,
        acrossNorm,
        haloOffset,
        depthOffset,
        scatterX: rng(),
        scatterY: rng(),
        scatterZ: rng(),
        mass: 0.65 + rng() * 1.75,
        scale,
        brightness,
        opacity,
        colorIndex: pickAstraColorIndex(colorRng()),
        twinklePhase: rng() * Math.PI * 2,
        twinkleRate: 0.6 + rng() * 0.9,
        isHero,
        isBackground: false,
        offsetX: 0,
        offsetY: 0,
        velX: 0,
        velY: 0,
        rx: 0,
        ry: 0,
        rSize: 0,
        rAlpha: 0,
      })
    }
  }

  for (let k = 0; k < backgroundStarCount; k++) {
    stars.push({
      strandIndex: 0,
      baseProgress: 0,
      acrossNorm: 0,
      haloOffset: 0,
      depthOffset: 0,
      scatterX: rng(),
      scatterY: rng(),
      scatterZ: rng(),
      mass: 0.8 + rng() * 1.4,
      scale: 0.26 + rng() * 0.68,
      brightness: 0.45 + rng() * 0.65,
      opacity: 0.2 + rng() * 0.32,
      colorIndex: pickAstraColorIndex(colorRng()),
      twinklePhase: rng() * Math.PI * 2,
      twinkleRate: 0.5 + rng() * 0.8,
      isHero: false,
      isBackground: true,
      offsetX: 0,
      offsetY: 0,
      velX: 0,
      velY: 0,
      rx: 0,
      ry: 0,
      rSize: 0,
      rAlpha: 0,
    })
  }

  return stars
}

export function stepAstraSimulation(
  stars: AstraStar[],
  strands: RibbonStrandLUT[],
  pointer: PointerLensState,
  sim: AstraSimState,
  viewportW: number,
  viewportH: number,
  anchorX: number,
  anchorY: number,
  glyphHalfW: number,
  scrollY: number,
  dt: number
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt))
  sim.elapsed += safeDt
  sim.introProgress = Math.min(1, sim.elapsed / sim.convergeDuration)

  const disperseDist = Math.max(420, viewportH * 0.78)
  const targetScroll = Math.max(0, Math.min(1, scrollY / disperseDist))
  const targetScatter = computeScrollDispersion(scrollY, disperseDist)

  sim.scrollProgress = dampValue(sim.scrollProgress, targetScroll, 6.5, safeDt)
  sim.scatterProgress = dampValue(
    sim.scatterProgress,
    targetScatter,
    6.0,
    safeDt
  )
  sim.tiltAngle = dampValue(
    sim.tiltAngle,
    computeSpiralTiltAngle(sim.scrollProgress),
    6.0,
    safeDt
  )
  sim.railPresence = smoothstep(0.18, 0.78, sim.scatterProgress)

  const spinScale =
    (1 - sim.scatterProgress) * smoothstep(0.55, 1.0, sim.introProgress)
  const targetRotY = pointer.active
    ? ((pointer.x / Math.max(viewportW, 1)) * 2 - 1) * 0.2 * spinScale
    : 0
  const targetRotX = pointer.active
    ? -((pointer.y / Math.max(viewportH, 1)) * 2 - 1) * 0.14 * spinScale
    : 0
  sim.rotX = dampValue(sim.rotX, targetRotX, 5.5, safeDt)
  sim.rotY = dampValue(sim.rotY, targetRotY, 5.5, safeDt)

  sim.lensX = pointer.active
    ? dampValue(sim.lensX, pointer.x, 7.5, safeDt)
    : anchorX
  sim.lensY = pointer.active
    ? dampValue(sim.lensY, pointer.y, 7.5, safeDt)
    : anchorY
  sim.lensStrength = dampValue(
    sim.lensStrength,
    pointer.active ? 1 : 0,
    6,
    safeDt
  )

  const segX = pointer.x - pointer.prevX
  const segY = pointer.y - pointer.prevY
  const segLenSq = segX * segX + segY * segY
  const hasImpulse = pointer.active && !pointer.pressed && segLenSq > 0.25

  const tiltCos = Math.cos(sim.tiltAngle)
  const tiltSin = Math.sin(sim.tiltAngle)
  const cosX = Math.cos(sim.rotX)
  const sinX = Math.sin(sim.rotX)
  const cosY = Math.cos(sim.rotY)
  const sinY = Math.sin(sim.rotY)
  const retDecay = Math.exp(-safeDt * 2.4)
  const sizeScale = Math.max(0.58, Math.min(1.12, glyphHalfW / 440))

  for (const s of stars) {
    const depth = s.scatterZ
    const speedDrift = (0.4 + 0.4 * depth) * sim.elapsed
    const phaseX = s.scatterX * Math.PI * 2 + s.scatterY * 2.7
    const phaseY = s.scatterY * Math.PI * 2 + depth * 3.1
    const driftAmt = (12 + 28 * depth) * (0.25 + 0.75 * sim.scatterProgress)
    const parallax = scrollY * (0.06 + 0.22 * depth * depth)

    const dxFull =
      s.scatterX * viewportW +
      (Math.sin(phaseX + speedDrift) - Math.sin(phaseX)) * driftAmt
    const rawY =
      s.scatterY * viewportH +
      (Math.cos(phaseY + speedDrift * 0.73) - Math.cos(phaseY)) * driftAmt -
      parallax -
      Math.sin(sim.scatterProgress * Math.PI) * (24 + depth * 56)
    const dyFull = ((rawY % viewportH) + viewportH) % viewportH

    let px = dxFull
    let py = dyFull
    let endVis = 1

    if (!s.isBackground) {
      const strand = strands[s.strandIndex]
      const flowProg =
        (((s.baseProgress + sim.elapsed * strand.flowSpeed) % 1) + 1) % 1
      const pt = sampleRibbonAt(strand, flowProg)

      const across = pt.hw * s.acrossNorm + s.haloOffset
      const x0 = pt.x + pt.nx * across
      const y0 = pt.y + pt.ny * across
      const z0 = pt.z + s.depthOffset

      const yTilt = y0 * tiltCos - z0 * tiltSin
      const zTilt = y0 * tiltSin + z0 * tiltCos

      const xSpin = x0 * cosY + zTilt * sinY
      const zSpin = -x0 * sinY + zTilt * cosY
      const ySpin = yTilt * cosX - zSpin * sinX
      const zFinal = yTilt * sinX + zSpin * cosX

      const fovScale = 3.6 / Math.max(1.2, 3.6 - zFinal * 0.6)
      const formedX = anchorX + xSpin * glyphHalfW * fovScale
      const formedY = anchorY + ySpin * glyphHalfW * fovScale

      const ribbonVis =
        strand.role === 'wisp'
          ? smoothstep(0, 0.12, flowProg) * (1 - smoothstep(0.82, 1, flowProg))
          : 0.9 +
            0.1 *
              smoothstep(0, 0.02, flowProg) *
              (1 - smoothstep(0.98, 1, flowProg))
      endVis = ribbonVis + (1 - ribbonVis) * sim.scatterProgress

      px = formedX + (dxFull - formedX) * sim.scatterProgress
      py = formedY + (dyFull - formedY) * sim.scatterProgress

      if (sim.introProgress < 1) {
        const start = 0.12 + depth * 0.18
        const dur = 0.56 + s.scatterY * 0.12
        const sp = smootherstep(start, start + dur, sim.introProgress)
        const pull = 0.5 * sp + 0.5 * Math.sin(sp * Math.PI * 0.5)
        const rotAng = Math.sin(pull * Math.PI) * (0.46 + depth * 0.22)
        const ca = Math.cos(rotAng)
        const sa = Math.sin(rotAng)
        const ox = dxFull - anchorX
        const oy = dyFull - anchorY
        const orbX = anchorX + ox * ca - oy * sa
        const orbY = anchorY + ox * sa + oy * ca

        px = orbX + (px - orbX) * pull
        py = orbY + (py - orbY) * pull
        endVis *= 0.25 + 0.75 * smoothstep(0, 0.35, sp + 0.15)
      }
    }

    if (hasImpulse) {
      const cx = px + s.offsetX - pointer.prevX
      const cy = py + s.offsetY - pointer.prevY
      const proj = Math.max(0, Math.min(1, (cx * segX + cy * segY) / segLenSq))
      const dist = Math.hypot(cx - segX * proj, cy - segY * proj)
      if (dist < pointer.repelRadius) {
        const w = Math.pow(1 - smoothstep(0, pointer.repelRadius, dist), 2)
        const impX = Math.max(-28, Math.min(28, segX))
        const impY = Math.max(-28, Math.min(28, segY))
        s.velX += ((impX * 0.5 - impY * 0.16) * w) / s.mass
        s.velY += ((impY * 0.5 + impX * 0.16) * w) / s.mass
      }
    }

    const drag = 2.3 / Math.sqrt(s.mass)
    const velDecay = Math.exp(-drag * safeDt * 2.3)
    s.velX *= velDecay
    s.velY *= velDecay
    s.offsetX = s.offsetX * retDecay + s.velX * safeDt * 52
    s.offsetY = s.offsetY * retDecay + s.velY * safeDt * 52

    px += s.offsetX
    py += s.offsetY

    let lensBoost = 0
    if (sim.lensStrength > 0.005) {
      const ldx = px - sim.lensX
      const ldy = py - sim.lensY
      const lDist = Math.hypot(ldx, ldy)
      if (lDist < pointer.lensRadius) {
        const lensW =
          (1 - smoothstep(0, pointer.lensRadius, lDist)) * sim.lensStrength
        px += ldx * lensW * 0.18
        py += ldy * lensW * 0.18
        lensBoost = lensW
      }
    }

    const twinkle =
      0.86 +
      0.14 * Math.sin(s.twinklePhase + sim.elapsed * 0.65 * s.twinkleRate)
    const railDim = s.isBackground
      ? 1
      : 1 -
        sim.railPresence * (Math.abs(px - viewportW * 0.5) < 340 ? 0.42 : 0.12)

    s.rx = px
    s.ry = py
    s.rSize = s.isHero
      ? (1.35 + s.scale * 1.65 * endVis) *
        sizeScale *
        (1 + lensBoost * 0.35) *
        1.45
      : (0.88 + s.scale * 1.52 * endVis) * sizeScale * (1 + lensBoost * 0.32)
    s.rAlpha = Math.max(
      0,
      Math.min(
        1,
        s.opacity * endVis * twinkle * (0.72 + lensBoost * 0.45) * railDim
      )
    )
  }
}

export function triggerParticleBurst(
  stars: AstraStar[],
  bx: number,
  by: number,
  radius = 240
): void {
  for (const s of stars) {
    const dx = s.rx - bx
    const dy = s.ry - by
    const dist = Math.hypot(dx, dy)
    if (dist < radius) {
      const strength = (Math.pow(1 - dist / radius, 1.4) * 16) / s.mass
      const angle = dist > 0.01 ? Math.atan2(dy, dx) : Math.PI * 0.25
      s.velX += Math.cos(angle) * strength - Math.sin(angle) * strength * 0.35
      s.velY += Math.sin(angle) * strength + Math.cos(angle) * strength * 0.35
    }
  }
}
