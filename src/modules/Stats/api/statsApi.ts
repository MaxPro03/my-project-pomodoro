import type { SessionInput, Summary } from '#shared/types/api'
import { http } from '@/common/utilities/http'

export type { DayStats, SessionInput, Summary } from '#shared/types/api'

/** idempotent: the same clientId is stored once even if the request is retried */
export const recordSession = (session: SessionInput) => http<null>('/sessions', { method: 'POST', body: session })

export const fetchSummary = ({ from, to }: { from: string; to: string }) =>
  http<Summary>('/stats/summary', { query: { from, to } })
