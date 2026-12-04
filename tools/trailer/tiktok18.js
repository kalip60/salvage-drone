// An 18-second vertical (9:16) ad with no sound track, cut to a tighter ad structure: no intro, the
// best-looking drone on frame one, quick upgrades on a zoomed-in Equipment panel, a real boss fight
// with loot, a scrap-to-legend transformation, then SALVAGE DRONE · FREE IDLE RPG · PLAY NOW.
//   0–2 s   hook: "What if you could build your own drone?"
//   2–6 s   "Every part changes your drone" (the real Equipment panel, zoomed for phones)
//   6–11 s  "Fight. Loot. Upgrade." (boss fight, drops, an upgrade going on)
//   11–15 s "From scrap to legend" (before/after)
//   15–18 s end card
// Captions pop in, since it plays muted. Recorded by record.mjs --cut=tiktok18 (npm run tiktok18).
//
// Preview it in a normal browser at phone size: serve the repo, open the game, then in the console
//   const T = await import('/tools/trailer/tiktok18.js'); await T.prepare(); T.run();

import * as S from './stage.js';
import { cine, music, immortal, foe, killed, holdSpawn, partNamed, wear, snappy } from './director.js';
import { layer, flash, dim, unhead, show, hideDoll, rc, put, junkKit, look } from './tiktok.js';
import { makeSignature } from '/src/sim.js';
import { SEEDS, TIPS } from '/src/data.js';

const { rt } = S;
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);

const CSS = `
/* Nothing of the HUD under the captions: no achievement toasts, zone title or boss clock. */
body.t18 #achToast, body.t18 .scene-title, body.t18 .hud-center { display: none !important; }
#tt .head .t.pop { animation: t18Pop .42s cubic-bezier(.2,.9,.3,1.6) both; }
@keyframes t18Pop { 0% { transform: scale(1.6); opacity: 0; } 60% { opacity: 1; } 100% { transform: scale(1); } }
#tt .head .w { display: inline-block; opacity: 0; transform: scale(1.8); margin: 0 6px;
  transition: opacity .12s, transform .32s cubic-bezier(.2,.9,.3,1.7); }
#tt .head .w.on { opacity: 1; transform: none; }
#tt .head.big .t { font-size: 66px; }
#tt .head.low { top: 62%; }
#tt .end .name { font-size: 46px; letter-spacing: 5px; color: #cfe7ff; text-shadow: 0 4px 0 #000; }
#tt .end .free { margin-top: 10px; font-size: 92px; line-height: .95; letter-spacing: 3px; color: #ffb020;
  text-shadow: 0 6px 0 #7a4a00, 0 10px 0 #000, 0 0 60px #ff8a0088; }
#tt .end .free b { display: block; font-weight: normal; color: #fff; text-shadow: 0 6px 0 #555, 0 10px 0 #000, 0 0 60px #fff4; }
#tt .end .play { margin-top: 34px; }
#tt .loot { position: absolute; left: 47%; top: 60%; transform: translateX(-50%); display: flex; flex-direction: column; gap: 10px; align-items: center; }
#tt .loot div { font-size: 32px; padding: 6px 20px 8px; border-radius: 12px; background: #0b0e11e6; border: 3px solid var(--rc); white-space: nowrap;
  text-shadow: 0 3px 0 #000; animation: t18Drop .35s cubic-bezier(.2,.9,.3,1.5) both; }
@keyframes t18Drop { 0% { transform: translateY(-40px) scale(.6); opacity: 0; } 100% { transform: none; opacity: 1; } }
/* The camera on the real UI: .app scales around the Equipment doll. */
.app.t18cam { transition: transform .45s cubic-bezier(.3,.8,.3,1); transform-origin: 0 0; }
`;

// A caption that pops in. `words` (an array) pops in one word at a time, `gap` ms apart.
async function say(t, s = '', { cls = '', words = null, gap = 380 } = {}) {
  const h = $('ttHead');
  h.className = 'head ' + cls;
  const body = words ? words.map(w => `<span class="w">${w}</span>`).join('') : t;
  h.innerHTML = `<div class="t pop">${body}</div>${s ? `<div class="s">${s}</div>` : ''}`;
  void h.offsetWidth; h.classList.add('on');
  if (words) for (const w of h.querySelectorAll('.w')) { w.classList.add('on'); await wait(gap); }
}

// Zoom the real UI in on the Equipment doll (scale s, doll centre to y = fy of the screen), or back out.
function camera(s, fy = 0.56) {
  const app = document.querySelector('.app');
  app.classList.add('t18cam');
  if (!s) { app.style.transform = ''; return; }
  app.style.transform = '';
  const r = $('doll').getBoundingClientRect(), a = app.getBoundingClientRect();
  const cx = r.left + r.width / 2 - a.left, cy = r.top + r.height / 2 - a.top;
  const tx = innerWidth / 2 - cx * s - a.left, ty = innerHeight * fy - cy * s - a.top;
  app.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
}

// The finished drone: boss gear, top parts and grafts.
function legendKit() {
  const eq = S.state.equipped;
  eq.chassis = makeSignature('mowerDeck', 40, 3);
  eq.sensor = makeSignature('abyssalLens', 40, 3);
  eq.core = makeSignature('meltdownCore', 40, 3);
  eq.arm = makeSignature('warlordBlade', 40, 3);
  eq.utility = partNamed('utility', 5, 'Cargo Pod');
  eq.chassis.graft = 'bloom'; eq.arm.graft = 'ivy';
  S.renderPanels();
}

