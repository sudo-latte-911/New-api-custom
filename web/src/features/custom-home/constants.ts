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
import type {
  BenchmarkModelItem,
  CapabilityScenario,
  SdkLanguage,
  TopologyClientNode,
  TopologyUpstreamNode,
} from './types'

export const CAPABILITY_SCENARIOS: CapabilityScenario[] = [
  {
    id: 'reasoning',
    labelKey: 'Deep Reasoning',
    model: 'gpt-5.4-astra',
    iconKey: 'OpenAI',
    endpoint: '/v1/responses',
    promptKey:
      'Analyze latency spikes across 3 multi-region GPU clusters and propose a zero-downtime routing plan.',
    traceKeys: [
      'Inspecting P99 queue depth across Tokyo, Frankfurt, and Oregon shards...',
      'Correlating upstream HTTP 429 burst signatures with token bucket refills...',
      'Synthesizing weighted least-latency failover weights for real-time streaming.',
    ],
    answerLinesKeys: [
      'Route reasoning streams to Cluster-B when TTFT exceeds 280ms.',
      'Enable adaptive SSE buffer hedging across secondary upstream channels.',
      'Estimated global P99 tail latency drop: 44.8% with zero dropped frames.',
    ],
    ttftMs: 118,
    tokensPerSec: 164,
    reasoningSeconds: 1.8,
  },
  {
    id: 'coding',
    labelKey: 'Code Synthesis',
    model: 'claude-opus-4-6',
    iconKey: 'Claude.Color',
    endpoint: '/v1/messages',
    promptKey:
      'Refactor this rate limiter into an atomic token bucket supporting multi-key burst quotas.',
    traceKeys: [
      'Checking concurrency invariants across concurrent SSE relay workers...',
      'Designing lock-free atomic refill state with strict upper-bound quota clamping.',
      'Verifying OpenAI & Anthropic protocol compatibility headers.',
    ],
    answerLinesKeys: [
      'export const acquireSlot = (key: string, weight: number) => {',
      '  return quotaLedger.tryConsume(key, Math.max(1, weight));',
      '} // Zero allocation overhead · Native /v1/messages pass-through',
    ],
    ttftMs: 142,
    tokensPerSec: 138,
    reasoningSeconds: 1.4,
  },
  {
    id: 'multimodal',
    labelKey: 'Multimodal Studio',
    model: 'gemini-3.1-pro',
    iconKey: 'Gemini.Color',
    endpoint: '/v1beta/models',
    promptKey:
      'Generate a studio-grade cosmic nebula keyframe and bind async task webhook telemetry.',
    traceKeys: [
      'Resolving unified multimodal schema and aspect ratio constraints (16:9)...',
      'Allocating async render queue slot with deterministic progress polling...',
      'Attaching billing expression rule for HD multimodal artifact settlement.',
    ],
    answerLinesKeys: [
      'Task #astra-904 queued -> Frame synthesis complete (1.2M pixels).',
      'Artifact verified: obsidian + indigo chromatic spectrum, alpha clean.',
      'Unified billing settled automatically in single ledger transaction.',
    ],
    ttftMs: 156,
    tokensPerSec: 148,
    reasoningSeconds: 1.6,
  },
  {
    id: 'agent',
    labelKey: 'Agentic Orchestration',
    model: 'deepseek-r1',
    iconKey: 'DeepSeek.Color',
    endpoint: '/v1/chat/completions',
    promptKey:
      'Dispatch 4 parallel research sub-calls across different model providers and verify consistency.',
    traceKeys: [
      'Fanning out tool schemas across OpenAI, Claude, Gemini, and DeepSeek...',
      'Normalizing structured JSON tool_calls output under unified gateway schema...',
      'Cross-validating numeric citations and reconciling model consensus.',
    ],
    answerLinesKeys: [
      '4/4 upstream tool calls converged in 620ms wall time.',
      'Consensus score: 99.4% across primary + fallback verification nodes.',
      'Ready for downstream production execution.',
    ],
    ttftMs: 129,
    tokensPerSec: 172,
    reasoningSeconds: 1.2,
  },
]

