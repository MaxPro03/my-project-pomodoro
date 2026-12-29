// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as statsApi from '../api/statsApi'
import { useStatsStore, type FinishedSession } from './statsStore'

vi.mock('../api/statsApi', () => ({ recordSession: vi.fn(), fetchSummary: vi.fn() }))
const recordSession = vi.mocked(statsApi.recordSession)

describe('stats store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    recordSession.mockReset().mockResolvedValue(null)
  })

  it('the same finished phase gets the same clientId on every device', async () => {
    const finished: FinishedSession = { phase: 'focus', endedAt: Date.UTC(2026, 11, 29, 10), seconds: 1500, completed: true }
    // two synced devices finish the same phase: two separate apps with their own stores
    await useStatsStore().recordSession(finished)
    setActivePinia(createPinia())
    await useStatsStore().recordSession({ ...finished })

    const [first, second] = recordSession.mock.calls.map(([session]) => session)
    expect(first?.clientId).toBe(`focus:${finished.endedAt}`)
    expect(second?.clientId).toBe(first?.clientId)
    expect(first).toMatchObject({ phase: 'focus', seconds: 1500, completed: true, endedAt: '2026-12-29T10:00:00.000Z' })
  })

  it('different phases get different clientIds', async () => {
    const stats = useStatsStore()
    await stats.recordSession({ phase: 'focus', endedAt: 1000, seconds: 1, completed: true })
    await stats.recordSession({ phase: 'short', endedAt: 1000, seconds: 1, completed: true })
    const [focus, short] = recordSession.mock.calls.map(([session]) => session.clientId)
    expect(focus).not.toBe(short)
  })
})
