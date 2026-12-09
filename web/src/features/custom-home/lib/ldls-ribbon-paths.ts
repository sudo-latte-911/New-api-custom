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
export type RibbonRole = 'glyph' | 'wisp'

type CubicWidthSeg = {
  p0: [number, number]
  p1: [number, number]
  p2: [number, number]
  p3: [number, number]
  w0: number
  w1: number
}

type StrandSpec = {
  id: string
  role: RibbonRole
  depth: number
  depthPhase: number
  flowDir: 1 | -1
  segments: CubicWidthSeg[]
}

export type RibbonStrandLUT = {
  id: string
  role: RibbonRole
  px: Float32Array
  py: Float32Array
  pz: Float32Array
  hw: Float32Array
  nx: Float32Array
  ny: Float32Array
  depth: number
  flowSpeed: number
  totalLength: number
  totalArea: number
  meanHalfWidth: number
}

const LUT_SAMPLES = 384
const SEG_OVERSAMPLE = 64
const ITALIC_SLANT = 0.205
const SCALE_X = 0.94

function italicPt(u: number, y: number): [number, number] {
  return [(u - y * ITALIC_SLANT) * SCALE_X, y]
}

function seg(
  u0: number,
  y0: number,
  u1: number,
  y1: number,
  u2: number,
  y2: number,
  u3: number,
  y3: number,
  w0: number,
  w1: number
): CubicWidthSeg {
  return {
    p0: italicPt(u0, y0),
    p1: italicPt(u1, y1),
    p2: italicPt(u2, y2),
    p3: italicPt(u3, y3),
    w0,
    w1,
  }
}

function buildItalicL(
  prefix: string,
  uStem: number,
  phaseOffset: number
): StrandSpec[] {
  const uLeft = uStem - 0.096
  const uTopRight = uStem + 0.098
  const uArmMid = uStem + 0.135
  const uArmEnd = uStem + 0.232
  const uBeakTip = uStem + 0.278

  return [
    {
      id: `${prefix}-stem`,
      role: 'glyph',
      depth: 0.64,
      depthPhase: 0.14 + phaseOffset,
      flowDir: 1,
      segments: [
        seg(
          uStem,
          -0.278,
          uStem,
          -0.09,
          uStem,
          0.09,
          uStem,
          0.278,
          0.032,
          0.032
        ),
      ],
    },
    {
      id: `${prefix}-top-serif`,
      role: 'glyph',
      depth: -0.38,
      depthPhase: 0.62 + phaseOffset,
      flowDir: -1,
      segments: [
        seg(
          uStem,
          -0.208,
          uStem - 0.006,
          -0.254,
          uStem - 0.022,
          -0.277,
          uLeft,
          -0.28,
          0.011,
          0.0055
        ),
        seg(
          uLeft,
          -0.28,
          uStem - 0.03,
          -0.28,
          uStem + 0.03,
          -0.28,
          uTopRight,
          -0.28,
          0.0055,
          0.0055
        ),
        seg(
          uTopRight,
          -0.28,
          uStem + 0.022,
          -0.277,
          uStem + 0.006,
          -0.254,
          uStem,
          -0.208,
          0.0055,
          0.011
        ),
      ],
    },
    {
      id: `${prefix}-base-swash`,
      role: 'glyph',
      depth: 0.46,
      depthPhase: 0.36 + phaseOffset,
      flowDir: 1,
      segments: [
        seg(
          uLeft,
          0.28,
          uStem - 0.025,
          0.28,
          uStem + 0.055,
          0.278,
          uArmMid,
          0.281,
          0.0055,
          0.0075
        ),
        seg(
          uArmMid,
          0.281,
          uStem + 0.188,
          0.284,
          uArmEnd,
          0.282,
          uBeakTip,
          0.154,
          0.0075,
          0.006
        ),
        seg(
          uBeakTip,
          0.154,
          uStem + 0.246,
          0.238,
          uStem + 0.212,
          0.277,
          uStem + 0.145,
          0.28,
          0.0095,
          0.0065
        ),
        seg(
          uStem + 0.145,
          0.28,
          uStem + 0.042,
          0.279,
          uStem + 0.007,
          0.256,
          uStem,
          0.198,
          0.0065,
          0.012
        ),
      ],
    },
  ]
}

