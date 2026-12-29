import type { TimerState as ClientTimerState } from '#shared/types/api'
import type { Prisma, PrismaClient, TimerState } from '../../../generated/prisma/client'
import type { TimerStateInput } from './schemas'

// db row <-> the client's snapshot shape (timestamps as ms numbers)
const toClient = (row: TimerState): ClientTimerState => ({
  phase: row.phase,
  remaining: row.remaining,
  endAt: row.endAt?.getTime() ?? null,
  round: row.round,
  oranges: row.oranges,
  day: row.day,
  settings: row.settings as ClientTimerState['settings'], // written by save() from the validated schema
  updatedAt: row.updatedAt.getTime(),
})

const toRow = (state: TimerStateInput) => ({
  ...state,
  settings: state.settings as Prisma.InputJsonObject,
  endAt: state.endAt === null ? null : new Date(state.endAt),
  updatedAt: new Date(state.updatedAt),
})

export type SaveResult = { conflict: boolean; state: ClientTimerState }

export function createTimerService({ prisma }: { prisma: Pick<PrismaClient, 'timerState'> }) {
  async function get(userId: string): Promise<ClientTimerState | null> {
    const row = await prisma.timerState.findUnique({ where: { userId } })
    return row && toClient(row)
  }

  // last write wins by client time; an older write is rejected with the newer state to apply
  async function save(userId: string, state: TimerStateInput): Promise<SaveResult> {
    const current = await prisma.timerState.findUnique({ where: { userId } })
    if (current && current.updatedAt.getTime() > state.updatedAt) return { conflict: true, state: toClient(current) }
    const data = toRow(state)
    const row = await prisma.timerState.upsert({ where: { userId }, create: { userId, ...data }, update: data })
    return { conflict: false, state: toClient(row) }
  }

  return { get, save }
}
