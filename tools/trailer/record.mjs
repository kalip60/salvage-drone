// Records the game trailer to trailer/salvage-drone-trailer.mp4 (1920×1080, 30 fps, H.264 + AAC).
//
//   npm run trailer
//   node tools/trailer/record.mjs --headed       watch it play in a real window
//   node tools/trailer/record.mjs --out=some/dir   (--keep leaves the captured frames in <out>/.work)
//   node tools/trailer/record.mjs --cut=tiktok    the vertical (1080×1920) "dress up Scrappy" short (tiktok.js)
//   node tools/trailer/record.mjs --cut=tiktok15  a 15 s silent vertical cut of it (tiktok15.js)
//   node tools/trailer/record.mjs --cut=tiktok18  an 18 s silent ad: build your own drone (tiktok18.js)
//   node tools/trailer/record.mjs --cut=cg-landscape / --cut=cg-portrait   the CrazyGames previews (cg.js)
//
// How: serves the repo, opens the game in headless Chrome and plays the scripted director
// (tools/trailer/director.js) on the live game in real time. Chrome's DevTools screencast captures the
// picture and audio-tap.js captures the game's own procedural music and sound as PCM. Afterwards the
// same Chrome encodes both with WebCodecs (encode.js) and mp4.mjs writes the MP4. No dependencies but
// Chrome (or Edge); set CHROME=/path/to/chrome if it isn't found.

import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { serve, launchChrome, openPage } from './cdp.mjs';
import { mux } from './mp4.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const arg = k => process.argv.find(a => a.startsWith(`--${k}`));
const outDir = resolve(arg('out')?.split('=')[1] || join(root, 'trailer'));
const work = join(outDir, '.work');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

// Each cut: its director module, layout size in CSS px (the device scale factor renders it at full
// HD) and file name.
const CUTS = {
  trailer: { director: 'director.js', W: 1280, H: 720, file: 'salvage-drone-trailer.mp4' },
  tiktok: { director: 'tiktok.js', W: 720, H: 1280, file: 'salvage-drone-scrappy-tiktok.mp4' },
  // 15 s, no sound track: customise Scrappy, a taste of the rest, 'Free Idle RPG · PLAY NOW'.
  tiktok15: { director: 'tiktok15.js', W: 720, H: 1280, file: 'salvage-drone-scrappy-15s.mp4', silent: true },
  // 18 s, no sound track: the hook / upgrade / fight-loot-upgrade / scrap-to-legend / CTA ad.
  tiktok18: { director: 'tiktok18.js', W: 720, H: 1280, file: 'salvage-drone-scrap-to-legend-18s.mp4', silent: true },
  // CrazyGames preview videos (cg.js): silent, opening and closing on the cover. npm run crazygames:video
  'cg-landscape': { director: 'cg.js', W: 1280, H: 720, file: 'salvage-drone-crazygames-landscape.mp4', silent: true },
  'cg-portrait': { director: 'cg.js', W: 720, H: 1280, file: 'salvage-drone-crazygames-portrait.mp4', silent: true },
};
const cut = CUTS[arg('cut')?.split('=')[1] || 'trailer'];
if (!cut) throw new Error('unknown --cut; one of ' + Object.keys(CUTS).join(', '));
const { W, H } = cut, DSF = 1.5, OW = W * DSF, OH = H * DSF, FPS = 30;

const { srv, port } = await serve(root, work);
const { proc, browser } = await launchChrome({ width: W, height: H, headless: !arg('headed') });
const done = () => { try { proc.kill(); } catch {} srv.close(); };
process.on('SIGINT', () => { done(); process.exit(1); });
const log = s => console.log(s);

