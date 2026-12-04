#!/usr/bin/env node
// Headless balance simulator. Runs the real game simulation (src/sim.js) with a bot player.
//
//   node tools/sim.mjs [--hours 48] [--seed 1] [--policy active|idle|returning|all]
//                      [--report 60] [--csv out.csv] [--quiet] [--no-outpost] [--no-hydro] [--no-exped] [--no-fw] [--no-hazard-patch]
//                      [--seeds 1-8]   several seeds → one summary table (median and range)
//                      [--bot optimiser|sig|casual|all] [--no-power] [--knockouts (with --seeds)]
//                      [--bal '{"xpGrowth":1.25}']   override data.js BAL tuning knobs for a sweep
//                      [--botset '{"upgrade":1}']   override the chosen bots' settings
//                      [--taps 0.9] [--no-rush] [--rushpay 0.25]   scrap rollers and Roll Rush (see below)
//                      [--hold 50:12]   stage 50 is the end of the game until hour 12 (a player who waited at
//                                       the Chapter 1 cap for Chapter 2 to ship), then the rest opens
//
// Power breakdown (plan 6.2): every gate stores how the gear that broke it is built up — drone level,
// parts as dropped, re-forge/retune, upgrades, signature perks, grafts — as factors on damage and
// toughness. The per-gate report prints the factors; --seeds prints each layer's median share per zone.
//
// Bots (plan 6.1) — how the player plays:
//   optimiser  does everything: upgrades cheapest-first with all its scrap, boss loadout, retune/re-forge
//              of the boss arm, builds, auto-fuses, greenhouse + grafts (the 4.4/5.5 bot; default)
//   sig        signature parts wherever it has one, re-forges every equipped part first, retunes its
//              signature arm to the gate boss's weakness, builds, auto-fuses (donors for re-forge), plants and
//              grafts, then upgrades with what's left (plan 6.6: the sig route uses the most systems)
//   casual     equips the best drop, upgrades a little (only when it costs ≤ 25% of its scrap), no boss
//              loadout, ignores the Outpost and the greenhouse
//
// Policies
//   active     tab open, player checks in every 30 s (equips, upgrades, sets loadouts, farms, retries)
//   idle       tab open, player checks in every 4 h
//   returning  plays 15 min every 4 h, tab closed in between (offline progress at 50%, no stage progress)
//
// Taps (--taps p): while someone is watching (active, and returning's online sessions; never idle) the
// player taps scrap rollers on the real rollers.js timers and plays every Roll Rush (happenings.js
// timers, data.js RUSH), smashing each roller with chance p (the Big One too). Paid through the real
// sim.catchRoller, golden parts included. --no-rush keeps the normal rollers only; --rushpay overrides RUSH.pay. Without --taps the
// rollers don't exist (the pre-3.5 sim), so old numbers stay comparable.
//
// At a wall (3 failures at the frontier) every bot farms: it puts farm mode on sim.farmTarget() (the
// boss that drops the arm type the wall is weak to), and retries once its best gear would win the
// fight (sim.fightEstimate) — or after 10 minutes of play anyway. The gate report says, per gate,
// how long it held and whether the drone's level alone (with the gear it had when it got stuck)
// would have broken it. Goal: gates are broken by parts, not levels.

