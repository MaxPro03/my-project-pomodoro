import type { PublicUser } from '#shared/types/api'
import { http } from '@/common/utilities/http'

export type User = PublicUser
export interface Credentials {
  email: string
  password: string
}
export interface RegisterForm extends Credentials {
  name: string
}
export type ProfileChanges = Partial<Pick<User, 'name' | 'timezone'>>

// register and login set the session cookie and answer with the user

export const register = ({ email, password, name }: RegisterForm) =>
  http<User>('/auth/register', { method: 'POST', body: { email, password, name } })

export const login = ({ email, password }: Credentials) =>
  http<User>('/auth/login', { method: 'POST', body: { email, password } })

/** opened as a page, not fetched: it redirects to Google and back to `/` (or `/?login=failed`) */
export const GOOGLE_LOGIN_URL = '/api/auth/google'

export const logout = () => http('/auth/logout', { method: 'POST' })

/** the current session from nuxt-auth-utils, `{}` when logged out (no 401 noise on every app start) */
export const fetchSession = () => http<{ user?: User }>('/_auth/session')

export const fetchMe = () => http<User>('/users/me')

export const updateMe = (changes: ProfileChanges) => http<User>('/users/me', { method: 'PATCH', body: changes })
