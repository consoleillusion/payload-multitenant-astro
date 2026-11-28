import type { CollectionConfig } from 'payload'

import { superAdminOrTenantAdminAccess } from '../access/superAdminOrTenantAdmin'
import { pageBlocks } from '../blocks'
import { ensureUniqueSlug } from '../hooks/ensureUniqueSlug'

export const Posts: CollectionConfig = {
  slug: 'posts',
  access: {
    create: superAdminOrTenantAdminAccess,
    delete: superAdminOrTenantAdminAccess,
    read: () => true,
    update: superAdminOrTenantAdminAccess,
  },
  admin: {
    group: 'Content',
    useAsTitle: 'title',
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      index: true,
      hooks: { beforeValidate: [ensureUniqueSlug('posts')] },
    },
    { name: 'excerpt', type: 'textarea' },
    { name: 'publishedAt', type: 'date', defaultValue: () => new Date().toISOString() },
    {
      name: 'layout',
      type: 'blocks',
      admin: { initCollapsed: true },
      blocks: pageBlocks,
      minRows: 1,
    },
  ],
  versions: { drafts: true },
}
