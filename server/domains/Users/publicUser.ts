import type { PublicUser } from '#shared/types/api'
import type { User } from '../../../generated/prisma/client'

// never send the password hash to the client
export const publicUser = ({ id, email, name, timezone, createdAt }: User): PublicUser => ({
  id,
  email,
  name,
  timezone,
  createdAt: createdAt.toISOString(),
})
