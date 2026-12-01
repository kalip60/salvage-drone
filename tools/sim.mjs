#!/usr/bin/env node
// Headless balance simulator. Runs the real game simulation (src/sim.js) with a bot player.
//
//   node tools/sim.mjs [--hours 48] [--seed 1] [--policy active|idle|returning|all]
//                      [--report 60] [--csv out.csv] [--quiet]
//
// Policies
//   active     tab open, player checks in every 30 s (equips, upgrades, sets loadouts, retries bosses)
//   idle       tab open, player checks in every 4 h
//   returning  plays 15 min every 4 h, tab closed in between (offline progress at 50%, no stage progress)

import { writeFileSync } from 'node:fs';
import {
  TICK, SLOTS, ZONES, RARITIES, MAX_LVL, zoneOf, stageOf, upgradeCost, itemScore, itemStats,
} from '../src/data.js';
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

// ---------------- The bot ----------------
const owned = () => [...state.inv, ...Object.values(state.equipped).filter(Boolean)];
const RLETTER = 'JCRMPX'; // Junk Common Refurb Military Prototype preXursor

// Effective arm attack against an enemy type (weakness ×1.5, resistance ×0.6).
const armVs = (it, foe) => (itemStats(it).atk || 0) * (it.dmg === foe.weak ? 1.5 : it.dmg === foe.resist ? 0.6 : 1);

function botCheck(t) {
  state.autoSalvage = 1; // auto-salvage Junk
  const onBoss = stageOf(state.lvl) === 10;

  if (!onBoss) {
    // Farm set: best part per slot by score.
    for (const slot in SLOTS) {
      const best = owned().filter(it => it.slot === slot).sort((a, b) => itemScore(b) - itemScore(a))[0];
      if (best && state.equipped[slot] !== best) sim.equip(best.id);
    }
    sim.saveLoadout(0);
    state.loadouts[0].name = 'Farm';
    state.loadouts[0].trigger = 'normal';

    // Boss set: same parts, but the arm that hits the frontier boss hardest.
    const boss = ZONES[zoneOf(state.maxLvl)].boss;
    const arm = owned().filter(it => it.slot === 'arm').sort((a, b) => armVs(b, boss) - armVs(a, boss))[0];
    if (arm && arm !== state.equipped.arm) {
      state.loadouts[1].parts = { ...state.loadouts[0].parts, arm: arm.id };
      state.loadouts[1].name = 'Boss';
      state.loadouts[1].trigger = 'boss';
    } else sim.clearLoadout(1);
  }

  // Upgrades: cheapest first while affordable.
  for (;;) {
    const eq = Object.values(state.equipped).filter(Boolean).sort((a, b) => upgradeCost(a) - upgradeCost(b))[0];
    if (!eq || upgradeCost(eq) > state.scrap) break;
    sim.upgrade(eq.slot);
  }

  // Cargo hygiene: drop Commons, then the weakest unprotected parts above 24.
  sim.salvageBelow(1);
  const keep = sim.loadoutIds();
  const extra = state.inv.filter(it => !keep.has(it.id)).sort((a, b) => itemScore(a) - itemScore(b));
  while (state.inv.length > 24 && extra.length) sim.salvage(extra.shift().id);

  // Boss paused after repeated failures? Try again (gear may have improved).
  if (sim.bossPaused() && t - run.lastRetry >= 300) { sim.travel(state.maxLvl); run.lastRetry = t; }
}

// ---------------- One run ----------------
function simulate(policyName) {
  const pol = POLICIES[policyName];
  sim.setRng(mulberry32(SEED));
  setState(newState());
  sim.giveStarterKit();
  sim.resetRuntime();
  sim.spawn();
  run = { escapes: 0, finished: false, lastRetry: -Infinity, rows: [], milestones: {}, walls: [] };

  const end = HOURS * 3600;
  let t = 0, nextCheck = 0, nextReport = 0, lastMax = state.maxLvl, lastProgressT = 0;
  // A wall = no new stage for this long. For "returning", offline gaps are expected, so a wall means
  // a whole cycle (session + offline) went by without progress.
  const wallAfter = pol.cycle === Infinity ? 30 * 60 : pol.cycle + pol.online;

  const record = () => run.rows.push({
    policy: policyName, hours: +(t / 3600).toFixed(2), maxStage: state.maxLvl,
    where: `${zoneOf(state.maxLvl) + 1}-${stageOf(state.maxLvl)}`, level: state.level,
    scrap: Math.round(state.scrap), deaths: state.deaths, escapes: run.escapes,
    gear: Object.keys(SLOTS).map(k => state.equipped[k] ? RLETTER[state.equipped[k].r] + '+' + state.equipped[k].up : '-').join(' '),
  });
  const progress = () => {
    if (state.maxLvl === lastMax) return;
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
    if (t >= nextCheck) { botCheck(t); nextCheck = t + pol.check; }
    sim.tick(TICK);
    t += TICK;
    progress();
    if (t >= nextReport) { record(); nextReport += REPORT_MIN * 60; }
  }
  if (run.finished) { run.milestones[ZONES.length] = t; }
  if (t - lastProgressT > wallAfter && !run.finished) run.walls.push({ stage: lastMax, from: lastProgressT, dur: t - lastProgressT, open: true });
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
    console.log('hours  stage  lvl     scrap  deaths esc  gear (chassis arm core sensor utility)');
    for (const row of r.rows) {
      console.log(`${String(row.hours).padStart(5)}  ${row.where.padEnd(5)}  ${String(row.level).padStart(3)}  ${fmt(row.scrap).padStart(8)}  ${String(row.deaths).padStart(6)} ${String(row.escapes).padStart(3)}  ${row.gear}`);
    }
    for (const w of r.walls) console.log(`  🧱 wall at ${stageName(w.stage)}: ${fmtTime(w.dur)}${w.open ? ' (still stuck at end)' : ''} from ${fmtTime(w.from)}`);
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