import { writeFileSync } from 'node:fs';
import {
  BAL, setMastery, TICK, SLOTS, ZONES, RARITIES, MAX_LVL, WALL_FAILS, zoneOf, stageOf, upgradeCost, itemScore,
  outpostOpen, reforgeCap, reforgeCost, hydroOpen, SEEDS, GRAFT_SAP, graftable, canCross, hybridOf, isHybrid,
  troughNB, plantProgress, rescaleStats, killScrap, ROLLER_FIRST, ROLLER_EVERY, ROLLER_TIME, ROLLER_GOLD,
  EVENT_FIRST, EVENT_EVERY, EVENT_WARN, eventOf, RUSH, expedOpen, routeFactor, moduleCost, MODULES, MODULE_MAX, MAT,
  fwOpen, FIRMWARE, PATCHES, patchCost, patchMax,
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
const RETRY = +(args.retry || 600);      // --retry s: while farming at a gate, retry it after this long anyway
const OUTPOST = !args['no-outpost'];   // --no-outpost: the bot ignores the Outpost (pre-4.4 behaviour)
const HYDRO = !args['no-hydro'];       // --no-hydro: the bot ignores the greenhouse and grafts (pre-5.5 behaviour)
const EXPED = !args['no-exped'];       // --no-exped: the bot never sends the Crawler (pre-C2.1 behaviour)
const FIRMWARE_ON = !args['no-fw'];    // --no-fw: the bot never installs Firmware patches (pre-C2.2 behaviour)
const HZ_PATCH = !args['no-hazard-patch'];   // --no-hazard-patch: the bot never installs hazard patches (plan C2.3: unpatched zone times)
const [HOLD_LVL, HOLD_H] = args.hold ? String(args.hold).split(':').map(Number) : [Infinity, 0];
const TAPS = args.taps != null ? +args.taps : null;
const RUSHES = TAPS != null && !args['no-rush'];
if (args.rushpay != null) RUSH.pay = +args.rushpay;
if (args.bal) { Object.assign(BAL, JSON.parse(args.bal)); setMastery(); }
const POLICIES = {
  active:    { check: 30,        online: Infinity, cycle: Infinity },
  idle:      { check: 4 * 3600,  online: Infinity, cycle: Infinity },
  returning: { check: 30,        online: 15 * 60,  cycle: 4 * 3600 },
};
const chosen = !args.policy || args.policy === 'all' ? Object.keys(POLICIES) : [args.policy];
for (const p of chosen) if (!POLICIES[p]) { console.error(`Unknown policy "${p}"`); process.exit(1); }
//   upgrade   share of its scrap one upgrade may cost (1 = spend it all, 0 = never upgrade)
//   reforge   'arm' (the boss arm) · 'all' (every equipped part, cheapest first) · null
//   sigFirst  a signature part beats any ordinary part in its slot
//   smartUp   upgrades the part that helps most against the gate per scrap (else cheapest first)
//   buildFirst  a building it always upgrades first
//   bossArm   no loadout sets, but its one set uses the best arm for the boss it's fighting or farming (the
//             objective strip names the weakness; a player who skips the Outpost still reads it)
//   stuckUpgrade  seconds stuck at one gate after which it upgrades with all its scrap anyway (a player
//             who never upgrades still would when nothing else moves); counted as `stuckUps`
const BOTS = {
  optimiser: { upgrade: 1,    smartUp: true, loadouts: true,  sigFirst: false, retune: true,  reforge: 'arm', build: true,  fuse: true,  greenhouse: true },
  sig:       { upgrade: 1,    smartUp: true, buildFirst: 'workshop', loadouts: true,  sigFirst: true,  retune: true,  reforge: 'all', build: true,  fuse: true,  greenhouse: true, stuckUpgrade: 15 * 60 },
  casual:    { upgrade: 0.25, loadouts: false, bossArm: true, sigFirst: false, retune: false, reforge: null,  build: false, fuse: false, greenhouse: false },
};
const botNames = !args.bot ? ['optimiser'] : args.bot === 'all' ? Object.keys(BOTS) : [args.bot];
for (const b of botNames) if (!BOTS[b]) { console.error(`Unknown bot "${b}"`); process.exit(1); }
if (args.botset) for (const b of botNames) Object.assign(BOTS[b], JSON.parse(args.botset));   // --botset '{"loadouts":true}': tweak the chosen bots
let BOT = BOTS[botNames[0]], botName = botNames[0];

// ---------------- Event hooks (one set, pointed at the current run) ----------------
let run = null;
on('kill', e => { if (run && e.boss && e.lvl === MAX_LVL) run.finished = true; });
on('escape', () => { if (run) run.escapes++; });
on('kill', e => { if (run) run.income.kills += killScrap(e.lvl, e.boss) * BAL.scrapGain * (1 + sim.calcStats().scrap / 100); });
on('loot', it => { if (run && it.sig) run.sigs++; });
// Expeditions (plan C2.1): materials by source.
on('crawlerBack', r => { if (run) { run.mats.crawler += r.n; run.crawlerRuns++; } });
on('mat', (id, n) => { if (run) run.mats.drops += n; });
// How each part came in (item level, damage type), so the power breakdown can undo re-forge and retune.
const noteOrigin = it => { if (run && it && !run.origin[it.id]) run.origin[it.id] = { lvl: it.lvl, dmg: it.dmg }; };
on('loot', noteOrigin);
on('newItem', noteOrigin);

// ---------------- The bot ----------------
const owned = () => [...state.inv, ...Object.values(state.equipped).filter(Boolean)];
const RLETTER = 'JCRMPX'; // Junk Common Refurb Military Prototype preXursor

// The parts this bot would consider for a slot: all of them, or only signature parts if it has one.
function slotPool(pool, slot) {
  const all = pool.filter(it => it.slot === slot);
  const sigs = BOT.sigFirst ? all.filter(it => it.sig) : [];
  return sigs.length ? sigs : all;
}
// Best parts per slot by score, then the arm that wins fastest against `lvl` (null = score only).
function bestGear(lvl, pool = owned(), level = state.level) {
  const gear = {};
  for (const slot in SLOTS) {
    gear[slot] = slotPool(pool, slot).sort((a, b) => itemScore(b) - itemScore(a))[0] || null;
  }
  if (lvl) {
    const hard = arm => hardness(lvl, sim.calcStats({ ...gear, arm }, level));
    const arms = slotPool(pool, 'arm');
    if (arms.length) gear.arm = arms.sort((a, b) => hard(a) - hard(b))[0];
    // Signature first, but not into a fight no signature arm wins when an ordinary arm would (an armoured
    // boss on the way back up from farming, say).
    if (BOT.sigFirst && gear.arm && hard(gear.arm) >= 1) {
      const any = pool.filter(it => it.slot === 'arm').sort((a, b) => hard(a) - hard(b))[0];
      if (any && hard(any) < 1) gear.arm = any;
    }
  }
  return gear;
}
// Would this gear beat `lvl` with some margin (bosses are random-ish, so ask for 15% slack)?
const ready = (lvl, gear) => {
  const f = sim.fightEstimate(lvl, sim.calcStats(gear));
  return f.ttk < 0.85 * Math.min(f.limit, f.survive);
};
const snapshot = gear => structuredClone(gear);
// How hard a fight is: time to kill over the time it can afford (< 1 wins). A self-repairing boss that
// out-heals every hit reads as ∞ for every arm; then rank by how the fight would go with rust on it
// (+1000), so the bot still sees which arm, retune or graft gets it closer instead of comparing ∞ with ∞.
function hardness(lvl, s) {
  const h = f => f.ttk / Math.min(f.limit, f.survive);
  const f = sim.fightEstimate(lvl, s);
  if (isFinite(f.ttk)) return h(f);
  const r = sim.fightEstimate(lvl, { ...s, perks: { ...s.perks, rust: s.perks.rust || 1 } });
  return isFinite(r.ttk) ? 1000 + h(r) : 1e9;
}

// ---------------- Power breakdown (plan 6.2) ----------------
// The gear that broke a gate, rebuilt layer by layer: the drone's level with no parts, + the parts as they
// dropped (drop item level and damage type, no upgrades, no perks), + Workshop (re-forge and retune),
// + upgrades, + signature perks, + grafts. Each layer's factor is how much it multiplies damage (DPS
// against the gate) and toughness (seconds to lose all HP, regen ignored).
const LAYERS = ['parts', 'workshop', 'upgrades', 'sigPerks', 'grafts'];
const LAYER_NAME = { level: 'level', parts: 'parts', workshop: 're-forge', upgrades: 'upgrades', sigPerks: 'sig perks', grafts: 'grafts' };
function asLayer(it, upto) {
  const n = LAYERS.indexOf(upto), o = run.origin[it.id], x = { ...it, stats: { ...it.stats } };
  if (n < LAYERS.indexOf('workshop') && o) {
    if (o.lvl < it.lvl) {
      x.stats = rescaleStats(x.stats, it.lvl, o.lvl);
      x.lvl = o.lvl;
    }
    if (o.dmg) x.dmg = o.dmg;
  }
  if (n < LAYERS.indexOf('upgrades')) x.up = 0;
  if (n < LAYERS.indexOf('sigPerks')) delete x.sig;
  if (n < LAYERS.indexOf('grafts')) delete x.graft;
  return x;
}
function power(stage, gear, level) {
  const z = ZONES[zoneOf(stage)];
  const e = sim.makeEnemy(stage, true, stageOf(stage) === 10 ? z.boss : z.enemies[0]);
  const measure = (g, L = level) => {
    const s = sim.calcStats(g, L), f = sim.fightEstimate(stage, s);
    return { dmg: e.maxHp / f.ttk, tough: s.hp / (sim.takenDamage(s, e) / e.interval) };
  };
  // From a level-1 drone with no parts, so the drone's own levels count as a layer too.
  const steps = [['start', measure({}, 1)], ['level', measure({})]];
  for (const l of LAYERS) {
    const g = {};
    for (const slot in gear) if (gear[slot]) g[slot] = asLayer(gear[slot], l);
    steps.push([l, measure(g)]);
  }
  const out = {};
  for (let i = 1; i < steps.length; i++) out[steps[i][0]] = { dmg: steps[i][1].dmg / steps[i - 1][1].dmg, tough: steps[i][1].tough / steps[i - 1][1].tough };
  return out;
}
const STEPS = ['level', ...LAYERS];
// Each layer's share of the total gain, in log terms (a ×4 and a ×2 layer split 2:1).
function shares(p, k) {
  const total = STEPS.reduce((n, l) => n + Math.log(Math.max(p[l][k], 1e-9)), 0) || 1;
  return Object.fromEntries(STEPS.map(l => [l, Math.log(Math.max(p[l][k], 1e-9)) / total]));
}
// The gear the bot fights a gate with (no boss loadout: its farm set; bossArm picks the arm for the gate).
const gateGear = stage => (BOT.loadouts || BOT.bossArm ? bestGear(stage) : bestGear(null));
const fx = v => (Math.abs(v - 1) < 0.005 ? '—' : `×${v < 10 ? v.toFixed(2) : v.toFixed(0)}`);
const pct = v => (Math.abs(v) < 0.005 ? '—' : `${Math.round(v * 100)}%`);
const powerLine = (p, k) => STEPS.map(l => `${LAYER_NAME[l]} ${fx(p[l][k])}`).join(' · ');

// Gates: note when we get stuck, farm the suggested target, retry when ready.
function gateStep(t) {
  const wall = sim.wallStage();
  if (wall && !run.gate) {
    const gear = snapshot(bestGear(wall));
    run.gate = { stage: wall, from: t, level: state.level, gear, pool: snapshot(owned()), farmed: 0, okAtStart: sim.fightEstimate(wall, sim.calcStats(gear)).ok };
  }
  if (!wall) { run.farmT = null; return; }
  const isReady = ready(wall, bestGear(wall));
  if (state.farm) {
    if (isReady || t - run.farmT >= RETRY) { sim.travel(wall); run.farmT = null; }
    return;
  }
  if (state.lvl === wall) return;                         // currently retrying
  const target = sim.farmTarget(wall);
  if (!isReady && target && ready(target.lvl, bestGear(target.lvl))) {
    sim.startFarm(target.lvl);
    run.farmT = t;
    run.gate.farmed++;
  } else if (sim.advancePaused() && t - run.lastRetry >= 300) { sim.travel(wall); run.lastRetry = t; }
}

// Outpost (plan 4.4): retune the boss arm to the boss's weakness, re-forge it, build, auto-fuse.
// Runs before upgrades, so gate tools come first and buildings take what's left before upgrades.
function outpostStep() {
  if (!OUTPOST || !outpostOpen(state)) return;
  // Workshop work aims at the gate (the frontier boss), not at a boss it's only farming: retuning for
  // both would flip the arm back and forth.
  const bossLvl = zoneOf(state.maxLvl) * 10 + 10;
  state.autoFuse = BOT.fuse ? [1, 2, 3, 4] : [];   // Common → Precursor (Junk is auto-salvaged on drop)
  const boss = ZONES[zoneOf(bossLvl)].boss;
  const hard = (arm, dmg) => hardness(bossLvl, sim.calcStats({ ...bestGear(null), arm: { ...arm, dmg } }));
  // Retune: only when no arm the bot would use hits the boss's weakness. Never the arm it farms the gate's
  // farm target with (that would ruin farming); a spare arm instead, if it has one. Pick the weakness if
  // offered, else the best offer for this boss (or keep the current type).
  let arm = bestGear(bossLvl).arm;
  const ft = sim.farmTarget(bossLvl), farmArm = ft && stageOf(ft.lvl) === 10 ? bestGear(ft.lvl).arm : null;
  // Nor the best arm against an armoured boss between the farm target and the gate: farming sends it back
  // below that boss, and without the arm it can't get past it again (auto-advance would loop on it for hours).
  const keepArms = new Set(ft ? ZONES.map((_, z) => z * 10 + 10).filter(l => l > ft.lvl && l < bossLvl && ZONES[zoneOf(l)].boss.armor)
    .map(l => bestGear(l).arm).filter(Boolean) : []);
  // The farm arm is fair game when it's the only one and the farm boss isn't armoured (any type farms it).
  const cands = slotPool(owned(), 'arm').filter(it => !keepArms.has(it));
  const free = cands.filter(it => it !== farmArm);
  const spare = (free.length || !ft || ZONES[zoneOf(ft.lvl)].boss.armor ? free : cands)
    .sort((a, b) => hard(a, boss.weak) - hard(b, boss.weak))[0];
  const s0 = state.scrap;
  if (BOT.retune && spare && arm && !state.retune && spare.dmg !== boss.weak && hard(spare, boss.weak) < 0.9 * hard(arm, arm.dmg) &&
      (arm = spare) && sim.retune(arm.id)) {
    run.scrapSpent.retune += s0 - state.scrap;
    const { opts } = state.retune;
    const pickDmg = opts.includes(boss.weak) ? boss.weak : [arm.dmg, ...opts].sort((a, b) => hard(arm, a) - hard(arm, b))[0];
    sim.chooseRetune(pickDmg);
    run.retunes++;
    if (pickDmg === boss.weak) run.retuneHits++;
    arm = bestGear(bossLvl).arm;
  }
  // Re-forge up to the cap: the boss arm, or (sig bot) every part in its loadouts, cheapest first.
  const toForge = BOT.reforge === 'arm' ? [arm]
    : BOT.reforge === 'all' ? [...new Set([...Object.values(state.equipped), arm])] : [];
  const cap = reforgeCap(state);
  // (smartUp bots weigh re-forge against upgrades in spendStep instead)
  if (!BOT.smartUp) for (const it of toForge.filter(it => it && it.lvl < cap).sort((a, b) => reforgeCost(a, cap) - reforgeCost(b, cap))) {
    const s0 = state.scrap;
    if (sim.reforge(it.id)) { run.reforges++; run.scrapSpent.reforge += s0 - state.scrap; }
  }
  // Buildings: lowest level first (Workshop on ties); any not already under construction.
  if (!BOT.build) return;
  const blds =['workshop', 'recycler', ...(HYDRO && hydroOpen(state) ? ['hydro'] : [])];
  for (const b of blds.sort((a, c) => (c === BOT.buildFirst) - (a === BOT.buildFirst) || state.outpost[a] - state.outpost[c])) {
    const s0 = state.scrap;
    if (sim.startBuild(b)) { run.builds++; run.scrapSpent[b === 'hydro' ? 'hydro' : 'build'] += s0 - state.scrap; }
  }
}

// Greenhouse (plan 5.5): harvest what's ripe, plant what it owns, graft the boss arm and the chassis.
// Planting: hybrid seeds first (they can't cross, so any trough will do), then a species that can cross
// with its neighbours into a hybrid it hasn't found, then one it's short of sap for; avoid doubles.
// No nutrient packs.
function greenhouseStep(bossLvl) {
  if (!HYDRO || !BOT.greenhouse || !hydroOpen(state)) return;
  const h = state.hydro;
  h.troughs.forEach((t, i) => {
    if (t && plantProgress(t) >= 1) { const r = sim.harvest(i); if (r) { run.harvests++; if (r.hybrid) run.hybrids++; } }
  });
  const nb = troughNB(h.troughs.length);
  for (let i = 0; i < h.troughs.length; i++) {
    if (h.troughs[i]) continue;
    const have = Object.keys(h.seeds).filter(sp => h.seeds[sp] > 0);
    if (!have.length) break;
    const planted = h.troughs.filter(Boolean).map(t => t.sp);
    const near = nb.filter(([a, b]) => a === i || b === i).map(([a, b]) => h.troughs[a === i ? b : a]).filter(Boolean);
    const score = sp => (isHybrid(sp) ? 10 : 0)
      + near.reduce((n, o) => n + (canCross(sp, o.sp) ? (h.found.includes(hybridOf(sp, o.sp)) ? 1 : 3) : 0), 0)
      + ((h.sap[sp] || 0) < GRAFT_SAP ? 1 : 0) - (planted.includes(sp) ? 4 : 0);
    if (sim.plantSeed(i, have.sort((a, b) => score(b) - score(a))[0])) run.plants++;
  }
  graftStep(bossLvl);
}

// Graft an arm, then the chassis, with whatever sap makes the frontier boss fight easiest. The arm can be
// any arm it owns, not just the one it would fight with today: a Rust Moss on the weakness arm can be
// what makes that arm usable at all (Root Process). A chassis with nothing better for the boss gets the
// Sewer Lotus (heal on kill, which fightEstimate doesn't count) or the Mall Fern (loot find).
function graftStep(bossLvl) {
  const h = state.hydro;
  const hard = gear => hardness(bossLvl, sim.calcStats(gear));
  for (const slot of ['arm', 'chassis']) {
    const base = { ...bestGear(null), arm: bestGear(bossLvl).arm };
    const sap = Object.keys(h.sap).filter(sp => h.sap[sp] >= GRAFT_SAP);
    if (!sap.length) continue;
    const parts = (slot === 'arm' ? slotPool(owned(), 'arm') : [base[slot]]).filter(graftable);
    const tries = parts.flatMap(p => sap.filter(sp => sp !== p.graft).map(sp => ({ p, sp, h: hard({ ...base, [slot]: { ...p, graft: sp } }) })));
    if (!tries.length) continue;
    const top = tries.sort((a, b) => a.h - b.h)[0], part = top.p;
    let best = top.sp;
    if (!(top.h < hard(base) * 0.99)) {
      if (slot !== 'chassis' || part.graft) continue;
      best = ['lotus', 'fern'].find(sp => sap.includes(sp));
      if (!best) continue;
    }
    if (sim.graft(part.id, best)) { run.grafts++; run.graftLog.push(`${SEEDS[best].name}→${slot}`); }
  }
}

// Spending (smartUp bots): each step buys whatever cuts the gate fight's hardness most per scrap — an
// upgrade of an equipped part or a re-forge of a part it would fight the gate with — and saves up when the
// best buy isn't affordable yet. Nothing helps at the gate: the cheapest upgrade (scrap and XP parts).
function spendStep(t, frontier) {
  const gate = zoneOf(frontier) * 10 + 10, cap = reforgeCap(state), wl = state.outpost.workshop;
  const hardG = g => hardness(gate, sim.calcStats(g));
  for (let n = 0; n < 200; n++) {
    const g0 = bestGear(gate), h0 = hardG(g0);
    const with_ = (it, x) => (g0[it.slot] && g0[it.slot].id === it.id ? hardG({ ...g0, [it.slot]: x }) : h0);
    const buys = [];
    if (BOT.upgrade) for (const it of Object.values(state.equipped).filter(Boolean)) {
      buys.push({ kind: 'upgrade', it, cost: upgradeCost(it), h: with_(it, { ...it, up: it.up + 1 }) });
    }
    if (OUTPOST && outpostOpen(state) && BOT.reforge) {
      const pool = BOT.reforge === 'arm' ? [g0.arm] : Object.values(g0);
      for (const it of pool.filter(Boolean)) {
        const why = sim.reforgeBlock(it, cap);
        if (why === 'max' || why === 'donor') continue;
        const stats = rescaleStats(it.stats, it.lvl, cap);
        buys.push({ kind: 'reforge', it, cost: reforgeCost(it, cap, wl), h: with_(it, { ...it, lvl: cap, stats }) });
      }
      // The best spare arm of the gate boss's weakness: re-forged, it may beat the arm it wears now (a
      // player who reads the objective strip would try that before grinding with a neutral arm).
      const weak = ZONES[zoneOf(gate)].boss.weak;
      const wArm = slotPool(owned(), 'arm').filter(it => it.dmg === weak && it !== g0.arm && it.lvl < cap)
        .sort((a, b) => itemScore(b) - itemScore(a))[0];
      if (BOT.reforge === 'arm' && wArm && !['max', 'donor'].includes(sim.reforgeBlock(wArm, cap))) {
        const stats = rescaleStats(wArm.stats, wArm.lvl, cap);
        buys.push({ kind: 'reforge', it: wArm, cost: reforgeCost(wArm, cap, wl), h: hardG({ ...g0, arm: { ...wArm, lvl: cap, stats } }) });
      }
    }
    // Firmware (plan C2.2): a patch it has the materials for, judged the same way (tried on the real state).
    if (FIRMWARE_ON && fwOpen(state)) for (const id of nextPatches().filter(id => FIRMWARE[id].kind !== 'hazard' && sim.patchBlock(id) !== 'mats')) {
      const fw = state.fw, l = fw.lv[id], k = fw.key[id];
      fw.lv[id] = (l || 0) + 1;
      if (FIRMWARE[id].kind === 'key') fw.key[id] = k ?? 0;
      const h = hardG(g0);
      if (l) fw.lv[id] = l; else delete fw.lv[id];
      if (k == null) delete fw.key[id];
      buys.push({ kind: 'patch', id, cost: patchCost(id, (l || 0) + 1).scrap, h });
    }
    if (!buys.length) return;
    const val = b => (h0 - b.h) / b.cost;
    let best = buys.reduce((m, b) => (val(b) > val(m) ? b : m), buys[0]);
    if (!(val(best) > 0)) best = buys.filter(b => b.kind === 'upgrade').sort((a, b) => a.cost - b.cost)[0];
    if (!best || best.cost > state.scrap) return;   // save up for it
    const s0 = state.scrap;
    if (best.kind === 'upgrade') { sim.upgrade(best.it.slot); run.scrapSpent.upgrade += s0 - state.scrap; }
    else if (best.kind === 'patch') { if (!sim.installPatch(best.id)) return; run.patches++; run.scrapSpent.firmware += s0 - state.scrap; }
    else if (sim.reforge(best.it.id)) { run.reforges++; run.scrapSpent.reforge += s0 - state.scrap; }
    else return;
  }
}

// Expeditions (plan C2.1): buy every module it can afford (Plating first), then send the Crawler for the
// material it is shortest of for its next module levels and Firmware patches (a route the Crawler is too
// light for still brings back part of a haul); with nothing wanted, the furthest full-haul route. Drill +
// Cutter. `len`: 'short' while online (an active player checks back often), 'long' before going offline.
function expedStep(len = 'short') {
  if (!EXPED || !expedOpen(state)) return;
  const e = state.exped;
  for (const m of ['plating', 'cargo', 'treads', 'scanner']) while (sim.upgradeModule(m)) run.modules++;
  if (e.run) return;
  const full = ZONES.map((_, z) => z).filter(z => sim.routeOpen(z) && routeFactor(z, e.mods.plating) >= 1);
  if (!full.length) return;
  const wants = [...Object.keys(MODULES).filter(m => e.mods[m] < MODULE_MAX).map(m => moduleCost(m, e.mods[m] + 1)), ...fwWants()]
    .filter(c => sim.routeOpen(MAT[c.mat].zone)).map(c => ({ ...c, k: ((e.mats[c.mat] || 0) + 1) / c.n / Math.min(1, routeFactor(MAT[c.mat].zone, e.mods.plating)) }))
    .sort((a, b) => a.k - b.k);
  sim.sendCrawler(wants.length ? MAT[wants[0].mat].zone : full[full.length - 1], len, ['drill', 'cutter']);
}

// Firmware (plan C2.2): hazard patches first, then the patch that makes the next gate easiest per scrap (the
// cheapest when none helps, e.g. Scrap Gain); each installed keystone gets the option that makes the gate
// easiest. fwWants: the materials of the patches it's saving for
// (every hazard patch, and the cheapest next level of each other patch), for the Crawler's route.
const nextPatches = () => PATCHES.filter(id => !['locked', 'max'].includes(sim.patchBlock(id)) && (HZ_PATCH || FIRMWARE[id].kind !== 'hazard'));
function fwWants() {
  if (!FIRMWARE_ON || !fwOpen(state)) return [];
  return nextPatches().flatMap(id => patchCost(id, sim.patchLevel(id) + 1).mats);
}
function firmwareStep(frontier) {
  if (!FIRMWARE_ON || !fwOpen(state)) return;
  const gate = zoneOf(frontier) * 10 + 10, hardNow = () => hardness(gate, sim.calcStats(bestGear(gate)));
  const scrapCost = id => patchCost(id, sim.patchLevel(id) + 1).scrap;
  // How much easier the gate gets with one more level of this patch (tried on the real state, then undone).
  const gain = (id, h0) => {
    const fw = state.fw, l = fw.lv[id], k = fw.key[id];
    fw.lv[id] = (l || 0) + 1;
    if (FIRMWARE[id].kind === 'key') fw.key[id] = k ?? 0;
    const h = hardNow();
    if (l) fw.lv[id] = l; else delete fw.lv[id];
    if (k == null) delete fw.key[id];
    return Math.max(0, h0 - h);
  };
  for (let n = 0; n < 100; n++) {
    // Only patches it has the materials for; among those, a hazard patch first, else the best gain per scrap.
    // If that one is short of scrap, it saves up.
    const next = nextPatches().filter(id => sim.patchBlock(id) !== 'mats'), haz = next.filter(id => FIRMWARE[id].kind === 'hazard');
    const h0 = hardNow(), val = id => gain(id, h0) / scrapCost(id);
    // smartUp bots weigh the other patches against upgrades and re-forge in spendStep.
    const id = haz.length ? haz.sort((a, b) => scrapCost(a) - scrapCost(b))[0]
      : BOT.smartUp ? null : next.sort((a, b) => val(b) - val(a) || scrapCost(a) - scrapCost(b))[0];
    const s0 = state.scrap;
    if (!id || !sim.installPatch(id)) break;   // save up for it
    run.patches++;
    run.scrapSpent.firmware += s0 - state.scrap;
  }
  for (const id of PATCHES.filter(k => FIRMWARE[k].kind === 'key' && sim.patchLevel(k))) {
    const h = FIRMWARE[id].opts.map((_, o) => { state.fw.key[id] = o; return hardness(gate, sim.calcStats(bestGear(gate))); });
    state.fw.key[id] = h[1] < h[0] ? 1 : 0;
  }
}

function botCheck(t) {
  gateStep(t);
  state.autoSalvage = { rar: [0], plain: true, sig: 'keep' }; // auto-salvage Junk
  const onBoss = stageOf(state.lvl) === 10;
  const frontier = state.maxLvl;

  // Farm set: best part per slot by score (bossArm: the arm for that boss). Kept current on boss
  // stages too: a bot farming one boss and retrying the next never sees a normal stage. With loadouts it's
  // worn on normal stages; without, everywhere.
  // The boss we're about to fight: the one we're standing on, else the farmed one, else the frontier's.
  const bossLvl = onBoss ? state.lvl : state.farm && stageOf(state.farm) === 10 ? state.farm : zoneOf(frontier) * 10 + 10;
  const farm = bestGear(null);
  if (BOT.bossArm && !BOT.loadouts) farm.arm = bestGear(bossLvl).arm;
  if (!onBoss || !BOT.loadouts) {
    for (const slot in SLOTS) if (farm[slot] && state.equipped[slot] !== farm[slot]) sim.equip(farm[slot].id);
    sim.saveLoadout(0);
  } else for (const slot in SLOTS) state.loadouts[0].parts[slot] = farm[slot] ? farm[slot].id : null;
  state.loadouts[0].name = 'Farm';
  state.loadouts[0].trigger = 'normal';
  // Boss set: best arm against that boss.
  const arm = bestGear(bossLvl).arm;
  if (BOT.loadouts && arm && arm.id !== state.loadouts[0].parts.arm) {
    state.loadouts[1].parts = { ...state.loadouts[0].parts, arm: arm.id };
    state.loadouts[1].name = 'Boss';
    state.loadouts[1].trigger = 'boss';
  } else sim.clearLoadout(1);
  // On a boss stage, wear the current boss set (or the farm set if there's none).
  if (BOT.loadouts && onBoss) sim.applyLoadout(sim.loadoutEmpty(1) ? 0 : 1, true);

  outpostStep();
  greenhouseStep(bossLvl);
  expedStep();
  firmwareStep(frontier);

  if (BOT.smartUp) { spendStep(t, frontier); } else for (;;) {
    // Casual: upgrades cheapest first while one costs ≤ its share of scrap.
    const eq = Object.values(state.equipped).filter(Boolean).sort((a, b) => upgradeCost(a) - upgradeCost(b))[0];
    const stuck = BOT.stuckUpgrade && run.gate && t - run.gate.from >= BOT.stuckUpgrade;
    const share = stuck ? 1 : BOT.upgrade;
    if (!eq || !share || upgradeCost(eq) > state.scrap * share) break;
    if (stuck && !BOT.upgrade) { run.stuckUps++; if (!run.gate.stuckUp) { run.gate.stuckUp = true; run.stuckGates++; } }
    run.scrapSpent.upgrade += upgradeCost(eq);
    sim.upgrade(eq.slot);
  }

  // Cargo hygiene: drop Commons (unless the Recycler fuses them), then the weakest unprotected parts above 24.
  // Like a player, it keeps its best arm of each damage type (the next boss may need it).
  if (!state.autoFuse.length) sim.salvageBelow(1);
  const keep = sim.loadoutIds(), bestArm = {};
  for (const it of owned()) if (it.slot === 'arm' && (!bestArm[it.dmg] || itemScore(it) > itemScore(bestArm[it.dmg]))) bestArm[it.dmg] = it;
  for (const it of Object.values(bestArm)) keep.add(it.id);
  const extra = state.inv.filter(it => !keep.has(it.id)).sort((a, b) => itemScore(a) - itemScore(b));
  while (state.inv.length > 24 && extra.length) sim.salvage(extra.shift().id);

}

// ---------------- One run ----------------
// ---------------- Taps: scrap rollers and Roll Rush (--taps) ----------------
// One tap model per run. `tr` holds the page-clock timers; a new session (page load) restarts them.
let tr = null, tapRng = Math.random;
const trand = (a, b) => a + tapRng() * (b - a);
const tapsReset = () => { tr = { wait: trand(...ROLLER_FIRST), busy: 0, evWait: trand(...EVENT_FIRST) }; };
// Kill scrap per second over the last 10 min of play (what a Rush is measured against).
const killRate = t => {
  const k = run.killLog, i = k.findIndex(x => x[0] >= t - 600), a = k[Math.max(0, i - 1)] || [0, 0];
  return t > a[0] ? (run.income.kills - a[1]) / (t - a[0]) : 0;
};
function smash(golden, kills, pay) {
  if (golden) run.rollerParts++;
  return sim.catchRoller(golden, { kills, pay, quiet: true });
}
// A whole Roll Rush, as happenings.js plays it: waves every RUSH.gap s for `dur` s, then the Big One.
function playRush(t) {
  const ev = eventOf('rollRush');
  let n = 0, hit = 0, streak = 0, scrap = 0;
  const one = (golden, kills) => { n++; if (tapRng() >= TAPS) { streak = 0; return; } hit++; streak++; scrap += smash(golden, kills, RUSH.pay); };
  for (let el = 0.4; el < ev.dur; el += trand(...RUSH.gap)) {
    const k = tapRng() < RUSH.multi ? 2 + (tapRng() < 0.4) : 1;
    for (let j = 0; j < k; j++) {
      const golden = tapRng() < ROLLER_GOLD;
      one(golden, golden ? undefined : RUSH.kills + Math.floor(streak / RUSH.combo));
    }
  }
  one(true);   // the Big One pays (and drops) like a golden one
  const rate = killRate(t);
  run.rush.push({ t, n, hit, scrap, mins: rate > 0 ? scrap / rate / 60 : 0 });
  run.income.rush += scrap;
  return ev.dur + RUSH.bigTime;   // seconds the event holds the scene (the caller adds the warning)
}
function tapsStep(t, dt) {
  if (tr.busy > 0) { tr.busy -= dt; return; }
  if (RUSHES && (tr.evWait -= dt) <= 0) {      // an event is due: countdown, then the Rush
    tr.busy = EVENT_WARN + playRush(t);
    tr.evWait = trand(...EVENT_EVERY);
    return;
  }
  if ((tr.wait -= dt) <= 0) {                   // a normal roller (holds events until it's gone)
    const golden = tapRng() < ROLLER_GOLD;
    run.rollers++;
    if (tapRng() < TAPS) { run.income.rollers += smash(golden); tr.busy = trand(1.5, ROLLER_TIME); }
    else tr.busy = ROLLER_TIME;
    tr.wait = trand(...ROLLER_EVERY);
  }
}

function simulate(policyName, seed = SEED) {
  const pol = POLICIES[policyName];
  sim.setRng(mulberry32(seed));
  tapRng = mulberry32(seed * 7919 + 13);
  setState(newState());
  sim.giveStarterKit();
  sim.resetRuntime();
  sim.spawn();
  run = { retunes: 0, retuneHits: 0, reforges: 0, builds: 0, scrapSpent: { upgrade: 0, retune: 0, reforge: 0, build: 0, hydro: 0, firmware: 0 }, plants: 0, harvests: 0, hybrids: 0, grafts: 0, graftLog: [], stuckUps: 0, stuckGates: 0, modules: 0, patches: 0, crawlerRuns: 0, mats: { crawler: 0, drops: 0 }, origin: {}, escapes: 0, sigs: 0, finished: false, lastRetry: -Infinity, income: { kills: 0, rollers: 0, rush: 0 }, killLog: [], rush: [], rollers: 0, rollerParts: 0, rows: [], milestones: {}, walls: [], gates: [], gate: null, farmT: null };

  const end = HOURS * 3600;
  let t = 0, nextCheck = 0, nextReport = 0, lastMax = state.maxLvl, lastProgressT = 0;
  // A wall = no new stage for this long. For "returning", offline gaps are expected, so a wall means
  // a whole cycle (session + offline) went by without progress.
  const wallAfter = pol.cycle === Infinity ? 30 * 60 : pol.cycle + pol.online;
  const watching = TAPS != null && pol.check < 3600;
  tapsReset();

  const record = () => run.rows.push({
    policy: policyName, hours: +(t / 3600).toFixed(2), maxStage: state.maxLvl,
    where: `${zoneOf(state.maxLvl) + 1}-${stageOf(state.maxLvl)}`, level: state.level,
    scrap: Math.round(state.scrap), deaths: state.deaths, escapes: run.escapes,
    gear: Object.keys(SLOTS).map(k => state.equipped[k] ? RLETTER[state.equipped[k].r] + '+' + state.equipped[k].up : '-').join(' '),
  });
  const progress = () => {
    if (state.maxLvl === lastMax && !run.finished) return;
    const g = run.gate;
    if (g && (state.maxLvl > g.stage || run.finished)) {
      // Counterfactual: the gear we had when we got stuck, at today's drone level.
      const levelsAlone = !g.okAtStart && sim.fightEstimate(g.stage, sim.calcStats(g.gear, state.level)).ok;
      const before = new Set(Object.values(g.gear).filter(Boolean).map(it => it.id));
      const newParts = Object.values(state.equipped).filter(it => it && !before.has(it.id)).length;
      // Counterfactual 2: the parts we owned when stuck, with today's Workshop work (retune / re-forge)
      // but their old upgrade levels, at the old drone level. If that wins, the Outpost (scrap) broke it.
      // Grafts stay as they were, so the Outpost gets no credit for the greenhouse.
      const worked = g.pool.map(old => { const now = sim.ownedPart(old.id); return now ? { ...now, up: old.up, graft: old.graft } : old; });
      const wins = pool => sim.fightEstimate(g.stage, sim.calcStats(bestGear(g.stage, pool, g.level), g.level)).ok;
      const outpostAlone = !g.okAtStart && !levelsAlone && wins(worked);
      // Counterfactual 3 (plan 5.5): the parts exactly as they were when stuck, plus only today's grafts,
      // at the old drone level. If that wins, Hydroponics (sap) broke the gate. Target: 0.
      const grafted = g.pool.map(old => { const now = sim.ownedPart(old.id); return now ? { ...old, graft: now.graft } : old; });
      const hydroAlone = !g.okAtStart && !levelsAlone && wins(grafted);
      const grafts = Object.values(state.equipped).filter(it => it && it.graft).length;
      run.gates.push({ stage: g.stage, dur: t - g.from, levels: state.level - g.level, newParts, levelsAlone, outpostAlone, hydroAlone, grafts, okAtStart: g.okAtStart, farmed: g.farmed, power: power(g.stage, gateGear(g.stage), state.level) });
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
      expedStep('long');
      state.lastSave = 0;
      sim.offlineProgress(gap * 1000);
      t += gap;
      sim.resetRuntime();
      sim.spawn();
      tapsReset();
      nextCheck = t;
      while (nextReport <= t) { record(); nextReport += REPORT_MIN * 60; }
      continue;
    }
    if (t >= nextCheck) { botCheck(t); nextCheck = t + pol.check; }
    sim.tick(TICK);
    if (t < HOLD_H * 3600 && state.maxLvl > HOLD_LVL) { state.maxLvl = HOLD_LVL; state.lvl = Math.min(state.lvl, HOLD_LVL); }
    if (watching) tapsStep(t, TICK);
    t += TICK;
    if (t - (run.killLog.at(-1)?.[0] ?? -60) >= 60) run.killLog.push([t, run.income.kills]);
    progress();
    if (t >= nextReport) { record(); nextReport += REPORT_MIN * 60; }
  }
  if (run.finished) { run.milestones[ZONES.length] = t; progress(); }
  if (t - lastProgressT > wallAfter && !run.finished) run.walls.push({ stage: lastMax, from: lastProgressT, dur: t - lastProgressT, open: true });
  if (run.gate) run.gates.push({ stage: run.gate.stage, dur: t - run.gate.from, open: true, farmed: run.gate.farmed, power: power(run.gate.stage, gateGear(run.gate.stage), state.level) });
  record();
  const eq = Object.values(state.equipped).filter(Boolean);
  const drone = { level: state.level, up: Math.round(eq.reduce((n, it) => n + it.up, 0) / (eq.length || 1)), sigs: eq.filter(it => it.sig).length };
  return { policy: botNames.length > 1 ? `${botName}/${policyName}` : policyName, t, ...run, fused: state.workshop.fused, donors: state.workshop.donors || 0,
    outpost: { ...state.outpost }, found: state.hydro.found.length, end: drone, ach: state.ach.got.length, mods: { ...state.exped.mods }, fw: { ...state.fw.lv } };
}

// ---------------- Report ----------------
// --taps: where the scrap came from, and what one Roll Rush is worth (minutes of kill income at the time).
function tapsLine(rs) {
  const sum = k => rs.reduce((n, r) => n + r.income[k], 0), all = sum('kills') + sum('rollers') + sum('rush') || 1;
  const ev = rs.flatMap(r => r.rush), q = (xs, f) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * f)] : 0; };
  const mins = ev.map(e => e.mins), hit = ev.reduce((n, e) => n + e.hit, 0), tot = ev.reduce((n, e) => n + e.n, 0);
  return `  taps ${TAPS}: scrap from kills ${(sum('kills') / all * 100).toFixed(1)}% · rollers ${(sum('rollers') / all * 100).toFixed(1)}% · Roll Rush ${(sum('rush') / all * 100).toFixed(1)}%` +
    ` · ${(rs.reduce((n, r) => n + r.rollers, 0) / rs.length).toFixed(0)} rollers + ${(ev.length / rs.length).toFixed(1)} rushes per run` +
    (ev.length ? ` · ${(tot / ev.length).toFixed(1)} rollers/rush (${Math.round(hit / tot * 100)}% hit)` +
      ` · a rush = ${q(mins, 0.5).toFixed(1)} min of kill income (p10 ${q(mins, 0.1).toFixed(1)} · p90 ${q(mins, 0.9).toFixed(1)} · max ${q(mins, 1).toFixed(1)})` : '') +
    ` · ${(rs.reduce((n, r) => n + r.rollerParts, 0) / rs.length).toFixed(1)} golden parts per run`;
}
const stageName = lvl => `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl) === 10 ? 'boss' : stageOf(lvl)}`;

