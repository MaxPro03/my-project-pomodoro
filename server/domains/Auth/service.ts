import { createError } from 'h3'
import type { PrismaClient } from '../../../generated/prisma/client'
import type { LoginInput, RegisterInput } from './schemas'

/** the part of Google's userinfo we use; only `sub` is always there */
export interface GoogleProfile {
  sub: string
  email?: string
  email_verified?: boolean
  name?: string
}

interface AuthDeps {
  prisma: Pick<PrismaClient, 'user'>
  hashPassword: (password: string) => Promise<string>
  verifyPassword: (hash: string, password: string) => Promise<boolean>
}

// password hashing comes in from app (nuxt-auth-utils), the service only checks credentials
export function createAuthService({ prisma, hashPassword, verifyPassword }: AuthDeps) {
  async function register({ email, password, name }: RegisterInput) {
    const normalized = email.toLowerCase()
    if (await prisma.user.findUnique({ where: { email: normalized } })) {
      throw createError({ statusCode: 409, message: 'This email is already registered' })
    }
    return prisma.user.create({ data: { email: normalized, name, passwordHash: await hashPassword(password) } })
  }

  async function login({ email, password }: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    // same answer for unknown email, wrong password and Google-only accounts
    if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, password))) {
      throw createError({ statusCode: 401, message: 'Wrong email or password' })
    }
    return user
  }

  // Google profile (userinfo) -> our user: by Google id, else link the account with the same verified email, else create
  async function loginWithGoogle({ sub, email, email_verified: emailVerified, name }: GoogleProfile) {
    const linked = await prisma.user.findUnique({ where: { googleId: sub } })
    if (linked) return linked
    if (!email || !emailVerified) throw createError({ statusCode: 403, message: 'Google account has no verified email' })

    const normalized = email.toLowerCase()
    const existing = await prisma.user.findUnique({ where: { email: normalized } })
    // registration doesn't verify the email, so its password may belong to someone who signed up with this
    // address before its owner (account pre-hijacking). Google has verified the owner: drop that password.
    if (existing) return prisma.user.update({ where: { id: existing.id }, data: { googleId: sub, passwordHash: null } })
    const displayName = (name || normalized.split('@')[0]!).slice(0, 40)
    return prisma.user.create({ data: { email: normalized, name: displayName, googleId: sub } })
  }

  return { register, login, loginWithGoogle }
}
