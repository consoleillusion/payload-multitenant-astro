import path from 'node:path'
import { fileURLToPath } from 'node:url'

import dotenv from 'dotenv'

const dir = path.dirname(fileURLToPath(import.meta.url))

// The built server needs the same root .env as the Payload app.
dotenv.config({ path: path.resolve(dir, '../../.env') })

// The Astro app only reads content; seeding is owned by the CMS process.
process.env.PAYLOAD_SKIP_SEED = 'true'

process.env.HOST ??= '0.0.0.0'
process.env.PORT ??= process.env.PUBLIC_WEB_PORT || '4321'

await import('./dist/server/entry.mjs')
