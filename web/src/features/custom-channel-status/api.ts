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
import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

import type {
  ChannelStatusProbeTaskResponse,
  ChannelStatusSnapshot,
} from './types'

type ApiEnvelope<T> = {
  success: boolean
  message?: string
  data: T
}

export async function fetchChannelStatus(): Promise<ChannelStatusSnapshot> {
  const response = await api.get<ApiEnvelope<ChannelStatusSnapshot>>(
    '/api/status/channels'
  )
  return requireServerSuccess(response.data).data
}

export async function clearChannelStatusCache(before: number): Promise<{
  deleted: number
}> {
  const response = await api.post<ApiEnvelope<{ deleted: number }>>(
    '/api/option/channel_status/cache/clear',
    { before }
  )
  return requireServerSuccess(response.data).data
}

export async function runChannelStatusProbe(): Promise<{
  task_id: string
  status: string
}> {
  const response = await api.post<
    ApiEnvelope<{ task_id: string; status: string }>
  >('/api/option/channel_status/probe/run')
  return requireServerSuccess(response.data).data
}

export async function fetchChannelStatusProbeStatus(): Promise<ChannelStatusProbeTaskResponse | null> {
  const response = await api.get<
    ApiEnvelope<ChannelStatusProbeTaskResponse | null>
  >('/api/option/channel_status/probe/status')
  return requireServerSuccess(response.data).data
}
