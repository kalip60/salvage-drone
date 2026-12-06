// The CrazyGames preview videos: silent, 15–20 s, full-screen 1080p, opening and closing on the game's
// cover (their rules: the first frame should match the cover; no black bars, no "Play now", no icons,
// no sped-up footage). One module, two cuts, picked by the page's shape:
//   landscape (1280×720 CSS → 1920×1080): fights across the zones, loot raining into the cargo hold,
//     a boss going down. Trailer shots (director.js) without its letterbox bars.
//   portrait (720×1080 CSS → 1080×1620, the 2:3 CrazyGames asks for): the 15 s "customise Scrappy" short (tiktok15.js) without its
//     PLAY NOW end card.
// Recorded by record.mjs --cut=cg-landscape / --cut=cg-portrait; npm run crazygames:video does both.

import * as S from './stage.js';
import * as D from './director.js';
import * as T15 from './tiktok15.js';
import { TIPS } from '/src/data.js';

const { rt } = S;
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
const portrait = () => innerHeight > innerWidth;

// The cover, drawn by tools/crazygames/cover.html in an iframe over everything, scaled to fill the
// frame (its 'landscape' layout is 960×540, 'portrait' is 400×600: both the video's own shape).
async function coverLayer() {
  if ($('cgCover')) return;
  const [f, w, h] = portrait() ? ['portrait', 400, 600] : ['landscape', 960, 540];
  const wrap = document.createElement('div');
  wrap.id = 'cgCover';
  Object.assign(wrap.style, { position: 'fixed', inset: 0, zIndex: 2147483000, overflow: 'hidden', background: '#0d1013',
    transition: 'opacity .3s ease', pointerEvents: 'none' });
  const fr = document.createElement('iframe');
  fr.src = `/tools/crazygames/cover.html?f=${f}`;
  Object.assign(fr.style, { border: 0, width: w + 'px', height: h + 'px', transformOrigin: '0 0',
    transform: `scale(${innerWidth / w})`, display: 'block' });
  wrap.append(fr);
  document.body.append(wrap);
  for (let i = 0; i < 150 && fr.contentDocument?.body?.dataset.ready !== '1'; i++) await wait(100);
  await wait(200);
}
// A slow push-in while it holds, so the cover frames aren't a frozen still.
function cover(on) {
  const w = $('cgCover');
  // 0.995, not 1: under a fully opaque layer Chrome stops painting the page, and repainting all of it
  // when the cover lifts stalls the capture. The difference doesn't show.
  w.style.opacity = on ? 0.995 : 0;
  if (on) w.firstChild.animate([{ scale: 1 }, { scale: 1.04 }], { duration: 2600, easing: 'ease-out', fill: 'forwards' });
}

// For these cuts only: no achievement toasts popping over the shots, no Buy Me a Coffee button (not on
// the CrazyGames build either), and the captions sit top-left and smaller, where they don't cover
// Scrappy (the scene's own title chip makes way for them).
const CSS = `
.ach-toast, .bmc { display: none !important; }
#tr .cap.top { top: 5%; }
#tr .cap .t { font-size: 44px; }
#tr .cap .s { font-size: 21px; }
body.cine .scene-title { display: none; }
body.cine #tr .cap.right { display: block !important; }   /* the game hides .right (its side column) in cinematic mode */
`;

export async function prepare() {
  if (!$('cgCss')) { const st = document.createElement('style'); st.id = 'cgCss'; st.textContent = CSS; document.head.append(st); }
  if (portrait()) await T15.prepare();
  else {
    D.overlay();
    S.showcase({ lvl: 14, level: 42, zonesBeaten: 4, arm: 'electric' });
    S.state.tut.tips = TIPS.map(t => t.id);   // no coach bubbles over the shots
    D.snappy();
    D.immortal(true);
    D.music(0);
    // Lay out the full UI once now, unseen: switching to it mid-recording would stall the capture.
    D.cine(false);
    await wait(300);
    D.cine(true);
    D.holdSpawn();
    rt.enemy = null;
    S.renderHUD();
    $('trCurtain').style.opacity = 0;
  }
  await coverLayer();
  cover(true);
}

