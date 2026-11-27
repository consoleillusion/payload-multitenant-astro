import { extractID } from '../utilities/extractID'

type TenantAssignment = {
  roles?: Array<string | null | undefined> | null
  tenant?: unknown
}

type UserWithTenants = {
  roles?: Array<string | null | undefined> | null
  tenants?: TenantAssignment[] | null
} | null

export function getUserTenantIDs(
  user: UserWithTenants,
  role?: 'tenant-admin' | 'tenant-viewer',
): Array<string | number> {
  if (!user?.tenants) return []

  const ids: Array<string | number> = []
  for (const assignment of user.tenants) {
    if (role && !assignment.roles?.some((value) => value === role)) continue
    const id = extractID(assignment.tenant)
    if (id !== undefined) ids.push(id)
  }
  return ids
}
