import type { TimerState } from '#shared/types/api'
import { http } from '@/common/utilities/http'

/** timer state as stored on the server, same shape as useTimerStore().snapshot() */
export type { TimerState }

/** null when the user has no saved state yet */
export const fetchTimerState = () => http<TimerState | null>('/timer')

/** last write wins: the server answers 409 with `{ message, state }` when it has a newer one */
export const saveTimerState = (state: TimerState) => http<TimerState>('/timer', { method: 'PUT', body: state })

export type TimerConflict = { message: string; state: TimerState }
