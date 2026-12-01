// Procedural audio: generative background music + synthesized sound effects (Web Audio, no assets).
// Subscribes to simulation events like fx.js; never changes game state except its own settings.

import { ZONES, zoneOf } from './data.js';
import { state } from './state.js';
import { on } from './events.js';
import { rt } from './sim.js';

let ctx = null, master, musicBus, musicFilter, sfxBus, delaySend, noiseBuf;

// ---- Settings -------------------------------------------------------------
const vol = v => v * v;   // perceptual curve for 0..1 sliders
export function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(state.muted ? 0 : 1, t, 0.05);
  musicBus.gain.setTargetAtTime(vol(state.musicVol) * 0.55, t, 0.1);
  sfxBus.gain.setTargetAtTime(vol(state.sfxVol) * 0.8, t, 0.05);
}
export function toggleMute() {
  state.muted = !state.muted;
  applyVolumes();
  syncMuteButton();
}
export function syncMuteButton() {
  const b = document.getElementById('muteBtn');
  if (b) { b.textContent = state.muted ? '🔇' : '🔊'; b.title = state.muted ? 'Unmute (M)' : 'Mute (M)'; }
}

// ---- Context setup (browsers require a user gesture) ----------------------
function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);

  musicFilter = ctx.createBiquadFilter();
  musicFilter.type = 'lowpass'; musicFilter.frequency.value = 18000;
  musicBus = ctx.createGain();
  musicBus.connect(musicFilter).connect(master);

  sfxBus = ctx.createGain();
  sfxBus.connect(master);

  // Shared echo for music leads and a few SFX.
  delaySend = ctx.createGain(); delaySend.gain.value = 1;
  const delay = ctx.createDelay(1); delay.delayTime.value = 0.375;
  const fb = ctx.createGain(); fb.gain.value = 0.35;
  const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2400;
  delaySend.connect(delay).connect(damp).connect(fb).connect(delay);
  damp.connect(musicBus);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  applyVolumes();
  startMusic();
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, init, { capture: true }));

// ---- Synth primitives -----------------------------------------------------
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function env(g, t, a, peak, dur, rel = dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
}
// One oscillator voice. f0 → f1 pitch sweep over `sweep` seconds.
function tone({ type = 'square', f0, f1 = f0, sweep = 0.1, t = ctx.currentTime, a = 0.005, dur = 0.15, peak = 0.3,
  out = sfxBus, filter = 0, q = 1, detune = 0, send = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + sweep);
  let node = o;
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; f.Q.value = q; node = node.connect(f); }
  node.connect(g).connect(out);
  if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(delaySend); }
  env(g, t, a, peak, dur);
  o.start(t); o.stop(t + a + dur + 0.05);
  return o;
}
function noise({ t = ctx.currentTime, dur = 0.2, peak = 0.3, type = 'bandpass', f0 = 1000, f1 = f0, q = 1, a = 0.003, out = sfxBus }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(g).connect(out);
  env(g, t, a, peak, dur);
  s.start(t, Math.random() * 0.5); s.stop(t + a + dur + 0.05);
}

// ---- Sound effects --------------------------------------------------------
const lastPlayed = {};
// Rate-limit each sound so fast attack speeds or catch-up ticks never turn into a wall of noise.
function sfx(name, minGap, fn) {
  if (!ctx || ctx.state !== 'running' || state.muted || document.hidden) return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] || -1) < minGap) return;
  lastPlayed[name] = now;
  fn(now);
}
const jitter = (f, c = 60) => f * Math.pow(2, (Math.random() * 2 - 1) * c / 1200);

