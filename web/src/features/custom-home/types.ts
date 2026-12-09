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
export type CapabilityModeId = 'reasoning' | 'coding' | 'multimodal' | 'agent'

export type SdkLanguage = 'curl' | 'python' | 'typescript'

export type ConsoleTab = 'preview' | 'sdk'

export type BenchmarkMetricId = 'intelligence' | 'throughput' | 'context'

export interface CapabilityScenario {
  id: CapabilityModeId
  labelKey: string
  model: string
  iconKey: string
  endpoint: string
  promptKey: string
  traceKeys: string[]
  answerLinesKeys: string[]
  ttftMs: number
  tokensPerSec: number
  reasoningSeconds: number
}

export interface BenchmarkModelItem {
  id: string
  name: string
  provider: string
  iconKey: string
  intelligence: number
  throughput: number
  contextK: number
}

export interface TopologyClientNode {
  id: string
  labelKey: string
  subtitleKey: string
  endpoint: string
  y: number
}

export interface TopologyUpstreamNode {
  id: string
  label: string
  iconKey: string
  protocolKey: string
  latencyMs: number
  y: number
}
