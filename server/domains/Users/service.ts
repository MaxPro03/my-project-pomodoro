import { createError } from 'h3'
import type { PrismaClient } from '../../../generated/prisma/client'
import { publicUser } from './publicUser'
import type { UpdateMeInput } from './schemas'

export function createUsersService({ prisma }: { prisma: Pick<PrismaClient, 'user'> }) {
  async function get(id: string) {
    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) throw createError({ statusCode: 404, message: 'User not found' })
    return publicUser(user)
  }

  async function update(id: string, changes: UpdateMeInput) {
    return publicUser(await prisma.user.update({ where: { id }, data: changes }))
  }

  return { get, update }
}
