// A 15-second vertical (9:16) short with no sound track: customise Scrappy. Junk Scrappy, gear going
// on in the real Equipment tab mid-fight, a fast parade of looks (arms by damage type, every part
// shape, boss gear), a look at the greenhouse and its grafts, before/after, then a FREE IDLE RPG ·
// PLAY NOW end card. Every shot carries a caption, since it plays muted.
// Recorded by record.mjs --cut=tiktok15 at 720×1280 CSS px (1080×1920); npm run tiktok15.
//
// Preview it in a normal browser at phone size: serve the repo, open the game, then in the console
//   const T = await import('/tools/trailer/tiktok15.js'); await T.prepare(); T.run();

import * as S from './stage.js';
import { cine, music, immortal, foe, holdSpawn, partNamed, wear, snappy } from './director.js';
import { layer, flash, dim, head, unhead, show, hideDoll, slotLabel, rc, put, junkKit, look } from './tiktok.js';
import { makeSignature } from '/src/sim.js';
import { SEEDS, DMG, SIGNATURES, TIPS } from '/src/data.js';

const { rt } = S;
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);

// The end card here leads with the pitch: FREE IDLE RPG big, then PLAY NOW.
const CSS = `
#tt .end .name { font-size: 46px; letter-spacing: 5px; color: #cfe7ff; text-shadow: 0 4px 0 #000; }
#tt .end .free { margin-top: 10px; font-size: 92px; line-height: .95; letter-spacing: 3px; color: #ffb020;
  text-shadow: 0 6px 0 #7a4a00, 0 10px 0 #000, 0 0 60px #ff8a0088; }
#tt .end .free b { display: block; font-weight: normal; color: #fff; text-shadow: 0 6px 0 #555, 0 10px 0 #000, 0 0 60px #fff4; }
#tt .end .play { margin-top: 34px; }
`;

export async function prepare() {
  layer();
  if (!$('tt15css')) { const st = document.createElement('style'); st.id = 'tt15css'; st.textContent = CSS; document.head.appendChild(st); }
  S.showcase({ lvl: 14, level: 30, zonesBeaten: 4, arm: 'kinetic' });
  S.state.tut.tips = TIPS.map(t => t.id);   // no coach bubbles over the shots
  junkKit();
  snappy();
  immortal(true);
  music(0);
  dim(true);
  // Re-laying out the page (leaving cinematic mode, a first visit to a screen) stalls the capture for
  // a few frames, so it all happens now, unseen: the greenhouse is drawn once, then the Equipment
  // tab is left open with a fight on. The dimmed shots after it play over that same layout.
  cine(false);
  S.showOutpost(null, 'hydro');
  await wait(300);
  S.showExplore();
  $('modal').hidden = true;
  document.querySelector('[data-action="mtab"][data-tab="equip"]')?.click();
  foe(14, { z: 1, pick: 0, secs: 7, arm: 'kinetic' });
  await wait(600);
}

