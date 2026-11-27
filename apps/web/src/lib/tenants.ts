import type { Where } from 'payload'

import { getCMS } from './payload'

export type TenantSummary = {
  domain?: string | null
  id: number | string
  localDomain?: string | null
  name: string
  slug: string
  tagline?: string | null
}

/**
 * Resolve tenant by explicit ?tenant=slug (used by Live Preview) or by hostname.
 * Only the resolved tenant's data may be queried downstream.
 */
export async function resolveTenant({
  host,
  slug,
}: {
  host: string
  slug?: string | null
}): Promise<TenantSummary | undefined> {
  const where: Where = slug
    ? { slug: { equals: slug } }
    : {
        or: [
          { localDomain: { equals: host } },
          { domain: { equals: host } },
        ],
      }

  const payload = await getCMS()
  const result = await payload.find({
    collection: 'tenants',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where,
  })

  return result.docs[0] as TenantSummary | undefined
}
