import { createError } from 'h3'
import type { DayStats, Summary } from '#shared/types/api'
import type { PrismaClient, Session } from '../../../generated/prisma/client'
import { addDays, countDays, eachDay } from '../../common/utilities/days'
import type { RecordSessionInput, SummaryQuery } from './schemas'

const MAX_RANGE_DAYS = 366

// an orange is a fully finished focus session
const isOrange = (session: Pick<Session, 'phase' | 'completed'>) => session.phase === 'focus' && session.completed

export function createStatsService({ prisma }: { prisma: Pick<PrismaClient, 'session'> }) {
  // idempotent on (userId, clientId): retries and the same phase reported by two synced devices are stored once
  function recordSession(userId: string, input: RecordSessionInput) {
    const data = { ...input, userId, endedAt: new Date(input.endedAt) }
    return prisma.session.upsert({
      where: { userId_clientId: { userId, clientId: input.clientId } },
      create: data,
      update: {},
    })
  }

  async function streaks(userId: string, today: string) {
    const rows = await prisma.session.findMany({
      where: { userId, phase: 'focus', completed: true },
      distinct: ['day'],
      select: { day: true },
      orderBy: { day: 'asc' },
    })
    const days = new Set(rows.map((r) => r.day))

    let best = 0
    let run = 0
    let previous: string | null = null
    for (const { day } of rows) {
      run = previous && addDays(previous, 1) === day ? run + 1 : 1
      best = Math.max(best, run)
      previous = day
    }

    // today without an orange yet doesn't break the streak
    let current = 0
    for (let day = days.has(today) ? today : addDays(today, -1); days.has(day); day = addDays(day, -1)) current++

    return { currentStreak: current, bestStreak: best }
  }

  async function summary(userId: string, { from, to }: SummaryQuery): Promise<Summary> {
    // check the size before building the list of days
    const length = countDays(from, to)
    if (length < 1 || length > MAX_RANGE_DAYS) throw createError({ statusCode: 400, message: 'Invalid date range' })
    const range = eachDay(from, to)

    const sessions = await prisma.session.findMany({ where: { userId, day: { gte: from, lte: to } } })
    const byDay = new Map<string, DayStats>(range.map((day) => [day, { day, oranges: 0, focusMinutes: 0, sessions: 0 }]))
    for (const session of sessions) {
      const stats = byDay.get(session.day)
      if (!stats) continue
      stats.sessions++
      if (isOrange(session)) stats.oranges++
      if (session.phase === 'focus') stats.focusMinutes += session.seconds / 60
    }

    const days = [...byDay.values()].map((d) => ({ ...d, focusMinutes: Math.round(d.focusMinutes) }))
    const total = (key: 'oranges' | 'focusMinutes' | 'sessions') => days.reduce((sum, d) => sum + d[key], 0)
    return {
      from,
      to,
      oranges: total('oranges'),
      focusMinutes: total('focusMinutes'),
      sessions: total('sessions'),
      ...(await streaks(userId, to)),
      days,
    }
  }

  return { recordSession, summary }
}
