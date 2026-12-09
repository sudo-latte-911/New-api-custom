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
import { ASTRA_PALETTE_RGB, smoothstep } from './particle-types'

export type AstraSpriteSheet = {
  soft: HTMLCanvasElement[]
  flare: HTMLCanvasElement[]
}

function buildSoftStarSprite(
  rgb: readonly [number, number, number]
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = 24
  canvas.height = 24
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const img = ctx.createImageData(24, 24)
  const data = img.data
  const [cr, cg, cb] = rgb

  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      const nx = (x - 11.5) / 11.5
      const ny = (y - 11.5) / 11.5
      const dist = Math.hypot(nx, ny)
      if (dist >= 1) continue

      const disc = 1 - smoothstep(0.08, 1.0, dist)
      const alpha = Math.pow(disc, 2.85)
      const whiteCore = Math.pow(disc, 5.0) * 0.88

      const idx = (y * 24 + x) * 4
      data[idx] = Math.round(cr + (255 - cr) * whiteCore)
      data[idx + 1] = Math.round(cg + (255 - cg) * whiteCore)
      data[idx + 2] = Math.round(cb + (255 - cb) * whiteCore)
      data[idx + 3] = Math.round(alpha * 255)
    }
  }

  ctx.putImageData(img, 0, 0)
  return canvas
}

function buildFlareStarSprite(
  rgb: readonly [number, number, number]
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const img = ctx.createImageData(48, 48)
  const data = img.data
  const [cr, cg, cb] = rgb

  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const nx = (x - 23.5) / 23.5
      const ny = (y - 23.5) / 23.5
      const dist = Math.hypot(nx, ny)
      const disc = Math.max(0, 1 - smoothstep(0.05, 0.72, dist))
      const core = Math.pow(disc, 2.85)

      const hRay =
        Math.exp(-Math.abs(ny) * 27) * (1 - smoothstep(0.14, 1.0, Math.abs(nx)))
      const vRay =
        Math.exp(-Math.abs(nx) * 27) * (1 - smoothstep(0.14, 1.0, Math.abs(ny)))
      const rays = Math.max(hRay, vRay) * 0.35
      const alpha = Math.min(1, Math.max(core, rays))
      if (alpha <= 0.002) continue

      const whiteCore = Math.min(1, core * 0.92 + rays * 0.35)
      const idx = (y * 48 + x) * 4
      data[idx] = Math.round(cr + (255 - cr) * whiteCore)
      data[idx + 1] = Math.round(cg + (255 - cg) * whiteCore)
      data[idx + 2] = Math.round(cb + (255 - cb) * whiteCore)
      data[idx + 3] = Math.round(alpha * 255)
    }
  }

  ctx.putImageData(img, 0, 0)
  return canvas
}

export function createAstraStarSprites(): AstraSpriteSheet {
  if (typeof document === 'undefined') {
    return { soft: [], flare: [] }
  }

  const soft: HTMLCanvasElement[] = []
  const flare: HTMLCanvasElement[] = []

  for (const rgb of ASTRA_PALETTE_RGB) {
    const s = buildSoftStarSprite(rgb)
    const f = buildFlareStarSprite(rgb)
    if (!s || !f) return { soft: [], flare: [] }
    soft.push(s)
    flare.push(f)
  }

  return { soft, flare }
}