const HIT = {
  kinetic: t => {
    noise({ t, dur: 0.06, peak: 0.25, f0: 2500, q: 0.8 });
    tone({ t, type: 'triangle', f0: jitter(220), f1: 70, sweep: 0.08, dur: 0.09, peak: 0.35 });
  },
  thermal: t => {
    noise({ t, dur: 0.22, peak: 0.22, type: 'lowpass', f0: 3500, f1: 400, q: 2 });
    tone({ t, type: 'sawtooth', f0: jitter(160), f1: 60, sweep: 0.2, dur: 0.2, peak: 0.08, filter: 900 });
  },
  electric: t => {
    const o = tone({ t, type: 'square', f0: jitter(1400, 200), f1: 300, sweep: 0.12, dur: 0.12, peak: 0.12, filter: 5000 });
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 55; lg.gain.value = 600;
    lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + 0.2);
    noise({ t, dur: 0.05, peak: 0.12, type: 'highpass', f0: 6000 });
  },
  corrosive: t => {
    for (let i = 0; i < 3; i++) tone({ t: t + i * 0.035, type: 'sine', f0: jitter(500 + i * 180, 150), f1: jitter(900 + i * 200), sweep: 0.03, dur: 0.05, peak: 0.16 });
    noise({ t, dur: 0.12, peak: 0.08, f0: 1200, q: 6 });
  },
  signal: t => {
    tone({ t, type: 'sine', f0: jitter(1800), f1: 600, sweep: 0.15, dur: 0.16, peak: 0.16, send: 0.25 });
    tone({ t, type: 'sine', f0: jitter(2700), f1: 900, sweep: 0.15, dur: 0.12, peak: 0.06 });
  },
};
function sfxHit({ type, tag }) {
  const crit = tag === 'crit';
  sfx(crit ? 'crit' : 'hit', crit ? 0.08 : 0.06, t => {
    (HIT[type] || HIT.kinetic)(t);
    if (crit) {
      tone({ t: t + 0.02, type: 'square', f0: 1760, f1: 2640, sweep: 0.05, dur: 0.12, peak: 0.08, filter: 6000, send: 0.3 });
      tone({ t, type: 'sine', f0: 120, f1: 40, sweep: 0.15, dur: 0.18, peak: 0.4 });
    } else if (tag === 'weak') {
      tone({ t: t + 0.01, type: 'triangle', f0: 1320, dur: 0.06, peak: 0.06 });
    }
  });
}
const sfxHurt = () => sfx('hurt', 0.1, t => {
  tone({ t, type: 'square', f0: jitter(180), f1: 80, sweep: 0.12, dur: 0.14, peak: 0.1, filter: 1200 });
  noise({ t, dur: 0.08, peak: 0.15, type: 'lowpass', f0: 1200 });
});
const sfxKill = e => sfx('kill', 0.1, t => {
  const big = e.boss ? 1.8 : 1;
  noise({ t, dur: 0.35 * big, peak: 0.35, type: 'lowpass', f0: 4000, f1: 150, q: 1 });
  tone({ t, type: 'sawtooth', f0: 300, f1: 40, sweep: 0.3 * big, dur: 0.3 * big, peak: 0.15, filter: 1500 });
  tone({ t, type: 'sine', f0: 90, f1: 35, sweep: 0.25, dur: 0.3 * big, peak: 0.5 });
  if (e.boss) {
    [0, 4, 7, 12].forEach((n, i) => tone({ t: t + 0.25 + i * 0.09, type: 'square', f0: mtof(72 + n), dur: 0.25, peak: 0.07, filter: 3500, send: 0.4 }));
  }
});
const sfxSpawn = e => {
  if (!e.boss) return sfx('spawn', 0.2, t => tone({ t, type: 'triangle', f0: 330, f1: 520, sweep: 0.08, dur: 0.08, peak: 0.05 }));
  sfx('bossSpawn', 1, t => {
    for (let i = 0; i < 3; i++) {
      tone({ t: t + i * 0.32, type: 'sawtooth', f0: 440, f1: 330, sweep: 0.28, dur: 0.28, peak: 0.08, filter: 2200 });
      tone({ t: t + i * 0.32, type: 'sawtooth', f0: 445, f1: 334, sweep: 0.28, dur: 0.28, peak: 0.08, filter: 2200 });
    }
  });
};
const sfxDeath = () => sfx('death', 1, t => {
  tone({ t, type: 'sawtooth', f0: 660, f1: 40, sweep: 1.2, dur: 1.2, peak: 0.14, filter: 2000 });
  tone({ t, type: 'square', f0: 330, f1: 30, sweep: 1.3, dur: 1.3, peak: 0.06, filter: 900 });
  noise({ t, dur: 0.5, peak: 0.3, type: 'lowpass', f0: 3000, f1: 100 });
});
const sfxRevive = () => sfx('revive', 1, t => {
  tone({ t, type: 'square', f0: 110, f1: 880, sweep: 0.6, dur: 0.65, peak: 0.07, filter: 3000 });
  [0, 7, 12].forEach((n, i) => tone({ t: t + 0.6 + i * 0.07, type: 'triangle', f0: mtof(76 + n), dur: 0.18, peak: 0.12, send: 0.3 }));
});
const sfxLevelUp = () => sfx('levelUp', 0.5, t => {
  [0, 4, 7, 12, 16].forEach((n, i) => tone({ t: t + i * 0.07, type: 'square', f0: mtof(72 + n), dur: 0.22, peak: 0.08, filter: 4000, send: 0.35 }));
  tone({ t: t + 0.35, type: 'triangle', f0: mtof(84), dur: 0.5, peak: 0.12, send: 0.4 });
});
const sfxLoot = it => sfx('loot', 0.08, t => {
  const base = 76 + it.r * 2;
  tone({ t, type: 'triangle', f0: mtof(base), dur: 0.08, peak: 0.12 });
  tone({ t: t + 0.06, type: 'triangle', f0: mtof(base + 7), dur: 0.12, peak: 0.12, send: 0.2 });
  if (it.r >= 3) {   // Military and up get a sparkle
    const notes = it.r >= 5 ? [12, 16, 19, 24, 28] : it.r >= 4 ? [12, 16, 19, 24] : [12, 19];
    notes.forEach((n, i) => tone({ t: t + 0.14 + i * 0.06, type: 'sine', f0: mtof(base + n), dur: 0.35, peak: 0.09, send: 0.5 }));
  }
});
const sfxSalvage = n => sfx('salvage', 0.12, t => {
  for (let i = 0; i < Math.min(4, n); i++) {
    tone({ t: t + i * 0.06, type: 'square', f0: jitter(1568, 30), dur: 0.05, peak: 0.05, filter: 5000 });
    tone({ t: t + i * 0.06 + 0.03, type: 'square', f0: jitter(2093, 30), dur: 0.1, peak: 0.05, filter: 5000 });
  }
});
const sfxTravel = () => sfx('travel', 0.3, t => noise({ t, dur: 0.45, peak: 0.12, f0: 300, f1: 2500, q: 2, a: 0.15 }));
const sfxEscape = () => sfx('escape', 1, t => {
  [7, 3, 0, -5].forEach((n, i) => tone({ t: t + i * 0.12, type: 'square', f0: mtof(67 + n), dur: 0.14, peak: 0.07, filter: 2000 }));
});
const sfxUi = () => sfx('ui', 0.03, t => tone({ t, type: 'triangle', f0: 1200, f1: 900, sweep: 0.03, dur: 0.035, peak: 0.06 }));
const sfxLoadout = () => sfx('loadout', 0.1, t => {
  tone({ t, type: 'square', f0: 440, dur: 0.04, peak: 0.06, filter: 3000 });
  tone({ t: t + 0.05, type: 'square', f0: 660, dur: 0.06, peak: 0.06, filter: 3000 });
});

