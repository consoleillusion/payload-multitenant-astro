import type { CollectionSlug, FieldHook, Where } from 'payload'
import { ValidationError } from 'payload'

import { extractID } from '../utilities/extractID'

/**
 * Slugs are unique per tenant, not globally.
 * Reused by pages and posts.
 */
export const ensureUniqueSlug =
  (collection: Extract<CollectionSlug, 'pages' | 'posts'>): FieldHook =>
  async ({ data, originalDoc, req, value }) => {
    if (!value) return value
    if ((originalDoc as { slug?: unknown } | undefined)?.slug === value) return value

    const constraints: Where[] = [{ slug: { equals: value } }]
    const tenantID =
      extractID((data as { tenant?: unknown } | undefined)?.tenant) ??
      extractID((originalDoc as { tenant?: unknown } | undefined)?.tenant)

    if (tenantID !== undefined) constraints.push({ tenant: { equals: tenantID } })

    const duplicates = await req.payload.find({
      collection,
      limit: 1,
      where: { and: constraints },
    })

    if (duplicates.docs.length === 0) return value

    throw new ValidationError({
      errors: [
        {
          message: `A ${collection === 'pages' ? 'page' : 'post'} with the slug "${value}" already exists for this tenant.`,
          path: 'slug',
        },
      ],
    })
  }
