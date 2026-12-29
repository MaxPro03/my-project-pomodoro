import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { PhaseId, TimerSettings, TimerState } from '#shared/types/api'

export type { PhaseId, TimerSettings, TimerState }
export type ActivityId = 'run' | 'computer' | 'read'

/** the phase that just ended, for session history */
export interface FinishedPhase {
  phase: PhaseId
  endedAt: number // ms timestamp
  seconds: number
  completed: boolean
}

// what this device keeps in localStorage: the synced state plus per-device bits;
// any field may be missing in older saves
type SavedState = Partial<TimerState & { muted: boolean; activity: ActivityId; streak: number }>

const STORAGE_KEY = 'apelsini:v1'
const ORANGES_PER_CRATE = 4

// ?fast in the URL shrinks every phase to a few seconds, handy for testing animations
const FAST = new URLSearchParams(window.location.search).has('fast')
const FAST_SECONDS: Record<PhaseId, number> = { focus: 5, short: 3, long: 4 }

export const PHASES: Record<PhaseId, { id: PhaseId; title: string; icon: string; message: string }> = {
  focus: { id: 'focus', title: 'FOCUS', icon: '🍊', message: 'Time to focus!' },
  short: { id: 'short', title: 'BREAK', icon: '☕', message: 'Time for a break!' },
  long: { id: 'long', title: 'REST', icon: '😴', message: 'Time for a break!' },
}

// what you are busy with during focus; the orange acts it out (ids are Orange3D poses)
export const ACTIVITIES: Record<ActivityId, { id: ActivityId; title: string; icon: string }> = {
  run: { id: 'run', title: 'Sport', icon: '🏃' },
  computer: { id: 'computer', title: 'Computer', icon: '💻' },
  read: { id: 'read', title: 'Reading', icon: '📖' },
}

// same defaults as pomofocus.io, except breaks start on their own
export const DEFAULT_SETTINGS: TimerSettings = {
  focus: 25, // minutes
  short: 5,
  long: 15,
  longInterval: 4, // every Nth round ends with a long break
  autoBreaks: true,
  autoFocus: false,
}

const today = () => new Date().toLocaleDateString('sv') // local YYYY-MM-DD

const isPhase = (id: unknown): id is PhaseId => typeof id === 'string' && id in PHASES
const isActivity = (id: unknown): id is ActivityId => typeof id === 'string' && id in ACTIVITIES

const readJson = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null')

function loadState(): SavedState {
  try {
    const saved = readJson(STORAGE_KEY)
    if (saved) return saved as SavedState
  } catch (e) {}

  // migrate the orange count from the old storage format
  let oranges = 0
  try {
    oranges = (readJson('orangesStore') as { _value?: unknown[] } | null)?._value?.length ?? 0
  } catch (e) {}
  localStorage.removeItem('orangesStore')
  localStorage.removeItem('timerStore')
  return { oranges, day: today() }
}