on('hit', sfxHit);
on('hurt', sfxHurt);
on('kill', sfxKill);
on('spawn', sfxSpawn);
on('death', sfxDeath);
on('revive', sfxRevive);
on('levelUp', sfxLevelUp);
on('loot', sfxLoot);
on('salvage', sfxSalvage);
on('travel', sfxTravel);
on('escape', sfxEscape);
on('loadout', sfxLoadout);
document.addEventListener('click', ev => { if (ev.target.closest('button, [data-action]')) sfxUi(); });

// ---- Generative music -----------------------------------------------------
// Each zone gets its own key, tempo and 4-chord loop; bosses push the tempo and add a driving beat.
// Chords are scale-degree roots (0-based) within the zone's mode.
const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
const SONGS = {
  suburb:  { root: 57, mode: 'mixolydian', bpm: 84,  prog: [0, 6, 3, 0], arp: [0, 2, 4, 2, 7, 4, 2, 4], lead: 'triangle', hat: 0.5 },
  metro:   { root: 50, mode: 'dorian',     bpm: 92,  prog: [0, 3, 6, 4], arp: [0, 4, 2, 7, 4, 2, 9, 4], lead: 'square',   hat: 0.7 },
  mall:    { root: 53, mode: 'lydian',     bpm: 78,  prog: [0, 1, 5, 4], arp: [0, 2, 4, 7, 9, 7, 4, 2], lead: 'sine',     hat: 0.4 },
  server:  { root: 52, mode: 'aeolian',    bpm: 104, prog: [0, 5, 2, 6], arp: [0, 7, 4, 7, 2, 7, 4, 9], lead: 'square',   hat: 1 },
  reactor: { root: 49, mode: 'phrygian',   bpm: 112, prog: [0, 1, 0, 6], arp: [0, 4, 7, 4, 1, 4, 7, 9], lead: 'sawtooth', hat: 1 },
};

let nextStep = 0, step = 0, schedTimer = null;
function song() { return SONGS[ZONES[zoneOf(state.lvl)].art.kind] || SONGS.suburb; }
const boss = () => !!(rt.enemy && rt.enemy.boss);

