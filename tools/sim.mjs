#!/usr/bin/env node
// Headless balance simulator. Runs the real game simulation (src/sim.js) with a bot player.
//
//   node tools/sim.mjs [--hours 48] [--seed 1] [--policy active|idle|returning|all]
//                      [--report 60] [--csv out.csv] [--quiet]
//
// Policies
//   active     tab open, player checks in every 30 s (equips, upgrades, sets loadouts, farms, retries)
//   idle       tab open, player checks in every 4 h
//   returning  plays 15 min every 4 h, tab closed in between (offline progress at 50%, no stage progress)
//
// At a wall (3 failures at the frontier) every bot farms: it puts farm mode on sim.farmTarget() (the
// boss that drops the arm type the wall is weak to), and retries once its best gear would win the
// fight (sim.fightEstimate) — or after 10 minutes of play anyway. The gate report says, per gate,
// how long it held and whether the drone's level alone (with the gear it had when it got stuck)
// would have broken it. Goal: gates are broken by parts, not levels.

import { writeFileSync } from 'node:fs';
import {
  TICK, SLOTS, ZONES, MAX_LVL, WALL_FAILS, zoneOf, stageOf, upgradeCost, itemStats,
} from '../src/data.js';
import { PARTS } from '../src/parts.js';
import { state, setState, newState } from '../src/state.js';
import * as sim from '../src/sim.js';
import { on } from '../src/events.js';
import { mulberry32, fmt, fmtTime } from '../src/util.js';

// ---------------- CLI ----------------
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const HOURS = +(args.hours || 48);
const SEED = +(args.seed || 1);
const REPORT_MIN = +(args.report || 60);
const POLICIES = {
  active:    { check: 30,        online: Infinity, cycle: Infinity },
  idle:      { check: 4 * 3600,  online: Infinity, cycle: Infinity },
  returning: { check: 30,        online: 15 * 60,  cycle: 4 * 3600 },
};
const chosen = !args.policy || args.policy === 'all' ? Object.keys(POLICIES) : [args.policy];
for (const p of chosen) if (!POLICIES[p]) { console.error(`Unknown policy "${p}"`); process.exit(1); }

// ---------------- Event hooks (one set, pointed at the current run) ----------------
let run = null;
on('kill', e => { if (run && e.boss && e.lvl === MAX_LVL) run.finished = true; });
on('escape', () => { if (run) run.escapes++; });
on('loot', (it, kind) => {
  if (!run) return;
  run.drops++;
  if (kind === 'new') run.newParts++;
  if (kind === 'new' && it.tier === 3) run.precursors.push({ id: it.id, t: run.now });
});

// ---------------- The bot ----------------
const owned = () => sim.ownedItems();
const TLETTER = 'SMPX'; // Salvaged Mil-Spec Prototype preXursor
// Rough "how good is this part" for the bot: weighted stats, +25% per effect.
const SCORE_W = { atk: 1, hp: 0.2, def: 3, regen: 3, spd: 1, crit: 1, find: 0.5, scrap: 0.5, xp: 0.5 };
function itemScore(it) {
  const st = itemStats(it);
  let t = 0;
  for (const k in st) t += st[k] * (SCORE_W[k] || 0);
  return t * (1 + 0.25 * it.fx.length);
}

// Best parts per slot by score, then the arm that wins fastest against `lvl` (null = score only).
function bestGear(lvl) {
  const gear = {};
  for (const slot in SLOTS) {
    gear[slot] = owned().filter(it => it.slot === slot).sort((a, b) => itemScore(b) - itemScore(a))[0] || null;
  }
  if (lvl) {
    const hardness = arm => { const f = sim.fightEstimate(lvl, sim.calcStats({ ...gear, arm })); return f.ttk / Math.min(f.limit, f.survive); };
    const arms = owned().filter(it => it.slot === 'arm');
    if (arms.length) gear.arm = arms.sort((a, b) => hardness(a) - hardness(b))[0];
  }
  return gear;
}
// Would this gear beat `lvl` with some margin (bosses are random-ish, so ask for 15% slack)?
const ready = (lvl, gear) => {
  const f = sim.fightEstimate(lvl, sim.calcStats(gear));
  return f.ttk < 0.85 * Math.min(f.limit, f.survive);
};
const snapshot = gear => structuredClone(gear);

// Gates: note when we get stuck, farm the suggested target, retry when ready.
function gateStep(t) {
  const wall = sim.wallStage();
  if (wall && !run.gate) {
    const gear = snapshot(bestGear(wall));
    run.gate = { stage: wall, from: t, level: state.level, gear, farmed: 0, okAtStart: sim.fightEstimate(wall, sim.calcStats(gear)).ok };
  }
  if (!wall) { run.farmT = null; return; }
  const isReady = ready(wall, bestGear(wall));
  if (state.farm) {
    if (isReady || t - run.farmT >= 600) { sim.travel(wall); run.farmT = null; }
    return;
  }
  if (state.lvl === wall) return;                         // currently retrying
  const target = sim.farmTarget(wall);
  if (!isReady && target && ready(target.lvl, bestGear(target.lvl))) {
    sim.startFarm(target.lvl);
    run.farmT = t;
    run.gate.farmed++;
  } else if (sim.bossPaused() && t - run.lastRetry >= 300) { sim.travel(wall); run.lastRetry = t; }
}

