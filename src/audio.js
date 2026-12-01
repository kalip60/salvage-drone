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

// Laser shot: a fast downward "pew" sweep plus a bright zap transient. Each damage type tints the
// pitch and timbre slightly so arms still sound distinct.
const LASER = {
  kinetic:   { f0: 1900, f1: 220, wave: 'square',   filter: 5000 },
  thermal:   { f0: 1300, f1: 140, wave: 'sawtooth', filter: 3200 },
  electric:  { f0: 2600, f1: 380, wave: 'square',   filter: 7000, buzz: true },
  corrosive: { f0: 1600, f1: 260, wave: 'sawtooth', filter: 4000 },
  signal:    { f0: 3000, f1: 600, wave: 'sine',     filter: 0, send: 0.25 },
};
function laser(type, t) {
  const L = LASER[type] || LASER.kinetic;
  const o = tone({ t, type: L.wave, f0: jitter(L.f0, 80), f1: L.f1, sweep: 0.13, a: 0.002, dur: 0.14, peak: L.wave === 'sine' ? 0.18 : 0.09,
    filter: L.filter, q: 4, send: L.send || 0 });
  tone({ t, type: 'sine', f0: jitter(L.f0 * 1.5, 80), f1: L.f1 * 1.5, sweep: 0.1, a: 0.002, dur: 0.09, peak: 0.06 });
  if (L.buzz) {
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 70; lg.gain.value = 300;
    lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + 0.2);
  }
  noise({ t, dur: 0.03, peak: 0.1, type: 'highpass', f0: 5000 });
}
function sfxHit({ type, tag }) {
  const crit = tag === 'crit';
  sfx(crit ? 'crit' : 'hit', crit ? 0.08 : 0.06, t => {
    laser(type, t);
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
// Scrap rollers: a rattling rumble when one rolls in, a crunch + coin chime when smashed, a clonk on a miss.
const sfxRollerSpawn = golden => sfx('rollerSpawn', 1, t => {
  noise({ t, dur: 0.7, peak: 0.1, type: 'lowpass', f0: 400, f1: 900, a: 0.25 });
  for (let i = 0; i < 4; i++) tone({ t: t + 0.1 + i * 0.11, type: 'square', f0: jitter(220, 120), dur: 0.03, peak: 0.04, filter: 1800 });
  if (golden) [12, 16, 19, 24].forEach((n, i) => tone({ t: t + 0.2 + i * 0.07, type: 'sine', f0: mtof(84 + n - 12), dur: 0.3, peak: 0.07, send: 0.5 }));
});
const sfxRollerSmash = ({ golden }) => sfx('rollerSmash', 0.1, t => {
  noise({ t, dur: 0.25, peak: 0.3, type: 'lowpass', f0: 5000, f1: 300 });
  tone({ t, type: 'square', f0: 260, f1: 70, sweep: 0.15, dur: 0.16, peak: 0.1, filter: 1500 });
  const notes = golden ? [0, 4, 7, 12, 16, 19] : [0, 7, 12];
  notes.forEach((n, i) => tone({ t: t + 0.05 + i * 0.05, type: 'square', f0: mtof(79 + n), dur: 0.08, peak: 0.05, filter: 5000, send: golden ? 0.4 : 0.15 }));
});
const sfxRollerMiss = () => sfx('rollerMiss', 0.5, t => {
  tone({ t, type: 'triangle', f0: 520, f1: 380, sweep: 0.2, dur: 0.25, peak: 0.08 });
  tone({ t, type: 'square', f0: 1230, dur: 0.12, peak: 0.03, filter: 3000 });
});

on('hit', sfxHit);
on('rollerSpawn', sfxRollerSpawn);
on('rollerSmash', sfxRollerSmash);
on('rollerMiss', sfxRollerMiss);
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
// sounds like a different place. Boss fights layer a driving beat and arpeggio on top of the song.
//
// Pattern strings are one bar of 16 sixteenth-notes ('.' = rest).
//   bass:  x root · o octave up · f fifth (pitched two octaves down unless `oct` says otherwise)
//   lead:  digit = scale degree above the current chord (array = one string per bar)
//   kick:  x hard · o soft     snare: x snare · c clap · r rim     hat: x closed · o open · s shaker
//   stab:  x = short chord hit
const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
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
};

let nextStep = 0, step = 0, schedTimer = null;
function song() { return SONGS[ZONES[zoneOf(state.lvl)].art.kind] || SONGS.suburb; }
const boss = () => !!(rt.enemy && rt.enemy.boss);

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

// One 16th-note step. Bars are 16 steps; each chord lasts one bar.
function playStep(s, t, spb) {
  const sng = song(), b = boss();
  const barN = Math.floor(s / 16), bar = barN % sng.prog.length, i = s % 16;
  const chord = sng.prog[bar];
  const rebooting = rt.rebootT > 0;
  if (i % 2) t += spb * (sng.swing || 0);

  if (i === 0) pad(t, [degree(sng, chord), degree(sng, chord + 2), degree(sng, chord + 4)], spb * 16, sng.pad);

  // Bass (boss fights add driving 8ths on top of the song's own line).
  const bc = at(sng.bass.pat, i);
  if (bc !== '.') voice(t, degree(sng, chord + (bc === 'f' ? 4 : 0), sng.bass.oct ?? -2) + (bc === 'o' ? 12 : 0), sng.bass, spb);
  else if (b && i % 2 === 0) voice(t, degree(sng, chord, sng.bass.oct ?? -2), { ...sng.bass, dur: 0.9 }, spb, 0.7);

  if (rebooting) return;

  if (sng.stab && at(sng.stab.pat, i) === 'x') {
    for (const d of [0, 2, 4]) voice(t, degree(sng, chord + d), { ...sng.stab, dur: sng.stab.dur || 0.6 }, spb);
  }
  if (sng.lead) {
    const line = sng.lead.bars[barN % sng.lead.bars.length], c = at(line, i);
    if (c !== '.') voice(t, degree(sng, chord + +c, 1), sng.lead, spb, b ? 1.3 : 1);
  }
  if (b) {   // boss arpeggio: urgent 16ths over the zone's chords
    const a = [0, 2, 4, 7, 4, 2, 4, 9][i % 8];
    tone({ t, type: sng.lead ? sng.lead.wave : 'square', f0: mtof(degree(sng, chord + a, 1)), dur: spb * 1.2, peak: 0.022,
      filter: 3200, out: musicBus, send: 0.3 });
  }
  if (sng.extra) sng.extra(t, i, s, sng, chord, spb);

  // Drums: the song's own groove, reinforced with four-on-the-floor + backbeat in boss fights.
  const d = sng.drums;
  const k = at(d.kick, i), sn = at(d.snare, i), h = at(d.hat, i);
  if (k !== '.' || (b && i % 4 === 0)) kick(t, k === 'o' ? 0.22 : b ? 0.45 : 0.32);
  if (sn === 'x' || (b && (i === 4 || i === 12))) snare(t);
  else if (sn === 'c') clap(t);
  else if (sn === 'r') rim(t);
  if (h === 'x') hat(t);
  else if (h === 'o') hat(t, 0.035, true);
  else if (h === 's') shaker(t);
  else if (b && i % 2 === 0) hat(t, 0.025);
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
