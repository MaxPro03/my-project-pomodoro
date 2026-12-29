import { defineEventHandler, readValidatedBody, setResponseStatus } from 'h3'
import { createAuthService, registerSchema } from '../../domains/Auth/index'
import { publicUser } from '../../domains/Users/index'
import { prisma } from '../../app/integrations/prisma'
import { validate } from '../../common/utilities/validate'

// nuxt-auth-utils helpers are Nitro auto-imports, see server/app/integrations/auth.ts
const auth = createAuthService({ prisma, hashPassword, verifyPassword })

export default defineEventHandler(async (event) => {
  const user = publicUser(await auth.register(await readValidatedBody(event, validate(registerSchema))))
  await setUserSession(event, { user })
  setResponseStatus(event, 201)
  return user
})
