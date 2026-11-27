import type { Access } from 'payload'

import { getUserTenantIDs } from './getUserTenantIDs'
import { isSuperAdmin } from './isSuperAdmin'

type UserWithTenants = {
  roles?: string[]
  tenants?: Array<{ roles?: string[]; tenant?: unknown }>
} | null

/** Used for user management: only tenant-admins (within their tenants) and super-admins. */
export const tenantAdminAccess: Access = ({ req }) => {
  const user = req.user as UserWithTenants
  if (!user) return false
  if (isSuperAdmin(user)) return true

  const ids = getUserTenantIDs(user, 'tenant-admin')
  return ids.length > 0
    ? {
        'tenants.tenant': { in: ids },
      }
    : false
}