export async function run({ mark = () => {} } = {}) {
  if (!$('cgCover')) await prepare();
  mark('start');
  await wait(1800);
  if (portrait()) {
    // The short's first shot lays itself out with a ~0.25 s capture stall: it starts under the cover,
    // where held frames don't show, and the cover lifts once it's running.
    const short = T15.run({ endCard: false });         // ~12.9 s
    await wait(1200);
    cover(false);
    await short;
  } else {
    cover(false);
    await landscape();                                 // ~14.5 s
  }
  cover(true);
  await wait(2200);
  mark('end');
  D.immortal(false);
}

// Switching between the cinematic scene and the full UI re-lays the page, which stalls the screencast
// for ~0.25 s (frozen frames). Done under a white flash, the held frames are white: they read as the cut.
// A new enemy (its art built, the plates re-laid) can stall it for ~0.13 s too: those cuts get a lighter one.
async function whiteCut(change, { peak = 0.9, hold = 400, fade = 320 } = {}) {
  const fl = $('trFlash');
  fl.getAnimations().forEach(a => a.cancel());
  fl.style.opacity = peak;
  await wait(70);
  change();
  await wait(hold);
  fl.animate([{ opacity: peak }, { opacity: 0 }], { duration: fade, easing: 'ease-out' });
  fl.style.opacity = 0;
}
const shotCut = change => whiteCut(change, { peak: 0.6, hold: 170, fade: 260 });

async function landscape() {
  // ---- Fight: three zones, three damage types (cinematic: the battle scene fills the frame) ----
  const shots = [
    { lvl: 14, z: 1, pick: 0, arm: 'electric' },     // Sewer Eel
    { lvl: 33, z: 3, pick: 1, arm: 'thermal' },      // Cable Spider
    { lvl: 23, z: 2, pick: 2, arm: 'signal' },       // Mall-Cop Bot
  ];
  for (let i = 0; i < shots.length; i++) {
    await shotCut(() => D.foe(shots[i].lvl, { ...shots[i], secs: 1.4 }));
    if (i === 0) D.caption('Fight', 'Five ruined zones', 'Feral machines in every one', { top: true });
    if (i === 1) D.caption('Adapt', 'Hit them where it hurts', 'Five damage types · every machine has a weakness', { top: true });
    await D.killed(2400);
    D.holdSpawn();
    await wait(200);
  }
  D.uncaption();

  // ---- Loot: the full UI, parts raining into the cargo hold ----
  await whiteCut(() => {
    D.cine(false);
    S.state.inv = S.state.inv.filter(it => it.r < 3).slice(0, 6);
    D.foe(26, { z: 2, pick: 1, secs: 3.4, arm: 'corrosive' });   // one enemy for the whole shot: a new one mid-shot stalls the capture
    S.renderPanels();
  });
  D.caption('Salvage', 'Strip them for parts', 'Every part rolls its own stats', { right: true });
  const slots = ['arm', 'chassis', 'core', 'sensor', 'utility'];
  const burst = D.lootBurst([1, 2, 3, 2, 4, 3, 5, 4, 5].map((r, i) => S.part(40, slots[(i * 2) % 5], r)), 300);
  D.killed(4000).then(() => D.holdSpawn());
  await burst;
  await wait(500);
  D.uncaption();

  // ---- Boss ----
  await whiteCut(() => {
    D.cine(true);
    D.foe(30, { z: 2, boss: true, secs: 3.6, arm: 'thermal' });   // Santa-Tron 9000
  });
  D.caption('Bosses', 'Beat the clock', 'Bring the right arm, or watch it escape', { top: true, right: true });   // the boss timer is top-centre
  await D.killed(7000);
  D.holdSpawn();
  D.flash(500, 0.5);
  await wait(700);
  D.uncaption();
}