// endCard: false stops after the before/after shot (the CrazyGames cut, cg.js, ends on its cover instead).
export async function run({ mark = () => {}, endCard = true } = {}) {
  if (!$('tt15css')) await prepare();
  mark('start');
  const curtain = $('trCurtain');
  const cnt = $('ttCount');
  let k = 0;
  const step = async (slot, it, ms, label) => {
    put(slot, it);
    show(label || slotLabel(slot), it.name, rc(it), { sound: false });
    cnt.textContent = `LOOK #${++k}`; cnt.classList.add('on');
    await wait(ms);
  };

  // ---- 1. Hook (0–1.6 s) ----------------------------------------------------------------------
  curtain.style.setProperty('--fade', '0ms'); curtain.style.opacity = 0;
  show('', '', null, { sound: false });
  head('Customise <em>Scrappy</em>', 'Every part changes his look');
  await wait(1600);

  // ---- 2. The real game: gear goes on mid-fight (1.6–4.4 s) -----------------------------------
  flash(260);
  unhead(); hideDoll(); dim(false);
  document.body.classList.add('tt-ui');
  head('Equip it…', '…and he <em style="font-style:normal;color:#ffb020">wears</em> it in battle');
  await wait(400);
  for (const [slot, it] of [
    ['arm', partNamed('arm', 3, null, 'thermal')],
    ['chassis', partNamed('chassis', 4, 'Hull')],
    ['sensor', partNamed('sensor', 4, 'Antenna')],
  ]) {
    wear(it);
    if (slot === 'arm') S.state.equipped.arm.dmg = 'thermal';
    await wait(800);
    if (!rt.enemy) foe(16, { z: 1, pick: 1, secs: 6 });
  }

  // ---- 3. Mix & match (4.4–7.9 s) ---------------------------------------------------------------
  flash(240);
  holdSpawn(); rt.enemy = null; S.renderHUD();
  document.body.classList.remove('tt-ui');
  dim(true);
  junkKit();
  head('Mix &amp; match', '5 slots · 5 damage types');
  for (const dmg of ['kinetic', 'thermal', 'electric', 'corrosive', 'signal'])
    await step('arm', partNamed('arm', 3, null, dmg), 300, `${DMG[dmg].icon} ${DMG[dmg].name} arm`);
  for (const [slot, noun, r] of [['chassis', 'Shell', 3], ['sensor', 'Lidar', 4], ['core', 'Fusion Cell', 5], ['utility', 'Cargo Pod', 5], ['chassis', 'Hull', 5], ['sensor', 'Antenna', 5]])
    await step(slot, partNamed(slot, r, noun), 330);

  // ---- 4. Boss gear (7.9–9.6 s) -----------------------------------------------------------------
  flash(220, 0.6);
  head('Beat bosses', 'for <em style="font-style:normal;color:#ffd34d">one-of-a-kind</em> gear');
  for (const sig of ['mowerDeck', 'abyssalLens', 'meltdownCore', 'warlordBlade'])
    await step(SIGNATURES[sig].slot, makeSignature(sig, 40, 3), 420, '★ Boss gear');

  // ---- 5. Greenhouse, then grafts (9.6–11.6 s) ------------------------------------------------
  flash(220, 0.6);
  hideDoll(); cnt.classList.remove('on'); dim(false);
  document.body.classList.add('tt-ui');
  S.showOutpost(null, 'hydro');
  head('Grow plants', 'and graft them onto your gear 🌱');
  await wait(900);
  document.body.classList.remove('tt-ui');
  dim(true);   // the grafts play over the greenhouse, dimmed: no switching back
  for (const [slot, seed] of [['chassis', 'bloom'], ['arm', 'ivy']]) {
    S.state.equipped[slot].graft = seed; S.renderPanels();
    show('🌱 Graft', `${SEEDS[seed].icon} ${SEEDS[seed].name}`, SEEDS[seed].color, { sound: false });
    cnt.textContent = `LOOK #${++k}`; cnt.classList.add('on');
    await wait(500);
  }

  // ---- 6. Before / after (11.6–12.9 s) -----------------------------------------------------------
  flash(260);
  const after = look();
  junkKit();
  const before = look();
  hideDoll(); cnt.classList.remove('on');
  $('ttVs').innerHTML = `<div class="side before">${before}<div class="lab">BEFORE</div></div><div class="arrow">➜</div><div class="side after">${after}<div class="lab">AFTER</div></div>`;
  $('ttVs').classList.add('on');
  head('Your drone.', 'Your style.');
  await wait(1300);

  // ---- 7. End card: FREE IDLE RPG · PLAY NOW (12.9–15 s) ----------------------------------------
  if (!endCard) { mark('end'); immortal(false); return; }
  flash(400);
  unhead(); $('ttVs').classList.remove('on');
  const end = $('ttEnd');
  end.innerHTML = `<div class="box">${after}<div class="name">SALVAGE DRONE</div>
    <div class="free">FREE<b>IDLE RPG</b></div><div class="play on" id="ttPlay">PLAY NOW</div></div>`;
  end.classList.add('on');
  await wait(1900);
  mark('end');
  immortal(false);
}
