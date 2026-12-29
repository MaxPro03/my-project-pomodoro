// Pomodoro timer: cycle logic, settings and the main game screen
export { default as PomodoroScreen } from './components/PomodoroScreen.vue'
export { useTimerStore, ACTIVITIES, PHASES, DEFAULT_SETTINGS } from './store/timerStore'
export type { ActivityId, FinishedPhase, PhaseId, TimerSettings, TimerState } from './store/timerStore'
export { useTimerSync, type TimerSyncOptions } from './composables/useTimerSync'
