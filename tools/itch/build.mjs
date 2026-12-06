// Packages the game for itch.io.
//
//   npm run itch                 build itch/salvage-drone/ and itch/salvage-drone-web.zip
//   npm run itch -- --serve      …then serve the built folder at http://localhost:8080 to try it
//   npm run itch:cover           also re-render itch/cover.png and itch/banner.png (+ @2x) from tools/itch/*.html (needs Chrome/Edge)
//
// Upload the zip on itch.io as an HTML game ("This file will be played in the browser"); index.html
// sits at the zip root, as itch requires. Recommended embed size: 1280×720, with fullscreen enabled.
// The cover is tools/itch/cover.html screenshotted at 630×500 (plus a 2× copy) in headless Chrome/Edge.
// No dependencies — Node 22+ only.

import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { root, copyGame, zipDir, serveDir } from '../pack.mjs';

const out = join(root, 'itch');
const game = join(out, 'salvage-drone');
const zipPath = join(out, 'salvage-drone-web.zip');
const flag = k => process.argv.includes(`--${k}`);

// 1–2. Copy just what the browser loads, and zip it (index.html at the zip root, as itch requires).
copyGame(game);
zipDir(game, zipPath);

// 3. Cover and page banner (opt-in: renders differ by a few bytes each run, and the images are committed).
const ART = [
  { page: 'cover.html', name: 'cover', w: 630, h: 500 },    // itch cover: 630×500 recommended
  { page: 'banner.html', name: 'banner', w: 960, h: 260 },  // page header: itch's default column is 960 wide
];
if (flag('cover')) {
  const { serve, launchChrome, openPage } = await import('../trailer/cdp.mjs');
  const { srv, port } = await serve(root, out);
  const { proc, browser } = await launchChrome({ width: 960, height: 500 });
  try {
    const page = await openPage(browser);
    for (const { page: html, name: base, w, h } of ART) for (const [scale, name] of [[1, `${base}.png`], [2, `${base}@2x.png`]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
      await page.goto(`http://127.0.0.1:${port}/tools/itch/${html}`);
      for (let i = 0; i < 100 && !(await page.evaluate('document.body?.dataset.ready === "1"').catch(() => false)); i++)
        await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 300));
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
      writeFileSync(join(out, name), Buffer.from(data, 'base64'));
      console.log(`art    → ${relative(root, join(out, name))} (${w * scale}×${h * scale})`);
    }
  } finally { try { proc.kill(); } catch {} srv.close(); }
}

// 4. Optionally serve the built folder to try it before uploading.
if (flag('serve')) serveDir(game);
