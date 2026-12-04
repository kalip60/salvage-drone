// A vertical (9:16) short: "dress up Scrappy". Junk Scrappy, real gear going on in the phone UI,
// a fast parade of looks (arms, chassis, sensors, cores, utilities, boss gear, grafts), a glow-up
// before/after, then PLAY NOW. Recorded by record.mjs --cut=tiktok at 720×1280 CSS px (1080×1920).
//
// Preview it in a normal browser at phone size: serve the repo, open the game, then in the console
//   const T = await import('/tools/trailer/tiktok.js'); await T.prepare(); T.run();

import * as S from './stage.js';
import { overlay, sfx, cine, music, immortal, foe, holdSpawn, partNamed, wear, snappy } from './director.js';
import { makeSignature } from '/src/sim.js';
import { droneSVG, droneLook } from '/src/art.js';
import { RARITIES, SEEDS, SLOTS, DMG, SIGNATURES } from '/src/data.js';

const { rt } = S;
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);

// TikTok covers the bottom ~20% (caption, sound) and a strip on the right (buttons): text stays in
// the upper two thirds, centred a little left of the middle.
const CSS = `
#tt { position: fixed; inset: 0; z-index: 100001; pointer-events: none; font-family: 'Russo One', sans-serif; color: #fff; }
#tt .dim { position: absolute; inset: 0; opacity: 0; transition: opacity .35s ease;
  background: radial-gradient(ellipse at 50% 42%, #1a2633ee 0%, #070a0ef5 60%, #000 100%); }
#tt .dim.on { opacity: 1; }
#tt .flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
#tt .head { position: absolute; left: 6%; right: 12%; top: 8.5%; text-align: center; opacity: 0; transform: translateY(-14px) scale(.96);
  transition: opacity .25s ease, transform .4s cubic-bezier(.2,.9,.3,1.3); }
#tt .head.on { opacity: 1; transform: none; }
#tt .head.mid { top: 40%; }
#tt .head .t { font-size: 58px; line-height: 1.04; text-transform: uppercase; letter-spacing: 1px;
  text-shadow: 0 5px 0 #000, 0 0 26px #000, 0 0 3px #000; }
#tt .head .t em { font-style: normal; color: #ffb020; }
#tt .head .s { margin-top: 14px; font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 30px; color: #ffe3a8;
  text-shadow: 0 3px 0 #000, 0 0 14px #000; }
#tt .tt-doll { position: absolute; left: 47%; top: 46%; width: 540px; height: 503px; transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 46px var(--glow, #4ea8ff55)) drop-shadow(0 16px 12px #000c); opacity: 0; transition: opacity .25s; }
#tt .tt-doll.on { opacity: 1; }
#tt .tt-doll .sprite.drone { width: 100%; height: 100%; animation: ttBob 1.6s ease-in-out infinite; }
@keyframes ttBob { 50% { transform: translateY(-14px); } }
#tt .tt-doll.pop { animation: ttPop .32s cubic-bezier(.2,.9,.3,1.5); }
@keyframes ttPop { 0% { transform: translate(-50%, -50%) scale(.84) rotate(-3deg); } 100% { transform: translate(-50%, -50%) scale(1); } }
#tt .tt-chip { position: absolute; left: 47%; top: calc(46% + 250px); transform: translateX(-50%); white-space: nowrap; font-size: 38px;
  padding: 8px 24px 10px; border-radius: 14px; background: #0b0e11e6; border: 3px solid var(--rc, #ffb020); text-shadow: 0 3px 0 #000;
  opacity: 0; transition: opacity .15s; text-align: center; }
#tt .tt-chip.on { opacity: 1; }
#tt .tt-chip small { display: block; font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 22px; color: #cfd6de; letter-spacing: 3px; text-transform: uppercase; }
#tt .count { position: absolute; left: 6%; top: 27%; font-size: 26px; color: #ffb020; letter-spacing: 3px; text-shadow: 0 3px 0 #000; opacity: 0; transition: opacity .2s; }
#tt .count.on { opacity: 1; }
#tt .vs { position: absolute; left: 0; right: 8%; top: 27%; display: flex; justify-content: center; align-items: flex-end; gap: 6px; opacity: 0; transition: opacity .25s; }
#tt .vs.on { opacity: 1; }
#tt .vs .side { width: 290px; text-align: center; }
#tt .vs .side .sprite.drone { width: 270px; height: 251px; margin: 0 auto; }
#tt .vs .side.after .sprite.drone { width: 300px; height: 279px; filter: drop-shadow(0 0 34px #ffd34d88); animation: ttBob 1.6s ease-in-out infinite; }
#tt .vs .side.before .sprite.drone { filter: grayscale(.35) brightness(.8); }
#tt .vs .lab { margin-top: 10px; font-size: 40px; text-shadow: 0 4px 0 #000; }
#tt .vs .before .lab { color: #9aa3ad; }
#tt .vs .after .lab { color: #ffd34d; }
#tt .vs .arrow { font-size: 56px; color: #ffb020; align-self: center; margin-bottom: 40px; text-shadow: 0 4px 0 #000; }
#tt .end { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; transition: opacity .3s;
  background: radial-gradient(ellipse at 50% 45%, #18222d 0%, #06080b 70%); }
#tt .end.on { opacity: 1; }
#tt .end .box { text-align: center; margin-right: 6%; margin-top: -12%; transform: scale(1.5); transition: transform .8s cubic-bezier(.15,.9,.25,1); }
#tt .end.on .box { transform: scale(1); }
#tt .end .sprite.drone { width: 330px; height: 307px; margin: 0 auto -10px; filter: drop-shadow(0 0 36px #ffd34d77); animation: ttBob 1.6s ease-in-out infinite; }
#tt .end .word { font-size: 104px; line-height: .9; letter-spacing: 4px; color: #ffb020; text-shadow: 0 6px 0 #7a4a00, 0 10px 0 #000, 0 0 60px #ff8a0088; }
#tt .end .word.b { color: #fff; text-shadow: 0 6px 0 #555, 0 10px 0 #000, 0 0 60px #fff4; }
#tt .end .tag { margin-top: 22px; font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 28px; letter-spacing: 5px; color: #cfe7ff; text-transform: uppercase; }
#tt .end .play { display: inline-block; margin-top: 40px; font-size: 64px; letter-spacing: 6px; color: #1b1406; padding: 18px 54px 20px;
  border-radius: 18px; background: linear-gradient(#ffd060, #ffa010); box-shadow: 0 8px 0 #8a5200, 0 14px 30px #000a, 0 0 60px #ffb02088;
  opacity: 0; transform: scale(.6); transition: opacity .2s, transform .45s cubic-bezier(.2,.9,.3,1.6); }
#tt .end .play.on { opacity: 1; transform: scale(1); animation: ttPulse 1s ease-in-out .5s infinite; }
@keyframes ttPulse { 50% { transform: scale(1.07); box-shadow: 0 8px 0 #8a5200, 0 14px 30px #000a, 0 0 90px #ffb020cc; } }
/* The phone UI shot: the caption sits on a dark band so it reads over the busy scene. */
body.tt-ui #tt .head { top: 5%; left: 0; right: 0; padding: 18px 12% 20px 6%; background: linear-gradient(#05070ae6, #05070ab3 75%, #05070a00); }
`;

