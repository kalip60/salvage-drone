// Screenshots for the itch.io page → itch/screenshots/*.png
//
//   npm run itch:shots
//
// Opens the live game in headless Chrome/Edge, loads a mid-game showcase save and stages each scene
// in tools/itch/shots.js, then captures it: desktop scenes at 1920×1080, plus one phone shot.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launchChrome, openPage } from '../trailer/cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'itch', 'screenshots');
mkdirSync(out, { recursive: true });

const SHOTS = [
  { file: '1-boss-fight.png', scene: 'boss' },
  { file: '2-dead-mall.png', scene: 'mall' },
  { file: '3-flooded-metro.png', scene: 'metro' },
  { file: '4-outpost.png', scene: 'outpost' },
  { file: '5-greenhouse.png', scene: 'greenhouse' },
  { file: '6-reactor-boss.png', scene: 'reactor' },
  { file: '7-mobile.png', scene: 'boss', mobile: true },
];

const { srv, port } = await serve(root, out);
const { proc, browser } = await launchChrome({ width: 1280, height: 720 });
try {
  for (const mobile of [false, true]) {
    const page = await openPage(browser);
    const m = mobile ? { width: 390, height: 844, deviceScaleFactor: 3, mobile: true } : { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false };
    await page.send('Emulation.setDeviceMetricsOverride', m);
    if (mobile) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(`new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))`);
    await page.evaluate(`document.fonts.ready`);
    await new Promise(r => setTimeout(r, 1200));
    await page.evaluate(`(async () => { window.SH = await import('/tools/itch/shots.js'); await SH.setup(); })()`);
    for (const s of SHOTS.filter(s => !!s.mobile === mobile)) {
      await page.evaluate(`SH.scenes[${JSON.stringify(s.scene)}]()`);
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(out, s.file), Buffer.from(data, 'base64'));
      console.log(`shot   → ${relative(root, join(out, s.file))}`);
    }
    await browser.send('Target.closeTarget', { targetId: page.targetId });
  }
} finally { try { proc.kill(); } catch {} srv.close(); }