export const useTimerStore = defineStore('timerStore', () => {
  const saved = loadState()
  const sameDay = saved.day === today()

  const settings = ref<TimerSettings>({ ...DEFAULT_SETTINGS, ...saved.settings })
  const durationOf = (id: PhaseId) => (FAST ? FAST_SECONDS[id] : settings.value[id] * 60)

  const phase = ref<PhaseId>(isPhase(saved.phase) ? saved.phase : 'focus')
  const remaining = ref(saved.remaining ?? durationOf(phase.value))
  const endAt = ref<number | null>(saved.endAt ?? null) // timestamp while running, null while paused
  const oranges = ref(sameDay ? saved.oranges ?? 0 : 0)
  // "#N" on pomofocus: the current pomodoro of the day, goes up when a break ends
  const round = ref(sameDay ? saved.round ?? (saved.streak ?? 0) + 1 : 1)
  const muted = ref(saved.muted ?? false)
  const activity = ref<ActivityId>(isActivity(saved.activity) ? saved.activity : 'run')
  const day = ref(today())

  // bump every time an orange is earned / a break runs out so the UI can react
  const harvestId = ref(0)
  const phaseEndId = ref(0)
  // the phase that just ended, for session history: { phase, endedAt, seconds, completed }
  const lastFinished = ref<FinishedPhase | null>(null)
  // when the synced part of the state last changed, for last-write-wins sync with the backend;
  // 0 for a fresh device, so its empty state never overwrites the one saved on the server
  const updatedAt = ref(saved.updatedAt ?? 0)
  let applyingRemote = true // the first persist on load must not count as a local change

  const now = ref(Date.now())
  let interval: ReturnType<typeof setInterval> | undefined

  const running = computed(() => endAt.value !== null)
  const duration = computed(() => durationOf(phase.value))
  const secondsLeft = computed(() =>
    endAt.value !== null ? Math.max(0, Math.ceil((endAt.value - now.value) / 1000)) : remaining.value
  )
  const progress = computed(() => 1 - secondsLeft.value / duration.value)
  const touched = computed(() => running.value || remaining.value !== duration.value)
  const onBreak = computed(() => phase.value !== 'focus')
  const message = computed(() => PHASES[phase.value].message)
  // during a break the round it follows is already done
  const roundsToLongBreak = computed(() => {
    const n = settings.value.longInterval
    const done = round.value - (onBreak.value ? 0 : 1)
    return n - (done % n)
  })

  const tick = () => {
    now.value = Date.now()
    if (day.value !== today()) {
      day.value = today()
      oranges.value = 0
      round.value = 1
    }
    if (running.value && secondsLeft.value <= 0) finishPhase()
  }

  const startLoop = () => {
    if (!interval) interval = setInterval(tick, 250)
  }
  const stopLoop = () => {
    clearInterval(interval)
    interval = undefined
  }

  const setPhase = (id: PhaseId) => {
    stopLoop()
    phase.value = id
    endAt.value = null
    remaining.value = durationOf(id)
  }

  const start = () => {
    if (running.value) return
    now.value = Date.now()
    endAt.value = now.value + remaining.value * 1000
    startLoop()
  }

  const pause = () => {
    if (!running.value) return
    remaining.value = secondsLeft.value
    endAt.value = null
    stopLoop()
  }

  const toggle = () => (running.value ? pause() : start())

  // auto start counts from when the previous phase really ended, so time spent
  // with the app closed isn't lost
  const autoStart = (from: number) => {
    const end = from + remaining.value * 1000
    if (end > Date.now()) {
      endAt.value = end
      startLoop()
    } else if (onBreak.value) {
      // the whole break ran out while the app was closed
      round.value++
      setPhase('focus')
    }
  }

  // tabs can be switched any time, like on pomofocus; the current session is dropped
  const selectPhase = (id: PhaseId) => setPhase(id)

  // skipping ends the round early: it still counts towards the long break, but gives no orange
  const skip = () => {
    if (running.value) finishPhase({ early: true })
  }

  function finishPhase({ early = false } = {}) {
    // only called while running, so endAt is set
    const endedAt = early || endAt.value === null ? Date.now() : endAt.value
    lastFinished.value = {
      phase: phase.value,
      endedAt,
      seconds: duration.value - (early ? secondsLeft.value : 0),
      completed: !early,
    }
    if (phase.value === 'focus') {
      if (!early) {
        oranges.value++
        harvestId.value++
      }
      setPhase(round.value % settings.value.longInterval === 0 ? 'long' : 'short')
      if (settings.value.autoBreaks) autoStart(endedAt)
    } else {
      if (!early) phaseEndId.value++
      round.value++
      setPhase('focus')
      if (settings.value.autoFocus) autoStart(endedAt)
    }
  }

  const updateSettings = (next: Partial<TimerSettings>) => {
    settings.value = { ...settings.value, ...next }
  }

  // a timer that hasn't been started picks up new durations right away
  watch(duration, (value, old) => {
    if (running.value) return
    remaining.value = remaining.value === old ? value : Math.min(remaining.value, value)
  })

  const clearOranges = () => {
    oranges.value = 0
    round.value = 1
  }

  // state shared between devices; muted and activity stay per device
  const snapshot = (): TimerState => ({
    phase: phase.value,
    remaining: remaining.value,
    endAt: endAt.value,
    oranges: oranges.value,
    round: round.value,
    day: day.value,
    settings: settings.value,
    updatedAt: updatedAt.value,
  })

  // apply a snapshot that came from the backend
  const hydrate = (remote: TimerState) => {
    applyingRemote = true
    stopLoop()
    phase.value = isPhase(remote.phase) ? remote.phase : 'focus'
    remaining.value = remote.remaining
    endAt.value = remote.endAt
    oranges.value = remote.oranges
    round.value = remote.round
    day.value = remote.day
    settings.value = { ...DEFAULT_SETTINGS, ...remote.settings }
    updatedAt.value = remote.updatedAt
    if (running.value) {
      startLoop()
      tick()
    }
  }

  // back to a fresh state, e.g. when another account logs in on this device; updatedAt 0 lets the server win
  const reset = () => {
    const fresh = { ...DEFAULT_SETTINGS }
    hydrate({
      phase: 'focus',
      remaining: FAST ? FAST_SECONDS.focus : fresh.focus * 60,
      endAt: null,
      oranges: 0,
      round: 1,
      day: today(),
      settings: fresh,
      updatedAt: 0,
    })
  }

  watch(
    [phase, remaining, endAt, oranges, round, muted, activity, day, settings],
    () => {
      if (!applyingRemote) updatedAt.value = Date.now()
      applyingRemote = false
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          phase: phase.value,
          remaining: remaining.value,
          endAt: endAt.value,
          oranges: oranges.value,
          round: round.value,
          muted: muted.value,
          activity: activity.value,
          day: day.value,
          settings: settings.value,
          updatedAt: updatedAt.value,
        })
      )
    },
    { immediate: true }
  )

  // resume a timer that was running before the page was closed
  if (running.value) {
    startLoop()
    tick()
  }

  return {
    ORANGES_PER_CRATE,
    phase,
    oranges,
    round,
    muted,
    activity,
    settings,
    harvestId,
    phaseEndId,
    lastFinished,
    updatedAt,
    running,
    duration,
    secondsLeft,
    progress,
    touched,
    onBreak,
    message,
    roundsToLongBreak,
    start,
    pause,
    toggle,
    selectPhase,
    skip,
    updateSettings,
    clearOranges,
    snapshot,
    hydrate,
    reset,
  }
})