export const BENCHMARK_MODELS: BenchmarkModelItem[] = [
  {
    id: 'gpt-5-astra',
    name: 'GPT-5.4 Astra',
    provider: 'OpenAI',
    iconKey: 'OpenAI',
    intelligence: 96.4,
    throughput: 168,
    contextK: 256,
  },
  {
    id: 'claude-opus-4-6',
    name: 'Claude Opus 4.6',
    provider: 'Anthropic',
    iconKey: 'Claude.Color',
    intelligence: 95.8,
    throughput: 136,
    contextK: 200,
  },
  {
    id: 'gemini-3-1-pro',
    name: 'Gemini 3.1 Pro',
    provider: 'Google',
    iconKey: 'Gemini.Color',
    intelligence: 94.9,
    throughput: 152,
    contextK: 1000,
  },
  {
    id: 'deepseek-r1',
    name: 'DeepSeek-R1',
    provider: 'DeepSeek',
    iconKey: 'DeepSeek.Color',
    intelligence: 92.6,
    throughput: 178,
    contextK: 128,
  },
  {
    id: 'qwen3-max',
    name: 'Qwen3-Max',
    provider: 'Qwen',
    iconKey: 'Qwen.Color',
    intelligence: 91.8,
    throughput: 185,
    contextK: 256,
  },
  {
    id: 'grok-4',
    name: 'Grok 4',
    provider: 'xAI',
    iconKey: 'Grok',
    intelligence: 90.7,
    throughput: 144,
    contextK: 256,
  },
]

export const TOPOLOGY_CLIENTS: TopologyClientNode[] = [
  {
    id: 'cursor',
    labelKey: 'Cursor IDE',
    subtitleKey: 'Tab autocomplete & Composer',
    endpoint: '/v1/chat/completions',
    y: 48,
  },
  {
    id: 'claude-code',
    labelKey: 'Claude Code',
    subtitleKey: 'Native Anthropic CLI agent',
    endpoint: '/v1/messages',
    y: 124,
  },
  {
    id: 'cherry-studio',
    labelKey: 'Cherry Studio',
    subtitleKey: 'One-click desktop workspace',
    endpoint: '/v1/responses',
    y: 200,
  },
  {
    id: 'custom-sdk',
    labelKey: 'Production Apps',
    subtitleKey: 'OpenAI / Gemini SDK drop-in',
    endpoint: '/v1beta/models',
    y: 276,
  },
]

export const TOPOLOGY_UPSTREAMS: TopologyUpstreamNode[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    iconKey: 'OpenAI',
    protocolKey: 'Native Responses + Chat SSE',
    latencyMs: 11,
    y: 36,
  },
  {
    id: 'claude',
    label: 'Claude',
    iconKey: 'Claude.Color',
    protocolKey: 'Messages API + Prompt Cache',
    latencyMs: 13,
    y: 100,
  },
  {
    id: 'gemini',
    label: 'Gemini',
    iconKey: 'Gemini.Color',
    protocolKey: 'v1beta GenerateContent + Video',
    latencyMs: 14,
    y: 164,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    iconKey: 'DeepSeek.Color',
    protocolKey: 'Reasoning + Structured JSON',
    latencyMs: 10,
    y: 228,
  },
  {
    id: 'qwen',
    label: 'Qwen & Grok',
    iconKey: 'Qwen.Color',
    protocolKey: 'Multi-Region Elastic Pool',
    latencyMs: 12,
    y: 292,
  },
]

export function buildSdkSnippet(
  lang: SdkLanguage,
  baseUrl: string,
  model: string
): string {
  const normalizedBase = baseUrl.replace(/\/$/, '')
  if (lang === 'curl') {
    return [
      `curl ${normalizedBase}/v1/chat/completions \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -H "Authorization: Bearer $LDLS_API_KEY" \\`,
      `  -d '{`,
      `    "model": "${model}",`,
      `    "stream": true,`,
      `    "messages": [{ "role": "user", "content": "Hello Astra" }]`,
      `  }'`,
    ].join('\n')
  }
  if (lang === 'python') {
    return [
      `from openai import OpenAI`,
      ``,
      `client = OpenAI(`,
      `    base_url="${normalizedBase}/v1",`,
      `    api_key="sk-ldls-your-key",`,
      `)`,
      ``,
      `res = client.chat.completions.create(`,
      `    model="${model}",`,
      `    messages=[{"role": "user", "content": "Hello Astra"}],`,
      `)`,
    ].join('\n')
  }
  return [
    `import OpenAI from 'openai'`,
    ``,
    `const client = new OpenAI({`,
    `  baseURL: '${normalizedBase}/v1',`,
    `  apiKey: process.env.LDLS_API_KEY,`,
    `})`,
    ``,
    `const stream = await client.responses.create({`,
    `  model: '${model}',`,
    `  input: 'Hello Astra',`,
    `  stream: true,`,
    `})`,
  ].join('\n')
}
