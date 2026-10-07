import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const extDir = path.resolve(rootDir, 'chrome-extension');

async function buildExtension() {
  console.log('[build-extension] Compiling TypeScript files in chrome-extension...');

  // 1. Background Service Worker (iife format for maximum MV3 compatibility)
  await esbuild.build({
    entryPoints: [path.join(extDir, 'background/service-worker.ts')],
    outfile: path.join(extDir, 'background/service-worker.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome116'],
    platform: 'browser',
    sourcemap: true,
  });

  // 2. Content script (iife format required for isolated content script)
  await esbuild.build({
    entryPoints: [path.join(extDir, 'content/platform-detector.ts')],
    outfile: path.join(extDir, 'content/platform-detector.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome116'],
    platform: 'browser',
    sourcemap: true,
  });

  // 3. Popup script (iife format)
  await esbuild.build({
    entryPoints: [path.join(extDir, 'popup/popup.ts')],
    outfile: path.join(extDir, 'popup/popup.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome116'],
    platform: 'browser',
    sourcemap: true,
  });

  // 4. Offscreen script (esm format for module type in offscreen.html)
  await esbuild.build({
    entryPoints: [path.join(extDir, 'offscreen/offscreen.ts')],
    outfile: path.join(extDir, 'offscreen/offscreen.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome116'],
    platform: 'browser',
    sourcemap: true,
  });

  console.log('[build-extension] Chrome extension build completed successfully!');
}

buildExtension().catch(err => {
  console.error('[build-extension] Error building extension:', err);
  process.exit(1);
});
