// Keeps the timer in sync with the backend. Wired from app/integrations/backend.client.ts.
// Auth and stats come in through options (IoC), so Pomodoro doesn't import other modules.
import { watch } from 'vue'
import { isApiError } from '@/common/utilities/http'
import { fetchTimerState, saveTimerState, type TimerConflict } from '../api/timerApi'
import { useTimerStore, type FinishedPhase } from '../store/timerStore'

const PUSH_DELAY = 1500
// the account whose timer is kept in this browser; per device, so it is not part of the synced state
const OWNER_KEY = 'apelsini:owner'

export interface TimerSyncOptions {
  /** the logged-in user's id, empty while logged out (no sync then) */
  userId: () => string | null | undefined
  onPhaseFinished?: (session: FinishedPhase) => void
}

export function useTimerSync({ userId, onPhaseFinished }: TimerSyncOptions) {
  const timer = useTimerStore()
  const isEnabled = () => Boolean(userId())
  let pushTimeout: ReturnType<typeof setTimeout> | undefined

  // newer of local and server wins
  async function pull() {
    const remote = await fetchTimerState()
    if (remote && remote.updatedAt > timer.updatedAt) timer.hydrate(remote)
    else push()
  }

  function push() {
    clearTimeout(pushTimeout)
    pushTimeout = setTimeout(async () => {
      try {
        await saveTimerState(timer.snapshot())
      } catch (e) {
        if (isApiError<TimerConflict>(e) && e.status === 409 && e.data?.state) timer.hydrate(e.data.state)
      }
    }, PUSH_DELAY)
  }

  // the local timer belongs to the last account that synced it: another account starts fresh instead of
  // getting (and overwriting its server state with) the previous one's oranges and settings.
  // A timer used while logged out has no owner yet and is taken over by whoever logs in.
  function claim(id: string) {
    const owner = localStorage.getItem(OWNER_KEY)
    if (owner && owner !== id) {
      clearTimeout(pushTimeout) // a pending push carries the previous account's state
      timer.reset()
    }
    localStorage.setItem(OWNER_KEY, id)
  }

  watch(
    userId,
    (id) => {
      if (!id) return
      claim(id)
      pull().catch(() => {}) // offline: keep working locally, the next pull catches up
    },
    { immediate: true }
  )
  watch(
    () => timer.updatedAt,
    () => isEnabled() && push()
  )
  watch(
    () => timer.lastFinished,
    (session) => session && isEnabled() && onPhaseFinished?.(session)
  )

  // pick up changes made on another device when the tab comes back
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isEnabled()) pull().catch(() => {})
  })
}
