#!/usr/bin/env node
// Checks for the effect system (hooks + statuses) in src/sim.js. Run: npm test
// Each check builds a drone with test effects, fights a fixed enemy with the real tick(), and asserts.

import { TICK, STATUSES, DOT_TICK } from '../src/data.js';
import { state, setState, newState } from '../src/state.js';
import * as sim from '../src/sim.js';
import { on } from '../src/events.js';
import { mulberry32 } from '../src/util.js';
import { PARTS } from '../src/parts.js';

// Test parts live in the real catalog (the game only equips catalog parts) under '__test…' ids.
let testN = 0;
function testPart(slot, fx, extra = {}) {
  const id = `__test${testN++}`;
  PARTS[id] = { id, zone: 0, from: 'starter', slot, tier: 0, name: 'Test ' + slot, flavor: '', fx, ...(slot === 'arm' ? { dmg: 'kinetic' } : {}), ...extra };
  state.parts[id] = { stars: 1, copies: 0, up: 0 };
  state.equipped[slot] = id;
  return id;
}

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? '✔' : '✖'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failed++;
};
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= Math.abs(b) * tol;

const events = [];
for (const ev of ['hit', 'dot', 'status', 'statusEnd', 'hurt']) on(ev, x => events.push({ ev, ...(typeof x === 'object' ? x : { v: x }) }));

// A fresh game at `lvl` with one arm carrying `fx`, a huge HP pool, and a fixed enemy.
function setup(fx = [], { lvl = 5 } = {}) {
  setState(newState());
  sim.setRng(mulberry32(7));
  state.lvl = state.maxLvl = lvl;
  testPart('arm', fx);
  sim.resetRuntime();
  sim.spawn();
  const e = sim.rt.enemy;
  e.hp = e.maxHp = 1e12;               // never dies
  sim.rt.hp = 1e12;
  events.length = 0;
  return e;
}
const run = secs => { for (let t = 0; t < secs - 1e-9; t += TICK) sim.tick(TICK); };

// ---- Shock: +20% damage taken ----
{
  const e = setup();
  const s = sim.calcStats();
  const base = sim.hitDamage(s, e).dmg;
  sim.applyStatus(e, 'shock');
  check('Shock: hits deal +20%', near(sim.hitDamage(s, e).dmg, base * 1.2, 1e-9));
  run(STATUSES.shock.dur + 0.2);
  check('Shock: wears off after its duration', !e.st.shock);
}

// ---- Burn: damage over time ----
{
  const e = setup();
  sim.applyStatus(e, 'burn', { dps: 10 });
  run(STATUSES.burn.dur + 0.5);
  const dots = events.filter(x => x.ev === 'dot');
  const total = dots.reduce((a, x) => a + x.dmg, 0);
  check('Burn: deals dps × duration', near(total, 10 * STATUSES.burn.dur, 0.01), `${dots.length} ticks, ${total.toFixed(1)} dmg`);
  check('Burn: ticks every DOT_TICK', dots.length === Math.round(STATUSES.burn.dur / DOT_TICK));
  sim.applyStatus(e, 'burn', { dps: 5 });
  sim.applyStatus(e, 'burn', { dps: 20 });
  check('Burn: re-applying keeps the strongest burn', e.st.burn.dps === 20);
}

// ---- Stun: the enemy stops attacking; bosses shake it off twice as fast ----
{
  const e = setup();
  sim.applyStatus(e, 'stun', { dur: 3 });
  run(2.9);
  check('Stun: no enemy attacks while stunned', !events.some(x => x.ev === 'hurt'));
  run(3);
  check('Stun: attacks resume afterwards', events.some(x => x.ev === 'hurt'));
  const b = setup([], { lvl: 10 });
  sim.applyStatus(b, 'stun', { dur: 2 });
  check('Stun: halved on bosses', near(b.st.stun.t, 1, 1e-9));
}

// ---- Corrode: stacks up to 5, −6% enemy attack each ----
{
  const e = setup();
  const s = sim.calcStats();
  e.atk = 1000;                      // well above the drone's DEF so the multiplier shows
  const base = sim.takenDamage(s, e);
  for (let i = 0; i < 7; i++) sim.applyStatus(e, 'corrode');
  check('Corrode: caps at 5 stacks', e.st.corrode.stacks === 5);
  const expect = Math.max(1000 * 0.7 * 0.15, 1000 * 0.7 - s.def);
  check('Corrode: 5 stacks = −30% enemy attack', near(sim.takenDamage(s, e), expect, 1e-9), `${base.toFixed(1)} → ${sim.takenDamage(s, e).toFixed(1)}`);
}

