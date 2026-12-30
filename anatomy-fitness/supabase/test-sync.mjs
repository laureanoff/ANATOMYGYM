// node supabase/test-sync.mjs
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
await build({ entryPoints: ['supabase/test-sync.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: 'node_modules/.cache/test-sync.cjs', external: ['@electric-sql/pglite'], logLevel: 'warning' })
execSync('node node_modules/.cache/test-sync.cjs', { stdio: 'inherit' })
