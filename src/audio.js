// Procedural audio: generative background music + synthesized sound effects (Web Audio, no assets).
// Subscribes to simulation events like fx.js; never changes game state except its own settings.

import { ZONES, zoneOf, stageOf } from './data.js';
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

// Attack sounds, one weapon per damage type to match fx.js: a launch sound now and an impact sound
// timed to when the visual shot lands. `tier` is the arm's rarity: more rounds / forks / globs / waves
// like the visuals, a charge shimmer from Military, an impact boom from Prototype, a chime on Precursor.
const rnd = (a, b) => a + Math.random() * (b - a);
const SHOT_SFX = {
  // Gunfire: a crack and a thump per round, a casing tink, a small ricochet on impact.
  kinetic(t, tier) {
    const rounds = tier >= 4 ? 3 : tier >= 2 ? 2 : 1;
    for (let i = 0; i < rounds; i++) {
      const s = t + i * 0.055;
      noise({ t: s, dur: 0.04, peak: 0.22, type: 'bandpass', f0: jitter(2600, 200), q: 0.8 });
      tone({ t: s, type: 'sine', f0: jitter(170), f1: 55, sweep: 0.06, dur: 0.07, peak: 0.25 });
      noise({ t: s + 0.09, dur: 0.03, peak: 0.08, type: 'highpass', f0: 4000 });
      if (tier >= 1) tone({ t: s + rnd(0.16, 0.24), type: 'triangle', f0: jitter(3400, 150), dur: 0.05, peak: 0.025 });
    }
    if (Math.random() < 0.35) tone({ t: t + 0.09, type: 'sine', f0: jitter(2200, 200), f1: 1500, sweep: 0.12, dur: 0.12, peak: 0.03, send: 0.15 });
    return 0.09;
  },
  // Fireball: a rising whoosh with a low roar, then a flame burst and a soft boom.
  thermal(t, tier) {
    const big = 1 + tier * 0.1;
    noise({ t, dur: 0.18, peak: 0.16, type: 'bandpass', f0: 400, f1: 1800, q: 1.5 });
    tone({ t, type: 'sawtooth', f0: jitter(95), f1: 70, sweep: 0.17, dur: 0.17, peak: 0.07, filter: 600 });
    const hit = t + 0.17;
    noise({ t: hit, dur: 0.32 * big, peak: 0.22, type: 'lowpass', f0: 2400, f1: 250, q: 0.7 });
    tone({ t: hit, type: 'sine', f0: 120, f1: 45, sweep: 0.2, dur: 0.22 * big, peak: 0.28 });
    noise({ t: hit + 0.05, dur: 0.25, peak: 0.04, type: 'highpass', f0: 3500 });   // crackle tail
    return 0.17;
  },
  // Lightning: a buzzing zap made of random crackles, more with every fork, and a sharp snap.
  electric(t, tier) {
    const o = tone({ t, type: 'square', f0: jitter(110, 100), f1: 90, sweep: 0.18, dur: 0.18, peak: 0.07, filter: 2500, q: 6 });
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.type = 'square'; lfo.frequency.value = rnd(45, 70); lg.gain.value = 60;
    lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + 0.25);
    const crackles = 4 + tier;
    for (let i = 0; i < crackles; i++) noise({ t: t + rnd(0, 0.18), dur: rnd(0.008, 0.02), peak: rnd(0.1, 0.2), type: 'highpass', f0: rnd(2500, 6000) });
    noise({ t: t + 0.03, dur: 0.05, peak: 0.22, type: 'highpass', f0: 1800 });
    tone({ t: t + 0.03, type: 'sawtooth', f0: jitter(2400, 150), f1: 600, sweep: 0.05, dur: 0.06, peak: 0.05, filter: 7000 });
    return 0.03;
  },
  // Acid: a wet "thwup" per glob, then a splat, bubbles and a sizzle.
  corrosive(t, tier) {
    const globs = tier >= 4 ? 3 : tier >= 2 ? 2 : 1;
    for (let g = 0; g < globs; g++) {
      const s = t + g * 0.06, hit = s + 0.26;
      tone({ t: s, type: 'sine', f0: jitter(260), f1: 720, sweep: 0.07, dur: 0.08, peak: g ? 0.1 : 0.16 });
      noise({ t: hit, dur: 0.1, peak: g ? 0.1 : 0.18, type: 'bandpass', f0: 900, f1: 300, q: 1.2 });
      tone({ t: hit, type: 'sine', f0: jitter(180), f1: 90, sweep: 0.06, dur: 0.07, peak: 0.12 });
    }
    const hit = t + 0.26;
    for (let i = 0; i < 3 + Math.ceil(tier / 2); i++) {
      const f = rnd(500, 1100);
      tone({ t: hit + 0.06 + i * rnd(0.035, 0.06), type: 'sine', f0: f, f1: f * 1.6, sweep: 0.03, dur: 0.035, peak: 0.04 });
    }
    noise({ t: hit + 0.04, dur: 0.35, peak: 0.05, type: 'highpass', f0: 5000, a: 0.04 });
    return 0.26;
  },
  // Signal: pulsing sonar blips, one per wave, then a stuttering digital glitch on the target.
  signal(t, tier) {
    const waves = 2 + Math.floor(tier / 2);
    for (let i = 0; i < waves; i++) {
      const f = jitter(880 * Math.pow(1.12, i), 30);
      tone({ t: t + i * 0.045, type: 'sine', f0: f, f1: f * 1.5, sweep: 0.12, dur: 0.12, peak: 0.08, send: 0.25 });
    }
    const hit = t + 0.2;
    for (let i = 0; i < 4 + Math.floor(tier / 2); i++) {
      const f = [220, 1760, 440, 3520, 880, 1320][Math.floor(Math.random() * 6)];
      tone({ t: hit + i * 0.03, type: 'square', f0: f, dur: 0.025, a: 0.001, peak: 0.035, filter: 5000 });
    }
    noise({ t: hit, dur: 0.12, peak: 0.06, type: 'bandpass', f0: 3000, q: 8 });
    return 0.2;
  },
};
function sfxHit({ type, tag }) {
  const crit = tag === 'crit', arm = state.equipped.arm, tier = arm ? arm.r : 0;
  sfx(crit ? 'crit' : 'hit', crit ? 0.08 : 0.06, t => {
    if (tier >= 3) tone({ t, type: 'sine', f0: 600, f1: 1800 + tier * 200, sweep: 0.08, dur: 0.09, peak: 0.03, send: 0.2 });
    const hit = t + (SHOT_SFX[type] || SHOT_SFX.kinetic)(t, tier);
    if (tier >= 4) tone({ t: hit, type: 'sine', f0: 75, f1: 32, sweep: 0.25, dur: 0.28, peak: 0.3 });
    if (tier >= 5) [0, 7, 12].forEach((n, i) => tone({ t: hit + i * 0.03, type: 'triangle', f0: mtof(84 + n), dur: 0.2, peak: 0.025, send: 0.35 }));
    if (crit) {
      tone({ t: hit, type: 'square', f0: 1760, f1: 2640, sweep: 0.05, dur: 0.12, peak: 0.08, filter: 6000, send: 0.3 });
      tone({ t: hit, type: 'sine', f0: 120, f1: 40, sweep: 0.15, dur: 0.18, peak: 0.4 });
    } else if (tag === 'weak') {
      tone({ t: hit + 0.01, type: 'triangle', f0: 1320, dur: 0.06, peak: 0.06 });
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
  // The victory jingle is for the first kill only (mastery has already counted this one).
  if (e.boss && state.mastery[zoneOf(e.lvl)] === 1) {
    [0, 4, 7, 12].forEach((n, i) => tone({ t: t + 0.25 + i * 0.09, type: 'square', f0: mtof(72 + n), dur: 0.25, peak: 0.07, filter: 3500, send: 0.4 }));
  }
});
const sfxSpawn = e => {
  // The boss siren only warns about a boss we haven't beaten yet; a beaten one gets the normal blip.
  if (!e.boss || state.mastery[zoneOf(e.lvl)]) return sfx('spawn', 0.2, t => tone({ t, type: 'triangle', f0: 330, f1: 520, sweep: 0.08, dur: 0.08, peak: 0.05 }));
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
// Scrap rollers: a rattling rumble when one rolls in, a crunch + coin chime when smashed, a clonk on a miss.
const sfxRollerSpawn = golden => sfx('rollerSpawn', 1, t => {
  noise({ t, dur: 0.7, peak: 0.1, type: 'lowpass', f0: 400, f1: 900, a: 0.25 });
  for (let i = 0; i < 4; i++) tone({ t: t + 0.1 + i * 0.11, type: 'square', f0: jitter(220, 120), dur: 0.03, peak: 0.04, filter: 1800 });
  if (golden) [12, 16, 19, 24].forEach((n, i) => tone({ t: t + 0.2 + i * 0.07, type: 'sine', f0: mtof(84 + n - 12), dur: 0.3, peak: 0.07, send: 0.5 }));
});
// In a Roll Rush the chime climbs a semitone per smash in a row (`combo`), capped at an octave.
const sfxRollerSmash = ({ golden, combo = 0 }) => sfx('rollerSmash', 0.06, t => {
  noise({ t, dur: 0.25, peak: 0.3, type: 'lowpass', f0: 5000, f1: 300 });
  tone({ t, type: 'square', f0: 260, f1: 70, sweep: 0.15, dur: 0.16, peak: 0.1, filter: 1500 });
  const notes = golden ? [0, 4, 7, 12, 16, 19] : [0, 7, 12], up = Math.min(12, Math.max(0, combo - 1));
  notes.forEach((n, i) => tone({ t: t + 0.05 + i * 0.05, type: 'square', f0: mtof(79 + n + up), dur: 0.08, peak: 0.05, filter: 5000, send: golden ? 0.4 : 0.15 }));
});
// Roll Rush's Big One takes a few taps: a dull clank per crack.
const sfxRollerHit = () => sfx('rollerHit', 0.05, t => {
  noise({ t, dur: 0.12, peak: 0.22, type: 'lowpass', f0: 2200, f1: 400 });
  tone({ t, type: 'square', f0: 180, f1: 90, sweep: 0.1, dur: 0.12, peak: 0.1, filter: 1200 });
});
// Random events: a radio ping when one is announced, a rumble swell when it starts, a jingle at the end.
const sfxEventWarn = () => sfx('eventWarn', 1, t => {
  [0, 0.16].forEach(d => tone({ t: t + d, type: 'sine', f0: 1320, dur: 0.1, peak: 0.07, send: 0.4 }));
  noise({ t, dur: 0.35, peak: 0.03, type: 'bandpass', f0: 2500, f1: 2500 });
});
const sfxEventStart = () => sfx('eventStart', 1, t => {
  noise({ t, dur: 1.4, peak: 0.16, type: 'lowpass', f0: 200, f1: 1100, a: 0.9 });
  tone({ t, type: 'sawtooth', f0: 55, f1: 110, sweep: 1.2, dur: 1.3, peak: 0.07, filter: 700 });
  [0, 7, 12].forEach((n, i) => tone({ t: t + 1 + i * 0.07, type: 'square', f0: mtof(72 + n), dur: 0.1, peak: 0.05, filter: 4000 }));
});
const sfxEventEnd = (ev, { good }) => sfx('eventEnd', 1, t => {
  (good ? [0, 4, 7, 12] : [0, 3, 7]).forEach((n, i) => tone({ t: t + i * 0.09, type: 'square', f0: mtof(74 + n), dur: 0.14, peak: 0.05, filter: 4000, send: 0.3 }));
});
const sfxRollerMiss = () => sfx('rollerMiss', 0.5, t => {
  tone({ t, type: 'triangle', f0: 520, f1: 380, sweep: 0.2, dur: 0.25, peak: 0.08 });
  tone({ t, type: 'square', f0: 1230, dur: 0.12, peak: 0.03, filter: 3000 });
});

// Scrappy's voice (feelings.js): a few robot blips per line. Rising = happy, falling = sad.
const VOICE = {
  up: [0, 4, 9], down: [7, 3, -2], flat: [2, 2], wow: [0, 7, 12, 16], fanfare: [0, 4, 7, 12, 7, 12],
  wobble: [5, 0, 5, 0], alarm: [7, 0, 7, 0], boot: [-5, 0, 7],
};
const sfxVoice = ({ voice }) => VOICE[voice] && sfx('voice', 0.3, t => {
  const notes = VOICE[voice], gap = voice === 'fanfare' ? 0.09 : 0.075;
  notes.forEach((n, i) => {
    const f = jitter(mtof(76 + n), 25);
    tone({ t: t + i * gap, type: 'square', f0: f, f1: f * (voice === 'down' ? 0.94 : 1.05), sweep: 0.05, dur: 0.055, peak: 0.05, filter: 2600, q: 3 });
  });
});

on('feel', sfxVoice);
on('hit', sfxHit);
on('rollerSpawn', sfxRollerSpawn);
on('rollerSmash', sfxRollerSmash);
on('rollerMiss', sfxRollerMiss);
on('rollerHit', sfxRollerHit);
on('eventWarn', sfxEventWarn);
on('eventStart', sfxEventStart);
on('eventEnd', sfxEventEnd);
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
// Every zone has its own song: key, tempo, groove, instruments and melody all differ, so each map
// sounds like a different place. Every boss has its own theme too (BOSS_SONGS), played on its stage.
//
// Pattern strings are one bar of 16 sixteenth-notes ('.' = rest).
//   bass:  x root · o octave up · f fifth (pitched two octaves down unless `oct` says otherwise)
//   lead:  digit = scale degree above the current chord (array = one string per bar)
//   kick:  x hard · o soft     snare: x snare · c clap · r rim · t tom
//   hat:   x closed · o open · s shaker · b sleigh bells
//   stab:  x = short chord hit (`degs` = chord degrees, default a triad)
const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygdom: [0, 1, 4, 5, 7, 8, 10],
  minpent: [0, 3, 5, 7, 10],   // five notes: stacked "chords" come out open and earthy
};
const SONGS = {
  // Suburb Ruins — warm, swung lo-fi with a nostalgic music-box melody.
  suburb: {
    root: 57, mode: 'mixolydian', bpm: 82, swing: 0.18, prog: [0, 6, 3, 0],
    pad: { wave: 'triangle', level: 0.06, cut: [700, 1500] },
    bass: { wave: 'triangle', pat: 'x.....x...x.....', level: 0.22, dur: 3 },
    lead: { wave: 'triangle', level: 0.06, cut: 2200, send: 0.3,
      bars: ['4.2.0...2.4.7...', '4.2.0.....2.....', '0.2.4.5.4.2.0...', '2...4...2.0.....'] },
    drums: { kick: 'x......x..x.....', snare: '....r.......r...', hat: '..s...s...s...s.' },
  },
  // Flooded Metro — cavernous dub: sub bass, echoing off-beat skanks and water drips.
  metro: {
    root: 50, mode: 'dorian', bpm: 72, swing: 0, prog: [0, 3, 0, 4],
    pad: { wave: 'sine', level: 0.05, cut: [350, 800] },
    bass: { wave: 'triangle', pat: 'x.......x..x....', level: 0.32, dur: 4, cut: 320, oct: -1 },
    stab: { wave: 'square', pat: '....x.......x...', level: 0.03, cut: 1100, send: 0.55 },
    drums: { kick: 'x.........x.....', snare: '........r.......', hat: '..............o.' },
    extra: drips,
  },
  // Dead Mall — slowed-down muzak: electric-piano chords, walking bass, soft claps.
  mall: {
    root: 53, mode: 'lydian', bpm: 70, swing: 0.1, prog: [0, 1, 5, 4],
    pad: { wave: 'triangle', level: 0.045, cut: [900, 1800] },
    stab: { wave: 'sine', pat: 'x.......x.x.....', level: 0.045, cut: 0, send: 0.2, layer: true, dur: 4 },
    bass: { wave: 'triangle', pat: 'x...f...o...f...', level: 0.2, dur: 3 },
    lead: { wave: 'sine', level: 0.05, cut: 0, send: 0.45, layer: true, dur: 6,
      bars: ['7...6...4.......', '4...2...1.......', '0...2...4...6...', '4.......2.......'] },
    drums: { kick: 'x.......x.......', snare: '....c.......c...', hat: 's.s.s.s.s.s.s.s.' },
  },
  // Server Farm — clinical techno: four-on-the-floor, off-beat acid bass, 16th-note bleeps.
  server: {
    root: 52, mode: 'aeolian', bpm: 120, swing: 0, prog: [0, 5, 2, 6],
    pad: { wave: 'square', level: 0.022, cut: [500, 1100] },
    bass: { wave: 'sawtooth', pat: '..x...x...x...x.', level: 0.14, dur: 0.8, cut: 700, q: 5 },
    lead: { wave: 'square', level: 0.022, cut: 2600, send: 0.25, dur: 0.8,
      bars: ['0747024707470249', '0747024707470247'] },
    drums: { kick: 'x...x...x...x...', snare: '....c.......c...', hat: 'x.o.x.o.x.o.x.o.' },
    extra: bleeps,
  },
  // Reactor Zone — industrial dread: grinding bass ostinato, metal clanks, a rising siren.
  reactor: {
    root: 49, mode: 'phrygian', bpm: 96, swing: 0, prog: [0, 1, 0, 6],
    pad: { wave: 'sawtooth', level: 0.05, cut: [300, 900] },
    bass: { wave: 'sawtooth', pat: 'x.x.o...x.x.o.x.', level: 0.15, dur: 0.7, cut: 520, q: 8, oct: -1 },
    drums: { kick: 'x..x..x...x..x..', snare: '....x.......x..x', hat: '' },
    extra: clanks,
  },

  // ---- Chapter 2: The Signal ----
  // Highway Graveyard — dusty road-trip twang: train-beat bass, a slide-guitar lead, cars whooshing past.
  highway: {
    root: 50, mode: 'mixolydian', bpm: 106, swing: 0.08, prog: [0, 4, 6, 3],
    pad: { wave: 'triangle', level: 0.045, cut: [600, 1400] },
    bass: { wave: 'triangle', pat: 'x..x..x.x..x..f.', level: 0.22, dur: 1.2 },
    lead: { wave: 'sawtooth', level: 0.035, cut: 1800, send: 0.35, dur: 2,
      bars: ['0...2.4.5.4.2...', '4.....2.0.......', '0...2.4.7.6.4...', '2.....0.........'] },
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    extra: traffic,
  },
  // Frozen Data Vault — still and glassy: slow sine bells in a long echo, ice crackle, almost no drums.
  vault: {
    root: 54, mode: 'lydian', bpm: 66, swing: 0, prog: [0, 1, 0, 4],
    pad: { wave: 'sine', level: 0.055, cut: [600, 1400] },
    bass: { wave: 'triangle', pat: 'x...............', level: 0.22, dur: 10 },
    lead: { wave: 'sine', level: 0.05, cut: 0, send: 0.6, layer: true, dur: 4,
      bars: ['4.....6.....7...', '2...............', '4.....6.....9...', '7.......6.......'] },
    drums: { kick: 'x...............', snare: '', hat: '......s.......s.' },
    extra: frost,
  },
  // Overgrown Citadel — earthy pentatonic: wooden marimba, a breathy flute, hand percussion, birdsong.
  citadel: {
    root: 55, mode: 'minpent', bpm: 92, swing: 0.14, prog: [0, 3, 2, 0],
    pad: { wave: 'triangle', level: 0.045, cut: [500, 1200] },
    bass: { wave: 'triangle', pat: 'x.....x...x.....', level: 0.22, dur: 2.5 },
    stab: { wave: 'triangle', pat: 'x..x..x...x..x..', degs: [0, 2], level: 0.035, cut: 0, layer: true, dur: 0.4 },
    lead: { wave: 'sine', level: 0.05, cut: 0, send: 0.4, dur: 2,
      bars: ['2.3.4...3.2.....', '4.3.2.0.........', '2.3.4.5.6...5...', '4.3.2...0.......'] },
    drums: { kick: 'x.....x...x.....', snare: '....r..r....r...', hat: 's.ss.s.ss.s.ss.s' },
    extra: birdsong,
  },
  // Storm Array — driving and tense: pulsing 8th-note bass, echoing stabs, rain, static and thunder.
  storm: {
    root: 50, mode: 'aeolian', bpm: 112, swing: 0, prog: [0, 3, 5, 4],
    pad: { wave: 'sawtooth', level: 0.035, cut: [400, 1200] },
    bass: { wave: 'sawtooth', pat: 'x.x.x.x.x.x.x.x.', level: 0.11, dur: 0.6, cut: 600, q: 4, oct: -1 },
    stab: { wave: 'square', pat: '......x.......x.', level: 0.025, cut: 1500, send: 0.5 },
    lead: { wave: 'sawtooth', level: 0.03, cut: 2000, send: 0.4, dur: 4,
      bars: ['4.......3.......', '2.......1.......', '4.......5.......', '7.......6.......'] },
    drums: { kick: 'x..x....x..x....', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx' },
    extra: thunder,
  },
  // Orbital Elevator — weightless ascent: arpeggios that climb bar by bar, starlight, and a lift chime.
  elevator: {
    root: 57, mode: 'dorian', bpm: 78, swing: 0, prog: [0, 2, 3, 5],
    pad: { wave: 'triangle', level: 0.05, cut: [800, 2000] },
    bass: { wave: 'triangle', pat: 'x.......x.......', level: 0.22, dur: 6 },
    lead: { wave: 'square', level: 0.02, cut: 2400, send: 0.45, dur: 0.8,
      bars: ['0246024602460246', '0247024702470247', '1357135713571357', '2468246824682468'] },
    drums: { kick: 'x.......x.......', snare: '....r.......r..r', hat: '..x...x...x...x.' },
    extra: ascent,
  },
};

// One theme per boss, keyed by its zone's art kind. Plays for the whole boss stage (including the
// approach and farming respawns), so it doesn't flicker back to the zone song between kills.
const BOSS_SONGS = {
  // Lawnmower Warlord: chugging engine rock with palm-muted 8ths, power chords and a revving two-stroke.
  suburb: {
    root: 52, mode: 'aeolian', bpm: 140, swing: 0, prog: [0, 0, 5, 6],
    pad: { wave: 'sawtooth', level: 0.025, cut: [500, 1200] },
    bass: { wave: 'sawtooth', pat: 'x.x.x.x.x.x.o.f.', level: 0.14, dur: 0.7, cut: 900, q: 3 },
    stab: { wave: 'sawtooth', pat: 'x.....x.....x...', degs: [0, 4, 7], level: 0.03, cut: 1600, dur: 1.5 },
    lead: { wave: 'square', level: 0.04, cut: 3000, send: 0.25,
      bars: ['0.0.2.3.4...3.2.', '4.4.5.4.2...0...', '0.0.2.3.4...7...', '6.5.4.2.4.......'] },
    drums: { kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    extra: engine,
  },
  // Tunnel Leviathan: slow, crushing half-time with sub bass, deep toms, whale song and sonar pings.
  metro: {
    root: 50, mode: 'aeolian', bpm: 92, swing: 0, prog: [0, 5, 3, 4],
    pad: { wave: 'sawtooth', level: 0.04, cut: [250, 700] },
    bass: { wave: 'triangle', pat: 'x.....x.x.......', level: 0.34, dur: 6, cut: 300, oct: -1 },
    drums: { kick: 'x.........x.x...', snare: '........x.....tt', hat: '..o.......o.....' },
    extra: leviathan,
  },
  // Santa-Tron 9000: a festive jingle gone wrong, with sleigh bells, oom-pah and a minor-key music box.
  mall: {
    root: 53, mode: 'harmonic', bpm: 150, swing: 0, prog: [0, 5, 3, 4],
    pad: { wave: 'square', level: 0.018, cut: [800, 1600] },
    bass: { wave: 'square', pat: 'x...f...x...f...', level: 0.12, dur: 1.2, cut: 900 },
    stab: { wave: 'triangle', pat: '..x...x...x...x.', level: 0.03, cut: 0, dur: 0.5 },
    lead: { wave: 'sine', level: 0.065, cut: 0, send: 0.35, layer: true, dur: 2,
      bars: ['7.6.4.3.4...2...', '4.3.2.1.0.......', '7.6.4.3.4...7...', '8.7.6.4.7.......'] },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'b.b.b.b.b.b.b.b.' },
    extra: hoho,
  },
  // Root Process: fast glitch techno with squelching acid 16ths, racing arpeggios and stutters.
  server: {
    root: 52, mode: 'aeolian', bpm: 138, swing: 0, prog: [0, 0, 5, 3],
    pad: { wave: 'square', level: 0.02, cut: [400, 1000] },
    bass: { wave: 'sawtooth', pat: 'x.xox.xoxx.ox.xo', level: 0.11, dur: 0.5, cut: 950, q: 9 },
    lead: { wave: 'square', level: 0.02, cut: 3500, send: 0.3, dur: 0.5,
      bars: ['0247024702470247', '0257025702570257', '7420742074207420', '4207420742074209'] },
    drums: { kick: 'x...x...x...x..x', snare: '....c.......c.c.', hat: 'xxoxxxoxxxoxxxox' },
    extra: glitch,
  },
  // The Meltdown: a frantic final alarm with double-time drums, a two-tone klaxon and Geiger crackle.
  reactor: {
    root: 49, mode: 'phrygdom', bpm: 168, swing: 0, prog: [0, 1, 0, 6],
    pad: { wave: 'sawtooth', level: 0.045, cut: [400, 1200] },
    bass: { wave: 'sawtooth', pat: 'x.xxx.xxx.xxx.xo', level: 0.13, dur: 0.5, cut: 600, q: 6, oct: -1 },
    stab: { wave: 'sawtooth', pat: 'x..x..x.........', degs: [0, 4], level: 0.03, cut: 1800, dur: 1 },
    lead: { wave: 'square', level: 0.035, cut: 2800, send: 0.3,
      bars: ['0.1.0.4.3.1.0...', '0.1.2.3.4.3.2.1.', '0.1.0.4.5.4.3...', '7.6.5.4.3.2.1...'] },
    drums: { kick: 'x.x...x.x.x...x.', snare: '....x..x....x...', hat: 'x.x.x.x.x.x.x.x.' },
    extra: meltdown,
  },

  // ---- Chapter 2: The Signal ----
  // Jackknife: a runaway-truck chase in fast trucker rock, with power chords, air-horn blasts and a jake brake.
  highway: {
    root: 52, mode: 'mixolydian', bpm: 156, swing: 0, prog: [0, 0, 6, 3],
    pad: { wave: 'sawtooth', level: 0.025, cut: [500, 1200] },
    bass: { wave: 'sawtooth', pat: 'x.x.o.x.x.x.o.x.', level: 0.14, dur: 0.6, cut: 800, q: 3 },
    stab: { wave: 'sawtooth', pat: '..x..x....x..x..', degs: [0, 4], level: 0.03, cut: 1700, dur: 1 },
    lead: { wave: 'square', level: 0.04, cut: 2800, send: 0.25,
      bars: ['0.2.4.4.5.4.2...', '0.2.4.4.7...6...', '7.7.6.4.5.4.2...', '4.2.0.2.0.......'] },
    drums: { kick: 'x...x.x.x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    extra: airhorn,
  },
  // The Archivist: a cold baroque toccata on harpsichord-like squares, with tapes rewinding at phrase ends.
  vault: {
    root: 54, mode: 'harmonic', bpm: 132, swing: 0, prog: [0, 3, 4, 0],
    pad: { wave: 'square', level: 0.018, cut: [600, 1400] },
    bass: { wave: 'square', pat: 'x...o...x...o...', level: 0.1, dur: 1, cut: 800 },
    lead: { wave: 'square', level: 0.03, cut: 4000, send: 0.2, layer: true, dur: 0.5,
      bars: ['0.2.4.7.4.2.0.2.', '4.3.4.6.4.3.2.1.', '0.2.4.7.9.7.4.2.', '7.6.4.3.2.1.0...'] },
    drums: { kick: 'x.......x.......', snare: '....c.......c...', hat: 'x.x.x.x.x.x.x.x.' },
    extra: rewind,
  },
  // Mother Thorn: a tribal ritual with pounding toms, a low chant, creaking vines and spore bursts.
  citadel: {
    root: 50, mode: 'phrygian', bpm: 118, swing: 0, prog: [0, 1, 0, 5],
    pad: { wave: 'sawtooth', level: 0.04, cut: [300, 900] },
    bass: { wave: 'triangle', pat: 'x..x..x...x..x..', level: 0.3, dur: 1.5, cut: 400, oct: -1 },
    lead: { wave: 'sawtooth', level: 0.035, cut: 1400, send: 0.4, dur: 2,
      bars: ['0...1...0...4...', '3...1...0.......', '0...1...3...4...', '5...4...1...0...'] },
    drums: { kick: 'x.....x.x.....x.', snare: '..t.....t...t.tt', hat: 's.s.s.s.s.s.s.s.' },
    extra: spores,
  },
  // The Broadcaster: a jamming signal in harmonic minor, with Morse code bursts and a radio dial sweeping.
  storm: {
    root: 51, mode: 'harmonic', bpm: 144, swing: 0, prog: [0, 6, 5, 4],
    pad: { wave: 'square', level: 0.02, cut: [500, 1300] },
    bass: { wave: 'sawtooth', pat: 'x.x.x.xxx.x.x.xx', level: 0.12, dur: 0.5, cut: 750, q: 7, oct: -1 },
    stab: { wave: 'square', pat: 'x..x..x.....x...', level: 0.025, cut: 2200, send: 0.3, dur: 0.8 },
    lead: { wave: 'sawtooth', level: 0.035, cut: 3200, send: 0.3,
      bars: ['0.0.4.0.3.0.2.1.', '0.0.4.0.5.4.3...', '7.0.6.0.5.0.4.3.', '2.3.4.5.6.7.8...'] },
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.o.x.x.x.o.x.' },
    extra: broadcast,
  },
  // Skyhook Sentinel (Chapter 2 finale): an epic launch, with big chords, a countdown and a lift-off roar.
  elevator: {
    root: 52, mode: 'aeolian', bpm: 160, swing: 0, prog: [0, 5, 6, 0],
    pad: { wave: 'sawtooth', level: 0.04, cut: [500, 1600] },
    bass: { wave: 'sawtooth', pat: 'xxx.xxx.xxx.x.x.', level: 0.12, dur: 0.5, cut: 700, q: 5, oct: -1 },
    stab: { wave: 'sawtooth', pat: 'x.......x...x...', degs: [0, 2, 4, 7], level: 0.022, cut: 2400, send: 0.3, dur: 2 },
    lead: { wave: 'square', level: 0.04, cut: 3000, send: 0.35, dur: 1.6,
      bars: ['0...4...7...6.4.', '5...4...2...4...', '0...4...7...9...', '8.7.6.5.4.......'] },
    drums: { kick: 'x...x...x...x.x.', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.' },
    extra: countdown,
  },
};

let nextStep = 0, step = 0, schedTimer = null, songKey = null;
const zoneKind = () => ZONES[zoneOf(state.lvl)].art.kind;
const bossStage = () => stageOf(state.lvl) === 10;
function song() {
  const k = zoneKind();
  return (bossStage() && BOSS_SONGS[k]) || SONGS[k] || SONGS.suburb;
}

function degree(sng, deg, octave = 0) {
  const sc = MODES[sng.mode];
  const o = Math.floor(deg / sc.length);
  return sng.root + sc[((deg % sc.length) + sc.length) % sc.length] + 12 * (o + octave);
}
const at = (pat, i) => (pat && pat[i]) || '.';
// Deterministic pseudo-random per step, so a song's "random" bits repeat bar to bar.
const hash = n => { n = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

function pad(t, notes, len, p) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.setValueAtTime(p.cut[0], t); f.frequency.linearRampToValueAtTime(p.cut[1], t + len * 0.5);
  f.frequency.linearRampToValueAtTime(p.cut[0], t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(p.level, t + len * 0.25);
  g.gain.setValueAtTime(p.level, t + len * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, t + len + 0.3);
  f.connect(g).connect(musicBus);
  for (const n of notes) for (const d of [-8, 8]) {
    const o = ctx.createOscillator();
    o.type = p.wave; o.frequency.value = mtof(n); o.detune.value = d;
    o.connect(f); o.start(t); o.stop(t + len + 0.35);
  }
}
// A pitched voice for bass / lead / stabs; `layer` adds a quiet octave on top (bell / e-piano colour).
function voice(t, note, v, spb, peakMul = 1) {
  const dur = spb * (v.dur || 1.4), peak = v.level * peakMul;
  tone({ t, type: v.wave, f0: mtof(note), dur, peak, filter: v.cut || 0, q: v.q || 1, out: musicBus, send: v.send || 0 });
  if (v.layer) tone({ t, type: 'triangle', f0: mtof(note + 12), dur: dur * 0.5, peak: peak * 0.35, out: musicBus });
}

function kick(t, peak = 0.5) { tone({ t, type: 'sine', f0: 140, f1: 42, sweep: 0.12, dur: 0.22, peak, out: musicBus }); }
function hat(t, peak = 0.04, open = false) { noise({ t, dur: open ? 0.18 : 0.04, peak, type: 'highpass', f0: 8000, out: musicBus }); }
function shaker(t) { noise({ t, dur: 0.06, peak: 0.025, a: 0.02, type: 'bandpass', f0: 6000, q: 1.5, out: musicBus }); }
function snare(t) {
  noise({ t, dur: 0.14, peak: 0.12, f0: 2200, q: 0.7, out: musicBus });
  tone({ t, type: 'triangle', f0: 220, f1: 150, sweep: 0.05, dur: 0.08, peak: 0.08, out: musicBus });
}
function clap(t) { for (let k = 0; k < 3; k++) noise({ t: t + k * 0.012, dur: 0.09, peak: 0.07, f0: 1400, q: 1.2, out: musicBus }); }
function rim(t) { tone({ t, type: 'square', f0: 1700, dur: 0.025, peak: 0.05, filter: 3500, out: musicBus }); }
function tom(t, f = 110) { tone({ t, type: 'sine', f0: f, f1: f * 0.55, sweep: 0.2, dur: 0.3, peak: 0.3, out: musicBus }); }
function bells(t) {   // sleigh bells: a few jingles a hair apart
  for (let k = 0; k < 3; k++) noise({ t: t + k * 0.018, dur: 0.07, peak: 0.022, type: 'bandpass', f0: 7500 + k * 900, q: 6, out: musicBus });
}

// Zone-specific ear candy.
function drips(t, i, s, sng, chord, spb) {
  if (i % 2 || hash(s) > 0.18) return;
  const n = degree(sng, chord + [0, 2, 4, 7][Math.floor(hash(s + 7) * 4)], 2);
  tone({ t, type: 'sine', f0: mtof(n), f1: mtof(n) * 1.6, sweep: 0.05, dur: 0.12, peak: 0.05, out: musicBus, send: 0.7 });
}
function bleeps(t, i, s, sng, chord, spb) {
  if (hash(s * 3) > 0.12) return;
  tone({ t, type: 'square', f0: mtof(degree(sng, chord + 4, 3)), dur: 0.04, peak: 0.018, filter: 6000, out: musicBus, send: 0.4 });
}
function clanks(t, i, s, sng, chord, spb) {
  if (i === 6 || i === 14) {
    noise({ t, dur: 0.18, peak: 0.08, f0: 3200, q: 9, out: musicBus });
    tone({ t, type: 'square', f0: 587, dur: 0.12, peak: 0.02, filter: 2500, out: musicBus, detune: 37 });
  }
  if (i === 0 && Math.floor(s / 16) % 2 === 0) {
    const f = mtof(degree(sng, chord + 4, 1));
    tone({ t, type: 'sawtooth', f0: f, f1: f * 1.06, sweep: spb * 16, a: spb * 4, dur: spb * 12, peak: 0.022, filter: 1400, out: musicBus, send: 0.4 });
  }
}
function traffic(t, i, s, sng, chord, spb) {   // a car whooshes past every other bar; a far-off horn
  const bar = Math.floor(s / 16);
  if (i === 4 && bar % 2 === 1) noise({ t, dur: spb * 6, a: spb * 3, peak: 0.045, f0: 500, f1: 2800, q: 1.5, out: musicBus });
  if (i === 8 && bar % 4 === 3) {
    for (const f of [311, 370]) tone({ t, type: 'square', f0: f, dur: spb * 3, peak: 0.012, filter: 1200, out: musicBus, send: 0.5 });
  }
}
function frost(t, i, s, sng, chord, spb) {   // crystal chimes and ice crackle
  if (i % 4 === 2 && hash(s) < 0.35) {
    const n = degree(sng, chord + [0, 2, 4, 6][Math.floor(hash(s + 5) * 4)], 2);
    tone({ t, type: 'sine', f0: mtof(n), dur: 0.6, peak: 0.028, out: musicBus, send: 0.8 });
  }
  if (hash(s * 7 + 2) < 0.15) noise({ t: t + hash(s) * spb, dur: 0.012, peak: 0.03, type: 'highpass', f0: 6000, out: musicBus });
}
function birdsong(t, i, s, sng, chord, spb) {   // the odd bird chirps somewhere in the vines
  if (hash(s * 13) > 0.06) return;
  const f = 2600 + hash(s + 3) * 1400, n = 2 + Math.floor(hash(s + 9) * 3);
  for (let k = 0; k < n; k++) tone({ t: t + k * 0.07, type: 'sine', f0: f, f1: f * 1.5, sweep: 0.04, dur: 0.05, peak: 0.02, out: musicBus, send: 0.4 });
}
function thunder(t, i, s, sng, chord, spb) {   // steady rain, static pops, and a thunder roll every 4 bars
  const bar = Math.floor(s / 16);
  if (i === 0) noise({ t, dur: spb * 16, a: spb * 2, peak: 0.012, type: 'highpass', f0: 5000, out: musicBus });
  if (i === 6 && bar % 4 === 2) {
    noise({ t, dur: spb * 12, a: 0.02, peak: 0.12, type: 'lowpass', f0: 500, f1: 80, out: musicBus });
    tone({ t, type: 'sine', f0: 55, f1: 30, sweep: spb * 10, dur: spb * 10, peak: 0.1, out: musicBus });
  }
  if (hash(s * 3 + 1) < 0.08) noise({ t, dur: 0.02, peak: 0.03, f0: 3000, q: 2, out: musicBus });
}
function ascent(t, i, s, sng, chord, spb) {   // a slow rising swell, twinkling stars, and the lift's chime
  const bar = Math.floor(s / 16);
  if (i === 0 && bar % 4 === 0) {
    const f = mtof(degree(sng, chord, 0));
    tone({ t, type: 'sine', f0: f, f1: f * 2, sweep: spb * 32, a: spb * 8, dur: spb * 30, peak: 0.02, out: musicBus, send: 0.5 });
  }
  if (hash(s * 17) < 0.08) tone({ t, type: 'sine', f0: mtof(degree(sng, chord + Math.floor(hash(s + 1) * 5), 3)), dur: 0.25, peak: 0.022, out: musicBus, send: 0.8 });
  if (bar % 8 === 7 && (i === 12 || i === 14)) tone({ t, type: 'sine', f0: i === 12 ? 1319 : 1047, dur: 0.6, peak: 0.04, out: musicBus, send: 0.5 });
}

// Boss-theme ear candy.
function engine(t, i, s, sng, chord, spb) {   // the Warlord's engine revs up into every 4th bar
  if (Math.floor(s / 16) % 4 === 3 && i === 8) {
    for (const f of [70, 72]) tone({ t, type: 'sawtooth', f0: f, f1: f * 3.7, sweep: spb * 8, a: spb * 2, dur: spb * 7, peak: 0.05, filter: 1300, q: 4, out: musicBus });
  }
}
function leviathan(t, i, s, sng, chord, spb) {   // a groaning whale call every other bar, sonar between
  const bar = Math.floor(s / 16);
  if (i === 0 && bar % 2 === 0) {
    const f = mtof(degree(sng, chord + 4, 0));
    tone({ t, type: 'sine', f0: f, f1: f * 1.5, sweep: spb * 6, a: spb * 3, dur: spb * 10, peak: 0.06, out: musicBus, send: 0.6 });
    tone({ t: t + spb * 8, type: 'sine', f0: f * 1.5, f1: f * 0.9, sweep: spb * 6, a: spb, dur: spb * 6, peak: 0.04, out: musicBus, send: 0.6 });
  }
  if (i === 8 && bar % 2 === 1) tone({ t, type: 'sine', f0: 1568, dur: 0.5, peak: 0.05, out: musicBus, send: 0.8 });
}
function hoho(t, i, s, sng, chord, spb) {   // Santa-Tron's malfunctioning laugh closes every 4th bar
  if (Math.floor(s / 16) % 4 === 3 && (i === 10 || i === 12 || i === 14)) {
    const f = mtof(degree(sng, chord, 0)) * (i === 14 ? 0.75 : 1);
    tone({ t, type: 'square', f0: f, f1: f * 0.8, sweep: spb * 1.5, dur: spb * 1.5, peak: 0.03, filter: 1400, q: 6, out: musicBus, detune: 25 });
  }
}
function glitch(t, i, s, sng, chord, spb) {   // stutters, and a bit-crushed dive at the end of the phrase
  if (hash(s * 5 + 1) < 0.07) {
    const f = mtof(degree(sng, chord + Math.floor(hash(s) * 7), 2));
    for (let k = 0; k < 4; k++) tone({ t: t + k * spb / 4, type: 'square', f0: f, dur: spb / 6, peak: 0.02, filter: 6000, out: musicBus });
  }
  if (Math.floor(s / 16) % 4 === 3 && i === 12) {
    tone({ t, type: 'square', f0: 2400, f1: 60, sweep: spb * 4, dur: spb * 4, peak: 0.03, filter: 5000, q: 8, out: musicBus, send: 0.3 });
  }
}
function meltdown(t, i, s, sng, chord, spb) {   // two-tone klaxon + Geiger counter crackle
  if (i === 0 || i === 8) {
    const f = (i === 0 ? 880 : 659) * (Math.floor(s / 16) % 2 ? 1.06 : 1);
    tone({ t, type: 'square', f0: f, dur: spb * 7, a: 0.02, peak: 0.016, filter: 2200, q: 3, out: musicBus, send: 0.2 });
  }
  if (hash(s * 11 + 3) < 0.3) noise({ t: t + hash(s) * spb, dur: 0.008, peak: 0.06, type: 'highpass', f0: 4000, out: musicBus });
}

function airhorn(t, i, s, sng, chord, spb) {   // Jackknife leans on the horn, then hits the jake brake
  const bar = Math.floor(s / 16);
  if (bar % 4 === 3 && (i === 8 || i === 12)) {
    for (const f of [311, 392]) tone({ t, type: 'sawtooth', f0: f, dur: spb * 3, peak: 0.022, filter: 1800, out: musicBus, detune: 12 });
  }
  if (bar % 4 === 1 && i === 12) tone({ t, type: 'square', f0: 64, f1: 44, sweep: spb * 4, dur: spb * 4, peak: 0.05, filter: 420, q: 8, out: musicBus });
}
function rewind(t, i, s, sng, chord, spb) {   // a tape rewinds at the end of every phrase; filing-cabinet clacks
  if (Math.floor(s / 16) % 4 === 3 && i === 12) {
    tone({ t, type: 'square', f0: 300, f1: 3000, sweep: spb * 4, dur: spb * 4, peak: 0.02, filter: 4000, out: musicBus });
  }
  if (i === 10 && hash(s) < 0.5) noise({ t, dur: 0.05, peak: 0.05, f0: 1800, q: 4, out: musicBus });
}
function spores(t, i, s, sng, chord, spb) {   // spore bursts puff out, and vines creak underneath
  const bar = Math.floor(s / 16);
  if (bar % 2 === 1 && i === 14) noise({ t, dur: spb * 2, peak: 0.05, f0: 300, f1: 4000, q: 1.5, out: musicBus });
  if (bar % 4 === 0 && i === 8) tone({ t, type: 'sawtooth', f0: 80, f1: 60, sweep: spb * 6, dur: spb * 6, peak: 0.04, filter: 500, q: 10, out: musicBus });
}
const MORSE = ['x.x.xxx.x...xxx.', 'xxx.x.x...x.xxx.'];
function broadcast(t, i, s, sng, chord, spb) {   // Morse code on even bars, a radio dial sweeping every 4th
  const bar = Math.floor(s / 16);
  if (bar % 2 === 0 && at(MORSE[(bar / 2) % 2], i) === 'x') tone({ t, type: 'sine', f0: 1000, dur: spb * 0.9, a: 0.003, peak: 0.016, out: musicBus });
  if (bar % 4 === 3 && i === 0) {
    noise({ t, dur: spb * 8, peak: 0.035, f0: 400, f1: 5000, q: 8, out: musicBus });
    tone({ t, type: 'sine', f0: 600, f1: 2400, sweep: spb * 8, dur: spb * 8, peak: 0.01, out: musicBus });
  }
}
function countdown(t, i, s, sng, chord, spb) {   // a countdown beeps through bars 5-8, then the launch roars
  const bar = Math.floor(s / 16) % 8;
  if (bar >= 4 && (i === 0 || i === 8)) {
    const last = bar === 7 && i === 8;
    tone({ t, type: 'square', f0: last ? 1760 : 880, dur: last ? 0.3 : 0.08, peak: 0.02, filter: 4000, out: musicBus, send: 0.3 });
  }
  if (bar === 7 && i === 12) {
    noise({ t, dur: spb * 16, a: spb * 2, peak: 0.07, type: 'lowpass', f0: 200, f1: 2500, out: musicBus });
  }
}

// One 16th-note step. Bars are 16 steps; each chord lasts one bar.
function playStep(s, t, spb) {
  const sng = song();
  const barN = Math.floor(s / 16), bar = barN % sng.prog.length, i = s % 16;
  const chord = sng.prog[bar];
  const rebooting = rt.rebootT > 0;
  if (i % 2) t += spb * (sng.swing || 0);

  if (i === 0) pad(t, [degree(sng, chord), degree(sng, chord + 2), degree(sng, chord + 4)], spb * 16, sng.pad);

  const bc = at(sng.bass.pat, i);
  if (bc !== '.') voice(t, degree(sng, chord + (bc === 'f' ? 4 : 0), sng.bass.oct ?? -2) + (bc === 'o' ? 12 : 0), sng.bass, spb);

  if (rebooting) return;

  if (sng.stab && at(sng.stab.pat, i) === 'x') {
    for (const d of sng.stab.degs || [0, 2, 4]) voice(t, degree(sng, chord + d), { ...sng.stab, dur: sng.stab.dur || 0.6 }, spb);
  }
  if (sng.lead) {
    const line = sng.lead.bars[barN % sng.lead.bars.length], c = at(line, i);
    if (c !== '.') voice(t, degree(sng, chord + +c, 1), sng.lead, spb);
  }
  if (sng.extra) sng.extra(t, i, s, sng, chord, spb);

  // Drums (boss themes hit the kick a little harder).
  const d = sng.drums, hard = bossStage();
  const k = at(d.kick, i), sn = at(d.snare, i), h = at(d.hat, i);
  if (k !== '.') kick(t, k === 'o' ? 0.22 : hard ? 0.45 : 0.32);
  if (sn === 'x') snare(t);
  else if (sn === 'c') clap(t);
  else if (sn === 'r') rim(t);
  else if (sn === 't') tom(t, i === 15 ? 82 : 110);
  if (h === 'x') hat(t);
  else if (h === 'o') hat(t, 0.035, true);
  else if (h === 's') shaker(t);
  else if (h === 'b') bells(t);
}

function scheduler() {
  if (!ctx || ctx.state !== 'running') return;
  // Background tabs throttle timers to ~1 s, so look further ahead while hidden.
  const ahead = document.hidden ? 1.6 : 0.2;
  if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + 0.05;
  while (nextStep < ctx.currentTime + ahead) {
    // Restart from bar one whenever the song changes (new zone, boss stage reached or left).
    const key = (bossStage() ? 'boss:' : '') + zoneKind();
    if (key !== songKey) { songKey = key; step = 0; }
    const sng = song(), spb = 60 / sng.bpm / 4;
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
