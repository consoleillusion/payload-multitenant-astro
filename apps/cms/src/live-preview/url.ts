import { extractID } from '../utilities/extractID'

type LivePreviewTenant = {
  domain?: string | null
  localDomain?: string | null
  slug?: string | null
}

type LivePreviewArgs = {
  collectionConfig?: { slug?: string }
  data: Record<string, unknown>
  req: {
    payload?: {
      findByID: (args: {
        collection: 'tenants'
        id: string | number
        depth?: number
      }) => Promise<unknown>
    }
    protocol?: string
  }
}

const cleanHost = (value: string): string =>
  value.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim()

/** Prefer the configured public web origin so preview URLs match the running Astro server. */
function webOrigin(): { protocol?: string; port?: string } {
  const raw = process.env.PUBLIC_WEB_URL
  if (raw) {
    try {
      const url = new URL(raw)
      return {
        protocol: url.protocol,
        port: url.port || undefined,
      }
    } catch {
      // Fall through to the individual port variable below.
    }
  }
  return { port: process.env.PUBLIC_WEB_PORT }
}

export async function livePreviewUrl({
  collectionConfig,
  data,
  req,
}: LivePreviewArgs): Promise<string | null> {
  let tenant = data.tenant as LivePreviewTenant | string | number | undefined | null

  const tenantID = extractID(tenant)
  if (tenantID !== undefined && typeof tenant !== 'object' && req.payload) {
    tenant = (await req.payload.findByID({
      collection: 'tenants',
      depth: 0,
      id: tenantID,
    })) as LivePreviewTenant
  }

  if (!tenant || typeof tenant !== 'object') return null

  const isDev = process.env.NODE_ENV !== 'production'
  const rawDomain = isDev
    ? tenant.localDomain || tenant.domain
    : tenant.domain || tenant.localDomain
  if (!rawDomain) return null

  const host = cleanHost(rawDomain)
  const origin = webOrigin()
  const port =
    /localhost|127\.0\.0\.1/.test(host) && (origin.port || process.env.PUBLIC_WEB_PORT)
      ? `:${origin.port || process.env.PUBLIC_WEB_PORT}`
      : ''
  const slug = typeof data.slug === 'string' && data.slug ? data.slug : 'home'
  const isPost = collectionConfig?.slug === 'posts'
  const path = isPost ? `/posts/${encodeURIComponent(slug)}` : slug === 'home' ? '/' : `/${slug}`
  const protocol = origin.protocol || `${(req.protocol || 'http').replace(/:$/, '')}:`
  const tenantQuery = tenant.slug ? `&tenant=${encodeURIComponent(tenant.slug)}` : ''

  return `${protocol}//${host}${port}${path}?preview=1${tenantQuery}`
}