// ---- Effects trigger from the right hooks ----
{
  setup([{ id: 'shockOnHit', v: 100 }]);
  run(2);
  check('onHit: shockOnHit 100% shocks on the first attack', !!sim.rt.enemy.st.shock);

  setup([{ id: 'burnOnHit', v: 100 }]);
  run(3);
  check('onHit: burnOnHit 100% burns, scaled from the hit', events.some(x => x.ev === 'dot'));

  const e = setup([{ id: 'stunOnCrit', v: 1 }]);
  testPart('sensor', [{ id: 'critAdd', v: 100 }]);
  run(6);              // crit is capped at 75%, so allow a few attacks
  check('onCrit: stunOnCrit stuns on a crit', events.some(x => x.ev === 'status' && x.id === 'stun'));

  setup([{ id: 'corrodeOnHurt', v: 100 }]);
  run(4);
  check('onHurt: corrodeOnHurt corrodes the attacker', !!sim.rt.enemy.st.corrode);

  setup([{ id: 'discharge', v: 150 }]);
  run(10.05);
  const pulses = events.filter(x => x.ev === 'hit' && x.tag === 'pulse');
  check('pulse: discharge fires every 5s', pulses.length === 2, `${pulses.length} pulses in 10s`);

  setup([{ id: 'chain', v: 100 }]);
  run(3);
  const hits = events.filter(x => x.ev === 'hit');
  check('chain: every attack strikes twice', hits.filter(x => x.tag === 'chain').length === hits.filter(x => x.tag !== 'chain').length);
}

// ---- Same effect on two parts adds up ----
{
  setup([{ id: 'atkPct', v: 20 }]);
  const one = sim.calcStats().atk;
  testPart('core', [{ id: 'atkPct', v: 25 }]);
  const s = sim.calcStats();
  check('Stacking: values add (+20% and +25% = +45%)', near(s.atk / (one / 1.2), 1.45, 1e-9) && s.fx.length === 1);
}

// ---- Estimates: status effects make fightEstimate faster, never slower ----
{
  setup();
  const lvl = 15;
  const base = sim.fightEstimate(lvl, sim.calcStats()).ttk;
  for (const id of ['shockOnHit', 'burnOnHit', 'discharge']) {
    testPart('arm', [{ id, v: id === 'discharge' ? 150 : 25 }]);
    const t = sim.fightEstimate(lvl, sim.calcStats()).ttk;
    check(`Estimate: ${id} shortens the expected fight`, t < base, `${base.toFixed(1)}s → ${t.toFixed(1)}s`);
  }
}

// ---- Phase 3 effects ----
{
  const e = setup([{ id: 'thirdCrit', v: 1 }]);
  run(1.4 * 3 + 0.05);
  check('thirdCrit: the 3rd attack crits', events.filter(x => x.ev === 'hit')[2]?.tag === 'crit');

  const w = setup([{ id: 'allWeak', v: 1 }]);
  w.weak = 'thermal'; w.resist = 'kinetic';           // the test arm is kinetic
  check('allWeak: a resisted type still hits as a weakness', sim.hitDamage(sim.calcStats(), w).tag === 'weak');

  const b = setup([{ id: 'firstBlock', v: 1 }]);
  let blocks = 0; on('block', () => blocks++);
  run(6);
  check('firstBlock: exactly one hit blocked per fight', blocks === 1 && events.some(x => x.ev === 'hurt'), `${blocks} blocked`);

  const l = setup([{ id: 'lastStand', v: 1 }]);
  l.atk = 1e15;
  sim.rt.hp = 10;
  let stood = 0; on('lastStand', () => stood++);
  run(2.1);
  check('lastStand: survives one killing blow at 1 HP', stood === 1);
  run(2.1);
  check('lastStand: only once per fight', state.deaths === 1);

  const t = setup([{ id: 'thorns', v: 50 }]);
  run(2.1);
  const hurt = events.find(x => x.ev === 'hurt'), th = events.find(x => x.ev === 'hit' && x.tag === 'thorns');
  check('thorns: returns 50% of the hit', !!hurt && !!th && near(th.dmg, hurt.v * 0.5, 1e-9));

  const d = setup([{ id: 'statusDur', v: 100 }, { id: 'shockOnHit', v: 100 }]);
  run(1.45);
  check('statusDur: +100% doubles status length', near(d.st.shock.max, STATUSES.shock.dur * 2, 1e-9));

  const r = setup([{ id: 'repairPulse', v: 10 }]);
  const s = sim.calcStats();
  sim.rt.hp = s.hp * 0.5;
  r.atk = 0;
  run(5.05);
  check('repairPulse: repairs 10% Max HP every 5s', near(sim.rt.hp, Math.min(s.hp, s.hp * 0.6 + 4.9 * s.regen), 0.02));

  const ramp = setup([{ id: 'rampAtk', v: 2 }]);
  const s0 = sim.calcStats(), h0 = sim.hitDamage(s0, ramp).dmg;
  ramp.age = 5;
  check('rampAtk: +2%/s → +10% after 5s', near(sim.hitDamage(s0, ramp).dmg, h0 * 1.1, 1e-9));
}

