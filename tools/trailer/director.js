// The trailer itself: a timeline of shots played on the live game, with captions, title cards and a
// few cinematic sounds layered on top. record.mjs loads this into the game tab, starts a tab capture
// (video + the game's own music and sound) and calls run().
//
// Preview it in a normal browser: serve the repo, open the game, then in the console
//   const D = await import('/tools/trailer/director.js'); D.run();   (click the page first, for sound)

import * as S from './stage.js';
import { emit } from '/src/events.js';
import { makeEnemy, hitDamage, harvest, calcStats, equip, makeSignature } from '/src/sim.js';
import { droneSVG, droneLook } from '/src/art.js';
import { startEvent } from '/src/happenings.js';
import { applyVolumes } from '/src/audio.js';
import { ZONES, DMG, RARITIES, SEEDS, SLOTS, eventOf } from '/src/data.js';
import { showTip, hideTip } from '/src/render.js';

const { rt } = S;
// `state` is replaced by showcase() (setState), so always go through the live binding.
const state = new Proxy({}, { get: (_, k) => S.state[k], set: (_, k, v) => { S.state[k] = v; return true; } });
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);

// ============================================================
//  Overlay: curtain, flash, captions, title cards
// ============================================================
const CSS = `
#tr { position: fixed; inset: 0; z-index: 100000; pointer-events: none; font-family: 'Russo One', sans-serif; color: #fff; }
#tr .curtain { position: absolute; inset: 0; background: #000; opacity: 1; transition: opacity var(--fade, .6s) ease; }
#tr .flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
#tr .bars::before, #tr .bars::after { content: ''; position: absolute; left: 0; right: 0; height: 0; background: #000; transition: height .5s ease; }
#tr .bars::before { top: 0; } #tr .bars::after { bottom: 0; }
#tr .bars.on::before, #tr .bars.on::after { height: 7.5vh; }
#tr .bars { position: absolute; inset: 0; }
#tr .tr-term { position: absolute; left: 12%; top: 34%; font-family: 'Chakra Petch', monospace; font-weight: 600; font-size: 34px; line-height: 1.6;
  color: #7dffb0; text-shadow: 0 0 10px #3dff8a88; white-space: pre; }
#tr .tr-term .cur { display: inline-block; width: .6em; height: 1em; background: #7dffb0; vertical-align: -2px; animation: trBlink .7s steps(1) infinite; }
@keyframes trBlink { 50% { opacity: 0; } }
#tr .cap { position: absolute; left: 4.5%; bottom: 12%; max-width: 70%; opacity: 0; transform: translateX(-30px);
  padding: 14px 70px 16px 22px; border-left: 4px solid #ffb020; border-radius: 4px;
  background: linear-gradient(90deg, #05070acc 0%, #05070aa6 55%, #05070a00 100%); backdrop-filter: blur(3px);
  transition: opacity .35s ease, transform .5s cubic-bezier(.2,.9,.3,1.2); }
#tr .cap.on { opacity: 1; transform: none; }
#tr .cap .k { display: inline-block; margin-top: 2px; font-size: 15px; letter-spacing: 4px; color: #1b1406; background: #ffb020;
  padding: 4px 12px 3px; margin-bottom: 10px; clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%); }
#tr .cap .t { font-size: 54px; line-height: 1.02; text-transform: uppercase; letter-spacing: 1px;
  text-shadow: 0 4px 0 #000, 0 0 30px #000c, 0 0 2px #000; }
#tr .cap .s { margin-top: 10px; font-family: 'Chakra Petch', sans-serif; font-weight: 600; font-size: 24px; color: #ffe3a8;
  text-shadow: 0 2px 0 #000, 0 0 12px #000; }
#tr .cap.right { left: auto; right: 4.5%; text-align: right; transform: translateX(30px); padding: 14px 22px 16px 70px;
  border-left: 0; border-right: 4px solid #ffb020; background: linear-gradient(270deg, #05070acc 0%, #05070aa6 55%, #05070a00 100%); }
#tr .cap.right.on { transform: none; }
#tr .title { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; transition: opacity .3s; }
#tr .title.on { opacity: 1; }
#tr .title .box { text-align: center; transform: scale(1.6); transition: transform .9s cubic-bezier(.15,.9,.25,1); }
#tr .title.on .box { transform: scale(1); }
#tr .logo-drone { width: 220px; height: 200px; margin: 0 auto -6px; filter: drop-shadow(0 0 30px #4ea8ff88); animation: bob 2s ease-in-out infinite; }
#tr .logo-drone svg { width: 100%; height: 100%; }
#tr .word { font-size: 128px; line-height: .9; letter-spacing: 4px; color: #ffb020;
  text-shadow: 0 6px 0 #7a4a00, 0 10px 0 #000, 0 0 60px #ff8a0088; }
#tr .word.b { color: #fff; text-shadow: 0 6px 0 #555, 0 10px 0 #000, 0 0 60px #fff4; }
#tr .tag { margin-top: 26px; font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 26px; letter-spacing: 6px; color: #cfe7ff; text-transform: uppercase; }
#tr .url { margin-top: 18px; display: inline-block; font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 26px;
  padding: 10px 26px; border: 2px solid #ffb020; border-radius: 10px; color: #ffe3a8; background: #1c1606cc; }
#tr .cap.top { bottom: auto; top: 11%; }
#tr .tr-doll { position: absolute; left: 62%; top: 53%; width: 380px; height: 354px; transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 36px #4ea8ff55) drop-shadow(0 12px 10px #000c); }
#tr .tr-doll .sprite.drone { width: 100%; height: 100%; }
#tr .tr-doll.pop { animation: trPop .4s cubic-bezier(.2,.9,.3,1.4); }
@keyframes trPop { 0% { transform: translate(-50%, -50%) scale(.86); } 100% { transform: translate(-50%, -50%) scale(1); } }
#tr .tr-slot { position: absolute; left: 62%; top: calc(53% + 178px); transform: translateX(-50%); white-space: nowrap; font-size: 30px;
  padding: 6px 20px; border-radius: 10px; background: #0b0e11d9; border: 2px solid var(--rc, #ffb020); text-shadow: 0 3px 0 #000;
  opacity: 0; transition: opacity .2s; }
#tr .tr-slot.on { opacity: 1; }
#tr .tr-slot small { font-family: 'Chakra Petch', sans-serif; font-weight: 700; font-size: 20px; color: #cfd6de; margin-right: 10px; letter-spacing: 2px; text-transform: uppercase; }
#tr .url.soon { font-family: 'Russo One', sans-serif; font-size: 34px; letter-spacing: 8px; text-transform: uppercase; padding: 10px 34px; }
#tr .types { position: absolute; right: 4%; top: 12%; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px 12px 60px;
  border-radius: 6px; background: linear-gradient(270deg, #05070ab3 0%, #05070a80 60%, #05070a00 100%); }
#tr .types:empty { display: none; }
#tr .ty { display: flex; align-items: center; gap: 12px; justify-content: flex-end; font-size: 30px; opacity: .25;
  transform: scale(.9); transition: all .25s; text-shadow: 0 3px 0 #000; }
#tr .ty.on { opacity: 1; transform: scale(1.12); }
#tr .ty .i { font-size: 34px; }
body.cine .app { display: block; padding: 0; height: 100vh; }
body.cine .sidebar, body.cine .right, body.cine .ribbon-row, body.cine .stagebar, body.cine .killbar,
body.cine .cargo, body.cine .zone-buttons, body.cine .objective, body.cine .cargo-alert { display: none !important; }
body.cine .center { height: 100vh; gap: 0; }
body.cine .scene-wrap { padding: 0; border: 0; border-radius: 0; box-shadow: none; }
body.cine .scene { height: 100vh; border: 0; border-radius: 0; }
body.cine .unit { zoom: 1.55; bottom: 7%; }
body.cine .scene-title { zoom: 1.35; top: 6vh; }
body.cine .hud-center { zoom: 1.35; top: calc(6vh + 40px); }
body.cine .ev-banner { zoom: 1.1; }
body.noev #eventBanner, body.noev .roller { display: none !important; }
`;

