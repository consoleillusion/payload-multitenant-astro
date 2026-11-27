import { existsSync } from 'node:fs'
import path from 'node:path'

import { compile } from 'svelte/compiler'

const repoRoot = path.resolve(import.meta.dir, '..')
const wacssButtonDir = path.join(repoRoot, 'node_modules', 'wacss', 'src', 'components', 'Button')
const bitsButtonCandidates = [
  path.join(repoRoot, 'node_modules', 'wacss', 'node_modules', 'bits-ui', 'dist', 'bits', 'button', 'components', 'button.svelte'),
  path.join(repoRoot, 'node_modules', 'bits-ui', 'dist', 'bits', 'button', 'components', 'button.svelte'),
]

const buttonSource = path.join(wacssButtonDir, 'Button.svelte')
const bitsSource = bitsButtonCandidates.find((candidate) => existsSync(candidate))
if (!existsSync(buttonSource) || !bitsSource) {
  throw new Error('wacss Button source is missing. Run `bun install` from the repo root.')
}

const serverCompile = (source: string, filename: string) =>
  compile(source, { filename, generate: 'server', dev: false }).js.code

const bitsOutput = serverCompile(await Bun.file(bitsSource).text(), 'button.svelte')
await Bun.write(path.join(wacssButtonDir, 'BitsButtonRoot.server.js'), `${bitsOutput}\n`)
await Bun.write(
  path.join(wacssButtonDir, 'BitsButton.server.js'),
  'import Root from "./BitsButtonRoot.server.js";\nexport const Button = { Root };\n',
)

const buttonOutput = serverCompile(await Bun.file(buttonSource).text(), 'Button.svelte').replace(
  /from\s+["']bits-ui["']/,
  'from "./BitsButton.server.js"',
)
await Bun.write(path.join(wacssButtonDir, 'Button.server.js'), `${buttonOutput}\n`)

console.log('wacss: compiled Button.server.js from the installed component source')
