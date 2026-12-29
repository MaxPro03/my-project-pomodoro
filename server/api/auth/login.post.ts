import { defineEventHandler, readValidatedBody } from 'h3'
import { createAuthService, loginSchema } from '../../domains/Auth/index'
import { publicUser } from '../../domains/Users/index'
import { prisma } from '../../app/integrations/prisma'
import { validate } from '../../common/utilities/validate'

// nuxt-auth-utils helpers are Nitro auto-imports, see server/app/integrations/auth.ts
const auth = createAuthService({ prisma, hashPassword, verifyPassword })

export default defineEventHandler(async (event) => {
  const user = publicUser(await auth.login(await readValidatedBody(event, validate(loginSchema))))
  await setUserSession(event, { user })
  return user
})
