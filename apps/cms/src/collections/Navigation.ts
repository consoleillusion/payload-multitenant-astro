import type { CollectionConfig } from 'payload'

import { superAdminOrTenantAdminAccess } from '../access/superAdminOrTenantAdmin'

export const Navigation: CollectionConfig = {
  slug: 'navigation',
  access: {
    create: superAdminOrTenantAdminAccess,
    delete: superAdminOrTenantAdminAccess,
    read: () => true,
    update: superAdminOrTenantAdminAccess,
  },
  admin: {
    group: 'Site',
    useAsTitle: 'title',
  },
  fields: [
    { name: 'title', type: 'text', defaultValue: 'Main navigation' },
    {
      name: 'items',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'href', type: 'text', required: true },
      ],
    },
  ],
}