function degree(sng, deg, octave = 0) {
  const sc = MODES[sng.mode];
  const o = Math.floor(deg / sc.length);
  return sng.root + sc[((deg % sc.length) + sc.length) % sc.length] + 12 * (o + octave);
}

function pad(t, notes, len) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1400, t + len * 0.5);
  f.frequency.linearRampToValueAtTime(600, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.05, t + len * 0.25);
  g.gain.setValueAtTime(0.05, t + len * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, t + len + 0.3);
  f.connect(g).connect(musicBus);
  for (const n of notes) for (const d of [-8, 8]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = d;
    o.connect(f); o.start(t); o.stop(t + len + 0.35);
  }
}
function kick(t, peak = 0.5) { tone({ t, type: 'sine', f0: 140, f1: 42, sweep: 0.12, dur: 0.22, peak, out: musicBus }); }
function hat(t, peak = 0.04) { noise({ t, dur: 0.04, peak, type: 'highpass', f0: 8000, out: musicBus }); }
function snare(t) {
  noise({ t, dur: 0.14, peak: 0.12, f0: 2200, q: 0.7, out: musicBus });
  tone({ t, type: 'triangle', f0: 220, f1: 150, sweep: 0.05, dur: 0.08, peak: 0.08, out: musicBus });
}

// One 16th-note step. Bars are 16 steps; each chord lasts one bar.
function playStep(s, t, spb) {
  const sng = song(), b = boss();
  const bar = Math.floor(s / 16) % sng.prog.length, i = s % 16;
  const chord = sng.prog[bar];
  const rebooting = rt.rebootT > 0;

  if (i === 0) pad(t, [degree(sng, chord), degree(sng, chord + 2), degree(sng, chord + 4)], spb * 16);

  // Bass: root on the beat, octave hop on the off-beat 8th.
  if (i % 4 === 0 || (b && i % 2 === 0)) {
    const n = degree(sng, chord, -1) - (i % 8 === 4 ? 0 : 12) + (b && i % 4 === 2 ? 12 : 0);
    tone({ t, type: 'triangle', f0: mtof(n), dur: spb * (b ? 1.6 : 3), peak: 0.22, out: musicBus });
  }
  // Arp: sparse while exploring, every 16th in boss fights.
  if (!rebooting && (b ? true : i % 2 === 0)) {
    const a = sng.arp[(b ? i : i / 2) % sng.arp.length];
    const skip = !b && (s * 7 + bar * 3) % 11 === 0;   // gentle variation
    if (!skip) tone({ t, type: sng.lead, f0: mtof(degree(sng, chord + a, 1)), dur: spb * 1.4, peak: sng.lead === 'sine' ? 0.06 : 0.025,
      filter: b ? 3200 : 1800, out: musicBus, send: 0.35 });
  }
  // Drums: light hats + soft kick while exploring; four-on-the-floor + snare in boss fights.
  if (rebooting) return;
  if (b) {
    if (i % 4 === 0) kick(t, 0.45);
    if (i === 4 || i === 12) snare(t);
    hat(t, i % 2 ? 0.02 : 0.04);
  } else {
    if (i === 0 || i === 10) kick(t, 0.28);
    if (i % 4 === 2 && Math.random() < sng.hat) hat(t);
  }
}

function scheduler() {
  if (!ctx || ctx.state !== 'running') return;
  // Background tabs throttle timers to ~1 s, so look further ahead while hidden.
  const ahead = document.hidden ? 1.6 : 0.2;
  if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + 0.05;
  while (nextStep < ctx.currentTime + ahead) {
    const sng = song(), spb = 60 / (sng.bpm * (boss() ? 1.15 : 1)) / 4;
    playStep(step++, nextStep, spb);
    nextStep += spb;
  }
}

function startMusic() {
  nextStep = ctx.currentTime + 0.1;
  schedTimer = setInterval(scheduler, 50);
}

// Muffle the music while the drone reboots.
on('death', () => { if (ctx) musicFilter.frequency.setTargetAtTime(500, ctx.currentTime, 0.3); });
on('revive', () => { if (ctx) musicFilter.frequency.setTargetAtTime(18000, ctx.currentTime, 0.5); });
// Restart the bar on zone change so the new song starts cleanly.
let lastKind = null;
on('spawn', () => {
  const k = ZONES[zoneOf(state.lvl)].art.kind;
  if (lastKind && k !== lastKind) step = 0;
  lastKind = k;
});
