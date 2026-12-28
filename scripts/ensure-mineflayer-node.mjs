// Mineflayer's physics dependency is a GitHub package that ships TypeScript without a built `dist/`.
// Browser builds alias it to source (`scripts/mineflayerPhysicsUtilEntry.ts`), but Node scripts (parity lab,
// protocol tests) require `dist/`. This keeps those Node scripts working after a fresh install.
import { cpSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))

export function ensureMineflayerNode () {
  let pkgPath
  try {
    pkgPath = require.resolve('@nxg-org/mineflayer-physics-util/package.json')
  } catch {
    return { ok: false, reason: '@nxg-org/mineflayer-physics-util is not installed' }
  }
  const pkgRoot = dirname(pkgPath)
  const distEntry = join(pkgRoot, 'dist', 'index.js')
  if (!existsSync(distEntry)) {
    const tsc = join(repoRoot, 'node_modules', '.bin', 'tsc')
    if (!existsSync(tsc)) return { ok: false, reason: 'TypeScript compiler not found to build mineflayer physics util' }
    try {
      execFileSync(tsc, ['-p', 'tsconfig.json'], { cwd: pkgRoot, stdio: 'pipe' })
    } catch {
      // The upstream tsconfig emits declaration errors (TS2742) but still writes JS. Verify below.
    }
    if (!existsSync(distEntry)) return { ok: false, reason: 'Failed to build @nxg-org/mineflayer-physics-util dist/' }
  }
  const srcInfo = join(pkgRoot, 'src', 'physics', 'info')
  const distInfo = join(pkgRoot, 'dist', 'physics', 'info')
  if (existsSync(srcInfo)) {
    for (const name of ['entityInfo.json', 'entity_physics.json', 'features.json']) {
      const src = join(srcInfo, name)
      const dst = join(distInfo, name)
      if (existsSync(src) && (!existsSync(dst) || statSync(dst).mtimeMs < statSync(src).mtimeMs)) {
        mkdirSync(distInfo, { recursive: true })
        cpSync(src, dst)
      }
    }
  }
  return { ok: true, pkgRoot }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = ensureMineflayerNode()
  if (!res.ok) {
    console.error(res.reason)
    process.exit(1)
  }
  console.log(`Mineflayer Node dependencies ready (${res.pkgRoot})`)
}