function botCheck(t) {
  gateStep(t);
  const onBoss = stageOf(state.lvl) === 10;
  const frontier = state.maxLvl;

  if (!onBoss) {
    // Farm set: best part per slot by score.
    const farm = bestGear(null);
    for (const slot in SLOTS) if (farm[slot] && state.equipped[slot] !== farm[slot].id) sim.equip(farm[slot].id);
    sim.saveLoadout(0);
    state.loadouts[0].name = 'Farm';
    state.loadouts[0].trigger = 'normal';
  }
  // Boss set: best arm against the boss we're about to fight (the farmed one, else the frontier's).
  const bossLvl = state.farm && stageOf(state.farm) === 10 ? state.farm : zoneOf(frontier) * 10 + 10;
  const arm = bestGear(bossLvl).arm;
  if (arm && arm.id !== state.loadouts[0].parts.arm) {
    state.loadouts[1].parts = { ...state.loadouts[0].parts, arm: arm.id };
    state.loadouts[1].name = 'Boss';
    state.loadouts[1].trigger = 'boss';
  } else sim.clearLoadout(1);

  // Upgrades: cheapest first while affordable.
  for (;;) {
    const eq = Object.values(sim.equippedItems()).filter(Boolean).sort((a, b) => upgradeCost(a) - upgradeCost(b))[0];
    if (!eq || upgradeCost(eq) > state.scrap) break;
    sim.upgrade(eq.slot);
  }

}

// ---------------- One run ----------------
function simulate(policyName) {
  const pol = POLICIES[policyName];
  sim.setRng(mulberry32(SEED));
  setState(newState());
  sim.giveStarterKit();
  sim.resetRuntime();
  sim.spawn();
  run = { escapes: 0, drops: 0, newParts: 0, precursors: [], now: 0, finished: false, lastRetry: -Infinity, rows: [], milestones: {}, walls: [], gates: [], gate: null, farmT: null };

  const end = HOURS * 3600;
  let t = 0, nextCheck = 0, nextReport = 0, lastMax = state.maxLvl, lastProgressT = 0;
  // A wall = no new stage for this long. For "returning", offline gaps are expected, so a wall means
  // a whole cycle (session + offline) went by without progress.
  const wallAfter = pol.cycle === Infinity ? 30 * 60 : pol.cycle + pol.online;

  const record = () => run.rows.push({
    policy: policyName, hours: +(t / 3600).toFixed(2), maxStage: state.maxLvl,
    where: `${zoneOf(state.maxLvl) + 1}-${stageOf(state.maxLvl)}`, level: state.level,
    scrap: Math.round(state.scrap), deaths: state.deaths, escapes: run.escapes,
    gear: Object.keys(SLOTS).map(k => { const it = sim.item(state.equipped[k]); return it ? `${TLETTER[it.tier]}${it.stars}+${it.up}` : '-'; }).join(' '),
    parts: Object.keys(state.parts).length, drops: run.drops,
  });
  const progress = () => {
    if (state.maxLvl === lastMax && !run.finished) return;
    const g = run.gate;
    if (g && (state.maxLvl > g.stage || run.finished)) {
      // Counterfactual: the gear we had when we got stuck, at today's drone level.
      const levelsAlone = !g.okAtStart && sim.fightEstimate(g.stage, sim.calcStats(g.gear, state.level)).ok;
      const before = new Set(Object.values(g.gear).filter(Boolean).map(it => it.id));
      const newParts = Object.values(state.equipped).filter(id => id && !before.has(id)).length;
      run.gates.push({ stage: g.stage, dur: t - g.from, levels: state.level - g.level, newParts, levelsAlone, okAtStart: g.okAtStart, farmed: g.farmed });
      run.gate = null;
    }
    if (t - lastProgressT > wallAfter) run.walls.push({ stage: lastMax, from: lastProgressT, dur: t - lastProgressT });
    for (let z = 1; z <= ZONES.length; z++) if (state.maxLvl > z * 10 && run.milestones[z] == null) run.milestones[z] = t;
    lastMax = state.maxLvl;
    lastProgressT = t;
  };

  while (t < end && !run.finished) {
    // Offline gap for the "returning" player.
    if (pol.cycle !== Infinity && t % pol.cycle >= pol.online) {
      const gap = Math.min(pol.cycle - (t % pol.cycle), end - t);
      state.lastSave = 0;
      sim.offlineProgress(gap * 1000);
      t += gap;
      sim.resetRuntime();
      sim.spawn();
      nextCheck = t;
      while (nextReport <= t) { record(); nextReport += REPORT_MIN * 60; }
      continue;
    }
    run.now = t;
    if (t >= nextCheck) { botCheck(t); nextCheck = t + pol.check; }
    sim.tick(TICK);
    t += TICK;
    progress();
    if (t >= nextReport) { record(); nextReport += REPORT_MIN * 60; }
  }
  if (run.finished) { run.milestones[ZONES.length] = t; progress(); }
  if (t - lastProgressT > wallAfter && !run.finished) run.walls.push({ stage: lastMax, from: lastProgressT, dur: t - lastProgressT, open: true });
  if (run.gate) run.gates.push({ stage: run.gate.stage, dur: t - run.gate.from, open: true, farmed: run.gate.farmed });
  record();
  return { policy: policyName, t, ...run };
}

