// Screenshots for the in-game wiki → img/wiki/*.webp
//
//   npm run wiki:shots              every shot
//   npm run wiki:shots -- bay gear  only these
//
// Opens the game in headless Chrome/Edge, loads a showcase save with every system open and stages each
// scene in tools/wiki/shots.js, then captures it as WebP. Chapter 1 screens are shot with `?ch2=0` so
// they don't show Chapter 2 while it ships dark; the Expedition Bay and Firmware need it on.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launchChrome, openPage } from '../trailer/cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'img', 'wiki');
mkdirSync(out, { recursive: true });

const PASSES = [
  { ch2: false, scenes: ['fight', 'boss', 'gear', 'loot', 'outpost', 'workshop', 'recycler', 'greenhouse'] },
  { ch2: true, scenes: ['bay', 'firmware'] },
];
const only = process.argv.slice(2);

const { srv, port } = await serve(root, out);
const { proc, browser } = await launchChrome({ width: 1280, height: 720 });
try {
  for (const pass of PASSES) {
    const scenes = pass.scenes.filter(s => !only.length || only.includes(s));
    if (!scenes.length) continue;
    const page = await openPage(browser);
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.goto(`http://127.0.0.1:${port}/${pass.ch2 ? '' : '?ch2=0'}`);
    await page.evaluate(`new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))`);
    await page.evaluate(`document.fonts.ready`);
    await new Promise(r => setTimeout(r, 1200));
    await page.evaluate(`(async () => { window.WK = await import('/tools/wiki/shots.js'); await WK.setup(${pass.ch2}); })()`);
    for (const s of scenes) {
      await page.evaluate(`WK.scenes[${JSON.stringify(s)}]()`);
      const { data } = await page.send('Page.captureScreenshot', { format: 'webp', quality: 80 });
      const file = join(out, s + '.webp');
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`shot   → ${relative(root, file)}  (${Math.round(data.length * 0.75 / 1024)} KB)`);
    }
    await browser.send('Target.closeTarget', { targetId: page.targetId });
  }
} finally { try { proc.kill(); } catch {} srv.close(); }
