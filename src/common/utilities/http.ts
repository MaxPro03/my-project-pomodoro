// $fetch (ofetch) preset for our API: same origin, the session cookie goes along on its own.
// Errors are FetchError with `status` and the parsed body in `data` ({ message, ... }).
// The 401 handler is configured from app, so modules don't depend on the Auth module.
import { $fetch, type FetchError } from 'ofetch'

let onUnauthorized = () => {}

export function configureHttp(options: { onUnauthorized?: () => void }) {
  onUnauthorized = options.onUnauthorized ?? onUnauthorized
}

export const http = $fetch.create({
  baseURL: '/api',
  onResponseError({ response }) {
    if (response.status === 401) onUnauthorized()
  },
})

/** an error answer of our API: FetchError with the parsed `{ message, ... }` body */
export type ApiError<T = { message?: string }> = FetchError<T>

// by shape, like the rest of the code reads it (`e.status`, `e.data`)
export const isApiError = <T = { message?: string }>(e: unknown): e is ApiError<T> => e instanceof Error && 'status' in e

/** the message to show for a failed request */
export const errorMessage = (e: unknown) =>
  (isApiError(e) && e.data?.message) || (e instanceof Error ? e.message : String(e))
