# Payload + Astro multitenant starter

A self-hosted starter for managing several client sites from one Payload admin while serving each site from a separate Astro frontend host. Every document is scoped to a tenant, users are assigned to tenants, and tenant admins only see their own content.

The source of truth for product requirements and architecture decisions is [`design/REQUIREMENTS.md`](./design/REQUIREMENTS.md).

## What is included

- **CMS** (`apps/cms`): Payload 3 admin/API on port `3000`, SQLite database, multi-tenant plugin, per-tenant users/pages/posts/media/navigation, drafts, and demo seed data.
- **Web** (`apps/web`): Astro SSR app on port `4321` (configurable with `PUBLIC_WEB_PORT`), tenant resolution by domain or `?tenant=<slug>`, and server-rendered pages/posts.
- **Live Preview**: Payload sends unsaved document data over `postMessage`; the Astro page re-renders blocks in place with the same isomorphic renderer used during SSR.
- **wacss Button proof of concept**: [wacss](https://github.com/consoleillusion/wacss) is a pinned GitHub dependency, not a vendored copy. The Payload block form is generated from its installed Button schema, and the Astro server renderer imports a compiled module generated from the installed Button component.
- **Tenant isolation**: the plugin constrains reads/writes to the signed-in user's tenants. Super-admins can work across tenants.

## Requirements

- Bun 1.4+ (the runtime used for this starter)
- Node 24.22.3+ only as a fallback for Next/Payload tooling (see `.nvmrc`)
- A Linux/macOS environment with `localhost` subdomains supported by your browser (for example `acme.localhost`)

> Sharp is intentionally not configured. Uploaded images are stored; image optimization is not enabled. This avoids a native `libvips`/`libstdc++` dependency in minimal self-hosted environments. Add Sharp and its system libraries if you need transformed image derivatives.

## Setup

```bash
bun install               # postinstall installs wacss's build tools and generates its tokens
cp .env.example .env      # then replace PAYLOAD_SECRET with a random value
bun run generate:types
bun run generate:importmap
bun run seed
```

`bun install` runs `bun run wacss:prepare`, which generates `wacss/dist` and `Button.server.js` (from wacss's `Button.svelte`) inside `node_modules`. Nothing from wacss is copied into this repository. If you reinstall dependencies without running the root postinstall, run `bun run wacss:prepare` manually.

`bun run seed` creates three demo tenants and these accounts (password `demo1234`):

| Account | Role | Access |
| --- | --- | --- |
| `owner@payload.local` | super-admin | all tenants |
| `acme@payload.local` | tenant-admin | Acme only |
| `bright@payload.local` | tenant-admin | Bright only |
| `northwind@payload.local` | tenant-admin | Northwind only |
| `<slug>-viewer@payload.local` | tenant-viewer | read-only, that tenant only |

The seed is a no-op when tenants already exist, so it is safe to run repeatedly.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `PAYLOAD_SECRET` | JWT/session signing secret; required in production |
| `DATABASE_URL` | SQLite file; relative paths resolve from `apps/cms` |
| `PAYLOAD_SERVER_URL` | Public origin of the CMS; used for Live Preview and the web CSP |
| `PUBLIC_WEB_URL` | Public origin of the Astro site; used for live-preview URLs and the default CORS/CSRF origin |
| `PUBLIC_WEB_PORT` | Local port for the Astro dev/start scripts |
| `PUBLIC_WEB_ORIGINS` | Comma-separated tenant origins allowed for credentialed Live Preview requests, CORS, and CSRF; include every local tenant hostname (the admin origin from `PAYLOAD_SERVER_URL` is always allowed) |
| `SEED_DB` | Set to `true` to run the demo seed during Payload initialization |

Both apps load the root `.env` automatically.

## Local development

```bash
bun run dev
```

This starts:

- Payload admin/API at <http://localhost:3000/admin>
- Astro frontend at <http://localhost:4321> (or `PUBLIC_WEB_PORT`)

Open a tenant site using either:

- `http://<tenant>.localhost:4321/` — e.g. `http://acme.localhost:4321/`
- `http://localhost:4321/?tenant=acme`

The `?tenant=` form is mainly for local testing and Live Preview. Hostname-based resolution is what production should use.

### Live Preview

1. Log in to <http://localhost:3000/admin> as a tenant admin.
2. Open **Content → Pages → Home**.
3. Click **Live Preview** and choose a breakpoint.

The preview URL is built from the tenant's `localDomain` (development) or `domain` (production), and includes `preview=1&tenant=<slug>`. Edits to flat block fields update the iframe without saving; relationship fields such as images are populated through Payload's live-preview merge request. The block picker also includes **wacss Button**; its fields come from the dependency's Button schema, and editing them updates the imported Button in the iframe without saving.

That merge is a credentialed cross-origin POST, so the preview origin must be listed in `PUBLIC_WEB_ORIGINS` — wildcard CORS is intentionally not used.

Useful checks:

```bash
bun run check
bun run build
bun run start
```

## Adding a client tenant

1. As a super-admin, create a **Tenant** with a unique `slug`, production `domain`, and local `localDomain` such as `client.localhost`.
2. Add its local and production origins to `PUBLIC_WEB_ORIGINS`, then restart both apps so Live Preview can make credentialed merge requests.
3. Create a user (or let a tenant admin create one) and assign it to the tenant with `tenant-admin` or `tenant-viewer`.
4. Add pages/posts/navigation/media while that tenant is selected in the admin.
5. Point the client's production DNS at the Astro host; tenant resolution uses its `domain`.

## Production and migration notes

- Run `bun run build`, then `bun run start`. Both processes need the same `DATABASE_URL` and root `.env`.
- Serve the CMS and web apps on separate hostnames and set `PAYLOAD_SERVER_URL` / `PUBLIC_WEB_URL` to their public origins.
- Set `PUBLIC_WEB_ORIGINS` to every public tenant origin so Live Preview's cross-origin population requests are allowed by Payload's CORS/CSRF configuration.
- SQLite is isolated behind `@payloadcms/db-sqlite` in `apps/cms/src/payload.config.ts`. To migrate later, replace that adapter with `@payloadcms/db-postgres` and update `DATABASE_URL`; collection/access code stays unchanged.
- The frontend has no direct user-facing auth. It renders only public, published content, except when `preview=1` is present, in which case it queries drafts with `overrideAccess` on the server. Do not expose preview URLs to untrusted users.

## Project layout

```text
design/REQUIREMENTS.md          source of truth
apps/cms/src/
  access/                       role/tenant access helpers
  blocks/                       page/post blocks
  collections/                  Payload collections
  hooks/                        per-tenant slug validation
  live-preview/url.ts           tenant-aware preview URL builder
  seed/                         demo data
  payload.config.ts             Payload config, plugin, DB adapter
apps/web/src/
  lib/                          Payload client, tenant resolution, queries, renderer
  live/preview.ts               browser live-preview subscription
  middleware.ts                 tenant resolution + iframe CSP
  pages/                        Astro routes
```