let tr;
function overlay() {
  if (tr) return tr;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  tr = document.createElement('div'); tr.id = 'tr';
  tr.innerHTML = `<div class="bars" id="trBars"></div><div class="curtain" id="trCurtain"></div>
    <div class="types" id="trTypes"></div><div class="tr-doll" id="trDoll"></div><div class="tr-slot" id="trSlot"></div><div class="cap" id="trCap"></div><div class="title" id="trTitle"></div><div class="tr-term" id="trTerm"></div>
    <div class="flash" id="trFlash"></div>`;
  document.body.appendChild(tr);
  return tr;
}
const curtain = async (on, ms = 600) => { const c = $('trCurtain'); c.style.setProperty('--fade', ms + 'ms'); c.style.opacity = on ? 1 : 0; await wait(ms); };
function flash(ms = 380, peak = 0.9) {
  $('trFlash').animate([{ opacity: peak }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
}
const bars = on => $('trBars').classList.toggle('on', on);
async function caption(k, t, s = '', { right = false, top = false } = {}) {
  const c = $('trCap');
  c.classList.remove('on');
  await wait(120);
  c.className = 'cap' + (right ? ' right' : '') + (top ? ' top' : '');
  c.innerHTML = `${k ? `<div class="k">${k}</div><br>` : ''}<div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ''}`;
  void c.offsetWidth;
  c.classList.add('on');
}
const uncaption = () => $('trCap').classList.remove('on');
function title(html) { const t = $('trTitle'); t.innerHTML = `<div class="box">${html}</div>`; void t.offsetWidth; t.classList.add('on'); }
const untitle = () => $('trTitle').classList.remove('on');
const logoHTML = () => `<div class="logo-drone">${$('logoDrone').innerHTML}</div><div class="word">SALVAGE</div><div class="word b">DRONE</div>`;
async function type(lines, cps = 38) {
  const el = $('trTerm');
  let out = '';
  for (const line of lines) {
    for (const ch of line) { out += ch; el.innerHTML = out + '<span class="cur"></span>'; sfx.key(); await wait(1000 / cps); }
    out += '\n'; await wait(380);
  }
}

// ============================================================
//  Trailer sounds (own context; tab capture records every sound the page makes)
// ============================================================
const sfx = (() => {
  let ac, out;
  const ctx = () => {
    // The game's own context when there is one, so the audio tap records these sounds too.
    if (!ac) { ac = window.__tap?.ctxs[0] || new AudioContext(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination); }
    return ac;
  };
  const noise = (dur) => {
    const a = ctx(), b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = b; return s;
  };
  return {
    boom(peak = 0.9) {
      const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.4);
      g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      o.connect(g).connect(out); o.start(t); o.stop(t + 1.9);
      const n = noise(1.2), f = a.createBiquadFilter(), ng = a.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(120, t + 1);
      ng.gain.setValueAtTime(peak * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      n.connect(f).connect(ng).connect(out); n.start(t);
    },
    whoosh(dur = 0.5, peak = 0.25) {
      const a = ctx(), t = a.currentTime, n = noise(dur), f = a.createBiquadFilter(), g = a.createGain();
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + dur);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f).connect(g).connect(out); n.start(t);
    },
    riser(dur = 2, peak = 0.18) {
      const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + dur);
      f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + dur);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.1);
      this.whoosh(dur, peak * 1.2);
    },
    clunk() {
      const a = ctx(), t = a.currentTime, n = noise(0.12), f = a.createBiquadFilter(), g = a.createGain();
      f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      n.connect(f).connect(g).connect(out); n.start(t);
      const o = a.createOscillator(), og = a.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(520, t + 0.05); o.frequency.exponentialRampToValueAtTime(1040, t + 0.13);
      og.gain.setValueAtTime(0.05, t + 0.05); og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(og).connect(out); o.start(t + 0.05); o.stop(t + 0.22);
    },
    key() {
      const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = 'square'; o.frequency.value = 1800 + Math.random() * 400;
      g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.04);
    },
    hum(on) {
      const a = ctx();
      if (on) {
        const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sawtooth'; o2.frequency.value = 55.6;
        f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0;
        g.gain.linearRampToValueAtTime(0.12, a.currentTime + 1.5);
        o.connect(f); o2.connect(f); f.connect(g).connect(out); o.start(); o2.start();
        this._hum = { o, o2, g };
      } else if (this._hum) {
        const { o, o2, g } = this._hum, t = a.currentTime;
        g.gain.setTargetAtTime(0, t, 0.25); o.stop(t + 1.5); o2.stop(t + 1.5); this._hum = null;
      }
    },
    resume: () => ctx().resume(),
  };
})();

