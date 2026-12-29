import { defineEventHandler } from 'h3'
import { createUsersService } from '../../domains/Users/index'
import { requireUserId } from '../../app/integrations/auth'
import { prisma } from '../../app/integrations/prisma'

const users = createUsersService({ prisma })

export default defineEventHandler(async (event) => users.get(await requireUserId(event)))
