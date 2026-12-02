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

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { deflateRawSync, crc32 } from 'node:zlib';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'itch');
const game = join(out, 'salvage-drone');
const zipPath = join(out, 'salvage-drone-web.zip');
const flag = k => process.argv.includes(`--${k}`);

// 1. Copy just what the browser loads.
rmSync(game, { recursive: true, force: true });
mkdirSync(game, { recursive: true });
for (const f of ['index.html', 'style.css', 'version.json', 'src']) cpSync(join(root, f), join(game, f), { recursive: true });
console.log(`game   → ${relative(root, game)}${sep}`);

// 2. Zip it (forward-slash paths, index.html at the root — itch rejects backslashed zips).
const files = (function walk(d) {
  return readdirSync(d).flatMap(n => statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]);
})(game);
writeFileSync(zipPath, zip(files.map(f => ({ name: relative(game, f).split(sep).join('/'), data: readFileSync(f) }))));
console.log(`zip    → ${relative(root, zipPath)} (${files.length} files, ${(statSync(zipPath).size / 1024).toFixed(0)} KB)`);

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
if (flag('serve')) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const port = 8080;
  createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const p = normalize(join(game, path === '/' ? 'index.html' : path));
    if (!p.startsWith(game) || !existsSync(p) || statSync(p).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[extname(p)] || 'application/octet-stream');
    res.end(readFileSync(p));
  }).listen(port, () => console.log(`\nserving ${relative(root, game)} at http://localhost:${port}  (Ctrl+C to stop)`));
}

// Minimal ZIP writer (deflate, no zip64): enough for a few hundred KB of game files.
function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8'), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nameBuf.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(time, 12); cen.writeUInt16LE(date, 14); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    locals.push(head, nameBuf, comp); centrals.push(cen, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cdir = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdir, end]);
}
