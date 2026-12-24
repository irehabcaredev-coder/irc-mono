// Runs every compiled test (dist/**/*.test.js). It finds the files itself, so it works the same on Windows, where the shell
// does not understand $(find ...), and on Linux.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const files = readdirSync('dist', { recursive: true })
  .filter((f) => f.endsWith('.test.js'))
  .map((f) => `dist/${f.replaceAll('\\', '/')}`)
if (files.length === 0) {
  console.error('No tests found in dist. Run tsc first.')
  process.exit(1)
}
process.exit(spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' }).status ?? 1)
