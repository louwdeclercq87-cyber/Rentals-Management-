import { build } from 'esbuild';

await build({
  entryPoints: ['server/vercel-entry.ts'],
  outfile: 'api/index.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  banner: {
    js: '// Auto-generated Vercel serverless bundle — do not edit directly',
  },
});

console.log('Built Vercel serverless API bundle: api/index.mjs');
