import type { Access } from 'payload'

import { getUserTenantIDs } from './getUserTenantIDs'
import { isSuperAdmin } from './isSuperAdmin'
import { extractID } from '../utilities/extractID'

/**
 * Tenant admins and super-admins can mutate tenant-scoped documents.
 * The multi-tenant plugin narrows the returned result to the user's tenants.
 */
export const superAdminOrTenantAdminAccess: Access = ({ req }) => {
  if (!req.user) return false
  if (isSuperAdmin(req.user as { roles?: string[] })) return true

  const adminTenantIDs = getUserTenantIDs(
    req.user as { tenants?: Array<{ roles?: string[]; tenant?: unknown }> },
    'tenant-admin',
  )
  if (adminTenantIDs.length === 0) return false

  const requestedTenantID = extractID((req.data as { tenant?: unknown } | undefined)?.tenant)
  if (requestedTenantID === undefined) return true

  return adminTenantIDs.some((id) => String(id) === String(requestedTenantID))
}