// ============================================================
//  Game control
// ============================================================
const cine = on => document.body.classList.toggle('cine', on);
function music(v, now = false) { state.musicVol = v; applyVolumes(); if (now) applyVolumes(); }

// The drone never dies on camera: topped up whenever it drops low.
let guard = null;
function immortal(on) {
  clearInterval(guard);
  if (on) guard = setInterval(() => { const m = calcStats().hp; if (rt.hp < m * 0.55) rt.hp = m * (0.85 + Math.random() * 0.1); if (rt.rebootT > 0) rt.rebootT = 0.01; if (!rt.enemy) rt.spawnT = 99; }, 50);
}

// Put a specific enemy on the field at `lvl`, sized to die in about `secs` seconds of hits.
function foe(lvl, { z = Math.floor((lvl - 1) / 10), pick = 0, boss = false, elite = false, secs = 2, arm } = {}) {
  state.maxLvl = Math.max(state.maxLvl, lvl);
  state.lvl = lvl;
  state.farm = 0;
  if (arm) state.equipped.arm.dmg = arm;
  const Z = ZONES[z];
  const def = boss ? Z.boss : elite ? { ...Z.enemies.find(e => e.name === Z.elite.art), ...Z.elite } : Z.enemies[pick];
  const e = makeEnemy(lvl, false, def);
  e.boss = boss; e.elite = elite;
  const s = calcStats();
  const hit = hitDamage(s, e).dmg * (1 + s.crit / 100 * (s.critMult - 1));
  e.hp = e.maxHp = Math.max(1, hit * secs / s.interval);
  e.atk = s.hp * 0.12 + s.def;   // hits that sting (the bar dips) but never take the drone down mid-shot
  if (boss) { e.timeLeft = e.timeMax = 30; e.timeLeft = 17.4; }
  rt.enemy = e; rt.lastEnemy = e;
  rt.pTimer = s.interval * 0.7;
  rt.hp = s.hp * 0.92;
  emit('spawn', e);
  S.renderPanels(); S.renderHUD();
  return e;
}
// Wait until the current enemy is destroyed (or `max` ms).
async function killed(max = 6000) {
  const e = rt.enemy, t0 = performance.now();
  while (rt.enemy === e && performance.now() - t0 < max) await wait(30);
}
// Hold the next spawn so a shot ends on the empty field instead of a new enemy popping in.
const holdSpawn = (secs = 99) => { rt.spawnT = secs; };

