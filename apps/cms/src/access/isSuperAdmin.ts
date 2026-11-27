import type { Access } from 'payload'

type UserLike = {
  roles?: Array<string | null | undefined> | null
} | null

export const isSuperAdmin = (user: UserLike): boolean =>
  Boolean(user?.roles?.some((role) => role === 'super-admin'))

export const isSuperAdminAccess: Access = ({ req }) => isSuperAdmin(req.user as UserLike)
