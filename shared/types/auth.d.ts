import type { PublicUser } from './api'

// what nuxt-auth-utils keeps in the sealed session cookie: { user: PublicUser }
declare module '#auth-utils' {
  interface User extends PublicUser {}
}

export {}
