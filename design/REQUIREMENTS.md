# Multitenant Payload + Astro Scaffold — Requirements & Design

**Status:** Source of truth for this repository. Any implementation detail that conflicts with this file should be corrected here first.

## 1. Goal

Build a reusable agency starter where:

- One Payload CMS instance serves multiple client sites ("tenants").
- Each client can log in and manage only their own content; they cannot see or edit other clients' data.
- A separate Astro frontend renders each client's public site, selected by request hostname.
- Payload Admin Live Preview works inside the Astro frontend, including unsaved draft form state.
- Everything runs locally with Bun now, and can be migrated to another host/database later.

## 2. Confirmed decisions (from the developer)

| Area | Decision |
| --- | --- |
| Tenant addressing | **Unique domain per client** (e.g. `client-one.com`). Local dev also supports `<tenant>.localhost:4321` and a `?tenant=<slug>` override for preview/testing. |
| Database | **SQLite** via `@payloadcms/db-sqlite` (file-backed, no external service). Adapter is isolated so Postgres can be swapped in later. |
| Starter content | **Pages (blocks) + Posts + Media + per-tenant Navigation**. Pages are the main live-preview target. |
| Admin access | **One shared Payload admin** at `/admin`. Users are assigned to one or more tenants; a `super-admin` role can access all. Tenant membership is enforced by the multi-tenant plugin. No Enterprise white-label features. |
| Runtime / deploy | **Self-hosted Bun server** for now. Local dev runs two Bun processes; migration to another host is a later task. |

## 3. Repository layout

```text
/
├── design/REQUIREMENTS.md        # this document
├── apps/
│   ├── cms/                      # Payload 3 + Next.js admin & REST API
│   │   ├── src/app/(payload)/    # Payload's standard Next.js route group
│   │   ├── src/access/           # access-control helpers
│   │   ├── src/blocks/           # reusable page blocks (server schemas)
│   │   ├── src/collections/      # Users, Tenants, Pages, Posts, Media, Navigation
│   │   ├── src/seed/             # idempotent demo seed data
│   │   ├── payload.config.ts
│   │   └── next.config.mjs
│   └── web/                      # Astro SSR frontend
│       ├── src/middleware.ts      # resolves tenant from host / ?tenant=
│       ├── src/pages/             # home, [slug], posts, posts/[slug], 404
│       ├── src/components/        # Astro block components + live preview island
│       ├── src/lib/               # Payload client, tenant lookup, query helpers
│       └── astro.config.mjs
├── package.json                  # Bun workspaces + root scripts; pinned wacss GitHub dependency
└── .env.example
```

Bun workspaces: `apps/cms` (exports config + generated types) and `apps/web` (depends on the CMS workspace for types/config).

## 4. Data model

### 4.1 Tenants (`tenants`)

Super-admin-only create/update/delete. Fields:

- `name` — display name.
- `slug` — unique URL-safe identifier, used for `?tenant=` and local subdomains.
- `domain` — production hostname, e.g. `client-one.com` (no protocol).
- `localDomain` — optional local hostname, e.g. `client-one.localhost`.
- `tagline` — optional text used in the starter header/footer.
- `theme` — optional simple color/group for future per-client branding.

### 4.2 Users (`users`)

- Standard Payload auth collection.
- `roles`: `super-admin` or `user` (global role).
- `tenants`: array of `{ tenant, roles: ['tenant-admin' | 'tenant-viewer'] }`, placed via the plugin's `tenantsArrayField`.
- Access rules:
  - Only super-admins can create/update global `roles`.
  - Tenant admins can invite/manage users only inside tenants where they are a tenant-admin.
  - Users can always read/update themselves.
- Plugin `userHasAccessToAllTenants` returns true only for `super-admin`.

### 4.3 Tenant-enabled collections

Applied through `multiTenantPlugin({ collections: { pages: {}, posts: {}, navigation: { isGlobal: true }, media: {} } })`:

- `pages` — `title`, `slug` (unique per tenant), `layout` (blocks), `meta` (title/description).
- `posts` — `title`, `slug`, `excerpt`, `publishedAt`, `content` (simple blocks or rich text), `meta`.
- `navigation` — `isGlobal: true`, so one doc per tenant; `items` array with label/URL.
- `media` — Payload upload collection with `alt`; tenant-scoped so clients cannot browse each other's assets.

The plugin adds the `tenant` relationship field, filters admin lists/relationships by the selected tenant, and rejects writes to tenants the user is not a member of.

### 4.4 Page blocks (starter)

