import type { Where } from 'payload'

import { getCMS } from './payload'
import type { TenantSummary } from './tenants'

const DEPTH = 1

function scoped(tenant: TenantSummary, extra?: Where): Where {
  const tenantConstraint: Where = { 'tenant.slug': { equals: tenant.slug } }
  return extra ? { and: [tenantConstraint, extra] } : tenantConstraint
}

export async function findPage(tenant: TenantSummary, slug: string, draft = false) {
  const payload = await getCMS()
  const result = await payload.find({
    collection: 'pages',
    depth: DEPTH,
    draft,
    limit: 1,
    overrideAccess: true,
    where: scoped(tenant, { slug: { equals: slug } }),
  })
  return result.docs[0]
}

export async function findPost(tenant: TenantSummary, slug: string, draft = false) {
  const payload = await getCMS()
  const result = await payload.find({
    collection: 'posts',
    depth: DEPTH,
    draft,
    limit: 1,
    overrideAccess: true,
    where: scoped(tenant, { slug: { equals: slug } }),
  })
  return result.docs[0]
}

export async function findPosts(tenant: TenantSummary) {
  const payload = await getCMS()
  const result = await payload.find({
    collection: 'posts',
    depth: DEPTH,
    limit: 50,
    overrideAccess: true,
    sort: '-publishedAt',
    where: scoped(tenant),
  })
  return result.docs
}

export async function findNavigation(tenant: TenantSummary) {
  const payload = await getCMS()
  const result = await payload.find({
    collection: 'navigation',
    depth: DEPTH,
    limit: 1,
    overrideAccess: true,
    where: scoped(tenant),
  })
  return result.docs[0]
}
