// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { DEFAULT_SETTINGS, useTimerStore } from './timerStore'

const STORAGE_KEY = 'apelsini:v1'
const readSaved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
const today = () => new Date().toLocaleDateString('sv')

describe('timer store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('a fresh device starts with updatedAt 0, so the server state wins on login', async () => {
    const timer = useTimerStore()
    await nextTick()
    expect(timer.updatedAt).toBe(0)
    expect(readSaved().updatedAt).toBe(0)
  })

  it('keeps the saved updatedAt on reload and bumps it on a local change', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ oranges: 2, round: 3, day: today(), updatedAt: 1234 }))
    const timer = useTimerStore()
    await nextTick()
    expect(timer.updatedAt).toBe(1234)
    expect(timer.oranges).toBe(2)

    timer.start()
    await nextTick()
    expect(timer.updatedAt).toBeGreaterThan(1234)
    timer.pause()
  })

  it('reset() goes back to a fresh state without counting as a local change', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ oranges: 5, round: 6, phase: 'long', day: today(), settings: { focus: 50 }, updatedAt: 999 })
    )
    const timer = useTimerStore()
    await nextTick()

    timer.reset()
    await nextTick()
    expect(timer.snapshot()).toEqual({
      phase: 'focus',
      remaining: DEFAULT_SETTINGS.focus * 60,
      endAt: null,
      oranges: 0,
      round: 1,
      day: today(),
      settings: DEFAULT_SETTINGS,
      updatedAt: 0,
    })

    // the next real change is a local one again
    timer.selectPhase('short')
    await nextTick()
    expect(timer.updatedAt).toBeGreaterThan(0)
  })
})