const LDLS_STRAND_SPECS: StrandSpec[] = [
  ...buildItalicL('L1', -0.785, 0),
  {
    id: 'D-stem',
    role: 'glyph',
    depth: 0.72,
    depthPhase: 0.24,
    flowDir: -1,
    segments: [
      seg(
        -0.295,
        -0.278,
        -0.295,
        -0.09,
        -0.295,
        0.09,
        -0.295,
        0.278,
        0.032,
        0.032
      ),
    ],
  },
  {
    id: 'D-bowl',
    role: 'glyph',
    depth: -0.56,
    depthPhase: 0.58,
    flowDir: 1,
    segments: [
      seg(
        -0.295,
        -0.212,
        -0.308,
        -0.274,
        -0.338,
        -0.28,
        -0.39,
        -0.28,
        0.011,
        0.0055
      ),
      seg(
        -0.39,
        -0.28,
        -0.225,
        -0.282,
        -0.072,
        -0.286,
        0.014,
        -0.196,
        0.0055,
        0.024
      ),
      seg(
        0.014,
        -0.196,
        0.084,
        -0.122,
        0.096,
        -0.056,
        0.096,
        0.0,
        0.024,
        0.036
      ),
      seg(0.096, 0.0, 0.096, 0.064, 0.082, 0.134, 0.008, 0.204, 0.036, 0.023),
      seg(
        0.008,
        0.204,
        -0.076,
        0.284,
        -0.22,
        0.282,
        -0.39,
        0.28,
        0.023,
        0.0055
      ),
      seg(
        -0.39,
        0.28,
        -0.338,
        0.28,
        -0.308,
        0.274,
        -0.295,
        0.212,
        0.0055,
        0.011
      ),
    ],
  },
  ...buildItalicL('L2', 0.265, 0.28),
  {
    id: 'S-spine',
    role: 'glyph',
    depth: 0.76,
    depthPhase: 0.32,
    flowDir: 1,
    segments: [
      seg(
        0.974,
        -0.166,
        0.962,
        -0.252,
        0.902,
        -0.292,
        0.822,
        -0.292,
        0.0065,
        0.008
      ),
      seg(
        0.822,
        -0.292,
        0.732,
        -0.292,
        0.678,
        -0.236,
        0.682,
        -0.16,
        0.008,
        0.026
      ),
      seg(
        0.682,
        -0.16,
        0.686,
        -0.086,
        0.758,
        -0.044,
        0.83,
        -0.004,
        0.026,
        0.034
      ),
      seg(0.83, -0.004, 0.908, 0.038, 0.974, 0.084, 0.97, 0.166, 0.034, 0.027),
      seg(0.97, 0.166, 0.966, 0.248, 0.898, 0.292, 0.808, 0.292, 0.027, 0.008),
      seg(0.808, 0.292, 0.722, 0.292, 0.668, 0.248, 0.66, 0.166, 0.008, 0.0065),
    ],
  },
  {
    id: 'S-top-beak',
    role: 'glyph',
    depth: -0.46,
    depthPhase: 0.74,
    flowDir: -1,
    segments: [
      seg(
        0.895,
        -0.284,
        0.944,
        -0.278,
        0.966,
        -0.258,
        0.986,
        -0.286,
        0.0055,
        0.009
      ),
      seg(
        0.986,
        -0.286,
        0.98,
        -0.242,
        0.977,
        -0.202,
        0.974,
        -0.158,
        0.009,
        0.0065
      ),
    ],
  },
  {
    id: 'S-bot-beak',
    role: 'glyph',
    depth: -0.46,
    depthPhase: 0.18,
    flowDir: 1,
    segments: [
      seg(0.74, 0.284, 0.692, 0.278, 0.67, 0.258, 0.65, 0.286, 0.0055, 0.009),
      seg(0.65, 0.286, 0.656, 0.242, 0.659, 0.202, 0.662, 0.158, 0.009, 0.0065),
    ],
  },
  {
    id: 'wisp-L1-lead',
    role: 'wisp',
    depth: -0.62,
    depthPhase: 0.08,
    flowDir: 1,
    segments: [
      seg(
        -0.98,
        -0.34,
        -0.92,
        -0.31,
        -0.85,
        -0.295,
        -0.785,
        -0.24,
        0.004,
        0.007
      ),
    ],
  },
  {
    id: 'wisp-D-orbit',
    role: 'wisp',
    depth: 0.68,
    depthPhase: 0.52,
    flowDir: -1,
    segments: [
      seg(-0.14, -0.31, 0.08, -0.26, 0.145, -0.06, 0.115, 0.15, 0.005, 0.008),
    ],
  },
  {
    id: 'wisp-L2-swash',
    role: 'wisp',
    depth: -0.54,
    depthPhase: 0.84,
    flowDir: 1,
    segments: [
      seg(0.39, 0.295, 0.51, 0.335, 0.63, 0.33, 0.75, 0.298, 0.005, 0.007),
    ],
  },
  {
    id: 'wisp-S-corona',
    role: 'wisp',
    depth: 0.58,
    depthPhase: 0.41,
    flowDir: 1,
    segments: [
      seg(0.88, -0.295, 0.96, -0.325, 1.02, -0.31, 1.06, -0.24, 0.005, 0.004),
    ],
  },
]

function evalCubic(s: CubicWidthSeg, t: number): [number, number, number] {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  const uuu = uu * u
  const ttt = tt * t
  const x =
    uuu * s.p0[0] + 3 * uu * t * s.p1[0] + 3 * u * tt * s.p2[0] + ttt * s.p3[0]
  const y =
    uuu * s.p0[1] + 3 * uu * t * s.p1[1] + 3 * u * tt * s.p2[1] + ttt * s.p3[1]
  const w = s.w0 + (s.w1 - s.w0) * t
  return [x, y, w]
}

