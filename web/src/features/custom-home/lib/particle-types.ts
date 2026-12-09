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
export const ASTRA_PALETTE_RGB: ReadonlyArray<
  readonly [number, number, number]
> = [
  [109, 203, 244], // #6DCBF4 Ice-Sky Blue (36%)
  [122, 177, 254], // #7AB1FE Periwinkle Blue (16%)
  [248, 121, 21], // #F87915 Solar Flare Orange (12%)
  [250, 153, 76], // #FA994C Warm Amber (10%)
  [245, 246, 251], // #F5F6FB Starlight White (26%)
]

export type AstraStar = {
  strandIndex: number
  baseProgress: number
  acrossNorm: number
  haloOffset: number
  depthOffset: number
  scatterX: number
  scatterY: number
  scatterZ: number
  mass: number
  scale: number
  brightness: number
  opacity: number
  colorIndex: number
  twinklePhase: number
  twinkleRate: number
  isHero: boolean
  isBackground: boolean
  offsetX: number
  offsetY: number
  velX: number
  velY: number
  rx: number
  ry: number
  rSize: number
  rAlpha: number
}

export type PointerLensState = {
  x: number
  y: number
  prevX: number
  prevY: number
  active: boolean
  pressed: boolean
  repelRadius: number
  lensRadius: number
}

export type AstraSimState = {
  elapsed: number
  convergeDuration: number
  introProgress: number
  scrollProgress: number
  scatterProgress: number
  tiltAngle: number
  rotX: number
  rotY: number
  lensX: number
  lensY: number
  lensStrength: number
  railPresence: number
}

export function pickAstraColorIndex(u: number): number {
  if (u < 0.36) return 0
  if (u < 0.52) return 1
  if (u < 0.64) return 2
  if (u < 0.74) return 3
  return 4
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const span = Math.max(1e-6, edge1 - edge0)
  const t = Math.max(0, Math.min(1, (x - edge0) / span))
  return t * t * (3 - 2 * t)
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const span = Math.max(1e-6, edge1 - edge0)
  const t = Math.max(0, Math.min(1, (x - edge0) / span))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  const factor = 1 - Math.exp(-lambda * dt)
  const next = current + (target - current) * factor
  return Math.abs(target - next) <= 1e-4 ? target : next
}

export function computeScrollDispersion(
  scrollY: number,
  disperseDistance = 760
): number {
  if (scrollY <= 16) return 0
  return smoothstep(16, Math.max(240, disperseDistance), scrollY)
}

export function computeSpiralTiltAngle(scrollProgress: number): number {
  if (scrollProgress <= 0 || scrollProgress >= 1) return 0
  const maxTilt = (-52 * Math.PI) / 180
  const climb = Math.sin(
    Math.max(0, Math.min(1, scrollProgress / 0.75)) * Math.PI * 0.5
  )
  const settle = 1 - smootherstep(0.75, 1.0, scrollProgress)
  return maxTilt * climb * settle || 0
}
