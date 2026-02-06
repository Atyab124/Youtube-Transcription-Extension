#!/usr/bin/env node
import * as esbuild from 'esbuild';
import { existsSync, mkdirSync } from 'fs';
import { copyFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes('--watch');
const outDir = join(__dirname, 'dist');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const ctx = await esbuild.context({
  entryPoints: [
    { in: 'src/background.ts', out: 'background' },
    { in: 'src/contentScript.ts', out: 'contentScript' },
    { in: 'src/popup.ts', out: 'popup' },
  ],
  bundle: true,
  format: 'esm',
  target: 'chrome100',
  outdir: outDir,
  sourcemap: true,
  define: { 'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'production') },
});

await ctx.rebuild();

// Copy static files
copyFileSync(join(__dirname, 'src/popup.html'), join(outDir, 'popup.html'));
copyFileSync(join(__dirname, 'src/styles.css'), join(outDir, 'styles.css'));
copyFileSync(join(__dirname, 'src/audio-worklet-processor.js'), join(outDir, 'audio-worklet-processor.js'));
copyFileSync(join(__dirname, 'manifest.json'), join(outDir, 'manifest.json'));

if (watch) {
  console.log('Watching...');
  await ctx.watch();
} else {
  await ctx.dispose();
  console.log('Build complete.');
}
