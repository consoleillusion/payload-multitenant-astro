import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import dotenv from 'dotenv'
import { buildConfig } from 'payload'

import { getUserTenantIDs } from './access/getUserTenantIDs'
import { isSuperAdmin } from './access/isSuperAdmin'
import { Media } from './collections/Media'
import { Navigation } from './collections/Navigation'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Tenants } from './collections/Tenants'
import { Users } from './collections/Users'
import { livePreviewUrl } from './live-preview/url'
import { seed } from './seed'

const filename = fileURLToPath(import.meta.url)
const moduleDir = path.dirname(filename)

/**
 * Astro bundles this config into apps/web/dist, so `import.meta.url` alone cannot locate
 * the CMS source. Search upwards from both the process and module directories instead.
 */
function findRepoRoot(start: string): string | undefined {
  let current = start
  for (let depth = 0; depth < 12; depth += 1) {
    if (existsSync(path.join(current, 'apps', 'cms', 'package.json'))) return current
    const parent = path.dirname(current)
    if (parent === current) return undefined
    current = parent
  }
  return undefined
}

const repoRoot =
  findRepoRoot(process.cwd()) ??
  findRepoRoot(moduleDir) ??
  path.resolve(moduleDir, '../../..')
const cmsDir = path.join(repoRoot, 'apps', 'cms')
const sourceDir = path.join(cmsDir, 'src')

dotenv.config({ path: path.join(repoRoot, '.env') })

/** Relative SQLite files are always resolved from apps/cms, regardless of which app imports the config. */
function resolveDatabaseURL(raw: string): string {
  if (!raw.startsWith('file:')) return raw
  const file = raw.slice('file:'.length)
  const absolute = path.isAbsolute(file) ? file : path.resolve(cmsDir, file)
  return `file:${absolute}`
}

const adminURL = process.env.PAYLOAD_SERVER_URL || 'http://localhost:3000'
const webURL = process.env.PUBLIC_WEB_URL || 'http://localhost:4321'

/** CORS and CSRF need exact origins, so strip paths and trailing slashes. */
function normalizeOrigin(value: string): string | undefined {
  try {
    return new URL(value.trim()).origin
  } catch {
    return undefined
  }
}

const webOrigins = (process.env.PUBLIC_WEB_ORIGINS || webURL)
  .split(',')
  .map(normalizeOrigin)
  .filter((origin): origin is string => Boolean(origin))

// Live Preview's merge request is a credentialed cross-origin POST from the
// Astro iframe. Payload must echo an allowed origin (not `*`) for the browser
// to accept it, and the admin origin must be allowed for cookie auth/CSRF.
const adminOrigins = [adminURL]
if (adminURL.startsWith('http://localhost:')) {
  adminOrigins.push(adminURL.replace('http://localhost:', 'http://127.0.0.1:'))
}

const allowedOrigins = Array.from(
  new Set([...adminOrigins, ...webOrigins].map(normalizeOrigin).filter((o): o is string => Boolean(o))),
)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: { baseDir: sourceDir },
    livePreview: {
      collections: ['pages', 'posts'],
      url: livePreviewUrl,
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 390, height: 844 },
        { label: 'Tablet', name: 'tablet', width: 820, height: 1180 },
      ],
    },
  },
  collections: [Users, Tenants, Media, Pages, Posts, Navigation],
  cors: { origins: allowedOrigins },
  csrf: allowedOrigins,
  db: sqliteAdapter({
    client: { url: resolveDatabaseURL(process.env.DATABASE_URL || 'file:./cms.db') },
    wal: true,
  }),
  editor: lexicalEditor(),
  graphQL: {
    schemaOutputFile: path.join(sourceDir, 'generated-schema.graphql'),
  },
  onInit: async (payload) => {
    if (process.env.SEED_DB === 'true' && process.env.PAYLOAD_SKIP_SEED !== 'true') {
      await seed(payload)
    }
  },
  plugins: [
    multiTenantPlugin({
      collections: {
        pages: {},
        posts: {},
        media: {},
        navigation: { isGlobal: true },
      },
      tenantField: {
        access: {
          read: () => true,
          update: ({ req }) => {
            const user = req.user as
              | { roles?: string[]; tenants?: Array<{ tenant?: unknown }> }
              | null
            return isSuperAdmin(user) || getUserTenantIDs(user).length > 0
          },
        },
      },
      tenantsArrayField: { includeDefaultField: false },
      userHasAccessToAllTenants: (user) => isSuperAdmin(user as { roles?: string[] }),
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.join(sourceDir, 'payload-types.ts'),
  },
})
