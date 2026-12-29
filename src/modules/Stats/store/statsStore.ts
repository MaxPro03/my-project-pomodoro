import { defineStore } from 'pinia'
import { ref } from 'vue'
import { errorMessage } from '@/common/utilities/http'
import * as statsApi from '../api/statsApi'
import type { SessionInput, Summary } from '../api/statsApi'

/** what the timer reports when a phase ends (the Pomodoro module's FinishedPhase) */
export interface FinishedSession {
  phase: SessionInput['phase']
  endedAt: number // ms timestamp
  seconds: number
  completed: boolean
}

const localDay = (date = new Date()) => date.toLocaleDateString('sv')
export const sessionClientId = ({ phase, endedAt }: Pick<FinishedSession, 'phase' | 'endedAt'>) => `${phase}:${endedAt}`
const daysAgo = (n: number) => localDay(new Date(Date.now() - n * 86400000))

export const useStatsStore = defineStore('stats', () => {
  const summary = ref<Summary | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function loadSummary({ from = daysAgo(6), to = localDay() } = {}) {
    loading.value = true
    error.value = null
    try {
      summary.value = await statsApi.fetchSummary({ from, to })
    } catch (e) {
      error.value = errorMessage(e)
    } finally {
      loading.value = false
    }
  }

  // called with the timer store's lastFinished; failures are not retried yet (see TODO below)
  async function recordSession({ phase, endedAt, seconds, completed }: FinishedSession) {
    const session: SessionInput = {
      // the same on every synced device (they share endAt), so a phase finished on two devices is stored once
      clientId: sessionClientId({ phase, endedAt }),
      phase,
      endedAt: new Date(endedAt).toISOString(),
      seconds,
      completed,
      day: localDay(new Date(endedAt)),
    }
    try {
      await statsApi.recordSession(session)
    } catch (e) {
      // TODO: queue in localStorage and resend when back online
    }
  }

  return { summary, loading, error, loadSummary, recordSession }
})
