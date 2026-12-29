import { beforeEach, describe, expect, it } from 'vitest'
import type { PrismaClient } from '../../../generated/prisma/client'
import { recordSessionSchema, summaryQuerySchema } from './schemas'
import { createStatsService } from './service'

type Phase = 'focus' | 'short' | 'long'

interface SessionInput {
  clientId: string
  phase: Phase
  endedAt: string
  seconds: number
  completed: boolean
  day: string
}
type SessionRow = Omit<SessionInput, 'endedAt'> & { userId: string; endedAt: Date }
type Range = { gte: string; lte: string }
type Where = { [K in keyof SessionRow]?: SessionRow[K] | Range }

// in-memory stand-in for the part of prisma.session the service uses
function fakePrisma() {
  const rows: SessionRow[] = []
  const matches = (row: SessionRow, where: Where) =>
    Object.entries(where).every(([key, cond]) => {
      const value = row[key as keyof SessionRow]
      if (cond && typeof cond === 'object' && 'gte' in cond) return value >= cond.gte && value <= cond.lte
      return value === cond
    })
  return {
    rows,
    session: {
      async upsert({
        where: { userId_clientId: key },
        create,
      }: {
        where: { userId_clientId: { userId: string; clientId: string } }
        create: SessionRow
      }) {
        const found = rows.find((r) => r.userId === key.userId && r.clientId === key.clientId)
        if (found) return found
        rows.push(create)
        return create
      },
      async findMany({ where, distinct, orderBy }: { where: Where; distinct?: string[]; orderBy?: object }) {
        let result = rows.filter((r) => matches(r, where))
        if (distinct) result = result.filter((r, i) => result.findIndex((o) => o.day === r.day) === i)
        if (orderBy) result = [...result].sort((a, b) => a.day.localeCompare(b.day))
        return result
      },
    },
  }
}

const session = (day: string, overrides: Partial<SessionInput> = {}): SessionInput => ({
  clientId: `focus:${day}:${Math.random()}`,
  phase: 'focus',
  endedAt: `${day}T10:00:00.000Z`,
  seconds: 1500,
  completed: true,
  day,
  ...overrides,
})

describe('stats service', () => {
  let prisma: ReturnType<typeof fakePrisma>
  let stats: ReturnType<typeof createStatsService>
  beforeEach(() => {
    prisma = fakePrisma()
    // the fake covers only the calls the service makes, not prisma's full delegate type
    stats = createStatsService({ prisma: prisma as unknown as Pick<PrismaClient, 'session'> })
  })

  it('stores a session once per user and clientId', async () => {
    const input = session('2026-12-29', { clientId: 'focus:1767000000000' })
    await stats.recordSession('alice', input)
    await stats.recordSession('alice', input) // retry or the second synced device
    await stats.recordSession('bob', input) // same clientId, another user: not a duplicate
    expect(prisma.rows.map((r) => r.userId)).toEqual(['alice', 'bob'])
  })

  it('sums the range and counts only finished focus sessions as oranges', async () => {
    await stats.recordSession('alice', session('2026-12-28'))
    await stats.recordSession('alice', session('2026-12-29'))
    await stats.recordSession('alice', session('2026-12-29', { completed: false, seconds: 600 }))
    await stats.recordSession('alice', session('2026-12-29', { phase: 'short', seconds: 300 }))
    await stats.recordSession('bob', session('2026-12-29'))

    const result = await stats.summary('alice', { from: '2026-12-28', to: '2026-12-29' })
    expect(result).toMatchObject({ oranges: 2, sessions: 4, focusMinutes: 60, currentStreak: 2, bestStreak: 2 })
    expect(result.days).toEqual([
      { day: '2026-12-28', oranges: 1, focusMinutes: 25, sessions: 1 },
      { day: '2026-12-29', oranges: 1, focusMinutes: 35, sessions: 3 },
    ])
  })

  it('keeps the streak when today has no orange yet, breaks it on a gap', async () => {
    for (const day of ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-26', '2026-12-27', '2026-12-28']) {
      await stats.recordSession('alice', session(day))
    }
    const result = await stats.summary('alice', { from: '2026-12-29', to: '2026-12-29' })
    expect(result).toMatchObject({ currentStreak: 3, bestStreak: 3 })
  })

  it('rejects reversed and too long ranges without building them', async () => {
    await expect(stats.summary('alice', { from: '2026-12-29', to: '2026-12-28' })).rejects.toMatchObject({ statusCode: 400 })
    await expect(stats.summary('alice', { from: '1000-01-01', to: '9999-12-31' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('answers the end of year 9999 instead of hanging', async () => {
    const result = await stats.summary('alice', { from: '9999-12-31', to: '9999-12-31' })
    expect(result.days).toHaveLength(1)
  })

  it('validates days in the request schemas', () => {
    expect(summaryQuerySchema.safeParse({ from: '2026-02-30', to: '2026-03-01' }).success).toBe(false)
    expect(recordSessionSchema.safeParse(session('2026-12-29')).success).toBe(true)
    expect(recordSessionSchema.safeParse(session('2026-12-29', { day: '2026-12-32' })).success).toBe(false)
  })
})
