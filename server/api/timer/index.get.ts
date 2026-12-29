import { defineEventHandler } from 'h3'
import { createTimerService } from '../../domains/Timer/index'
import { requireUserId } from '../../app/integrations/auth'
import { prisma } from '../../app/integrations/prisma'

const timer = createTimerService({ prisma })

// null until the first save from a client
export default defineEventHandler(async (event) => timer.get(await requireUserId(event)))