// --seeds a-b: every policy on every seed, then one table (median and range per policy).
if (args.seeds) {
  const [a, b = a] = String(args.seeds).split('-').map(Number);
  const seeds = Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const med = xs => { const s = [...xs].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
  const span = xs => xs.length ? `${fmtTime(med(xs))} (${fmtTime(Math.min(...xs))}–${fmtTime(Math.max(...xs))})` : '—';
  console.log(`seeds ${a}–${b} · ${HOURS}h cap · ${OUTPOST ? 'Outpost' : 'no Outpost'} · ${HYDRO ? 'Hydroponics' : 'no Hydroponics'}`);
  // --knockouts (plan 6.3): the same seeds with one system switched off at a time. Each row compares
  // seed by seed with the full bot (a run that doesn't finish counts as the whole cap).
  if (args.knockouts) {
    const KOS = {
      upgrades:   { upgrade: 0, stuckUpgrade: 0 },
      're-forge': { reforge: null },
      retune:     { retune: false },
      fusing:     { fuse: false },
      buildings:  { build: false },
      greenhouse: { greenhouse: false },
      'boss loadout': { loadouts: false },
    };
    // System dependence (plan 6.6): switching off a system the bot uses should leave it stuck (no finish
    // within the cap on any seed: ✔). Short of that it should at least cost DEPEND of its median run (·);
    // less is ✘. Casual is exempt: it uses next to nothing by design.
    const DEPEND = 10;
    const cap = HOURS * 3600, timeOf = r => (r.finished ? r.t : cap);
    for (const [bn, p] of botNames.flatMap(bn => chosen.map(p => [bn, p]))) {
      BOT = BOTS[bn]; botName = bn;
      const base = seeds.map(s => simulate(p, s)), bt = base.map(timeOf);
      console.log(`\n${bn} · ${p} knockouts       full run (range)                   not done   vs full bot, per seed (median · worst)${bn === 'casual' ? '' : `   median run (✔ stuck on every seed · ≥ +${DEPEND}% slower ✘ less)`}`);
      console.log(`  ${'(full bot)'.padEnd(14)} ${span(base.filter(r => r.finished).map(r => r.t)).padEnd(34)} ${String(base.length - base.filter(r => r.finished).length).padStart(8)}`);
      for (const [name, ko] of Object.entries(KOS)) {
        // Skip a system this bot doesn't use anyway.
        if (Object.entries(ko).every(([k, v]) => BOTS[bn][k] === v || (!BOTS[bn][k] && !v))) continue;
        BOT = { ...BOTS[bn], ...ko };
        const rs = seeds.map(s => simulate(p, s)), d = rs.map((r, i) => timeOf(r) - bt[i]);
        const sd = x => `${x < 0 ? '−' : '+'}${fmtTime(Math.abs(x))}`;
        const share = Math.round((med(rs.map(timeOf)) / med(bt) - 1) * 100);
        const stuck = rs.filter(r => !r.finished).length;
        const dep = bn === 'casual' ? '' : `   ${share >= 0 ? '+' : ''}${share}% ${stuck === rs.length ? '✔' : share >= DEPEND ? '·' : '✘'}`;
        console.log(`  ${name.padEnd(14)} ${span(rs.filter(r => r.finished).map(r => r.t)).padEnd(34)} ${String(rs.length - rs.filter(r => r.finished).length).padStart(8)}   ${sd(med(d))} · ${sd(Math.max(...d))}${dep}`);
      }
    }
    process.exit(0);
  }
  const medRun = {}, notDone = {};
  for (const [bn, p] of botNames.flatMap(bn => chosen.map(p => [bn, p]))) {
    BOT = BOTS[bn]; botName = bn;
    const rs = seeds.map(s => simulate(p, s));
    const done = rs.filter(r => r.finished), gates = rs.flatMap(r => r.gates);
    const longest = rs.map(r => r.gates.reduce((m, g) => Math.max(m, g.dur), 0) / (r.finished ? r.t : HOURS * 3600));
    const zone = z => span(rs.map(r => r.milestones[z]).filter(x => x != null));
    console.log(`\n${bn} · ${p}: full run ${span(done.map(r => r.t))}${done.length < rs.length ? `, ${rs.length - done.length} not done` : ''}`);
    console.log(`  at the end: level ${med(rs.map(r => r.end.level))} · upgrades +${med(rs.map(r => r.end.up))} per part · ${med(rs.map(r => r.end.sigs))}/5 signature parts equipped · ${med(rs.map(r => r.reforges))} re-forges (${med(rs.map(r => r.donors))} donors) · ${med(rs.map(r => r.retunes))} retunes · ${med(rs.map(r => r.builds))} builds (W${med(rs.map(r => r.outpost.workshop))}) · ${med(rs.map(r => r.fused))} fusions · ${med(rs.map(r => r.ach))} achievements`);
    if (BOT.stuckUpgrade) console.log(`  had to upgrade when stuck: ${rs.filter(r => r.stuckGates).length}/${rs.length} runs, ${rs.reduce((n, r) => n + r.stuckGates, 0)} gates, ${rs.reduce((n, r) => n + r.stuckUps, 0)} upgrades`);
    console.log(`  zones: ${ZONES.map((zz, i) => `${zz.name} ${zone(i + 1)}`).join(' · ')}`);
    // Time spent in each zone (median per seed), for the hazard zones' patched / unpatched check (plan C2.3).
    const inZone = z => span(rs.map(r => r.milestones[z + 1] != null && (z ? r.milestones[z] : 0) != null ? r.milestones[z + 1] - (z ? r.milestones[z] : 0) : null).filter(x => x != null));
    console.log(`  time in zone: ${ZONES.map((zz, i) => `${zz.name} ${inZone(i)}`).join(' · ')}`);
    console.log(`  gates ${gates.length} · levels alone ${gates.filter(g => g.levelsAlone).length} · Outpost alone ${gates.filter(g => g.outpostAlone).length} · Hydroponics alone ${gates.filter(g => g.hydroAlone).length} · longest gate ≤ ${Math.round(Math.max(...longest) * 100)}% (median ${Math.round(med(longest) * 100)}%)`);
    // Power breakdown (plan 6.2): median share of the gain per layer, for the boss gates of each zone.
    if (!args['no-power']) for (const k of ['dmg', 'tough']) {
      console.log(`  ${k === 'dmg' ? 'damage' : 'toughness'} share at boss gates  ${STEPS.map(l => LAYER_NAME[l].padStart(10)).join('')}   total`);
      for (let z = 0; z < ZONES.length; z++) {
        const ps = gates.filter(g => g.power && zoneOf(g.stage) === z && stageOf(g.stage) === 10).map(g => g.power);
        if (!ps.length) continue;
        const sh = ps.map(p => shares(p, k));
        const total = med(ps.map(p => STEPS.reduce((n, l) => n * p[l][k], 1)));
        console.log(`    ${ZONES[z].name.padEnd(30)}${STEPS.map(l => pct(med(sh.map(s => s[l]))).padStart(10)).join('')}   ×${fmt(total)} (${ps.length})`);
      }
    }
    const flagged = rs.flatMap((r, i) => r.gates.filter(g => g.hydroAlone).map(g => `seed ${seeds[i]} ${stageName(g.stage)} (${fmtTime(g.dur)})`));
    if (flagged.length) console.log(`  Hydroponics alone: ${flagged.join(', ')}`);
    const tot = k => rs.reduce((n, r) => n + r[k], 0);
    const sp = rs.reduce((o, r) => { for (const k in r.scrapSpent) o[k] = (o[k] || 0) + r.scrapSpent[k]; return o; }, {}), all = Object.values(sp).reduce((x, y) => x + y, 0) || 1;
    console.log(`  greenhouse per run: ${(tot('harvests') / rs.length).toFixed(1)} harvests · ${(tot('hybrids') / rs.length).toFixed(1)} hybrids · ${(tot('grafts') / rs.length).toFixed(1)} grafts · book ${med(rs.map(r => r.found))} found · Hydroponics L${med(rs.map(r => r.outpost.hydro))}`);
    const gl = {};
    for (const r of rs) for (const x of r.graftLog) gl[x] = (gl[x] || 0) + 1;
    if (HYDRO) console.log(`  grafts made: ${Object.entries(gl).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ×${n}`).join(', ') || 'none'}`);
    if (TAPS != null) console.log(tapsLine(rs));
    if (EXPED && rs.some(r => r.crawlerRuns)) console.log(`  expeditions per run: ${med(rs.map(r => r.crawlerRuns))} Crawler runs · materials ${med(rs.map(r => r.mats.crawler))} from the Crawler + ${med(rs.map(r => r.mats.drops))} dropped · ${med(rs.map(r => r.modules))} module levels (${Object.keys(MODULES).map(m => `${m[0].toUpperCase()}${med(rs.map(r => r.mods[m]))}`).join(' ')})`);
    if (FIRMWARE_ON && rs.some(r => r.patches)) console.log(`  firmware per run: ${med(rs.map(r => r.patches))} patch levels · ${PATCHES.map(id => [id, med(rs.map(r => r.fw[id] || 0))]).filter(([, l]) => l).map(([id, l]) => `${id} ${l}${patchMax(id) > 1 ? '' : '✓'}`).join(' · ')}`);
    console.log(`  scrap spent: ${Object.entries(sp).map(([k, v]) => `${k} ${(v / all * 100).toFixed(1)}%`).join(' ')}`);
    (medRun[p] ||= {})[bn] = med(rs.map(r => (r.finished ? r.t : HOURS * 3600)));
    (notDone[p] ||= {})[bn] = rs.length - done.length;
  }
  // Playstyle parity (plan 6.6): the routes that use the systems (optimiser, sig) finish within PARITY of
  // each other. Casual skips the Outpost and the greenhouse, so it gets stuck (plan 6.6: you only finish by
  // using the systems). Median run per bot; not done = the cap.
  const PARITY = 30;
  if (botNames.length > 1) {
    console.log(`\n=== Playstyle parity (median run; not done counts as ${HOURS}h; target: optimiser and sig within ${PARITY}%, casual stuck: it skips the Outpost) ===`);
    for (const p of chosen) {
      const m = medRun[p], sys = Object.entries(m).filter(([bn]) => bn !== 'casual').map(([, t]) => t);
      const best = Math.min(...Object.values(m)), gap = (x, y) => Math.round((Math.max(x, y) / Math.min(x, y) - 1) * 100);
      const spread = sys.length > 1 ? gap(Math.max(...sys), Math.min(...sys)) : 0;
      const cas = 'casual' in m ? `  ·  casual ${notDone[p].casual === seeds.length ? 'stuck ✔' : `finishes on ${seeds.length - notDone[p].casual} seed${seeds.length - notDone[p].casual > 1 ? 's' : ''} ✘`}` : '';
      console.log(`${p}: ${Object.entries(m).map(([bn, t]) => `${bn} ${fmtTime(t)}${t > best ? ` (+${gap(t, best)}%)` : ''}`).join(' · ')}` +
        `  →  systems spread ${spread}% ${spread <= PARITY ? '✔' : '✘'}${cas}`);
    }
  }
  process.exit(0);
}
const results = [];
for (const [bn, p] of botNames.flatMap(bn => chosen.map(p => [bn, p]))) {
  BOT = BOTS[bn]; botName = bn;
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

console.log(`\n=== Gates (stuck ${WALL_FAILS}× at the frontier; seed ${SEED}) ===`);
for (const r of results) {
  const total = r.finished ? r.t : HOURS * 3600;
  const longest = r.gates.reduce((m, g) => Math.max(m, g.dur), 0);
  const byLevels = r.gates.filter(g => g.levelsAlone).length;
  const luck = r.gates.filter(g => g.okAtStart).length;
  const byOutpost = r.gates.filter(g => g.outpostAlone).length;
  const byHydro = r.gates.filter(g => g.hydroAlone).length;
  console.log(`${r.policy}: ${r.gates.length} gates · ${byLevels} broken by levels alone · ${byOutpost} by the Outpost alone · ${byHydro} by Hydroponics alone · ${luck} were bad luck (gear already enough) · longest ${fmtTime(longest)} (${Math.round(longest / total * 100)}% of run) · ${r.escapes} escapes · ${r.sigs} signature drops`);
  const sp = r.scrapSpent, all = Object.values(sp).reduce((a, b) => a + b, 0) || 1;
  console.log(`  outpost: ${r.retunes} retunes (${r.retuneHits} to the weakness) · ${r.reforges} re-forges · ${r.fused} fusions · ${r.builds} builds (W${r.outpost.workshop} R${r.outpost.recycler}) · scrap spent: ` +
    Object.entries(sp).map(([k, v]) => `${k} ${Math.round(v / all * 100)}%`).join(' '));
  if (TAPS != null) console.log(tapsLine([r]));
  if (HYDRO) console.log(`  greenhouse: Hydroponics L${r.outpost.hydro} · ${r.plants} planted · ${r.harvests} harvests · ${r.hybrids} hybrids · book ${r.found} · ${r.grafts} grafts${r.graftLog.length ? ` (${r.graftLog.join(', ')})` : ''}`);
  if (args.quiet) continue;
  for (const g of r.gates) {
    console.log(`  ${stageName(g.stage).padEnd(22)} ${fmtTime(g.dur).padStart(8)}  ${g.open ? 'still stuck' : `+${g.levels} lv, ${g.newParts} new parts${g.levelsAlone ? ' — LEVELS ALONE would do' : g.outpostAlone || g.hydroAlone ? ` — ${[g.outpostAlone && 'OUTPOST', g.hydroAlone && 'HYDROPONICS'].filter(Boolean).join(' or ')} ALONE would do` : g.okAtStart ? ' — gear was already enough' : ''}`}  farmed ${g.farmed}×`);
    if (g.power) console.log(`      damage    ${powerLine(g.power, 'dmg')}\n      toughness ${powerLine(g.power, 'tough')}`);
  }
}

console.log(`\n=== Time to clear each zone (seed ${SEED}, ${HOURS}h cap) ===`);
console.log('zone'.padEnd(16) + results.map(r => (' ' + r.policy).padStart(18)).join(''));
for (let z = 1; z <= ZONES.length; z++) {
  console.log(ZONES[z - 1].name.padEnd(16) + results.map(r => (r.milestones[z] != null ? fmtTime(r.milestones[z]) : '—').padStart(18)).join(''));
}
console.log('furthest'.padEnd(16) + results.map(r => (r.finished ? 'done' : `${zoneOf(r.rows.at(-1).maxStage) + 1}-${stageOf(r.rows.at(-1).maxStage)}`).padStart(18)).join(''));

if (args.csv) {
  const rows = results.flatMap(r => r.rows);
  const cols = Object.keys(rows[0]);
  writeFileSync(args.csv, [cols.join(','), ...rows.map(r => cols.map(c => JSON.stringify(r[c])).join(','))].join('\n') + '\n');
  console.log(`\nWrote ${rows.length} rows to ${args.csv}`);
}