// ---------------- Report ----------------
const stageName = lvl => `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl) === 10 ? 'boss' : stageOf(lvl)}`;
const results = [];
for (const p of chosen) {
  const t0 = performance.now();
  const r = simulate(p);
  r.ms = Math.round(performance.now() - t0);
  results.push(r);
  if (!args.quiet) {
    console.log(`\n=== ${p} · ${HOURS}h · seed ${SEED} · ${r.ms} ms ===`);
    console.log('hours  stage  lvl     scrap  deaths esc  parts drops  gear (chassis arm core sensor utility: tier★+up)');
    for (const row of r.rows) {
      console.log(`${String(row.hours).padStart(5)}  ${row.where.padEnd(5)}  ${String(row.level).padStart(3)}  ${fmt(row.scrap).padStart(8)}  ${String(row.deaths).padStart(6)} ${String(row.escapes).padStart(3)}  ${String(row.parts).padStart(5)} ${String(row.drops).padStart(5)}  ${row.gear}`);
    }
    for (const w of r.walls) console.log(`  🧱 wall at ${stageName(w.stage)}: ${fmtTime(w.dur)}${w.open ? ' (still stuck at end)' : ''} from ${fmtTime(w.from)}`);
  }
}

console.log(`\n=== Gates (stuck ${WALL_FAILS}× at the frontier; seed ${SEED}) ===`);
for (const r of results) {
  const total = r.finished ? r.t : HOURS * 3600;
  const longest = r.gates.reduce((m, g) => Math.max(m, g.dur), 0);
  const byLevels = r.gates.filter(g => g.levelsAlone).length;
  const luck = r.gates.filter(g => g.okAtStart).length;
  console.log(`${r.policy}: ${r.gates.length} gates · ${byLevels} broken by levels alone · ${luck} were bad luck (gear already enough) · longest ${fmtTime(longest)} (${Math.round(longest / total * 100)}% of run) · ${r.escapes} escapes`);
  const tEnd = r.finished ? r.t : HOURS * 3600;
  console.log(`  parts: ${r.drops} drops (one per ${fmtTime(tEnd / Math.max(1, r.drops))}), ${r.newParts} of ${Object.keys(PARTS).length - 1} found · Precursors: ${r.precursors.map(x => `${PARTS[x.id].name} @${fmtTime(x.t)}`).join(', ') || 'none'}`);
  if (args.quiet) continue;
  for (const g of r.gates) {
    console.log(`  ${stageName(g.stage).padEnd(22)} ${fmtTime(g.dur).padStart(8)}  ${g.open ? 'still stuck' : `+${g.levels} lv, ${g.newParts} new parts${g.levelsAlone ? ' — LEVELS ALONE would do' : g.okAtStart ? ' — gear was already enough' : ''}`}  farmed ${g.farmed}×`);
  }
}

console.log(`\n=== Time to clear each zone (seed ${SEED}, ${HOURS}h cap) ===`);
console.log('zone'.padEnd(16) + results.map(r => r.policy.padStart(12)).join(''));
for (let z = 1; z <= ZONES.length; z++) {
  console.log(ZONES[z - 1].name.padEnd(16) + results.map(r => (r.milestones[z] != null ? fmtTime(r.milestones[z]) : '—').padStart(12)).join(''));
}
console.log('furthest'.padEnd(16) + results.map(r => (r.finished ? 'done' : `${zoneOf(r.rows.at(-1).maxStage) + 1}-${stageOf(r.rows.at(-1).maxStage)}`).padStart(12)).join(''));

if (args.csv) {
  const rows = results.flatMap(r => r.rows);
  const cols = Object.keys(rows[0]);
  writeFileSync(args.csv, [cols.join(','), ...rows.map(r => cols.map(c => JSON.stringify(r[c])).join(','))].join('\n') + '\n');
  console.log(`\nWrote ${rows.length} rows to ${args.csv}`);
}
