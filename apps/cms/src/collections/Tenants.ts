import type { CollectionConfig } from 'payload'

import { isSuperAdminAccess } from '../access/isSuperAdmin'

export const Tenants: CollectionConfig = {
  slug: 'tenants',
  access: {
    create: isSuperAdminAccess,
    delete: isSuperAdminAccess,
    read: ({ req }) => Boolean(req.user),
    update: isSuperAdminAccess,
  },
  admin: {
    useAsTitle: 'name',
    group: 'Platform',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    {
      name: 'domain',
      type: 'text',
      admin: { description: 'Production hostname without protocol, e.g. client.com' },
    },
    {
      name: 'localDomain',
      type: 'text',
      admin: { description: 'Local hostname, e.g. client.localhost' },
    },
    { name: 'tagline', type: 'text' },
  ],
}