let tt;
function layer() {
  if (tt) return tt;
  overlay();   // the trailer's layer: its curtain starts black, and it carries the cinematic (.cine) CSS
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  tt = document.createElement('div'); tt.id = 'tt';
  tt.innerHTML = `<div class="dim" id="ttDim"></div><div class="count" id="ttCount"></div>
    <div class="tt-doll" id="ttDoll"></div><div class="tt-chip" id="ttChip"></div><div class="vs" id="ttVs"></div>
    <div class="head" id="ttHead"></div><div class="end" id="ttEnd"></div><div class="flash" id="ttFlash"></div>`;
  document.body.appendChild(tt);
  return tt;
}
const flash = (ms = 300, peak = 0.85) => $('ttFlash').animate([{ opacity: peak }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
const dim = on => $('ttDim').classList.toggle('on', on);
async function head(t, s = '', { mid = false } = {}) {
  const h = $('ttHead');
  if (h.classList.contains('on')) { h.classList.remove('on'); await wait(110); }
  h.className = 'head' + (mid ? ' mid' : '');
  h.innerHTML = `<div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ''}`;
  void h.offsetWidth; h.classList.add('on');
}
const unhead = () => $('ttHead').classList.remove('on');

let n = 0;
const look = () => `<div class="sprite drone">${droneSVG(droneLook(), 'tt' + n++)}</div>`;
// Redraw the big Scrappy from what he's wearing, with a pop, and label the part that just went on.
function show(label, name, color, { sound = true } = {}) {
  const d = $('ttDoll'), c = $('ttChip');
  d.innerHTML = look();
  d.style.setProperty('--glow', (color || '#4ea8ff') + '66');
  d.classList.add('on');
  d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
  c.style.setProperty('--rc', color || '#ffb020');
  c.innerHTML = name ? `<small>${label}</small><span style="color:${color}">${name}</span>` : '';
  c.classList.toggle('on', !!name);
  if (sound && name) sfx.clunk();
}
const hideDoll = () => { $('ttDoll').classList.remove('on'); $('ttChip').classList.remove('on'); };
const slotLabel = slot => `${SLOTS[slot].icon} ${SLOTS[slot].name}`;
const rc = it => it.sig ? '#ffd34d' : RARITIES[it.r].color;
const put = (slot, it) => { state().equipped[slot] = it; S.renderPanels(); };
const state = () => S.state;

function junkKit() {
  for (const [slot, noun, dmg] of [['chassis', 'Plating'], ['sensor', 'Lens'], ['arm', null, 'kinetic'], ['core', 'Battery'], ['utility', 'Magnet']]) {
    const it = partNamed(slot, 0, noun, dmg);
    it.graft = null;
    state().equipped[slot] = it;
  }
  S.renderPanels();
}

// Stage the opening behind the black curtain (before the recording starts).
export async function prepare() {
  layer();
  sfx.resume();
  S.showcase({ lvl: 14, level: 30, zonesBeaten: 4, arm: 'kinetic' });
  junkKit();
  snappy();
  immortal(true);
  cine(true);
  music(0);
  holdSpawn();
  rt.enemy = null;
  S.renderHUD();
  dim(true);
  await wait(400);
}

export async function run({ mark = () => {} } = {}) {
  if (!tt) await prepare();
  mark('start');
  const curtain = $('trCurtain');

  // ---- 1. Hook: junk Scrappy ------------------------------------------------------------------
  music(0.7);
  curtain.style.setProperty('--fade', '0ms'); curtain.style.opacity = 0;
  show('', '', null, { sound: false });
  sfx.clunk();
  head('This is <em>Scrappy</em>.', 'Built from junk. Held together by hope.');
  await wait(2300);
  junkKit();
  show(slotLabel('chassis'), 'Rusty Plating', RARITIES[0].color, { sound: false });
  head('Let’s give him', '<span style="font-size:44px;color:#ffb020;font-family:Russo One">a glow-up 🔧</span>');
  sfx.riser(1.0, 0.12);
  await wait(1250);

  // ---- 2. The real game: gear going on in the Equipment tab -----------------------------------
  flash(320); sfx.boom(0.5);
  unhead(); hideDoll(); dim(false);
  cine(false);
  document.body.classList.add('tt-ui');
  document.querySelector('[data-action="mtab"][data-tab="equip"]')?.click();
  foe(14, { z: 1, pick: 0, secs: 6, arm: 'kinetic' });
  await wait(250);
  head('Equip a part…', '…and he <em style="font-style:normal;color:#ffb020">wears</em> it.');
  const real = [
    ['arm', partNamed('arm', 3, null, 'thermal')],
    ['chassis', partNamed('chassis', 4, 'Hull')],
    ['sensor', partNamed('sensor', 4, 'Antenna')],
    ['core', partNamed('core', 4, 'Fusion Cell')],
  ];
  await wait(600);
  for (const [slot, it] of real) {
    wear(it); sfx.clunk();
    if (slot === 'arm') state().equipped.arm.dmg = 'thermal';
    await wait(1100);
    if (!rt.enemy) foe(16, { z: 1, pick: 1, secs: 6 });
  }
  await wait(300);

  // ---- 3. The parade of looks ------------------------------------------------------------------
  flash(300); sfx.whoosh(0.4);
  holdSpawn(); rt.enemy = null; S.renderHUD();
  document.body.classList.remove('tt-ui');
  cine(true); dim(true);
  junkKit();
  head('Every part', 'changes how he <em style="font-style:normal;color:#ffb020">looks</em>');
  const cnt = $('ttCount');
  let k = 0;
  const step = async (slot, it, ms, label) => {
    put(slot, it);
    show(label || slotLabel(slot), it.name, rc(it));
    cnt.textContent = `LOOK #${++k}`; cnt.classList.add('on');
    await wait(ms);
  };
  // Arms: one per damage type.
  for (const dmg of ['kinetic', 'thermal', 'electric', 'corrosive', 'signal']) {
    const it = partNamed('arm', 3, null, dmg);
    await step('arm', it, 520, `${DMG[dmg].icon} ${DMG[dmg].name} arm`);
  }
  // Every chassis, sensor, core and utility shape, rarity climbing.
  const shapes = [
    ['chassis', 'Frame', 2], ['chassis', 'Shell', 3], ['chassis', 'Hull', 5],
    ['sensor', 'Lidar', 3], ['sensor', 'Scanner', 4], ['sensor', 'Antenna', 5],
    ['core', 'Capacitor', 3], ['core', 'Dynamo', 4], ['core', 'Fusion Cell', 5],
    ['utility', 'Toolkit', 3], ['utility', 'Gyro', 4], ['utility', 'Cargo Pod', 5],
  ];
  for (const [slot, noun, r] of shapes) await step(slot, partNamed(slot, r, noun), 430);

  // ---- 4. Boss gear: one-of-a-kind looks --------------------------------------------------------
  flash(260, 0.7); sfx.whoosh(0.35);
  await head('Bosses drop', '<em style="font-style:normal;color:#ffd34d">one-of-a-kind</em> gear');
  for (const sig of ['warlordBlade', 'mowerDeck', 'abyssalLens', 'sleighCannon', 'meltdownCore', 'rootShell', 'thornWhip', 'orbitLens', 'lightningRod', 'bigRigPlating'])
    await step(SIGNATURES[sig].slot, makeSignature(sig, 40, 3), 560, '★ Boss gear');

  // ---- 5. Grafts ------------------------------------------------------------------------------
  flash(260, 0.6); sfx.whoosh(0.35);
  await head('Grow plants.', 'Graft them onto your parts 🌱');
  for (const [slot, seed] of [['chassis', 'bloom'], ['arm', 'ivy'], ['core', 'lotus']]) {
    state().equipped[slot].graft = seed; S.renderPanels();
    show('🌱 Graft', `${SEEDS[seed].icon} ${SEEDS[seed].name}`, SEEDS[seed].color);
    cnt.textContent = `LOOK #${++k}`;
    await wait(700);
  }
  cnt.textContent = `${k} LOOKS… AND COUNTING`;
  await wait(900);

  // ---- 6. Before / after -------------------------------------------------------------------------
  flash(320); sfx.boom(0.45);
  const after = look();
  junkKit();
  const before = look();
  hideDoll(); cnt.classList.remove('on');
  $('ttVs').innerHTML = `<div class="side before">${before}<div class="lab">BEFORE</div></div><div class="arrow">➜</div><div class="side after">${after}<div class="lab">AFTER</div></div>`;
  $('ttVs').classList.add('on');
  head('The glow-up', 'is real.', { mid: false });
  await wait(2700);

  // ---- 7. End card: PLAY NOW -----------------------------------------------------------------------
  sfx.riser(0.8, 0.14);
  await wait(800);
  flash(500); sfx.boom();
  unhead(); $('ttVs').classList.remove('on');
  const end = $('ttEnd');
  end.innerHTML = `<div class="box">${after}<div class="word">SALVAGE</div><div class="word b">DRONE</div>
    <div class="tag">Free Idle RPG</div><div class="play" id="ttPlay">PLAY NOW</div></div>`;
  end.classList.add('on');
  await wait(700);
  $('ttPlay').classList.add('on'); sfx.clunk();
  await wait(3400);
  music(0);
  await wait(500);
  mark('end');
  immortal(false);
}

// Shared with the shorter cut (tiktok15.js).
export { layer, flash, dim, head, unhead, show, hideDoll, slotLabel, rc, put, junkKit, look };
