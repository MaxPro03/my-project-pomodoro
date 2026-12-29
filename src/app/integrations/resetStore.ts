import cloneDeep from 'lodash.clonedeep'
import type { PiniaPluginContext } from 'pinia'

declare module 'pinia' {
  export interface PiniaCustomProperties {
    /** back to the state the store was created with (setup stores have no built-in $reset) */
    $reset: () => void
  }
}

export function resetStore({ store }: PiniaPluginContext) {
  const initialState = cloneDeep(store.$state)
  store.$reset = () => store.$patch(cloneDeep(initialState))
}