- `hero` — `heading`, `subheading`, `image` (Media), optional `button` { label, href }.
- `content` — `heading`, `body` (textarea with `whitespace: pre-wrap`, intentionally simple so the vanilla live-preview renderer can mirror it exactly).
- `featureGrid` — `items` array of `{ title, description }`.
- `callToAction` — `heading`, `body`, `button` { label, href }.
- `wacssButton` — a proof-of-concept integration with [wacss](https://github.com/consoleillusion/wacss), installed as a pinned GitHub dependency and imported by the frontend. Its Payload form fields are generated from the installed Button schema; SSR imports a server-renderable module compiled from the dependency's Button component, and Live Preview mirrors its output. It is selectable from the block picker during Live Preview.

These blocks are rendered by Astro components on the public site and by a small isomorphic renderer used by the live-preview client script. The wacss Button is rendered on the server by importing the compiled wacss component; the browser live-preview renderer mirrors its HTML. Keeping the starter block fields flat/string-based avoids duplicating a Lexical serializer in the browser; richer editors can be added later by extending both renderers.

## 5. Tenant resolution & isolation

1. Astro middleware resolves the tenant:
   - `?tenant=<slug>` first (used by previews and local testing),
   - then request hostname matched against `localDomain` / `domain`,
   - then `404` if no match.
2. The resolved tenant is stored in `Astro.locals.tenant`.
3. Every Payload query in the frontend includes `where: { 'tenant.slug': { equals: tenant.slug } }` (or tenant ID). No query is tenant-agnostic.
4. Static assets/links are relative where possible; generated URLs never include another tenant's slug/domain.
5. Media URLs are served by Payload and are public (uploads have public read), but their *listing/management* is tenant-filtered by the plugin. If stricter asset privacy is needed later, switch media reads to signed URLs.

## 6. Live Preview

- Payload config enables `admin.livePreview` for `pages` (and optionally `posts`).
- `url` is a function: builds an absolute URL from the edited document's tenant domain (or localDomain in dev), path (`/` for `home`, `/posts/<slug>` for posts), plus `?preview=1&tenant=<slug>`.
- Astro detects `preview=1`, loads initial data with drafts enabled, and injects a JSON payload plus the resolved `PAYLOAD_SERVER_URL`.
- A small client script uses `@payloadcms/live-preview`:
  - `subscribe({ callback, depth, initialData, serverURL })` to receive merged form state,
  - `ready({ serverURL })` after mounting,
  - `unsubscribe` on page hide/navigation.
- The callback re-renders the page body from the merged data using the isomorphic block renderer, so edits appear as you type without saving.
- `depth` used by the initial query and the live-preview subscription must match exactly (default `1`).
- CORS/CSRF on the CMS allow the frontend origin; CSP on the frontend allows `frame-ancestors` from the CMS host.

## 7. Access-control matrix

| Action | super-admin | tenant-admin | tenant-viewer | anonymous |
| --- | --- | --- | --- | --- |
| See other tenants' docs in admin | Yes | No | No | No |
| Edit docs in assigned tenants | Yes | Yes | Read only | No |
| Assign a doc to an unassigned tenant | Yes | Blocked by plugin | Blocked | No |
| Create/edit tenants | Yes | No | No | No |
| Create/edit users | Yes | Only within own tenant(s) | No | No |
| View public frontend | Yes | Yes | Yes | Yes |

## 8. Local development

- Bun is the package manager and script runner.
- `bun install` installs all workspaces.
- `bun run dev` starts both servers:
  - CMS: `http://localhost:3000/admin` (Next.js, run with Bun).
  - Web: `http://localhost:4321` (Astro Node adapter, run with Bun).
- `.env` (copied from `.env.example`) contains `PAYLOAD_SECRET`, `DATABASE_URL=file:./cms.db`, `PAYLOAD_SERVER_URL=http://localhost:3000`, `PUBLIC_WEB_PORT=4321`.
- Seed command creates 3 demo tenants, a super-admin, one tenant-admin per tenant, and starter pages/posts/navigation. Demo credentials are printed in README and are for local use only.
- Note: current Payload versions declare Node `^22.23.5 || ^24.22.3 || >=26.13.1`. The scaffold uses Bun; if a tool insists on Node, run it with a compatible Node version. A `.nvmrc` is included for that fallback.

## 9. Out of scope for the initial scaffold

- White-label per-client admin branding (Payload Enterprise).
- Automatic per-client domain/DNS provisioning.
- Full visual editor / drag-and-drop blocks (Payload Enterprise).
- Lexical rich text in live preview (starter uses plain/structured fields instead).
- Production migration tooling for Postgres and multi-region deployments.
- Automated tests beyond `astro check`, `tsc --noEmit`, and a manual live-preview smoke test.

## 10. Acceptance criteria

1. `bun install` succeeds from a clean checkout.
2. `bun run dev` starts CMS and Astro; `/admin` loads and seeded users can log in.
3. Logging in as a tenant-admin shows only their tenant's documents; switching tenants is not possible for them.
4. `http://client-one.localhost:4321` (or `?tenant=client-one`) renders only tenant one's content; changing tenant yields different content.
5. Opening Live Preview on a page shows the Astro frontend in the iframe; typing in a field updates the iframe immediately without saving.
6. A tenant-admin cannot create a document for another tenant via the API, even if they send a different `tenant` ID.
7. `bun run check` (type checks/builds) passes.

## 11. Key references used

- Payload multi-tenant plugin: https://payloadcms.com/docs/plugins/multi-tenant
- Payload live preview overview/client: https://payloadcms.com/docs/live-preview/client
- Payload SQLite adapter: https://payloadcms.com/docs/database/sqlite
- Payload + Astro example: https://github.com/payloadcms/payload/tree/3.x/examples/astro
- Astro SSR/adapters: https://docs.astro.build/en/guides/on-demand-rendering/
