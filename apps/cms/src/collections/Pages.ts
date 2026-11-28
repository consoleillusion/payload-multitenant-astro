import type { CollectionConfig } from 'payload'

import { superAdminOrTenantAdminAccess } from '../access/superAdminOrTenantAdmin'
import { pageBlocks } from '../blocks'
import { ensureUniqueSlug } from '../hooks/ensureUniqueSlug'

export const Pages: CollectionConfig = {
  slug: 'pages',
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
      defaultValue: 'home',
      index: true,
      hooks: { beforeValidate: [ensureUniqueSlug('pages')] },
    },
    {
      name: 'layout',
      type: 'blocks',
      admin: { initCollapsed: true },
      blocks: pageBlocks,
      minRows: 1,
    },
    {
      name: 'meta',
      type: 'group',
      fields: [
        { name: 'title', type: 'text' },
        { name: 'description', type: 'textarea' },
      ],
    },
  ],
  versions: { drafts: true },
}
