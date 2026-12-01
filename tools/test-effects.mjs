#!/usr/bin/env node
// Checks for the effect system (hooks + statuses) in src/sim.js. Run: npm test
// Each check builds a drone with test effects, fights a fixed enemy with the real tick(), and asserts.

import { TICK, STATUSES, DOT_TICK } from '../src/data.js';
import { state, setState, newState } from '../src/state.js';
import * as sim from '../src/sim.js';
import { on } from '../src/events.js';
import { mulberry32 } from '../src/util.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? '✔' : '✖'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failed++;
};
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= Math.abs(b) * tol;

const events = [];
for (const ev of ['hit', 'dot', 'status', 'statusEnd', 'hurt']) on(ev, x => events.push({ ev, ...(typeof x === 'object' ? x : { v: x }) }));

// A fresh game at `lvl` with one arm carrying `fx`, a huge HP pool, and a fixed enemy.
function setup(fx = [], { lvl = 5, crit = 0 } = {}) {
  setState(newState());
  sim.setRng(mulberry32(7));
  state.lvl = state.maxLvl = lvl;
  state.equipped.arm = { id: 1, slot: 'arm', r: 0, lvl: 1, up: 0, dmg: 'kinetic', name: 'Test Arm', stats: { atk: 3 }, fx };
  sim.resetRuntime();
  sim.spawn();
  const e = sim.rt.enemy;
  e.hp = e.maxHp = 1e12;               // never dies
  sim.rt.hp = 1e12;
  events.length = 0;
  if (!crit) state.equipped.sensor = null;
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
  state.equipped.sensor = { id: 2, slot: 'sensor', r: 0, lvl: 1, up: 0, name: 'Test Lens', stats: { crit: 100 } };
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
  state.equipped.core = { id: 3, slot: 'core', r: 0, lvl: 1, up: 0, name: 'Test Core', stats: {}, fx: [{ id: 'atkPct', v: 25 }] };
  const s = sim.calcStats();
  check('Stacking: values add (+20% and +25% = +45%)', near(s.atk / (one / 1.2), 1.45, 1e-9) && s.fx.length === 1);
}

// ---- Estimates: status effects make fightEstimate faster, never slower ----
{
  setup();
  const lvl = 15;
  const base = sim.fightEstimate(lvl, sim.calcStats()).ttk;
  for (const id of ['shockOnHit', 'burnOnHit', 'discharge']) {
    state.equipped.arm.fx = [{ id, v: id === 'discharge' ? 150 : 25 }];
    const t = sim.fightEstimate(lvl, sim.calcStats()).ttk;
    check(`Estimate: ${id} shortens the expected fight`, t < base, `${base.toFixed(1)}s → ${t.toFixed(1)}s`);
  }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