function buildStrandLUT(spec: StrandSpec): RibbonStrandLUT {
  const rawX: number[] = []
  const rawY: number[] = []
  const rawW: number[] = []

  for (let si = 0; si < spec.segments.length; si++) {
    const s = spec.segments[si]
    const startK = si === 0 ? 0 : 1
    for (let k = startK; k <= SEG_OVERSAMPLE; k++) {
      const [x, y, w] = evalCubic(s, k / SEG_OVERSAMPLE)
      rawX.push(x)
      rawY.push(y)
      rawW.push(w)
    }
  }

  const rawNX: number[] = []
  const rawNY: number[] = []
  const cumArea: number[] = [0]
  let totalLength = 0

  for (let i = 0; i < rawX.length; i++) {
    const prev = Math.max(0, i - 1)
    const next = Math.min(rawX.length - 1, i + 1)
    const tx = rawX[next] - rawX[prev]
    const ty = rawY[next] - rawY[prev]
    const len = Math.hypot(tx, ty) || 1
    rawNX.push(-ty / len)
    rawNY.push(tx / len)

    if (i > 0) {
      const ds = Math.hypot(rawX[i] - rawX[i - 1], rawY[i] - rawY[i - 1])
      totalLength += ds
      const wMid = 0.5 * (rawW[i] + rawW[i - 1])
      cumArea.push((cumArea.at(-1) ?? 0) + ds * (0.003 + wMid))
    }
  }

  const totalArea = cumArea.at(-1) || 1e-4
  const px = new Float32Array(LUT_SAMPLES)
  const py = new Float32Array(LUT_SAMPLES)
  const pz = new Float32Array(LUT_SAMPLES)
  const hw = new Float32Array(LUT_SAMPLES)
  const nx = new Float32Array(LUT_SAMPLES)
  const ny = new Float32Array(LUT_SAMPLES)

  let ptr = 0
  let hwSum = 0

  for (let i = 0; i < LUT_SAMPLES; i++) {
    const r = i / (LUT_SAMPLES - 1)
    const target = r * totalArea
    while (ptr < cumArea.length - 2 && cumArea[ptr + 1] < target) {
      ptr++
    }
    const span = Math.max(1e-8, cumArea[ptr + 1] - cumArea[ptr])
    const blend = Math.max(0, Math.min(1, (target - cumArea[ptr]) / span))

    px[i] = rawX[ptr] + (rawX[ptr + 1] - rawX[ptr]) * blend
    py[i] = rawY[ptr] + (rawY[ptr + 1] - rawY[ptr]) * blend
    hw[i] = rawW[ptr] + (rawW[ptr + 1] - rawW[ptr]) * blend
    hwSum += hw[i]

    const ix = rawNX[ptr] + (rawNX[ptr + 1] - rawNX[ptr]) * blend
    const iy = rawNY[ptr] + (rawNY[ptr + 1] - rawNY[ptr]) * blend
    const iLen = Math.hypot(ix, iy) || 1
    nx[i] = ix / iLen
    ny[i] = iy / iLen

    const bell = Math.sin(r * Math.PI)
    pz[i] =
      Math.sin(r * Math.PI * 1.35 + spec.depthPhase) * spec.depth * 0.22 * bell
  }

  const baseSpeed = spec.role === 'wisp' ? 0.022 : 0.014
  const flowSpeed = spec.flowDir * (baseSpeed / Math.max(0.24, totalLength))

  return {
    id: spec.id,
    role: spec.role,
    px,
    py,
    pz,
    hw,
    nx,
    ny,
    depth: spec.depth,
    flowSpeed,
    totalLength,
    totalArea,
    meanHalfWidth: hwSum / LUT_SAMPLES,
  }
}

export function buildLdlsRibbonLUTs(): RibbonStrandLUT[] {
  return LDLS_STRAND_SPECS.map(buildStrandLUT)
}

export function sampleRibbonAt(
  lut: RibbonStrandLUT,
  progress: number
): { x: number; y: number; z: number; hw: number; nx: number; ny: number } {
  const clamped = Math.max(0, Math.min(1, progress))
  const scaled = clamped * (LUT_SAMPLES - 1)
  const lo = Math.floor(scaled)
  const hi = Math.min(LUT_SAMPLES - 1, lo + 1)
  const blend = scaled - lo

  return {
    x: lut.px[lo] + (lut.px[hi] - lut.px[lo]) * blend,
    y: lut.py[lo] + (lut.py[hi] - lut.py[lo]) * blend,
    z: lut.pz[lo] + (lut.pz[hi] - lut.pz[lo]) * blend,
    hw: lut.hw[lo] + (lut.hw[hi] - lut.hw[lo]) * blend,
    nx: lut.nx[lo] + (lut.nx[hi] - lut.nx[lo]) * blend,
    ny: lut.ny[lo] + (lut.ny[hi] - lut.ny[lo]) * blend,
  }
}