function lootBurst(items, gap = 260) {
  return (async () => {
    for (const it of items) {
      it.unseen = true;
      state.inv.unshift(it);
      emit('loot', it);
      const rar = RARITIES[it.r];
      emit('log', `📦 <span style="color:${rar.color}">${it.name}</span> <span class="muted">${rar.name} · L${it.lvl}</span>`, it.r >= 4 ? 'big' : 'loot');
      S.renderPanels();
      await wait(gap);
    }
  })();
}

// A part whose name ends in `noun` (the noun picks the hardware Scrappy shows for that slot).
function partNamed(slot, r, noun, dmg) {
  for (let i = 0; i < 300; i++) { const it = S.part(40, slot, r, dmg); if (!noun || it.name.endsWith(' ' + noun)) return it; }
  return S.part(40, slot, r, dmg);
}
function wear(it) { state.inv.push(it); equip(it.id); S.renderPanels(); }
// Faster swings and more crits than the gear would give, so fights read well in short shots.
function snappy() {
  state.equipped.core.stats.spd = (state.equipped.core.stats.spd || 0) + 140;
  state.equipped.sensor.stats.crit = 24;
}

// Smash every roller on screen once it's well inside the scene, like a quick-fingered player.
let smasher = null;
function autoSmash(on, miss = 0.1) {
  clearInterval(smasher);
  if (!on) return;
  smasher = setInterval(() => {
    const sw = $('scene').clientWidth;
    for (const el of document.querySelectorAll('.roller')) {
      if (el._trDone) continue;
      const x = el.getBoundingClientRect().left - $('scene').getBoundingClientRect().left;
      if (el._trAt == null) el._trAt = sw * (0.35 + Math.random() * 0.45);
      if (el._trMiss == null) el._trMiss = !el.classList.contains('big') && Math.random() < miss;
      if (el._trMiss) continue;
      if (x > el._trAt) { el._trSeen = true; continue; }   // still rolling in (or not placed yet)
      if (el._trSeen) {
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        if (el.classList.contains('big')) el._trAt -= sw * 0.06; else el._trDone = true;
      }
    }
  }, 40);
}

