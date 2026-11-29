import { cpSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules/@relate/relate-wasm')
const dest = join(root, 'public/relate')
mkdirSync(dest, { recursive: true })
for (const file of ['relate.js', 'relate_bg.wasm', 'trap.js', 'snippets']) {
  cpSync(join(src, file), join(dest, file), { recursive: true })
}
console.log('copied official Relate WASM into public/relate')