let legend = '';
export async function prepare() {
  layer();
  if (!$('t18css')) { const st = document.createElement('style'); st.id = 't18css'; st.textContent = CSS; document.head.appendChild(st); }
  document.body.classList.add('t18');
  S.showcase({ lvl: 14, level: 30, zonesBeaten: 4, arm: 'kinetic' });
  S.state.tut.tips = TIPS.map(t => t.id);   // no coach bubbles over the shots
  legendKit();
  legend = look();
  junkKit();
  snappy();
  immortal(true);
  music(0);
  dim(true);
  // The hook plays over the dark backdrop, so the next shot's layout is set up now, unseen: leaving
  // cinematic mode, opening the Equipment tab and zooming in re-lays the whole page, which stalled
  // the capture for half a second when it happened on the cut.
  cine(false);
  document.querySelector('[data-action="mtab"][data-tab="equip"]')?.click();
  foe(14, { z: 1, pick: 0, secs: 9, arm: 'kinetic' });
  await wait(100);
  camera(1.55);
  await wait(700);
}

export async function run({ mark = () => {} } = {}) {
  if (!$('t18css')) await prepare();
  mark('start');
  $('trCurtain').style.setProperty('--fade', '0ms'); $('trCurtain').style.opacity = 0;

  // ---- 1. Hook (0–2 s): the finished drone, straight away ------------------------------------------
  const d = $('ttDoll');
  d.innerHTML = legend; d.style.setProperty('--glow', '#ffd34d77'); d.classList.add('on', 'pop');
  say('What if you could <em>build</em> your own drone?', '', { cls: 'big' });
  await wait(2000);

  // ---- 2. Upgrades on the real Equipment panel, zoomed (2–6 s) --------------------------------------
  flash(220);
  hideDoll(); dim(false);
  document.body.classList.add('tt-ui');
  say('Every part <em>changes</em> your drone');
  const chip = $('ttChip');
  chip.style.top = '74%';
  for (const it of [
    partNamed('chassis', 4, 'Hull'),
    partNamed('arm', 4, null, 'thermal'),
    partNamed('sensor', 5, 'Antenna'),
    partNamed('core', 5, 'Fusion Cell'),
  ]) {
    await wait(120);
    wear(it);
    if (it.slot === 'arm') S.state.equipped.arm.dmg = 'thermal';
    chip.style.setProperty('--rc', rc(it));
    chip.innerHTML = `<small>Equipped</small><span style="color:${rc(it)}">${it.name}</span>`;
    chip.classList.remove('on'); void chip.offsetWidth; chip.classList.add('on');
    await wait(800);
  }
  chip.classList.remove('on'); chip.style.top = '';

  // ---- 3. Fight. Loot. Upgrade. (6–11 s) ------------------------------------------------------------
  flash(240);
  camera(0);
  document.body.classList.remove('tt-ui');
  cine(true);
  const t3 = performance.now();
  foe(30, { z: 2, boss: true, secs: 2.2, arm: 'thermal' });   // Santa-Tron 9000
  say('', '', { words: ['FIGHT.', '<em>LOOT.</em>', 'UPGRADE.'], gap: 1500 });
  await killed(2600);
  holdSpawn();
  const loot = document.createElement('div'); loot.className = 'loot'; $('tt').appendChild(loot);
  for (const it of [partNamed('utility', 5, 'Cargo Pod'), makeSignature('sleighCannon', 40, 3)]) {
    loot.insertAdjacentHTML('beforeend', `<div style="--rc:${rc(it)};color:${rc(it)}">+ ${it.name}</div>`);
    await wait(450);
  }
  await wait(250);
  wear(makeSignature('sleighCannon', 40, 3));   // the new arm goes straight on
  flash(200, 0.5);
  foe(31, { z: 2, pick: 1, secs: 1.4, arm: 'thermal' });
  await wait(Math.max(300, 5000 - (performance.now() - t3)));   // the section runs 5 s however fast the boss falls
  loot.remove();
  holdSpawn(); rt.enemy = null; S.renderHUD();

  // ---- 4. From scrap to legend (11–15 s) ---------------------------------------------------------
  flash(260);
  dim(true);
  junkKit();
  const scrap = look();
  d.innerHTML = scrap; d.style.setProperty('--glow', '#4ea8ff44');
  d.classList.add('on'); d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
  say('From <span style="color:#9aa3ad">scrap</span>…');
  await wait(1000);
  flash(380, 1);
  d.innerHTML = legend; d.style.setProperty('--glow', '#ffd34d88');
  d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
  say('…to <em>legend</em>');
  await wait(1300);
  hideDoll();
  $('ttVs').innerHTML = `<div class="side before">${scrap}<div class="lab">SCRAP</div></div><div class="arrow">➜</div><div class="side after">${legend}<div class="lab">LEGEND</div></div>`;
  $('ttVs').classList.add('on');
  say('From scrap to <em>legend</em>');
  await wait(1700);

  // ---- 5. End card (15–18 s) ----------------------------------------------------------------------
  flash(400);
  unhead(); $('ttVs').classList.remove('on');
  const end = $('ttEnd');
  end.innerHTML = `<div class="box">${legend}<div class="name">SALVAGE DRONE</div>
    <div class="free">FREE<b>IDLE RPG</b></div><div class="play on">PLAY NOW</div></div>`;
  end.classList.add('on');
  await wait(2900);
  mark('end');
  immortal(false);
}
