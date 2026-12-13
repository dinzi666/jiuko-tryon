import { build } from 'esbuild';

await build({
  entryPoints: ['src/native-entry.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  outfile: 'public/js/native-bridge.js',
  logLevel: 'info'
});