// ---- Catalog ----
{
  const { PARTS, TIERS, AFFIXES, ELITE_AFFIXES, affixPool } = await import('../src/parts.js');
  const { ZONES, EFFECTS } = await import('../src/data.js');
  const parts = Object.values(PARTS).filter(p => !p.id.startsWith('__test') && p.from !== 'starter');
  const byTier = TIERS.map((_, i) => parts.filter(p => p.tier === i).length);
  check('Catalog: ~40 parts', parts.length >= 38 && parts.length <= 48, `${parts.length} parts, by tier ${byTier.join('/')}`);
  check('Catalog: one Precursor per boss', ZONES.every((_, z) => parts.filter(p => p.zone === z && p.tier === 3 && p.from === 'boss').length === 1) && byTier[3] === ZONES.length);
  check('Catalog: Prototype and Precursor only from bosses', parts.every(p => p.tier < 2 || p.from === 'boss'));
  check('Catalog: every enemy drops 1–2 parts', ZONES.every((z, i) => z.enemies.every(en => { const n = parts.filter(p => p.zone === i && p.from === en.name).length; return n >= 1 && n <= 2; })));
  check('Catalog: every arm has a damage type', parts.every(p => p.slot !== 'arm' || p.dmg));
  // Gates: each boss's weakness must be on a non-Precursor arm that drops before you reach it.
  const gateOk = ZONES.map((z, i) => parts.some(p => p.slot === 'arm' && p.dmg === z.boss.weak && p.tier < 3 &&
    (p.zone < i || (p.zone === i && p.from !== 'boss'))));
  check('Catalog: every boss weakness has an earlier, non-Precursor arm', gateOk.every(Boolean), gateOk.map((ok, i) => `${ZONES[i].boss.name} ${ok ? '✔' : '✖'}`).join(', '));
  check('Affixes: every pool entry exists', ZONES.every((_, z) => Object.keys(affixPool(z)).every(k => AFFIXES[k])));
  check('Affixes: all effects exist', [...Object.values(AFFIXES), ...Object.values(ELITE_AFFIXES)].every(a => EFFECTS[a.effect]));
}

// ---- Drops and stars ----
{
  const { MAX_STARS, starCopies, DRY_MAX, PRE_PITY, precursorOf } = await import('../src/parts.js');
  setState(newState());
  sim.setRng(mulberry32(3));
  const kinds = [];
  for (let i = 0; i < 12; i++) kinds.push(sim.grantPart('dustBin', true));
  check('Stars: first drop is new, then copies fill stars', kinds[0] === 'new' && kinds.filter(k => k === 'star').length === 4 && state.parts.dustBin.stars === MAX_STARS,
    kinds.join(' '));
  check('Stars: ★2–★5 take 1+2+3+4 copies', kinds.slice(1, 11).join(' ') === 'star copy star copy copy star copy copy copy star');
  check('Stars: copies after ★5 become scrap', kinds[11] === 'scrap' && state.scrap > 0);
  check('Stars: Precursors need half the copies', starCopies(PARTS.leviathanCoil, 4) === 2 && starCopies(PARTS.dustBin, 4) === 4);
  const lo = sim.item('dustBin');
  check('Stars: ★5 raises the effect by 60%', lo.fx[0].v === Math.round(PARTS.dustBin.fx[0].v * 1.6 * 10) / 10);

  setState(newState());
  sim.setRng(() => 0.999);                          // never lucky
  let got = [];
  for (let i = 0; i < DRY_MAX; i++) got.push(...sim.rollDrops({ lvl: 3, boss: false, name: 'Rust Rat' }));
  check('Bad luck: a normal drop is guaranteed by kill DRY_MAX', got.length === 1 && PARTS[got[0]].from === 'Rust Rat', `${got.length} drop(s) in ${DRY_MAX} kills`);
  got = [];
  for (let i = 0; i < PRE_PITY; i++) got.push(...sim.rollDrops({ lvl: 20, boss: true, name: 'Tunnel Leviathan' }));
  check('Pity: the Precursor is guaranteed by boss kill PRE_PITY', got.length === 1 && got[0] === precursorOf(1).id, got.join(', '));
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
