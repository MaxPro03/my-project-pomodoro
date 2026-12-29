import { beforeEach, describe, expect, it } from 'vitest'
import type { PrismaClient } from '../../../generated/prisma/client'
import { createAuthService } from './service'

interface User {
  id: string
  email: string
  name: string
  passwordHash: string | null
  googleId: string | null
}
type Where = Partial<User>

// in-memory stand-in for the part of prisma.user the service uses
function fakePrisma() {
  const users: User[] = []
  let id = 0
  const find = (where: Where) =>
    users.find((u) => Object.entries(where).every(([key, value]) => u[key as keyof User] === value))
  return {
    users,
    user: {
      findUnique: async ({ where }: { where: Where }) => find(where) ?? null,
      create: async ({ data }: { data: Omit<User, 'id' | 'passwordHash' | 'googleId'> & Where }) => {
        const user: User = { id: `u${++id}`, passwordHash: null, googleId: null, ...data }
        users.push(user)
        return user
      },
      update: async ({ where, data }: { where: Where; data: Where }) => Object.assign(find(where)!, data),
    },
  }
}

const hashPassword = async (password: string) => `hash:${password}`
const verifyPassword = async (hash: string, password: string) => hash === `hash:${password}`

describe('auth service', () => {
  let prisma: ReturnType<typeof fakePrisma>
  let auth: ReturnType<typeof createAuthService>
  beforeEach(() => {
    prisma = fakePrisma()
    // the fake covers only the calls the service makes, not prisma's full delegate type
    auth = createAuthService({ prisma: prisma as unknown as Pick<PrismaClient, 'user'>, hashPassword, verifyPassword })
  })

  it('registers with a normalized email and logs in', async () => {
    await auth.register({ email: 'Max@Example.com', password: 'secret123', name: 'Max' })
    await expect(auth.register({ email: 'max@example.com', password: 'x'.repeat(8), name: 'M' })).rejects.toMatchObject({
      statusCode: 409,
    })
    expect((await auth.login({ email: 'MAX@example.com', password: 'secret123' })).email).toBe('max@example.com')
    await expect(auth.login({ email: 'max@example.com', password: 'wrong-pass' })).rejects.toMatchObject({ statusCode: 401 })
  })

  it('creates a Google user without a password', async () => {
    const user = await auth.loginWithGoogle({ sub: 'g1', email: 'new@example.com', email_verified: true, name: 'New' })
    expect(user).toMatchObject({ email: 'new@example.com', googleId: 'g1', passwordHash: null, name: 'New' })
    expect(await auth.loginWithGoogle({ sub: 'g1' })).toBe(user)
  })

  it('refuses a Google account without a verified email', async () => {
    await expect(auth.loginWithGoogle({ sub: 'g1', email: 'a@example.com', email_verified: false })).rejects.toMatchObject({
      statusCode: 403,
    })
  })

  it('drops a password set before the owner linked Google (pre-hijacking)', async () => {
    // someone registers with the victim's address, which is never verified
    await auth.register({ email: 'victim@example.com', password: 'attacker-pass', name: 'Victim' })

    const user = await auth.loginWithGoogle({ sub: 'g-victim', email: 'victim@example.com', email_verified: true })
    expect(user).toMatchObject({ googleId: 'g-victim', passwordHash: null })
    expect(prisma.users).toHaveLength(1)
    await expect(auth.login({ email: 'victim@example.com', password: 'attacker-pass' })).rejects.toMatchObject({
      statusCode: 401,
    })
  })
})
