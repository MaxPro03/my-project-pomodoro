// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, type Ref } from 'vue'
import * as timerApi from '../api/timerApi'
import { useTimerStore } from '../store/timerStore'
import { useTimerSync } from './useTimerSync'

vi.mock('../api/timerApi', () => ({ fetchTimerState: vi.fn(), saveTimerState: vi.fn() }))
const fetchTimerState = vi.mocked(timerApi.fetchTimerState)
const saveTimerState = vi.mocked(timerApi.saveTimerState)

const STORAGE_KEY = 'apelsini:v1'
const OWNER_KEY = 'apelsini:owner'
const today = () => new Date().toLocaleDateString('sv')

type TimerState = NonNullable<Awaited<ReturnType<typeof timerApi.fetchTimerState>>>

const serverState = (overrides: Partial<TimerState> = {}): TimerState => ({
  phase: 'focus',
  remaining: 1500,
  endAt: null,
  round: 4,
  oranges: 3,
  day: today(),
  settings: { focus: 25, short: 5, long: 15, longInterval: 4, autoBreaks: true, autoFocus: false },
  updatedAt: 1_000,
  ...overrides,
})

// local state of a device, as the timer store saves it
const saveLocal = (state: Partial<TimerState>) => localStorage.setItem(STORAGE_KEY, JSON.stringify(state))

// lets the pull resolve, the watchers run and the debounced push fire
const settle = () => vi.advanceTimersByTimeAsync(2_000)
const POLL_INTERVAL = 15_000
const setVisibility = (state: DocumentVisibilityState) =>
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })

describe('useTimerSync', () => {
  let userId: Ref<string | null>

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-29T12:00:00') })
    localStorage.clear()
    setActivePinia(createPinia())
    fetchTimerState.mockReset()
    saveTimerState.mockReset().mockImplementation(async (state) => state)
    userId = ref(null)
  })
  afterEach(() => {
    vi.useRealTimers()
    setVisibility('visible')
  })

  const start = () => {
    useTimerSync({ userId: () => userId.value })
    return useTimerStore()
  }

  it('does nothing while logged out', async () => {
    start()
    await settle()
    expect(fetchTimerState).not.toHaveBeenCalled()
    expect(saveTimerState).not.toHaveBeenCalled()
  })

  it('a fresh device takes the server state instead of overwriting it', async () => {
    fetchTimerState.mockResolvedValue(serverState())
    const timer = start()
    userId.value = 'alice'
    await settle()

    expect(timer.oranges).toBe(3)
    expect(timer.round).toBe(4)
    // at most the same state is echoed back, never the empty one
    for (const [state] of saveTimerState.mock.calls) expect(state.oranges).toBe(3)
  })

  it('pushes a newer local state', async () => {
    fetchTimerState.mockResolvedValue(serverState({ updatedAt: 1_000 }))
    saveLocal({ oranges: 7, round: 8, day: today(), updatedAt: 5_000 })
    const timer = start()
    userId.value = 'alice'
    await settle()

    expect(timer.oranges).toBe(7)
    expect(saveTimerState).toHaveBeenCalledWith(expect.objectContaining({ oranges: 7, updatedAt: 5_000 }))
  })

  it("another account on the same browser doesn't get the previous one's timer", async () => {
    localStorage.setItem(OWNER_KEY, 'alice')
    saveLocal({ oranges: 7, round: 8, day: today(), settings: { focus: 50 }, updatedAt: Date.now() })
    fetchTimerState.mockResolvedValue(null) // bob has nothing on the server yet
    const timer = start()
    userId.value = 'bob'
    await settle()

    expect(timer.oranges).toBe(0)
    expect(timer.settings.focus).toBe(25)
    expect(localStorage.getItem(OWNER_KEY)).toBe('bob')
    for (const [state] of saveTimerState.mock.calls) expect(state.oranges).toBe(0)
  })

  it("another account gets its own server state even if the previous one's is newer", async () => {
    localStorage.setItem(OWNER_KEY, 'alice')
    saveLocal({ oranges: 7, round: 8, day: today(), updatedAt: Date.now() })
    fetchTimerState.mockResolvedValue(serverState({ oranges: 2, updatedAt: 1_000 }))
    const timer = start()
    userId.value = 'bob'
    await settle()

    expect(timer.oranges).toBe(2)
  })

  it('the same account logging back in keeps its local timer', async () => {
    localStorage.setItem(OWNER_KEY, 'alice')
    saveLocal({ oranges: 7, round: 8, day: today(), updatedAt: 5_000 })
    fetchTimerState.mockResolvedValue(serverState({ updatedAt: 1_000 }))
    const timer = start()
    userId.value = 'alice'
    await settle()

    expect(timer.oranges).toBe(7)
  })

  it('a timer used while logged out is taken over by whoever logs in', async () => {
    saveLocal({ oranges: 1, round: 2, day: today(), updatedAt: 5_000 })
    fetchTimerState.mockResolvedValue(null)
    const timer = start()
    userId.value = 'alice'
    await settle()

    expect(timer.oranges).toBe(1)
    expect(localStorage.getItem(OWNER_KEY)).toBe('alice')
  })

  it('applies the newer state from a 409', async () => {
    fetchTimerState.mockResolvedValue(null)
    const newer = serverState({ oranges: 9, updatedAt: Date.now() + 1 })
    saveTimerState.mockRejectedValue(Object.assign(new Error('conflict'), { status: 409, data: { state: newer } }))
    saveLocal({ oranges: 1, day: today(), updatedAt: 5_000 })
    const timer = start()
    userId.value = 'alice'
    await settle()

    expect(timer.oranges).toBe(9)
  })

  describe('polling', () => {
    // logged in and synced, with nothing more to push
    const startSynced = async () => {
      fetchTimerState.mockResolvedValue(serverState())
      const timer = start()
      userId.value = 'alice'
      await settle()
      fetchTimerState.mockClear()
      saveTimerState.mockClear()
      return timer
    }

    it('picks up a change made on another device while the tab is open', async () => {
      const timer = await startSynced()
      fetchTimerState.mockResolvedValue(serverState({ oranges: 5, updatedAt: Date.now() + 1 }))
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)

      expect(timer.oranges).toBe(5)
    })

    it('does not push back when nothing changed on the server', async () => {
      await startSynced()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 2)

      expect(fetchTimerState).toHaveBeenCalledTimes(2)
      expect(saveTimerState).not.toHaveBeenCalled()
    })

    it('skips hidden tabs', async () => {
      await startSynced()
      setVisibility('hidden')
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 2)

      expect(fetchTimerState).not.toHaveBeenCalled()
    })

    it('does not poll after logout', async () => {
      await startSynced()
      userId.value = null
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)

      expect(fetchTimerState).not.toHaveBeenCalled()
    })

    it('leaves a local change that is still being pushed alone', async () => {
      const timer = await startSynced()
      saveTimerState.mockReturnValue(new Promise(() => {})) // the push never finishes
      timer.clearOranges()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)

      expect(fetchTimerState).not.toHaveBeenCalled()
    })
  })
})
