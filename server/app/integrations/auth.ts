import type { H3Event } from 'h3'

// Session helpers of nuxt-auth-utils (requireUserSession, setUserSession, hashPassword, ...) are used as
// Nitro auto-imports, not imported from '#imports': Nuxt also type checks the API routes in the app
// context (for typed $fetch), where '#imports' has no server utils but the auto-import globals resolve.

// the session cookie (sealed by nuxt-auth-utils) holds { user: PublicUser }; answers 401 without it
export async function requireUserId(event: H3Event) {
  const { user } = await requireUserSession(event)
  return user.id
}