try {
  const page = await openPage(browser);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(here, 'audio-tap.js'), 'utf8') });
  await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DSF, mobile: false });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(`new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))`);
  await page.evaluate(`document.fonts.ready`);
  await new Promise(r => setTimeout(r, 1500));
  await page.click(W / 2, 20);   // a real gesture: starts the game's audio
  log('Staging…');
  await page.evaluate(`(async () => { window.D = await import('/tools/trailer/${cut.director}'); await D.prepare(); })()`);

  // ---- Capture (real time) ----
  const frames = [];
  let n = 0, wall0 = 0;
  browser.on(m => {
    if (m.sessionId !== page.sessionId || m.method !== 'Page.screencastFrame') return;
    const { data, metadata, sessionId } = m.params;
    page.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!wall0) return;
    const file = `f${String(n++).padStart(5, '0')}.jpg`;
    writeFileSync(join(work, file), Buffer.from(data, 'base64'));
    frames.push({ file, wall: metadata.timestamp });
  });
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: OW, maxHeight: OH, everyNthFrame: 1 });
  await new Promise(r => setTimeout(r, 500));
  log('Recording (in real time)…');
  wall0 = await page.evaluate(`(() => { const w = Date.now() / 1000; __tap.start(w); return w; })()`);
  await page.evaluate(`D.run({ mark: m => console.log('mark ' + m) })`);
  const wall1 = await page.evaluate(`(async () => {
    const w = Date.now() / 1000, a = __tap.stop(w);
    if (!a || ${!!cut.silent}) return { w };
    const all = new Float32Array(a.L.length * 2); all.set(a.L, 0); all.set(a.R, a.L.length);
    await fetch('/__upload?name=audio.f32', { method: 'POST', body: all.buffer });
    return { w, rate: a.rate, samples: a.L.length };
  })()`);
  await page.send('Page.stopScreencast');
  const duration = wall1.w - wall0;
  const list = frames.map(f => ({ file: f.file, t: f.wall - wall0 })).sort((a, b) => a.t - b.t);
  // Gaps in the screencast (the page stalled) show as frozen frames in the video: name them.
  const gaps = list.map((f, i) => i && f.t - list[i - 1].t > 0.12 ? `${list[i - 1].t.toFixed(2)}–${f.t.toFixed(2)} s` : null).filter(Boolean);
  if (gaps.length) log('Stalls (no frames): ' + gaps.join(', '));
  if (arg('keep')) writeFileSync(join(work, 'frames.json'), JSON.stringify(list));   // frame file → seconds, to inspect
  log(`Captured ${list.length} frames over ${duration.toFixed(1)} s (${(list.length / duration).toFixed(1)} fps from the screencast), audio: ${wall1.rate ? wall1.rate + ' Hz' : 'none'}`);

  // ---- Encode (in the browser, WebCodecs), then mux ----
  log('Encoding…');
  await page.goto(`http://127.0.0.1:${port}/__blank`);
  await new Promise(r => setTimeout(r, 500));
  const enc = await page.evaluate(`(async () => {
    const { encode } = await import('/tools/trailer/encode.js');
    return encode(${JSON.stringify({ frames: list, dir: '/__work/', fps: FPS, duration, width: OW, height: OH, rate: wall1.rate, pcmSamples: wall1.samples })});
  })()`);
  const split = (buf, index) => { let o = 0; return index.map(x => ({ ...x, data: buf.subarray(o, (o += x.size)) })); };
  const video = { width: OW, height: OH, fps: FPS, desc: Buffer.from(enc.video.desc, 'base64'), samples: split(readFileSync(join(work, 'video.h264')), enc.video.index) };
  if (video.samples.some((x, i) => i && x.ts < video.samples[i - 1].ts)) throw new Error('encoder reordered frames (B-frames); the muxer does not write ctts');
  const audio = enc.audio && { rate: enc.audio.rate, desc: Buffer.from(enc.audio.desc, 'base64'), samples: split(readFileSync(join(work, 'audio.aac')), enc.audio.index) };
  const file = join(outDir, cut.file);
  writeFileSync(file, mux(video, audio));
  if (!arg('keep')) rmSync(work, { recursive: true, force: true });   // --keep leaves the frames in .work to look at
  log(`Saved ${file}`);
  log(`  ${OW}×${OH} · ${FPS} fps · ${enc.video.codec}${audio ? ' + AAC ' + audio.rate + ' Hz' : ' (no audio)'} · ${(video.samples.length / FPS).toFixed(1)} s · ${(readFileSync(file).length / 1e6).toFixed(1)} MB`);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  done();
}
