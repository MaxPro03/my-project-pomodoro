// Shapes that travel between the client (src/) and the API (server/), imported as `#shared/types/api`.
// Type-only: nothing here ends up in either bundle.

export type PhaseId = 'focus' | 'short' | 'long'

/** the user as the API and the session cookie expose it: never the password hash */
export interface PublicUser {
  id: string
  email: string
  name: string
  timezone: string
  createdAt: string // ISO timestamp
}

export interface TimerSettings {
  focus: number // minutes
  short: number
  long: number
  longInterval: number // every Nth round ends with a long break
  autoBreaks: boolean
  autoFocus: boolean
}

/** the live timer, same shape on the server and in useTimerStore().snapshot(); timestamps in ms */
export interface TimerState {
  phase: PhaseId
  remaining: number // seconds left while paused
  endAt: number | null // set while running
  round: number
  oranges: number
  day: string // user's local YYYY-MM-DD
  settings: Partial<TimerSettings>
  updatedAt: number // client time of the last change, for last-write-wins
}

/** one finished (or skipped) phase */
export interface SessionInput {
  clientId: string // idempotency key, unique per user
  phase: PhaseId
  endedAt: string // ISO timestamp
  seconds: number
  completed: boolean
  day: string
}

export interface DayStats {
  day: string
  oranges: number
  focusMinutes: number
  sessions: number
}

export interface Summary {
  from: string
  to: string
  oranges: number
  focusMinutes: number
  sessions: number
  currentStreak: number
  bestStreak: number
  days: DayStats[]
}
