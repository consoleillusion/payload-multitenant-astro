import { defineMiddleware } from 'astro/middleware'

import { resolveTenant } from './lib/tenants'

export const onRequest = defineMiddleware(async (context, next) => {
  const requestedSlug = context.url.searchParams.get('tenant')
  // In production the Node adapter can build `context.url` from the listen host,
  // so prefer the actual Host header (or proxy header) for tenant resolution.
  const rawHost =
    context.request.headers.get('x-forwarded-host') ||
    context.request.headers.get('host') ||
    context.url.host
  const host = rawHost.replace(/:\d+$/, '')
  const tenant = await resolveTenant({ host, slug: requestedSlug })

  context.locals.tenant = tenant

  const response = await next()

  // Live Preview loads the site in an iframe from the Payload admin.
  const adminURL = new URL(process.env.PAYLOAD_SERVER_URL || 'http://localhost:3000')
  const adminOrigins = new Set([adminURL.origin])
  if (adminURL.hostname === 'localhost') {
    adminOrigins.add(adminURL.origin.replace('localhost', '127.0.0.1'))
  }
  response.headers.set(
    'Content-Security-Policy',
    `frame-ancestors 'self' ${[...adminOrigins].join(' ')};`,
  )
  return response
})
