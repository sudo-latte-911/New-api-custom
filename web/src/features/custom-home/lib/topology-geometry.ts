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
export type AnchorPoint = {
  x: number
  y: number
}

export type RectLike = {
  left: number
  right: number
  top: number
  height: number
  width: number
}

export type TopologyPathSegment = {
  id: string
  d: string
  start: AnchorPoint
  end: AnchorPoint
}

export type TopologyGeometry = {
  width: number
  height: number
  clientPaths: TopologyPathSegment[]
  upstreamPaths: TopologyPathSegment[]
}

export const FALLBACK_TOPOLOGY_GEOMETRY: TopologyGeometry = {
  width: 1020,
  height: 340,
  clientPaths: [
    {
      id: 'cursor',
      start: { x: 310, y: 50 },
      end: { x: 444, y: 170 },
      d: 'M 310 50 C 378 50, 376 170, 444 170',
    },
    {
      id: 'claude-code',
      start: { x: 310, y: 130 },
      end: { x: 444, y: 170 },
      d: 'M 310 130 C 378 130, 376 170, 444 170',
    },
    {
      id: 'cherry-studio',
      start: { x: 310, y: 210 },
      end: { x: 444, y: 170 },
      d: 'M 310 210 C 378 210, 376 170, 444 170',
    },
    {
      id: 'custom-sdk',
      start: { x: 310, y: 290 },
      end: { x: 444, y: 170 },
      d: 'M 310 290 C 378 290, 376 170, 444 170',
    },
  ],
  upstreamPaths: [
    {
      id: 'openai',
      start: { x: 576, y: 170 },
      end: { x: 710, y: 40 },
      d: 'M 576 170 C 644 170, 642 40, 710 40',
    },
    {
      id: 'claude',
      start: { x: 576, y: 170 },
      end: { x: 710, y: 105 },
      d: 'M 576 170 C 644 170, 642 105, 710 105',
    },
    {
      id: 'gemini',
      start: { x: 576, y: 170 },
      end: { x: 710, y: 170 },
      d: 'M 576 170 C 644 170, 642 170, 710 170',
    },
    {
      id: 'deepseek',
      start: { x: 576, y: 170 },
      end: { x: 710, y: 235 },
      d: 'M 576 170 C 644 170, 642 235, 710 235',
    },
    {
      id: 'qwen',
      start: { x: 576, y: 170 },
      end: { x: 710, y: 300 },
      d: 'M 576 170 C 644 170, 642 300, 710 300',
    },
  ],
}

export function computeTopologyGeometry(params: {
  stage: RectLike
  core: RectLike
  clients: Record<string, RectLike>
  upstreams: Record<string, RectLike>
  clientIds: string[]
  upstreamIds: string[]
}): TopologyGeometry | null {
  const { stage, core, clients, upstreams, clientIds, upstreamIds } = params
  if (stage.width <= 0 || stage.height <= 0 || core.width <= 0) {
    return null
  }

  const coreLeftX = core.left - stage.left - 2
  const coreRightX = core.right - stage.left + 2
  const coreCenterY = core.top + core.height / 2 - stage.top

  const clientPaths: TopologyPathSegment[] = []
  for (const id of clientIds) {
    const r = clients[id]
    if (!r || r.width <= 0) continue
    const start: AnchorPoint = {
      x: r.right - stage.left + 2,
      y: r.top + r.height / 2 - stage.top,
    }
    const end: AnchorPoint = {
      x: Math.max(start.x + 8, coreLeftX),
      y: coreCenterY,
    }
    const cpOffset = Math.max(24, (end.x - start.x) * 0.52)
    clientPaths.push({
      id,
      start,
      end,
      d: `M ${start.x} ${start.y} C ${start.x + cpOffset} ${start.y}, ${end.x - cpOffset} ${end.y}, ${end.x} ${end.y}`,
    })
  }

  const upstreamPaths: TopologyPathSegment[] = []
  for (const id of upstreamIds) {
    const r = upstreams[id]
    if (!r || r.width <= 0) continue
    const start: AnchorPoint = {
      x: coreRightX,
      y: coreCenterY,
    }
    const end: AnchorPoint = {
      x: Math.max(start.x + 8, r.left - stage.left - 2),
      y: r.top + r.height / 2 - stage.top,
    }
    const cpOffset = Math.max(24, (end.x - start.x) * 0.52)
    upstreamPaths.push({
      id,
      start,
      end,
      d: `M ${start.x} ${start.y} C ${start.x + cpOffset} ${start.y}, ${end.x - cpOffset} ${end.y}, ${end.x} ${end.y}`,
    })
  }

  return {
    width: stage.width,
    height: stage.height,
    clientPaths,
    upstreamPaths,
  }
}