// ============================================================
//  The timeline (~68 s)
// ============================================================
// Stage the opening state behind a black curtain (call before the recording starts).
export async function prepare() {
  overlay();
  sfx.resume();
  S.showcase({ lvl: 2, level: 42, zonesBeaten: 4, arm: 'electric' });
  snappy();
  immortal(true);
  cine(true);
  music(0);
  holdSpawn();           // the drone flies through the ruins (parallax) until the first fight
  rt.enemy = null;
  S.renderHUD();
  await wait(400);
}

export async function run({ mark = () => {} } = {}) {
  if (!tr) await prepare();
  mark('start');

  // ---- 1. Cold open: boot log on black ---------------------------------------------------------
  sfx.hum(true);
  await wait(500);
  await type(['> SD-7 // BOOT LOG', '> POWER 12% · CHASSIS INTEGRITY 31%', '> HUMAN SIGNALS IN RANGE: NONE'], 40);
  await wait(700);
  $('trTerm').innerHTML = '';
  sfx.hum(false);
  music(0.75);
  bars(true);
  await curtain(false, 1400);
  await caption('', 'The city is dead.');
  await wait(1900);
  uncaption();
  foe(3, { pick: 0, secs: 2.6, arm: 'thermal' });   // a Rust Rat creeps in
  await wait(500);
  await caption('', 'The machines are not.');
  await killed();
  holdSpawn();
  await wait(700);
  uncaption();

  // ---- 2. Title slam -------------------------------------------------------------------------
  sfx.riser(1.1);
  await wait(1050);
  flash(500); sfx.boom();
  await curtain(true, 0);
  $('trCurtain').style.opacity = 0.55;
  title(logoHTML() + `<div class="tag">Rebuild yourself stronger</div>`);
  await wait(2700);
  untitle();
  $('trCurtain').style.opacity = 0;

  // ---- 3. Fight: five zones, five damage types -------------------------------------------------
  $('trTypes').innerHTML = Object.entries(DMG).map(([k, d]) => `<div class="ty" data-k="${k}"><span style="color:${d.color}">${d.name}</span><span class="i">${d.icon}</span></div>`).join('');
  const shots = [
    { lvl: 14, z: 1, pick: 0, arm: 'electric' },     // Sewer Eel
    { lvl: 24, z: 2, pick: 0, arm: 'kinetic' },      // Mannequin
    { lvl: 33, z: 3, pick: 1, arm: 'thermal' },      // Cable Spider
    { lvl: 37, z: 3, pick: 2, arm: 'corrosive' },    // Fan Swarm
    { lvl: 23, z: 2, pick: 2, arm: 'signal' },       // Mall-Cop Bot
  ];
  for (let i = 0; i < shots.length; i++) {
    const sh = shots[i];
    flash(220, 0.6); sfx.whoosh(0.35, 0.2);
    foe(sh.lvl, { ...sh, secs: 1.5 });
    for (const el of document.querySelectorAll('#trTypes .ty')) el.classList.toggle('on', el.dataset.k === sh.arm);
    if (i === 0) caption('Fight', 'Five ruined zones', 'Feral machines in every one');
    if (i === 2) caption('Adapt', 'Hit them where it hurts', 'Five damage types · every machine has a weakness');
    await killed(2600);
    holdSpawn();
    await wait(i === shots.length - 1 ? 500 : 250);
  }
  uncaption();
  $('trTypes').innerHTML = '';

  // ---- 4. Loot: the full UI, parts raining into the cargo hold -------------------------------
  flash(300, 0.7); sfx.whoosh(0.4);
  bars(false);
  cine(false);
  state.inv = state.inv.filter(it => it.r < 3).slice(0, 8);
  foe(26, { z: 2, pick: 1, secs: 1.2, arm: 'corrosive' });   // Escalator Wurm
  S.renderPanels();
  await wait(150);
  caption('Salvage', 'Strip them for parts', 'Junk to Precursor · every part rolls its own stats', { right: true });
  const top = 40;
  const slots = ['arm', 'chassis', 'core', 'sensor', 'utility'];
  const items = [1, 2, 0, 3, 2, 4, 1, 3, 2, 4, 3, 5, 2, 4, 5].map((r, i) => S.part(top, slots[(i * 2) % 5], r));
  const burst = lootBurst(items, 330);
  (async () => { for (let k = 0; k < 5; k++) { await killed(2000); if (k < 4) foe(26 + k, { z: 2, pick: k % 3, secs: 0.9 }); } holdSpawn(); })();
  await burst;
  await wait(400);
  // Peek at the best find.
  const best = document.querySelector('#cargoGrid [data-action="itemMenu"]');
  if (best) { const r = best.getBoundingClientRect(); showTip(best, r.right, r.top); }
  await wait(2200);
  hideTip();
  uncaption();

  // ---- 4b. Every part changes how Scrappy looks ----------------------------------------------
  flash(300, 0.7); sfx.whoosh(0.4);
  cine(true); bars(true);
  rt.enemy = null;
  S.renderHUD();
  for (const [slot, noun, dmg] of [['chassis', 'Plating'], ['sensor', 'Lens'], ['arm', null, 'kinetic'], ['core', 'Battery'], ['utility', 'Magnet']])
    state.equipped[slot] = partNamed(slot, 0, noun, dmg);   // a junk kit to start from
  S.renderPanels();
  $('trCurtain').style.opacity = 0.6;
  const doll = $('trDoll'), lab = $('trSlot');
  const show = (slot, what, color) => {
    doll.innerHTML = `<div class="sprite drone">${droneSVG(droneLook(), 'trdoll')}</div>`;
    doll.classList.remove('pop'); void doll.offsetWidth; doll.classList.add('pop');
    lab.style.setProperty('--rc', color);
    lab.innerHTML = slot ? `<small>${SLOTS[slot] ? SLOTS[slot].icon + ' ' + SLOTS[slot].name : slot}</small><span style="color:${color}">${what}</span>` : '';
    lab.classList.toggle('on', !!slot);
    if (slot) sfx.clunk();
  };
  show(null);
  caption('Customize', 'Every part changes Scrappy', 'What you equip is what you see', { top: true });
  await wait(900);
  const rc = r => RARITIES[r].color;
  const steps = [
    ['chassis', partNamed('chassis', 5, 'Hull')],
    ['sensor', partNamed('sensor', 4, 'Lidar')],
    ['arm', partNamed('arm', 4, null, 'thermal'), 450],
    ['arm', partNamed('arm', 4, null, 'electric'), 450],
    ['arm', partNamed('arm', 4, null, 'corrosive')],
    ['core', partNamed('core', 5, 'Fusion Cell')],
    ['utility', partNamed('utility', 3, 'Cargo Pod')],
    ['chassis', makeSignature('mowerDeck', 40, 3)],
  ];
  for (const [slot, it, ms = 720] of steps) {
    wear(it);
    show(slot, it.name, it.sig ? '#ffd34d' : rc(it.r));
    await wait(ms);
  }
  state.equipped.chassis.graft = 'bloom'; state.equipped.arm.graft = 'ivy';
  S.renderPanels();
  show('Grafts', `${SEEDS.bloom.icon} ${SEEDS.bloom.name} + ${SEEDS.ivy.icon} ${SEEDS.ivy.name}`, SEEDS.bloom.color);
  await wait(1300);
  doll.innerHTML = ''; lab.classList.remove('on');
  $('trCurtain').style.opacity = 0;
  uncaption();
  snappy();

  // ---- 5. Boss ----------------------------------------------------------------------------
  flash(300, 0.8); sfx.boom(0.6);
  cine(true); bars(true);
  foe(30, { z: 2, boss: true, secs: 5.2, arm: 'thermal' });   // Santa-Tron 9000
  await wait(200);
  caption('Bosses', 'Beat the clock', 'Bring the right arm — or watch it escape');
  await killed(9000);
  holdSpawn();
  flash(500, 0.5);
  await wait(1100);
  uncaption();

  // ---- 6. Roll Rush -------------------------------------------------------------------------
  flash(220, 0.6); sfx.whoosh(0.35);
  foe(45, { z: 4, pick: 1, secs: 30, arm: 'thermal' });   // Hazmat Husk keeps the fight going behind it
  eventOf('rollRush').dur = 4.5;   // the real one runs 25 s
  startEvent('rollRush', 1.2);
  autoSmash(true, 0.12);
  await wait(500);
  caption('Events', 'Roll Rush!', 'Smash the junk · chase the combo');
  await wait(7600);
  uncaption();

  autoSmash(false);
  document.body.classList.add('noev');

  rt.enemy = null;   // Scrappy rests while we tour the base: no fight sounds under it
  S.renderHUD();

  // ---- 7. Outpost --------------------------------------------------------------------------
  flash(300, 0.7); sfx.whoosh(0.4);
  cine(false); bars(false);
  S.showOutpost(null, 'map');
  await wait(300);
  caption('Rebuild', 'Raise an outpost', 'Workshop · Recycler · Cargo Depot · Hydroponics', { right: true });
  await wait(3600);
  uncaption();

  // ---- 8. Greenhouse -----------------------------------------------------------------------
  flash(240, 0.6); sfx.whoosh(0.35);
  S.showOutpost(null, 'hydro');
  await wait(400);
  caption('Grow', 'Keep the last plants alive', 'Cross-breed hybrids · graft their sap onto your parts', { right: true });
  await wait(1700);
  for (const i of [0, 3]) { harvest(i); S.renderPanels(); S.showOutpost(); await wait(900); }
  $('modal').hidden = true;   // a lucky cross opens a "new hybrid" card
  await wait(1200);
  uncaption();

  $('modal').hidden = true;

  // ---- 9. Finale: the reactor, then the end card --------------------------------------------
  flash(300, 0.8); sfx.boom(0.5);
  S.showExplore();
  cine(true); bars(true);
  foe(50, { z: 4, boss: true, secs: 3.6, arm: 'signal' });   // The Meltdown
  await wait(200);
  caption('', 'Push to the reactor.', 'Something is still alive down there.');
  await killed(9000);
  await wait(700);
  uncaption();
  sfx.riser(1.3);
  await wait(1250);
  flash(600); sfx.boom();
  autoSmash(false);
  await curtain(true, 0);
  title(logoHTML() + `<div class="tag">An idle salvage RPG</div><div class="url soon">Coming soon</div>`);
  music(0.35);
  await wait(4600);
  music(0);
  await wait(900);
  mark('end');
  immortal(false);
}

// Shared with the other cuts (tiktok.js): the trailer's sounds and game-control helpers.
export { overlay, sfx, cine, music, immortal, foe, killed, holdSpawn, partNamed, wear, snappy,
  curtain, flash, caption, uncaption, title, untitle, logoHTML, lootBurst };
