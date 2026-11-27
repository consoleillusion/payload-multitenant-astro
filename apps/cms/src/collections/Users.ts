import { tenantsArrayField } from '@payloadcms/plugin-multi-tenant/fields'
import type { Access, CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { ValidationError } from 'payload'

import { getUserTenantIDs } from '../access/getUserTenantIDs'
import { isSuperAdmin } from '../access/isSuperAdmin'
import { extractID } from '../utilities/extractID'

type UserLike = {
  roles?: Array<string | null | undefined> | null
  tenants?: Array<{ roles?: Array<string | null | undefined> | null; tenant?: unknown }> | null
}

const asUser = (user: unknown): UserLike => (user || {}) as UserLike

const usersReadAccess: Access = ({ req, id }) => {
  const user = asUser(req.user)
  if (!req.user) return false
  if (isSuperAdmin(user)) return true
  if (id && String(id) === String((req.user as { id?: string | number }).id)) return true

  const ids = getUserTenantIDs(user)
  return ids.length > 0 ? { 'tenants.tenant': { in: ids } } : false
}

const usersCreateAccess: Access = ({ req }) => {
  const user = asUser(req.user)
  if (!req.user) return false
  if (isSuperAdmin(user)) return true

  const adminIDs = getUserTenantIDs(user, 'tenant-admin').map(String)
  if (adminIDs.length === 0) return false

  const requested = ((req.data as { tenants?: Array<{ tenant?: unknown }> } | undefined)?.tenants ||
    [])
    .map((row) => extractID(row.tenant))
    .filter((value): value is string | number => value !== undefined)
    .map(String)

  return requested.length > 0 && requested.every((tenantID) => adminIDs.includes(tenantID))
}

const usersUpdateAccess: Access = ({ req }) => {
  const user = asUser(req.user)
  if (!req.user) return false
  if (isSuperAdmin(user)) return true

  const ids = getUserTenantIDs(user, 'tenant-admin')
  return ids.length > 0 ? { 'tenants.tenant': { in: ids } } : false
}

const enforceTenantAssignments: CollectionBeforeValidateHook = ({ data, req }) => {
  const user = asUser(req.user)
  if (!req.user || isSuperAdmin(user)) return data

  const allowed = new Set(getUserTenantIDs(user, 'tenant-admin').map(String))
  const rows = (data as { tenants?: Array<{ tenant?: unknown }> } | undefined)?.tenants || []
  const invalid = rows.some((row) => {
    const id = extractID(row.tenant)
    return id === undefined || !allowed.has(String(id))
  })

  if (invalid) {
    throw new ValidationError({
      errors: [
        {
          message: 'You can only assign users to tenants where you are a tenant-admin.',
          path: 'tenants',
        },
      ],
    })
  }

  return data
}

const managedTenantsField = tenantsArrayField({
  tenantsArrayFieldName: 'tenants',
  tenantsArrayTenantFieldName: 'tenant',
  tenantsCollectionSlug: 'tenants',
  arrayFieldAccess: {
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
  },
  tenantFieldAccess: {
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
  },
  rowFields: [
    {
      name: 'roles',
      type: 'select',
      defaultValue: ['tenant-viewer'],
      hasMany: true,
      options: ['tenant-admin', 'tenant-viewer'],
      required: true,
    },
  ],
})

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    create: usersCreateAccess,
    delete: usersUpdateAccess,
    read: usersReadAccess,
    update: usersUpdateAccess,
  },
  admin: {
    group: 'Platform',
    useAsTitle: 'email',
  },
  auth: true,
  fields: [
    {
      name: 'roles',
      type: 'select',
      defaultValue: ['user'],
      hasMany: true,
      options: ['super-admin', 'user'],
      admin: { position: 'sidebar' },
      access: {
        create: ({ req }) => isSuperAdmin(asUser(req.user)),
        update: ({ req }) => isSuperAdmin(asUser(req.user)),
      },
    },
    { name: 'username', type: 'text', index: true },
    {
      ...managedTenantsField,
      admin: { ...(managedTenantsField.admin || {}), position: 'sidebar' },
    },
  ],
  hooks: {
    beforeValidate: [enforceTenantAssignments],
  },
}
