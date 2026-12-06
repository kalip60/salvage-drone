// Packages the game for CrazyGames (docs.crazygames.com).
//
//   npm run crazygames               build crazygames/salvage-drone/ and crazygames/salvage-drone-crazygames.zip
//   npm run crazygames -- --serve    …then serve it at http://localhost:8080 (the SDK runs in 'local' mode there;
//                                     add ?gadebug to see the analytics events, tagged site = crazygames)
//   npm run crazygames:cover         also render the three portal covers from tools/crazygames/cover.html
//                                     (crazygames/cover-landscape.png 1920×1080, cover-portrait.png 800×1200,
//                                     cover-square.png 800×800; needs Chrome/Edge)
//   npm run crazygames:video         record the two silent preview videos (tools/trailer/record.mjs --cut=cg-*)
//
// Upload the zip in the CrazyGames developer portal as an HTML5 game. On the submission form pick
// "Progress Save: Yes, using the Data Module from the CrazyGames SDK" — saves go through SDK.data
// (src/platform.js), which the portal leaves disabled otherwise.
//
// What differs from the itch/GitHub build, all done to index.html here (the source stays the same):
//   - <meta name="platform" content="crazygames">: src/platform.js turns the SDK bridge on and
//     src/analytics.js reports every event with custom dimension 02 = crazygames
//   - the CrazyGames SDK v3 <script>, before the game modules
//   - the Buy Me a Coffee link is removed (no outbound donation links on the portal)
//   - body text isn't selectable (the portal's mobile requirement); inputs still are

import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { root, copyGame, zipDir, serveDir } from '../pack.mjs';

const out = join(root, 'crazygames');
const game = join(out, 'salvage-drone');
const SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

copyGame(game, html => {
  const must = (re, what) => { if (!re.test(html)) throw new Error(`index.html: ${what} not found`); };
  must(/<title>[^<]*<\/title>/, '<title>');
  html = html.replace(/(<title>[^<]*<\/title>)/, `$1
  <meta name="platform" content="crazygames">
  <script src="${SDK}"></script>
  <style>body { -webkit-user-select: none; user-select: none; } input, textarea { -webkit-user-select: text; user-select: text; }</style>`);
  must(/\s*<a class="bmc"[\s\S]*?<\/a>/, 'Buy Me a Coffee link');
  html = html.replace(/\s*<a class="bmc"[\s\S]*?<\/a>/, '');
  return html;
});
zipDir(game, join(out, 'salvage-drone-crazygames.zip'));

// Portal covers (opt-in: renders differ by a few bytes each run, and the images are committed).
// Laid out in CSS px at half size and captured at 2×, so the art stays crisp.
const COVERS = [
  { f: 'landscape', w: 960, h: 540 },   // 1920×1080
  { f: 'portrait', w: 400, h: 600 },    // 800×1200
  { f: 'square', w: 400, h: 400 },      // 800×800
];
if (process.argv.includes('--cover')) {
  const { serve, launchChrome, openPage } = await import('../trailer/cdp.mjs');
  const { srv, port } = await serve(root, out);
  const { proc, browser } = await launchChrome({ width: 960, height: 600 });
  try {
    const page = await openPage(browser);
    for (const { f, w, h } of COVERS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false });
      await page.goto(`http://127.0.0.1:${port}/tools/crazygames/cover.html?f=${f}`);
      for (let i = 0; i < 100 && !(await page.evaluate('document.body?.dataset.ready === "1"').catch(() => false)); i++)
        await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 300));
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
      const file = join(out, `cover-${f}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`cover  → ${relative(root, file)} (${w * 2}×${h * 2})`);
    }
  } finally { try { proc.kill(); } catch {} srv.close(); }
}

if (process.argv.includes('--serve')) serveDir(game);
