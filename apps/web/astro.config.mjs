import path from 'node:path'
import { fileURLToPath } from 'node:url'

import node from '@astrojs/node'
import { defineConfig } from 'astro/config'
import dotenv from 'dotenv'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../..')
const wacssRoot = path.resolve(repoRoot, 'node_modules', 'wacss')
dotenv.config({ path: path.resolve(repoRoot, '.env') })

// The Astro app only reads content; seeding is owned by the CMS process.
process.env.PAYLOAD_SKIP_SEED = 'true'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  vite: {
    resolve: {
      // wacss is a pinned GitHub dependency; its package.json has no subpath exports,
      // so map bare imports to the installed files without copying it into the repo.
      alias: [
        { find: /^wacss\/(.*)$/, replacement: `${wacssRoot}/$1` },
        { find: /^wacss$/, replacement: wacssRoot },
      ],
    },
    ssr: {
      // The CMS workspace ships TypeScript source; let Vite compile it for the server bundle.
      noExternal: ['@agency/cms'],
    },
  },
})
