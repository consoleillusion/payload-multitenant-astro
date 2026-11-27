import type { Payload } from 'payload'

const DEMO_PASSWORD = 'demo1234'

const tenants = [
  {
    name: 'Acme Studio',
    slug: 'acme',
    domain: 'acme.test',
    localDomain: 'acme.localhost',
    tagline: 'A calm, considered studio.',
  },
  {
    name: 'Bright Co.',
    slug: 'bright',
    domain: 'bright.test',
    localDomain: 'bright.localhost',
    tagline: 'Making everyday things brighter.',
  },
  {
    name: 'Northwind',
    slug: 'northwind',
    domain: 'northwind.test',
    localDomain: 'northwind.localhost',
    tagline: 'Built for the long journey.',
  },
] as const

function pageLayout(tenantName: string, tagline: string) {
  return [
    {
      blockType: 'hero',
      heading: `${tenantName} — welcome`,
      subheading: tagline,
      button: { label: 'Meet the team', href: '/about' },
    },
    {
      blockType: 'wacssButton',
      label: 'Book a call',
      variant: 'primary',
      href: '/about',
      type: 'button',
      disabled: false,
      loading: false,
    },
    {
      blockType: 'content',
      heading: 'A starter you can shape',
      body: `This page belongs to ${tenantName}. Open it in Live Preview and edit the heading — the Astro frontend updates as you type.\n\nEverything here is tenant-scoped: another client cannot see or edit it.`,
    },
    {
      blockType: 'featureGrid',
      heading: 'Why this setup',
      items: [
        { title: 'Isolated clients', description: 'Each login only reaches its assigned tenant.' },
        { title: 'Astro frontend', description: 'Fast, server-rendered pages resolved by domain.' },
        { title: 'Live preview', description: 'Unsaved edits stream straight into the iframe.' },
      ],
    },
    {
      blockType: 'callToAction',
      heading: 'Ready to edit?',
      body: 'Open any page in the admin and click Live Preview.',
      button: { label: 'Read the latest', href: '/posts' },
    },
  ]
}

export async function seed(payload: Payload): Promise<void> {
  const existing = await payload.count({ collection: 'tenants' })
  if (existing.totalDocs > 0) {
    payload.logger.info('[seed] Tenants already exist — skipping demo seed.')
    return
  }

  const createdTenants: Array<{ id: number; slug: string; name: string }> = []
  for (const tenant of tenants) {
    const doc = await payload.create({
      collection: 'tenants',
      data: tenant,
    })
    createdTenants.push({ id: doc.id, slug: tenant.slug, name: tenant.name })
  }

  await payload.create({
    collection: 'users',
    data: {
      email: 'owner@payload.local',
      password: DEMO_PASSWORD,
      roles: ['super-admin'],
      username: 'owner',
    },
  })

  for (const tenant of createdTenants) {
    await payload.create({
      collection: 'users',
      data: {
        email: `${tenant.slug}@payload.local`,
        password: DEMO_PASSWORD,
        roles: ['user'],
        username: tenant.slug,
        tenants: [{ tenant: tenant.id, roles: ['tenant-admin'] }],
      },
    })

    await payload.create({
      collection: 'users',
      data: {
        email: `${tenant.slug}-viewer@payload.local`,
        password: DEMO_PASSWORD,
        roles: ['user'],
        username: `${tenant.slug}-viewer`,
        tenants: [{ tenant: tenant.id, roles: ['tenant-viewer'] }],
      },
    })

    await payload.create({
      collection: 'navigation',
      data: {
        tenant: tenant.id,
        title: 'Main navigation',
        items: [
          { label: 'Home', href: '/' },
          { label: 'About', href: '/about' },
          { label: 'Posts', href: '/posts' },
        ],
      } as never,
    })

    await payload.create({
      collection: 'pages',
      data: {
        tenant: tenant.id,
        title: 'Home',
        slug: 'home',
        layout: pageLayout(tenant.name, tenants.find((t) => t.slug === tenant.slug)?.tagline || ''),
        meta: {
          title: `${tenant.name} — Home`,
          description: `The home page for ${tenant.name}.`,
        },
      } as never,
    })

    await payload.create({
      collection: 'pages',
      data: {
        tenant: tenant.id,
        title: 'About',
        slug: 'about',
        layout: [
          {
            blockType: 'hero',
            heading: `About ${tenant.name}`,
            subheading: tenant.name,
          },
          {
            blockType: 'content',
            heading: 'Our story',
            body: `This is the about page for ${tenant.name}. It is completely separate from the other tenants in the system.`,
          },
        ],
      } as never,
    })

    for (const [index, title] of ['First update', 'Notes from the studio'].entries()) {
      await payload.create({
        collection: 'posts',
        data: {
          tenant: tenant.id,
          title: `${tenant.name}: ${title}`,
          slug: `post-${index + 1}`,
          excerpt: `A short update from ${tenant.name}.`,
          publishedAt: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
          layout: [
            {
              blockType: 'content',
              heading: title,
              body: `Hello from ${tenant.name}. This post is only visible on the ${tenant.slug} site.`,
            },
          ],
        } as never,
      })
    }
  }

  payload.logger.info(`
[seed] Created ${createdTenants.length} tenants and demo content.
[seed] super-admin: owner@payload.local / ${DEMO_PASSWORD}
${createdTenants
  .map((tenant) => `[seed] ${tenant.slug} admin: ${tenant.slug}@payload.local / ${DEMO_PASSWORD}`)
  .join('\n')}
`)
}
