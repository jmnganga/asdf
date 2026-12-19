import { cpSync, existsSync, rmSync } from 'node:fs'

// Next writes a static export to `out/` normally, but some build wrappers leave it in distDir instead.
if (existsSync('out/index.html')) process.exit(0)

const fallback = '.next-android'
if (!existsSync(`${fallback}/index.html`)) {
  console.error('No static export found in out/ or .next-android/')
  process.exit(1)
}

rmSync('out', { recursive: true, force: true })
cpSync(fallback, 'out', {
  recursive: true,
  filter: (src) => !/[\\/](cache|server|types|diagnostics)([\\/]|$)/.test(src.slice(fallback.length)),
})
console.log('Copied static export from .next-android/ to out/')
