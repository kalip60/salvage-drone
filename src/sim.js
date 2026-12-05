// The simulation: combat, loot, inventory, progression. Pure logic — no DOM.
// Side effects the player should see are announced with emit(); see events.js.

import {
  DMG, RARITIES, SLOTS, ARM_NAMES, ZONES, MAX_LVL, KILLS_PER_STAGE, cargoMax, OFFLINE_CAP,
  REBOOT_TIME, TRAVEL_TIME, BOSS_TIME, BOSS_RESPAWN, WALL_FAILS, zoneOf, stageOf, enemyHp, enemyAtk, killXp,
  killScrap, xpNeeded, salvageValue, upgradeCost, itemStats, itemScore, lootTable, dropChanceWith,
  droneHp, droneAtk, partLevel, SIGNATURES, SIG_MIN_RARITY, SIG_STAT_MULT, BOSS_GATE, MASTERY_NAMES, masteryTier,
  TUTORIAL, TUTORIAL_DROPS, OBJECTIVES, objReward, rollerScrap, ELITE_HP, ELITE_ATK, ELITE_MIN_RARITY, ELITE_ILVL, isElite, eliteOf, stageWeak,
  storyOf, TIPS, fullKit, retuneOffers, retuneCost, reforgeCap, reforgeCost, needsDonor, donorOk, BUILDINGS, buildCost, buildCap,
  fuseIlvlBonus, fuseKeepChance, FUSE_COUNT, fusable, fuseGroups, STAT_KEYS, lineCount, lineValue, rescaleStats,
  BAL, HYDRO_ZONE, SEEDS, FIRST_SEED, SEED_SPARE, SAP_MIN, SAP_MAX, plantProgress,
  hydroOpen, seedOfZone, seedChance, SEED_DROP, GRAFT_SAP, graftable, graftPerks, RUST_STACKS, HASTE_TIME,
  troughNB, crossOdds, hybridOf, canCross, bookScrap, troughCount, regridTroughs, growSpeed,
  VAULT_ZONE, VAULT_SEEDS, PACKS, packCost, GROW_PACK, achBonus, CHAPTERS, chapterOf, isFinale,
  EXPED_ZONE, expedOpen, MATERIALS, MAT, runLength, routeFactor, treadsTime, cargoMult, scannerMult, toolSockets, MODULES, MODULE_MAX,
  moduleCost, TOOLS, DRILL_BONUS, CACHE_MIN_R, CACHE_PRECURSOR, HAUL_RATE, CONTACTS, START_CONTACTS, FAV_BONUS, BOOST_BONUS, tradeScrap, MAT_DROP, MAT_DROP_N,
  FW_RINGS, FIRMWARE, PATCHES, patchMax, patchCost, fwBonus, ringOpen, offlineCap, loadoutSlots,
  hazardOf, hazardPatched, SPORE_EVERY, SPORE_MAX, SPORE_REGEN, SPORE_DOT, STATIC_FILL, STATIC_TOTEM, STATIC_STUN,
  STATIC_HIT, STATIC_CHARGE, VACUUM_SPD, THIN_AIR, outpostOpen,
} from './data.js';
import { checkAchievements } from './achievements.js';
import { state } from './state.js';
import { emit } from './events.js';
import { gaReached, gaBossFight } from './analytics.js';
import { earn, spend, failed, cleared, bossFirstKill, tickTrack } from './track.js';
import { fmt, fmtTime } from './util.js';

// ---- RNG (seedable so the balance simulator is reproducible) ----
let rng = Math.random;
export function setRng(fn) { rng = fn; }
const rand = (a, b) => a + rng() * (b - a);
const pick = arr => arr[Math.floor(rng() * arr.length)];

// ---- Runtime (not saved) ----
// `roller`: a scrap roller is fully on screen and untouched (rollers.js sets it; the roller tip waits for it).
// `event`: id of the random event being announced or running, or null (happenings.js; its tip waits for it).
// `hz`: the zone hazard in the current fight (plan C2.3), cleared when a fight starts: stacks / sporeT
// (spore stacks, time toward the next) · meter (static, 0–1) · stun (seconds Scrappy can't attack) ·
// charged (Grounding: the next hit is arc-charged) · moveT (time toward the boss's hazard move) · purge
// (seconds left of the Airlock Purge).
const freshHz = () => ({ stacks: 0, sporeT: 0, meter: 0, stun: 0, charged: false, moveT: 0, purge: 0 });
export const rt = { hp: 1, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0, roller: false, event: null, haste: 0, hz: freshHz() };
export function resetRuntime() {
  Object.assign(rt, { hp: calcStats().hp, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0, haste: 0, hz: freshHz() });
}

const log = (html, cls = '') => emit('log', html, cls);

// ============================================================
//  Items
// ============================================================
// Weighted pick: returns an index into `chances` (which should sum to ~1).
function rollIndex(chances) {
  let roll = rng();
  for (let i = 0; i < chances.length; i++) { roll -= chances[i]; if (roll < 0) return i; }
  return chances.length - 1;
}

// Roll one part from the stage's loot table. `slot` forces the slot (arm type still follows the table).
// `tier` is the boss mastery tier for boss stages. `minR` (rarity floor) and `ilvl` (extra item
// levels) are for elite first-defeat drops.
export function makeItem(lvl, slot, tier = 0, { minR = 0, ilvl = 0 } = {}) {
  const table = lootTable(lvl, tier);
  const pool = slot ? table.parts.filter(p => p.slot === slot) : table.parts;
  const tot = pool.reduce((a, p) => a + p.chance, 0);
  const kind = pool[rollIndex(pool.map(p => p.chance / tot))];
  const r = Math.max(minR, rollIndex(table.rarities));
  return rollPart(kind.slot, r, partLevel(lvl, tier) + ilvl, kind.dmg);
}
// A fresh random part of a known slot, rarity, item level and (arms) damage type: rolled stats and name.
// Its stat lines: the slot's main stat, plus lineCount(r) - 1 random others (no repeats).
function rollLines(slot, r) {
  const main = SLOTS[slot].main, pool = STAT_KEYS.filter(k => k !== main), lines = [main];
  while (lines.length < lineCount(r) && pool.length) lines.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return lines;
}
// Stats for these lines (the first is the main one). `roll` gives each line its random factor.
function lineStats(lines, r, il, mult = 1, roll = () => 1) {
  const stats = {};
  lines.forEach((k, i) => { stats[k] = lineValue(k, il, r, i === 0) * mult * roll(); });
  return stats;
}
function rollPart(slot, r, il, dmg) {
  const rar = RARITIES[r];
  const stats = lineStats(rollLines(slot, r), r, il, 1, () => rand(0.8, 1.2));
  const item = { id: state.nextId++, slot, r, lvl: il, up: 0, stats };
  let noun;
  if (dmg) {
    item.dmg = dmg;
    noun = pick(ARM_NAMES[dmg]);
  } else noun = pick(SLOTS[slot].nouns);
  item.name = `${pick(rar.prefix)} ${noun}`;
  return item;
}

// A tutorial part: fixed slot, type, rarity, stat lines and name; average stats (no roll) for its stage.
function makeFixedItem(def, lvl, ilvl = 0) {
  const il = partLevel(lvl) + ilvl;
  const stats = lineStats(def.lines || [SLOTS[def.slot].main], def.r, il);
  const item = { id: state.nextId++, slot: def.slot, r: def.r, lvl: il, up: 0, stats, name: def.name };
  if (def.dmg) item.dmg = def.dmg;
  return item;
}

// A boss signature part: fixed name, slot and perk; stats like a boss drop, at least Refurbished.
export function makeSignature(key, lvl, tier = 0) {
  const sig = SIGNATURES[key];
  const r = Math.max(SIG_MIN_RARITY, rollIndex(lootTable(lvl, tier).rarities));
  const il = partLevel(lvl, tier);
  const stats = lineStats(rollLines(sig.slot, r), r, il, SIG_STAT_MULT * BAL.sigMult, () => rand(0.9, 1.1));
  const item = { id: state.nextId++, slot: sig.slot, r, lvl: il, up: 0, stats, sig: key, name: sig.name };
  if (sig.dmg) item.dmg = sig.dmg;
  state.sigsFound[key] = (state.sigsFound[key] || 0) + 1;   // the loot table previews found ones
  return item;
}

// Starting kit: a junk arm so the first fights feel snappy.
export function giveStarterKit() {
  state.equipped.arm = { id: state.nextId++, slot: 'arm', r: 0, lvl: 1, up: 0, dmg: 'kinetic', name: 'Bent Nail Driver', stats: { atk: 3 } };
}

// ============================================================
//  Stats
// ============================================================
// Drone stats from level + parts. Both default to the live state; the simulator passes other gear
// to ask "what if". `s.perks` sums the perks of equipped signature parts and grafts (plan 5.2).
export function calcStats(equipped = state.equipped, level = state.level) {
  const L = level;
  const s = {
    hp: droneHp(L), atk: droneAtk(L), def: 1 + (L - 1) * 0.5,
    regen: 0.5 + (L - 1) * 0.1, spd: 0, crit: 5, find: 0, scrap: 0, xp: 0,
  };
  const perks = {};
  for (const slot in equipped) {
    const it = equipped[slot];
    if (!it) continue;
    const st = itemStats(it);
    for (const k in st) s[k] += st[k];
    if (it.sig) { const g = SIGNATURES[it.sig]; perks[g.perk] = (perks[g.perk] || 0) + g.value; }
  }
  // Grafts (plan 5.2; hybrids 5.3 carry two perks): the same perk from two grafts doesn't stack —
  // the stronger counts. The seed book adds a little Scrap Gain.
  const grafts = {};
  for (const slot in equipped) {
    const it = equipped[slot];
    if (it && it.graft && SEEDS[it.graft]) for (const g of graftPerks(it, state)) grafts[g.perk] = Math.max(grafts[g.perk] || 0, g.v);
  }
  for (const k in grafts) {
    if (k === 'find') s.find += grafts[k]; else perks[k] = (perks[k] || 0) + grafts[k];
  }
  s.scrap += bookScrap(state);
  // Achievements: a % of Max HP, Attack and Regen; points on the stats that already are percentages.
  // Firmware (plan C2.2) works the same way, as its own multiplier, and its keystones add perks.
  const ach = achBonus(state), fw = fwBonus(state);
  for (const k in fw.perks) perks[k] = (perks[k] || 0) + fw.perks[k];
  for (const k of ['crit', 'find', 'scrap', 'xp', 'spd']) s[k] += (ach[k] || 0) + (fw.b[k] || 0);
  const fwMult = k => Math.max(0.1, 1 + (fw.b[k] || 0) / 100);
  s.regen *= (1 + (ach.regen || 0) / 100) * fwMult('regen');
  s.hp *= (1 + ((perks.hpPct || 0) + (ach.hp || 0)) / 100) * fwMult('hp');
  s.atk *= (1 + ((perks.atkPct || 0) + (ach.atk || 0)) / 100) * fwMult('atk');
  s.perks = perks;
  s.crit = Math.min(s.crit, 75);
  s.dmgType = equipped.arm ? equipped.arm.dmg : 'kinetic';
  s.interval = 1.4 / (1 + s.spd / 100);
  s.critMult = 2 + (perks.critDmg || 0) / 100;
  s.bossTime = BOSS_TIME + (perks.bossTime || 0);
  return s;
}

// ============================================================
//  Enemies & combat
// ============================================================
// `avg` = no random rolls (estimates). `foe` picks a specific enemy type (default: random / the
// boss / the elite).
export function makeEnemy(lvl, avg = false, foe = null) {
  const z = ZONES[zoneOf(lvl)];
  const boss = stageOf(lvl) === 10, elite = isElite(lvl);
  const t = foe || (boss ? z.boss : elite ? eliteOf(zoneOf(lvl)) : pick(z.enemies));
  const hp = enemyHp(lvl) * (boss ? bossHpMult(lvl) : elite ? ELITE_HP * (z.elite.hpX || 1) : 1) * (avg ? 1 : rand(0.9, 1.1));
  // Normal enemies take the stage's weakness; a resistance to that same type doesn't apply.
  const sw = boss || elite ? null : { weak: stageWeak(lvl), resist: t.resist === stageWeak(lvl) ? undefined : t.resist };
  return {
    ...t, ...sw, boss, elite, lvl, zone: zoneOf(lvl), hp, maxHp: hp,
    atk: enemyAtk(lvl) * (boss ? 1.5 * (z.boss.atkX || 1) : elite ? ELITE_ATK * (z.elite.atkX || 1) : 1), def: lvl * 0.4,
    interval: boss ? 2.4 : 2.0, timer: 0,
    timeLeft: boss ? BOSS_TIME : Infinity, timeMax: boss ? BOSS_TIME : Infinity,
  };
}
// Boss HP as a multiple of a normal enemy at its stage. The first boss (the tutorial boss) stays
// softer so Zone 1 keeps its ~7 min; later bosses are tougher so each gate needs real farming (plan 4.4).
export const BOSS_HP = 11;
export const FIRST_BOSS_HP = 8;
// A boss's own `hpX` (data.js ZONES) scales it on top, as `atkX` does its attack (makeEnemy).
// An elite's own `hpX` / `atkX` (ZONES[z].elite) scale ELITE_HP / ELITE_ATK the same way.
export const bossHpMult = lvl => (zoneOf(lvl) === 0 ? FIRST_BOSS_HP : BOSS_HP * BAL.bossHp) * (ZONES[zoneOf(lvl)].boss.hpX || 1);

export function hitDamage(s, e) {
  let mult = 1, tag = '';
  const p = s.perks || {};
  if (s.dmgType === e.weak) { mult = BAL.weakMult * (1 + (p.weakDmg || 0) / 100); tag = 'weak'; }
  else if (s.dmgType === e.resist) { mult = 0.6 + 0.4 * Math.min(100, p.resistUp || 0) / 100; tag = 'resist'; }
  // Armoured bosses (plan 6.6): only their weakness gets through properly.
  if (e.armor && s.dmgType !== e.weak) { mult *= BAL.armor; tag = 'resist'; }
  if (e.boss && p.bossDmg) mult *= 1 + p.bossDmg / 100;
  if (p.rust && e.rust) mult *= 1 + p.rust * e.rust / 100;
  // The Orbital Elevator's thin air (plan C2.3): fire burns weakly there, patched or not.
  if (s.dmgType === 'thermal' && hazardId(e.zone) === 'vacuum') mult *= THIN_AIR;
  // An unpatched hazard shields the zone's boss completely: a hard gate only Firmware opens.
  if (hazardShield(e)) { mult = 0; tag = 'shield'; }
  return { dmg: Math.max(s.atk * 0.2, s.atk - e.def) * mult, tag };
}
// True if this boss is shielded by its zone's hazard (the patch isn't installed).
export const hazardShield = e => !!e && e.boss && !!hazardOf(e.zone) && !hazardPatched(state, hazardOf(e.zone));
// HP per second a self-repairing boss gets back with `rust` stacks on it.
export const repairRate = (e, rust) => (e.repair ? e.maxHp * BAL.repair * Math.max(0, 1 - rust / RUST_STACKS) : 0);
export const takenDamage = (s, e) =>
  Math.max(e.atk * 0.15, e.atk - s.def) * (1 - ((s.perks && s.perks.dmgTaken) || 0) / 100);

// ---- Hazards (plan C2.3): spores, static and vacuum in zones 8–10 (data.js HAZARDS) ----
const hazardId = z => (hazardOf(z) || {}).id;
// One step of the fight's hazard (from tick). Returns Scrappy's attack-speed multiplier.
function hazardStep(s, e, dt) {
  const h = hazardOf(e.zone), z = rt.hz;
  if (!h) return 1;
  const safe = hazardPatched(state, h), mv = e.boss && h.move;
  if (mv && (z.moveT += dt) >= mv.every) { z.moveT -= mv.every; bossMove(h, mv, safe); }
  if (h.id === 'spores' && !safe) {
    if ((z.sporeT += dt) >= SPORE_EVERY) { z.sporeT -= SPORE_EVERY; addSpores(1); }
    if (z.stacks >= SPORE_MAX) hazardHurt(s.hp * SPORE_DOT / 100 * dt, false);
  }
  if (h.id === 'static' && (z.meter += dt / STATIC_FILL * (e.hz ? STATIC_TOTEM : 1)) >= 1) arc(s, safe);
  if (h.id === 'vacuum') {
    if (z.purge > 0) z.purge -= dt;
    if (!safe) return z.purge > 0 ? VACUUM_SPD * VACUUM_SPD : VACUUM_SPD;
  }
  return 1;
}
function addSpores(n) {
  const z = rt.hz, before = z.stacks;
  z.stacks = Math.min(SPORE_MAX, z.stacks + n);
  if (z.stacks > before) emit('hazard', 'spores', z.stacks >= SPORE_MAX ? 'full' : 'stack');
}
// Regen left under the spore stacks (only while fighting: stacks clear with the fight).
const sporeRegen = () => (rt.enemy ? Math.max(0, 1 - rt.hz.stacks * SPORE_REGEN / 100) : 1);
function hazardHurt(dmg, show) {
  rt.hp -= dmg;
  if (show) emit('hurt', dmg);
  if (rt.hp <= 0) onDeath();
}
// The static meter is full: unprotected, an arc stuns and hits Scrappy; grounded, it charges the next hit.
function arc(s, safe) {
  rt.hz.meter = 0;
  if (safe) { rt.hz.charged = true; emit('hazard', 'static', 'charge'); return; }
  rt.hz.stun = STATIC_STUN;
  emit('hazard', 'static', 'arc');
  hazardHurt(s.hp * STATIC_HIT / 100, true);
}
// Each Chapter 2 hazard boss has one hazard move. Protected, it does nothing (the Overload still fills the
// meter, which a grounded Scrappy turns into charged hits).
function bossMove(h, mv, safe) {
  emit('hazard', h.id, safe ? 'shrug' : 'move');
  if (h.id === 'spores' && !safe) addSpores(mv.n);
  if (h.id === 'static') rt.hz.meter += mv.fill;
  if (h.id === 'vacuum' && !safe) rt.hz.purge = mv.time;
}
// The hazard's average effect on one fight, for fightEstimate: { dps, dmg, spores(T) } — a multiplier on
// Scrappy's damage per second, extra damage taken per second, and for a fight lasting T s the spores'
// { dmg per second, regen multiplier } averaged over it.
const NO_SPORES = () => ({ dmg: 0, regen: 1 });
function hazardEstimate(e, s) {
  const h = hazardOf(e.zone), out = { dps: 1, dmg: 0, spores: NO_SPORES };
  if (!h) return out;
  const safe = hazardPatched(state, h), mv = e.boss ? h.move : null;
  if (h.id === 'vacuum' && !safe) {
    const p = mv ? mv.time / mv.every : 0;
    out.dps = (1 - p) * VACUUM_SPD + p * VACUUM_SPD * VACUUM_SPD;
  } else if (h.id === 'static') {
    const arcs = (e.hz ? STATIC_TOTEM : 1) / STATIC_FILL + (mv ? mv.fill / mv.every : 0);   // per second
    if (safe) out.dps = 1 + Math.min(1, arcs * s.interval) * STATIC_CHARGE / 100;
    else { out.dps = Math.max(0.1, 1 - arcs * STATIC_STUN); out.dmg = arcs * s.hp * STATIC_HIT / 100; }
  } else if (h.id === 'spores' && !safe) {
    const rate = 1 / SPORE_EVERY + (e.hz ? 1 / e.interval : 0) + (mv ? mv.n / mv.every : 0), tFull = SPORE_MAX / rate;
    out.spores = T => {
      if (!(T > 0)) return NO_SPORES();
      const avg = T <= tFull ? rate * T / 2 : (tFull * SPORE_MAX / 2 + (T - tFull) * SPORE_MAX) / T;
      const full = T <= tFull ? 0 : (T - tFull) / T;
      return { dmg: full * s.hp * SPORE_DOT / 100, regen: Math.max(0, 1 - avg * SPORE_REGEN / 100) };
    };
  }
  return out;
}

// Expected fight against `lvl` with stats `s` (no randomness). For normal stages this is the
// toughest-for-you enemy of the zone. Used by offline progress, farm checks and the simulator.
//   ttk      seconds to kill          survive  seconds of fighting the drone can afford per enemy
//                                              (a normal stage's 8 fights share one HP bar; Infinity = never dies)
//   limit    boss timer (Infinity for normal enemies)
//   ok       the drone wins in time
export function fightEstimate(lvl, s = calcStats()) {
  const z = ZONES[zoneOf(lvl)];
  const foes = stageOf(lvl) === 10 ? [z.boss] : isElite(lvl) ? [eliteOf(zoneOf(lvl))] : z.enemies;
  let worst = null;
  for (const foe of foes) {
    const e = makeEnemy(lvl, true, foe);
    const hit = hitDamage(s, e).dmg;
    const crit = Math.min(s.crit, 100) / 100;
    const pk = s.perks || {};
    const hz = hazardEstimate(e, s);
    // Rust builds up over the first hits (count ~70% of full stacks); haste is up for the share of
    // time that follows a crit within HASTE_TIME.
    const rust = 1 + (pk.rust || 0) * RUST_STACKS * 0.7 / 100;
    const haste = 1 + ((pk.critHaste || 0) / 100) * (1 - Math.pow(1 - crit, HASTE_TIME / s.interval));
    const dps = hit * rust * haste * (1 + crit * (s.critMult - 1)) * (1 + (pk.chain || 0) / 100) / s.interval * hz.dps;
    // Self-repair (Root Process): rust stacks shut it down, so with Rust Moss it's about gone after the first hits.
    const fix = repairRate(e, pk.rust ? RUST_STACKS : 0);
    const ttk = dps > fix ? e.maxHp / (dps - fix) : Infinity;
    const sp = hz.spores(Math.min(ttk, e.boss ? s.bossTime : 60));
    const netIn = takenDamage(s, e) / e.interval + hz.dmg + sp.dmg - s.regen * sp.regen;
    // A normal stage is KILLS_PER_STAGE fights back to back with little time to regen, so the drone
    // has to last the whole stage: its HP is shared across those fights. Heal on kill (Sewer Lotus)
    // tops it up after each kill, so on normal stages it counts as that much extra HP per fight.
    const fights = e.boss ? 1 : KILLS_PER_STAGE;
    const heal = e.boss ? 0 : s.hp * (pk.healKill || 0) / 100;
    const survive = netIn > 0 ? (s.hp + heal * fights) / netIn / fights : Infinity;
    const limit = e.boss ? s.bossTime : Infinity;
    const r = { ttk, survive, limit, ok: ttk < survive && ttk < limit, boss: e.boss };
    if (!worst || r.ttk / Math.min(r.survive, r.limit) > worst.ttk / Math.min(worst.survive, worst.limit)) worst = r;
  }
  return worst;
}

export function tick(dt) {
  state.playTime += dt;
  tickTrack(dt);
  buildTick();
  hydroTick(dt);
  expedTick(dt);
  checkAchievements(dt);
  tutorialStep();
  objective();
  // Loadout sets unlock for good the first time every slot holds a part.
  if (!state.obj.unlocks.includes('loadouts') && fullKit(state)) {
    state.obj.unlocks.push('loadouts');
    log('💾 Every slot filled — <b>loadout sets</b> unlocked under Equipment.', 'big');
  }
  const s = calcStats();
  if (rt.rebootT > 0) {
    rt.rebootT -= dt;
    if (rt.rebootT <= 0) { rt.hp = s.hp; emit('revive'); spawn(); }
    return;
  }
  rt.hp = Math.min(s.hp, rt.hp + s.regen * sporeRegen() * dt);
  if (!rt.enemy) {
    rt.spawnT -= dt;
    if (rt.spawnT <= 0) spawn();
    return;
  }
  const e = rt.enemy;
  const spd = hazardStep(s, e, dt);
  if (!rt.enemy) return;   // the hazard finished Scrappy off
  if (rt.hz.stun > 0) rt.hz.stun -= dt; else rt.pTimer += dt;
  if (rt.haste > 0) rt.haste -= dt;
  const iv = () => s.interval / (rt.haste > 0 && s.perks.critHaste ? 1 + s.perks.critHaste / 100 : 1) / spd;
  while (rt.pTimer >= iv() && rt.enemy) {
    rt.pTimer -= iv();
    playerAttack(s, e);
  }
  if (!rt.enemy) return;
  if (e.boss) {
    e.timeLeft -= dt;
    if (e.timeLeft <= 0) return bossEscaped(e);
  }
  if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + repairRate(e, e.rust || 0) * dt);
  e.timer += dt;
  if (e.timer >= e.interval) {
    e.timer -= e.interval;
    const dmg = takenDamage(s, e) * rand(0.9, 1.1);
    rt.hp -= dmg;
    if (e.boss) e.hurt = true;
    emit('hurt', dmg);
    // Pollen Drones dust Scrappy with spores (plan C2.3).
    if (e.hz && hazardId(e.zone) === 'spores' && !hazardPatched(state, hazardOf(e.zone))) addSpores(1);
    if (rt.hp <= 0) onDeath();
  }
}

export function spawn() {
  autoSwitchLoadout();
  rt.enemy = makeEnemy(state.lvl);
  rt.hz = freshHz();
  if (rt.enemy.boss) rt.enemy.timeLeft = rt.enemy.timeMax = calcStats().bossTime;
  rt.lastEnemy = rt.enemy;
  rt.pTimer = 0;
  emit('spawn', rt.enemy);
}

function playerAttack(s, e) {
  let { dmg, tag } = hitDamage(s, e);
  const crit = rng() * 100 < s.crit;
  if (crit) { dmg *= s.critMult; tag = 'crit'; if (s.perks.critHaste) rt.haste = HASTE_TIME; }
  // Grounding (plan C2.3): a static arc charged this hit.
  const charged = rt.hz.charged;
  if (charged) { rt.hz.charged = false; dmg *= 1 + STATIC_CHARGE / 100; if (!crit) tag = 'arc'; }
  dmg *= rand(0.9, 1.1);
  e.hp -= dmg;
  if (crit) state.life.crits++;
  if (dmg > state.life.bestHit) state.life.bestHit = dmg;
  if (s.perks.rust) e.rust = Math.min(RUST_STACKS, (e.rust || 0) + 1);
  emit('hit', { type: charged ? 'electric' : s.dmgType, dmg, tag });
  if (e.hp > 0 && s.perks.chain && rng() * 100 < s.perks.chain) {
    // Chain strike: a second hit right away (no crit).
    const d2 = hitDamage(s, e).dmg * rand(0.9, 1.1);
    e.hp -= d2;
    emit('hit', { type: s.dmgType, dmg: d2, tag: 'chain' });
  }
  if (e.hp <= 0) onKill(s, e);
}

function onKill(s, e) {
  const xp = killXp(e.lvl, e.boss) * (1 + s.xp / 100);
  const scrap = killScrap(e.lvl, e.boss) * BAL.scrapGain * (1 + s.scrap / 100);
  earn('kills', scrap);
  state.totalKills++;
  let tier = 0;
  if (e.boss) {
    const z = zoneOf(e.lvl);
    tier = masteryTier(state.mastery[z] || 0);
    const first = !state.mastery[z];
    state.bossKills++;
    if (!e.hurt) state.life.flawless++;
    state.mastery[z] = (state.mastery[z] || 0) + 1;
    log(`${e.icon} <b>${e.name}</b> destroyed! +${fmt(scrap)} 🔩`, 'big');
    const nt = masteryTier(state.mastery[z]);
    if (nt > tier) { log(`🏅 ${e.name} mastery <b>${MASTERY_NAMES[nt]}</b> — better boss drops`, 'big'); emit('mastery', z, nt); }
    if (first) { gaBossFight(e, 'Win', s.dmgType); bossFirstKill(z, e.lvl); unlockStory('boss' + z); }
    if (first && z === 0) log('🏚️ <b>Outpost</b> unlocked — its Workshop retunes and re-forges parts.', 'big');
    if (first && z === HYDRO_ZONE) {
      // The Leviathan was guarding a seed: the first one, and the Outpost's greenhouse opens with it.
      addSeed(FIRST_SEED);
      log(`🌱 A <b>${SEEDS[FIRST_SEED].icon} ${SEEDS[FIRST_SEED].name} seed</b>! <b>Hydroponics</b> is open at the Outpost — keep the last plants alive.`, 'big');
      eliteSeedsAtOpen();
    }
    if (first && z === VAULT_ZONE) openVault();
    if (first && z === EXPED_ZONE && expedOpen(state)) {
      expedInit();
      log('📡 The <b>Comms Tower</b> is back online: the 🚚 <b>Expedition Bay</b> is open at the Outpost. Send the Crawler out for materials.', 'big');
    }
    const ring = FW_RINGS.findIndex(r => r.zone === z);
    if (first && ring >= 0) fwRingOpened(ring);
    if (first && isFinale(z)) {
      // A chapter's finale boss: the next chapter (if this build has it) opens with its first log.
      if (z < ZONES.length - 1) unlockStory('signal');
      emit('chapterEnd', e, chapterOf(z));
    }
  }
  let firstElite = false;
  if (e.elite) {
    const z = zoneOf(e.lvl), b = ZONES[z].boss;
    firstElite = !state.elites[z];
    state.elites[z] = (state.elites[z] || 0) + 1;
    if (firstElite) log(`★ <b>${e.name}</b> defeated! Its weakness, ${DMG[e.weak].icon} ${DMG[e.weak].name}, is ${b.icon} ${b.name}'s too.`, 'big');
    // Plan 6.6: the first elite kill of each zone with the greenhouse open always drops that zone's seed.
    if (hydroOpen(state) && !state.hydro.eliteSeeds.includes(z)) { state.hydro.eliteSeeds.push(z); dropSeed(seedOfZone(z)); }
  }
  emit('kill', e);
  gainXp(xp);
  if (s.perks.healKill) rt.hp = Math.min(s.hp, rt.hp + s.hp * s.perks.healKill / 100);
  if (hydroOpen(state) && rng() < seedChance(e)) dropSeed(seedOfZone(zoneOf(e.lvl)));
  // Plan C2.1: bosses and elites of a cleared zone rarely drop its material.
  if ((e.boss || e.elite) && expedOpen(state) && state.mastery[zoneOf(e.lvl)] > 0 && rng() < (e.boss ? MAT_DROP.boss : MAT_DROP.elite)) dropMat(zoneOf(e.lvl));

  const table = lootTable(e.lvl, tier);
  const fixed = TUTORIAL_DROPS[state.tut.drops];
  if (fixed && e.lvl === state.maxLvl && e.lvl >= fixed.lvl) {
    // First clear of a tutorial stage: this exact part instead of the random roll.
    state.tut.drops++;
    addLoot(makeFixedItem(fixed, e.lvl, firstElite ? ELITE_ILVL : 0), true);
  } else if (firstElite) addLoot(makeItem(e.lvl, undefined, 0, { minR: ELITE_MIN_RARITY, ilvl: ELITE_ILVL }), true);   // guaranteed first-defeat part
  else if (rng() < dropChanceWith(table, s.find)) addLoot(makeItem(e.lvl, undefined, tier));
  if (table.sigChance && rng() < table.sigChance) addLoot(makeSignature(pick(table.sigs), e.lvl, tier));

  state.kills++;
  if (state.kills >= (e.boss ? 1 : KILLS_PER_STAGE)) stageCleared(e);
  rt.enemy = null;
  rt.spawnT = (e.boss && state.farm === e.lvl ? BOSS_RESPAWN : TRAVEL_TIME) * BAL.pace;
}

function stageCleared(e) {
  state.kills = 0;
  if (state.lvl === state.maxLvl) cleared(state.lvl);
  if (state.wall.lvl === state.lvl) state.wall = { lvl: 0, fails: 0 };
  if (state.lvl === state.maxLvl) {
    if (state.maxLvl < MAX_LVL) {
      state.maxLvl++;
      gaReached(state.maxLvl);
      const nz = zoneOf(state.maxLvl);
      if (e.boss && isFinale(nz - 1)) log(`📡 <b>${CHAPTERS[chapterOf(nz)].name}: ${CHAPTERS[chapterOf(nz)].title}</b> begins. New zone unlocked: <b>${ZONES[nz].icon} ${ZONES[nz].name}</b>`, 'big');
      else if (e.boss) log(`🗺️ New zone unlocked: <b>${ZONES[nz].name}</b>`, 'big');
    } else if (e.boss && state.mastery[zoneOf(e.lvl)] === 1) {
      // Only on the first kill of the final boss (onKill has already counted it), not every farm repeat.
      // The thank-you is for the Chapter 2 finale; a build that ends at Chapter 1 says more is coming.
      log(`${e.icon} <b>${CHAPTERS[CHAPTERS.length - 1].name} complete</b>${CHAPTERS.length > 1 ? ' — thanks for playing!' : '.'} More is on the way; until then, farm the bosses for better Precursor gear.`, 'big');
    }
  }
  if (state.farm === state.lvl) return;   // farm mode: repeat this stage
  if (state.autoAdvance && state.lvl < state.maxLvl && !(state.lvl + 1 === state.maxLvl && advancePaused())) {
    state.lvl++;
    fullHp();
  }
}

// ---- Walls: repeated failures (deaths or boss escapes) at the same stage ----
function recordFailure(lvl) {
  if (state.wall.lvl === lvl) state.wall.fails++;
  else state.wall = { lvl, fails: 1 };
  state.wall.at = state.level;   // the drone level of this failure: an elite or stage wall waits for a stronger one
  if (advancePaused() && state.wall.fails === WALL_FAILS) {
    if (stageOf(lvl) === 10) {
      const b = ZONES[zoneOf(lvl)].boss;
      const h = hazardOf(zoneOf(lvl));
      log(`🛑 Auto-advance won't retry <b>${b.name}</b> until you do. It's weak to ${DMG[b.weak].icon} ${DMG[b.weak].name}.`
        + (h && !hazardPatched(state, h) ? ` ${h.icon} ${h.name}: ${BOSS_GATE.hazard(FIRMWARE[h.patch])}.` : '')
        + (b.armor ? ` 🛡️ Armoured: ${BOSS_GATE.armor}.` : '') + (b.repair ? ` 🔧 It repairs itself: ${BOSS_GATE.repair}.` : '')
        // Most players never open the Workshop; re-forging the arm is the usual way past a boss wall.
        + (outpostOpen(state) ? ' Re-forge your arm at the 🏚️ Outpost Workshop to bring it up to your best item level.' : ''), 'bad');
    } else {
      const el = isElite(lvl) ? eliteOf(zoneOf(lvl)) : null;
      log(`🛑 Auto-advance won't retry ${el ? `the elite <b>${el.name}</b>` : `<b>stage ${stageOf(lvl)}</b>`} until Scrappy levels up or you tap Retry.`
        + (el ? ` It's weak to ${DMG[el.weak].icon} ${DMG[el.weak].name}.` : '') + ' Better parts help too.', 'bad');
    }
  }
}
// The stage the player keeps failing at, or null.
export const wallStage = () => (state.wall.fails >= WALL_FAILS && state.wall.lvl === state.maxLvl ? state.wall.lvl : null);
// Auto-advance stops walking into the frontier stage after WALL_FAILS failures in a row: a boss, an elite
// or a plain stage. Without this, a death drops Scrappy one stage and Auto walks straight back in, so an
// idle drone at a wall dies there forever. At an elite or stage wall Auto tries once more after each
// level-up (a boss waits for Retry); the wall itself, and its farm hint, stay up until the stage is cleared.
export const advancePaused = () => state.wall.lvl === state.maxLvl && state.wall.fails >= WALL_FAILS
  && (stageOf(state.wall.lvl) === 10 || state.wall.at === state.level);

function onDeath() {
  log(`💀 Destroyed by ${rt.enemy.name}. Rebooting…`, 'bad');
  if (state.farm) { state.farm = 0; log('🔁 Farming stopped — this stage is too tough right now.', 'bad'); }
  state.deaths++;
  if (!state.mastery[zoneOf(rt.enemy.lvl)]) gaBossFight(rt.enemy, 'Death', calcStats().dmgType);
  failed(rt.enemy.lvl, false);
  recordFailure(rt.enemy.lvl);
  emit('death');
  rt.enemy = null;
  rt.rebootT = REBOOT_TIME;
  state.kills = 0;
  if (state.lvl > 1) state.lvl--;
}

function bossEscaped(e) {
  if (state.farm === e.lvl) {
    // Farming a beaten boss: no retreat, it just comes back.
    log(`⏱️ <b>${e.name}</b> got away — it'll be back.`, 'bad');
    state.bossEscapes++;
    emit('escape', e);
    rt.enemy = null;
    rt.spawnT = BOSS_RESPAWN * BAL.pace;
    return;
  }
  log(`⏱️ <b>${e.name}</b> got away! Falling back to regroup.`, 'bad');
  state.bossEscapes++;
  if (!state.mastery[zoneOf(e.lvl)]) gaBossFight(e, 'Escape', calcStats().dmgType);
  failed(e.lvl, true);
  recordFailure(e.lvl);
  emit('escape', e);
  rt.enemy = null;
  rt.spawnT = TRAVEL_TIME * BAL.pace;
  state.kills = 0;
  if (state.lvl > 1) state.lvl--;
  fullHp();
}

function gainXp(x) {
  state.xp += x;
  let need;
  while (state.xp >= (need = xpNeeded(state.level))) {
    state.xp -= need;
    state.level++;
    rt.hp = calcStats().hp;
    log(`⬆️ Level up! Now <b>LV ${state.level}</b>`, 'big');
    emit('levelUp');
  }
}

// ---- Scrap rollers (active bonus; the DOM side lives in rollers.js) ----
// The player tapped a roller: pay out at the current stage. A golden one also drops a part.
// `kills` overrides the payout and `pay` scales it; `quiet` skips the log line (a Roll Rush logs one
// summary instead).
export function catchRoller(golden, { kills, pay = 1, quiet = false, rush = false } = {}) {
  const r = ZONES[zoneOf(state.lvl)].roller;
  const scrap = rollerScrap(state.lvl, golden, kills) * pay * (1 + calcStats().scrap / 100);
  earn(rush ? 'rush' : 'rollers', scrap);
  state.rollers++;
  if (!quiet) log(`${golden ? '✨ Golden' : '🔩'} <b>${r.name}</b> smashed! +${fmt(scrap)} 🔩`, golden ? 'big' : '');
  if (golden) addLoot(makeItem(state.lvl, undefined, 0, { minR: ELITE_MIN_RARITY }), true);
  return scrap;
}

// ---- Tutorial ----
// The prompt to show now, or null. Advances past steps that are already done.
export function tutorialStep() {
  const t = state.tut;
  const shown = st => t.drops >= st.drops && (!st.ready || st.ready(state, rt));
  while (t.step < TUTORIAL.length && shown(TUTORIAL[t.step]) && TUTORIAL[t.step].done(state)) {
    t.step++;
    if (t.step === TUTORIAL.length && !t.skipped) log('🎓 Tutorial complete. The city is yours to strip.', 'big');
  }
  if (t.skipped || t.step >= TUTORIAL.length || !shown(TUTORIAL[t.step])) return null;
  return TUTORIAL[t.step];
}
export function skipTutorial() { state.tut.skipped = true; }
// What the coach bubble shows: the tutorial step, else (once the tutorial is over or skipped) the
// first feature tip that is ready and not yet seen.
export function coachStep() {
  const st = tutorialStep();
  if (st || !objectivesOn()) return st;
  const met = t => !!t.until && shows(typeof t.until === 'function' ? t.until(state) : t.until);
  // A tip whose `until` is already met counts even off its `screen`: the player moved on past it quickly.
  // A `sticky` tip stays ready once it has shown, until it's done (its trigger may pass meanwhile).
  const ready = t => t.ready(state, rt) || (!!t.sticky && state.tut.shown.includes(t.id));
  const tip = TIPS.find(t => !state.tut.tips.includes(t.id) && ready(t) && (!t.screen || shows(`[data-screen="${t.screen}"]`) || met(t)));
  if (tip && tip.sticky && !state.tut.shown.includes(tip.id)) state.tut.shown.push(tip.id);
  // A tip with `until` completes once the player has done what it asks (its selector is on screen).
  if (tip && met(tip)) { state.tut.tips.push(tip.id); return coachStep(); }
  // A tip with `done` closes once that's true, whatever screen is up (the player got there another way).
  if (tip && tip.done && tip.done(state)) { state.tut.tips.push(tip.id); return coachStep(); }
  return tip || null;
}
// A tip with `screen` waits until that screen (data-screen in render.js) is showing.
function shows(sel) {
  const el = typeof document !== 'undefined' && document.querySelector(sel);
  return !!el && el.getClientRects().length > 0;
}
export const isTip = st => TIPS.includes(st);
// "Got it" on an explanation-only step or a tip.
export function ackTutorial() {
  const st = coachStep();
  if (!st || !st.ack) return;
  if (isTip(st)) { state.tut.tips.push(st.id); return; }
  state.tut.step++;
  if (state.tut.step === TUTORIAL.length) log('🎓 Tutorial complete. Follow your 🎯 objective from here.', 'big');
}

// ---- Story logs ----
// Recover a log (once). `quiet` skips the battle-log line (first boot opens the log directly).
export function unlockStory(id, quiet = false) {
  const st = state.story, entry = storyOf(id);
  if (!entry || st.got.includes(id)) return false;
  st.got.push(id);
  if (!quiet) log(`📼 Log recovered: <b>${entry.title}</b> <button class="mini" data-action="openLogs" data-id="${id}">Read</button>`, 'big');
  emit('story', id);
  return true;
}
export function readStory(id) {
  if (state.story.got.includes(id) && !state.story.read.includes(id)) state.story.read.push(id);
}
export const unreadStories = () => state.story.got.filter(id => !state.story.read.includes(id)).length;

// ---- Objectives strip ----
// The strip starts once the tutorial is over (its last step hands over to it) or skipped.
export const objectivesOn = () => state.tut.skipped || state.tut.step >= TUTORIAL.length;
export const unlocked = key => state.obj.unlocks.includes(key);
// The goal to show now, or null. Pays out and advances past goals that are done.
export function objective() {
  if (!objectivesOn()) return null;
  const o = state.obj;
  while (o.i < OBJECTIVES.length) {
    const goal = OBJECTIVES[o.i];
    if (goal.unlocks && !o.unlocks.includes(goal.unlocks)) o.unlocks.push(goal.unlocks);
    o.at = goal.id;   // migrate() finds the goal by id if the list changes
    if (!goal.done(state)) return goal;
    const r = objReward(goal);
    earn('objectives', r);
    o.i++;
    log(`🎯 Objective complete: <b>${goal.text}</b> +${fmt(r)} 🔩`, 'big');
    emit('objective', goal, r);
  }
  o.at = 'done';
  return null;
}

export function travel(lvl) {
  if (lvl < 1 || lvl > state.maxLvl || lvl === state.lvl) return;
  if (state.farm && state.farm !== lvl) state.farm = 0;
  state.lvl = lvl;
  state.kills = 0;
  fullHp();
  if (rt.rebootT <= 0) { rt.enemy = null; rt.spawnT = TRAVEL_TIME * 0.6; emit('travel'); }
}

// ============================================================
//  Farm mode
// ============================================================
// A stage is cleared once you've moved past it; a boss once you've killed it.
export const isCleared = lvl =>
  lvl < state.maxLvl || (stageOf(lvl) === 10 && (state.mastery[zoneOf(lvl)] || 0) > 0);

export function startFarm(lvl = state.lvl) {
  if (!isCleared(lvl)) return false;
  travel(lvl);
  state.farm = lvl;
  const name = stageOf(lvl) === 10 ? ZONES[zoneOf(lvl)].boss.name : `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl)}`;
  log(`🔁 Farming <b>${name}</b>`);
  return true;
}
export function stopFarm() {
  if (!state.farm) return;
  state.farm = 0;
  log('🔁 Farming stopped');
}

// Where to farm to get past a wall at `lvl`: the most recent beaten boss of this chapter that drops arms
// of the type the wall boss is weak to (≥ 10% of its drops), else the most recent beaten boss, else
// stage 9 of the wall's zone. Returns { lvl, dmg, armChance, sig } or null. Only this chapter's bosses
// count for the arm: a boss a chapter back drops parts far below the wall and little scrap, so farming
// the latest boss and retuning (plus re-forge) gets there sooner.
export function farmTarget(lvl) {
  if (!lvl) return null;
  const z = zoneOf(lvl), c0 = (CHAPTERS[chapterOf(z)] || CHAPTERS[0]).zones[0];
  const weak = stageOf(lvl) === 10 ? ZONES[z].boss.weak : null;
  const armChance = l => weak ? (lootTable(l).parts.find(p => p.slot === 'arm' && p.dmg === weak) || { chance: 0 }).chance : 0;
  const bosses = [];
  for (let zz = z; zz >= 0; zz--) {
    const bl = zz * 10 + 10;
    if (bl !== lvl && isCleared(bl)) bosses.push(bl);
  }
  const sigArm = l => Object.keys(SIGNATURES).find(k => SIGNATURES[k].zone === zoneOf(l) && SIGNATURES[k].dmg === weak) || null;
  const good = weak && bosses.find(l => zoneOf(l) >= c0 && armChance(l) >= 0.1);
  if (good) return { lvl: good, dmg: weak, armChance: armChance(good), sig: sigArm(good) };
  if (bosses.length) return { lvl: bosses[0], dmg: null, armChance: 0, sig: null };
  const st9 = z * 10 + 9;
  if (st9 !== lvl && isCleared(st9)) return { lvl: st9, dmg: weak, armChance: armChance(st9), sig: null };
  return null;
}

// ============================================================
//  Inventory actions
// ============================================================
function addLoot(it, keep = false) {
  const rar = RARITIES[it.r];
  if (it.r > state.life.bestR) state.life.bestR = it.r;
  if (!keep && autoSalvages(it)) {
    earn('salvage', salvageValue(it)); state.salvaged++;
    return;
  }
  if (state.inv.length >= cargoMax(state)) autoFuse();   // fusing frees two slots
  if (state.inv.length >= cargoMax(state) && it.sig) {
    // Never lose a signature part to a full cargo hold: salvage the weakest ordinary part instead.
    const keep = loadoutIds();
    const victim = state.inv.filter(x => !x.sig && !keep.has(x.id)).sort((a, b) => a.r - b.r || itemScore(a) - itemScore(b))[0];
    if (victim) { log(`Cargo full — salvaged ${victim.name} to make room`, 'bad'); salvage(victim.id); }
  }
  if (state.inv.length >= cargoMax(state)) {
    const v = salvageValue(it); earn('salvage', v); state.salvaged++;
    log(`Cargo full — auto-salvaged ${it.name} (+${fmt(v)} 🔩)`, 'bad');
    return;
  }
  state.inv.push(it);
  emit('loot', it);
  if (it.sig) log(`✦ Signature part: <span style="color:${rar.color}">${it.name}</span> <span class="muted">${rar.name} · L${it.lvl}</span>`, 'big');
  else log(`📦 <span style="color:${rar.color}">${it.name}</span> <span class="muted">${rar.name} · L${it.lvl}</span>`, 'loot');
  autoFuse();
}

const clampHp = () => { rt.hp = Math.min(rt.hp, calcStats().hp); };
// Changing stage (either direction) restores the drone to full HP (not while rebooting).
const fullHp = () => { if (rt.rebootT <= 0) rt.hp = calcStats().hp; };

export function equip(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  const it = state.inv[idx];
  const old = state.equipped[it.slot];
  delete it.unseen;
  state.equipped[it.slot] = it;
  if (old) state.inv[idx] = old; else state.inv.splice(idx, 1);
  clampHp();
  emit('equip', it, old);
}
export function unequip(slot) {
  const it = state.equipped[slot];
  if (!it || state.inv.length >= cargoMax(state)) return;
  state.equipped[slot] = null;
  state.inv.push(it);
  clampHp();
}
export function salvage(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  earn('salvage', salvageValue(state.inv[idx]));
  state.salvaged++;
  state.inv.splice(idx, 1);
  emit('salvage', 2);
}
// Bulk salvage: the cargo Salvage button scraps every part matching a filter (state.salvageFilter):
//   rar    rarity indices to scrap
//   plain  scrap ordinary (non-signature) parts
//   sig    'keep'  never touch ✦ parts
//          'extra' scrap every ✦ copy except the best one owned of each signature (equipped counts;
//                  best = highest rarity, then base stats: see sigCmp)
//          'all'   treat ✦ parts like any other part
// Parts saved in a loadout are always kept.
export function bulkSalvageList(f = state.salvageFilter) {
  const keep = loadoutIds(), best = {};
  if (f.sig === 'extra') {
    for (const it of [...Object.values(state.equipped), ...state.inv]) {
      if (it && it.sig && (!best[it.sig] || sigCmp(it, best[it.sig]) > 0)) best[it.sig] = it;
    }
  }
  return state.inv.filter(it => !keep.has(it.id) && !it.graft && f.rar.includes(it.r)
    && (it.sig ? f.sig === 'all' || (f.sig === 'extra' && best[it.sig] !== it) : f.plain));
}
export function salvageFiltered(f = state.salvageFilter) {
  const gone = new Set(bulkSalvageList(f));
  if (!gone.size) return;
  let total = 0;
  for (const it of gone) total += salvageValue(it);
  state.inv = state.inv.filter(it => !gone.has(it));
  earn('salvage', total);
  state.salvaged += gone.size;
  log(`♻️ Salvaged ${gone.size} parts for ${fmt(total)} 🔩`);
  emit('salvage', Math.min(6, gone.size));
}
// Two copies of a ✦ part, for "Spares": rarity first, then base stats. Upgrades don't count, so an
// upgraded copy never makes a fresh drop of a higher rarity (or better roll) look like a spare.
const baseScore = it => itemScore({ ...it, up: 0 });
export const sigCmp = (a, b) => a.r - b.r || baseScore(a) - baseScore(b);
// Auto-salvage (state.autoSalvage, the same kind of filter as the Salvage button's): is this new drop
// scrapped on arrival? "Spares" salvages a ✦ part only when you already own a copy at least as good.
export function autoSalvages(it, f = state.autoSalvage) {
  if (!f || !f.rar.includes(it.r)) return false;
  if (!it.sig) return f.plain;
  if (f.sig === 'all') return true;
  if (f.sig !== 'extra') return false;
  return [...Object.values(state.equipped), ...state.inv].some(x => x && x !== it && x.sig === it.sig && sigCmp(x, it) >= 0);
}
// Ordinary parts up to rarity r (the balance sim's cleanup).
export const salvageBelow = r => salvageFiltered({ rar: RARITIES.slice(0, r + 1).map((_, i) => i), plain: true, sig: 'keep' });
export function upgrade(slot) {
  const it = state.equipped[slot];
  if (!it) return;
  const c = upgradeCost(it);
  if (state.scrap < c) return;
  spend('upgrade', c);
  it.up++;
  log(`🔧 ${it.name} upgraded to <b>+${it.up}</b>`);
}

// ============================================================
//  Outpost: Workshop (plan 4.1)
// ============================================================
// Any part the player owns, in cargo or on the drone.
export const ownedPart = id =>
  state.inv.find(it => it.id === id) || Object.values(state.equipped).find(it => it && it.id === id) || null;

// Retune, step 1: pay and roll the offers. The offer is saved (state.retune) until the player picks,
// so closing the panel or reloading never loses paid-for scrap. One open offer at a time.
export function retune(id) {
  const it = ownedPart(id);
  if (!it || !it.dmg || state.retune) return false;
  const c = retuneCost(it, state.outpost.workshop);
  if (state.scrap < c) return false;
  spend('retune', c);
  const pool = Object.keys(DMG).filter(t => t !== it.dmg), opts = [];
  // BAL.retuneWeak: the frontier boss's weakness is always offered (retune is the sure way to a weak arm).
  const want = ZONES[zoneOf(state.maxLvl)].boss.weak;
  if (BAL.retuneWeak && pool.includes(want)) opts.push(pool.splice(pool.indexOf(want), 1)[0]);
  while (opts.length < retuneOffers(state.outpost.workshop) && pool.length) opts.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  state.retune = { id, opts };
  return true;
}
// Retune, step 2: take one of the offered types, or anything else (null) to keep the current one.
export function chooseRetune(dmg) {
  const r = state.retune;
  if (!r) return;
  state.retune = null;
  const it = ownedPart(r.id);
  if (!it) return;
  it.rt = (it.rt || 0) + 1;
  state.workshop.retunes++;
  if (!r.opts.includes(dmg)) { log(`🛠️ ${it.name} keeps ${DMG[it.dmg].icon} ${DMG[it.dmg].name}`); return; }
  if (!it.sig) {   // ordinary arms are named after their type: swap the noun ("Rusty Nail Driver" → "Rusty Flamer")
    const noun = ARM_NAMES[it.dmg].find(n => it.name === n || it.name.endsWith(' ' + n));
    if (noun) it.name = it.name.slice(0, it.name.length - noun.length) + pick(ARM_NAMES[dmg]);
  }
  it.dmg = dmg;
  log(`🛠️ Retuned to ${DMG[dmg].icon} <b>${DMG[dmg].name}</b>: ${it.name}`);
  emit('retune', it);
}

// Re-forge donor (plan 6.6): the cargo part a re-forge to `cap` would melt down, or null if it needs
// none. The weakest fitting part, never one saved in a loadout or waiting on a retune; grafted parts last.
export function forgeDonor(it, cap = reforgeCap(state)) {
  if (!it || !needsDonor(cap)) return null;
  const keep = fuseProtected();
  return state.inv.filter(d => donorOk(it, d) && !keep.has(d.id))
    .sort((a, b) => !!a.graft - !!b.graft || a.r - b.r || itemScore(a) - itemScore(b))[0] || null;
}
// The level a re-forge of `it` aims for: `to` clamped to one above the part's level .. reforgeCap
// (the cap when `to` is missing).
export function forgeTarget(it, to) {
  const cap = reforgeCap(state);
  if (to == null || !it) return cap;
  return Math.min(cap, Math.max(it.lvl + 1, Math.round(to)));
}
// Can this part be re-forged now? Returns why not ('max', 'scrap', 'donor'), or '' if it can.
export function reforgeBlock(it, cap = reforgeCap(state)) {
  if (!it || it.lvl >= cap) return 'max';
  if (state.scrap < reforgeCost(it, cap, state.outpost.workshop)) return 'scrap';
  if (needsDonor(cap) && !forgeDonor(it, cap)) return 'donor';
  return '';
}
// Re-forge: raise the item level to `to` (any level above the part's own, up to reforgeCap; default the
// cap), scaling every stat like a fresh drop of that level. Rarity, roll quality, upgrades and perks stay.
// Above FORGE_DONOR_LVL it also melts down a donor part.
export function reforge(id, to) {
  const it = ownedPart(id), cap = forgeTarget(it, to);
  if (reforgeBlock(it, cap)) return false;
  const c = reforgeCost(it, cap, state.outpost.workshop), donor = forgeDonor(it, cap);
  spend('reforge', c);
  if (donor) { state.inv = state.inv.filter(d => d !== donor); state.workshop.donors = (state.workshop.donors || 0) + 1; }
  it.stats = rescaleStats(it.stats, it.lvl, cap);
  const old = it.lvl;
  it.lvl = cap;
  state.workshop.reforges++;
  log(`🛠️ Re-forged ${it.name}: L${old} → <b>L${cap}</b>${donor ? ` <span class="muted">(melted down ${donor.name})</span>` : ''}`);
  emit('reforge', it);
  return true;
}

// ============================================================
//  Outpost: Recycler (plan 4.2)
// ============================================================
// Ids fusing must never touch on its own: parts saved in a loadout, and a part with an open retune offer.
export function fuseProtected() {
  const ids = loadoutIds();
  if (state.retune) ids.add(state.retune.id);
  return ids;
}
// Can these cargo ids fuse? FUSE_COUNT distinct fusable parts of one slot and rarity.
export function fuseCheck(ids) {
  const items = [...new Set(ids)].map(id => state.inv.find(it => it.id === id)).filter(Boolean);
  if (items.length !== FUSE_COUNT || !items.every(it => fusable(it, state.outpost.recycler))) return null;
  if (items.some(it => it.slot !== items[0].slot || it.r !== items[0].r)) return null;
  if (state.retune && items.some(it => it.id === state.retune.id)) return null;
  return items;
}
// A fusion's item level: the best input's, plus the Recycler bonus, but never past reforgeCap (or the
// best input, if that is already higher).
export const fuseLevel = (items, rl = state.outpost.recycler) => {
  const best = Math.max(...items.map(it => it.lvl));
  return Math.max(best, Math.min(best + fuseIlvlBonus(rl), reforgeCap(state)));
};
// Fuse cargo parts into one of the next rarity. Returns the new part, or null.
export function fuse(ids, auto = false) {
  const items = fuseCheck(ids);
  if (!items) return null;
  const { slot, r } = items[0];
  const rl = state.outpost.recycler;
  const out = rollPart(slot, r + 1, fuseLevel(items), slot === 'arm' ? pick(items.map(it => it.dmg)) : undefined);
  // Recycler upgrades: a chance that one input (random) survives. No roll at level 0 (keeps the sim's RNG).
  const kept = rl > 0 && rng() < fuseKeepChance(rl) ? pick(items) : null;
  state.inv = state.inv.filter(it => !items.includes(it) || it === kept);
  state.inv.push(out);
  state.workshop.fused++;
  const rar = RARITIES[out.r];
  log(`♻️ ${auto ? 'Auto-fused' : 'Fused'} ${FUSE_COUNT} ${RARITIES[r].name} ${SLOTS[slot].name} parts → <span style="color:${rar.color}">${out.name}</span> <span class="muted">${rar.name} · L${out.lvl}</span>`, 'loot');
  if (kept) log(`♻️ The Recycler saved <b>${kept.name}</b> — it's back in cargo`);
  emit('newItem', out);
  emit('fuse', out, kept, auto);
  return out;
}

// ============================================================
//  Outpost buildings (plan 4.3)
// ============================================================
// Upgrades are instant (Chapter 2 balance pass): pay the scrap, get the level. state.builds only holds
// constructions from saves made while upgrades still took time; buildTick finishes them at once.
export function canBuild(b) {
  const l = state.outpost[b];
  return !!BUILDINGS[b] && !(b in state.builds) && l < buildCap(state) && state.scrap >= buildCost(l + 1);
}
export function startBuild(b) {
  if (!canBuild(b)) return false;
  spend('build', buildCost(state.outpost[b] + 1));
  levelBuilding(b);
  return true;
}
function levelBuilding(b) {
  const l = ++state.outpost[b];
  // Hydroponics (plan 5.4): a bigger grid; planted troughs keep their row and column.
  if (b === 'hydro') state.hydro.troughs = regridTroughs(state.hydro.troughs, troughCount(l));
  log(`🏗️ ${BUILDINGS[b].icon} <b>${BUILDINGS[b].name}</b> upgraded to <b>level ${l}</b>!`, 'big');
  emit('built', b, l);
  return { b, l };
}
// Finishes any construction an old save still has under way. Returns the ones that finished: [{ b, l }].
export function buildTick() {
  const done = [];
  for (const b of Object.keys(state.builds)) {
    delete state.builds[b];
    done.push(levelBuilding(b));
  }
  return done;
}
// ============================================================
//  Hydroponics (plan 5)
// ============================================================
// Troughs hold { sp, age } (seconds grown). Growth counts in tick() and in offlineProgress, uncapped, like
// construction. A ripe plant waits until it's harvested (plan 6.6): nothing is lost while you're away.
export function addSeed(sp, n = 1) {
  const h = state.hydro;
  h.seeds[sp] = (h.seeds[sp] || 0) + n;
  if (!h.found.includes(sp)) h.found.push(sp);
}
// The greenhouse just opened: zones whose elite is already beaten give their seed now (the Rust Moss),
// as their first elite kill would have with the greenhouse open.
function eliteSeedsAtOpen() {
  const h = state.hydro;
  for (let z = 0; z < ZONES.length; z++) {
    if (!(state.elites[z] > 0) || h.eliteSeeds.includes(z)) continue;
    h.eliteSeeds.push(z);
    if (seedOfZone(z) !== FIRST_SEED) dropSeed(seedOfZone(z));
  }
}
// A seed dropped in battle. A species never seen before gets a big line.
export function dropSeed(sp) {
  if (!sp) return;   // Chapter 2 zones have no seeds yet (plan C2.0)
  const first = !state.hydro.found.includes(sp), S = SEEDS[sp];
  addSeed(sp);
  log(first ? `🌱 A new species: <b>${S.icon} ${S.name}</b> seed! Plant it in the greenhouse.` : `🌱 Found a ${S.icon} <b>${S.name}</b> seed.`, first ? 'big' : '');
  emit('seed', sp, first);
}
// Graft (plan 5.2): spend GRAFT_SAP of a species' sap to put its perk into a part's socket.
export function graft(id, sp) {
  const it = ownedPart(id), h = state.hydro;
  if (!graftable(it) || !SEEDS[sp] || it.graft === sp || (h.sap[sp] || 0) < GRAFT_SAP) return false;
  h.sap[sp] -= GRAFT_SAP;
  if (!h.sap[sp]) delete h.sap[sp];
  const old = it.graft;
  it.graft = sp;
  state.workshop.grafts = (state.workshop.grafts || 0) + 1;
  log(`🌿 Grafted ${SEEDS[sp].icon} <b>${SEEDS[sp].name}</b> into <b>${it.name}</b>${old ? ` (the ${SEEDS[old].name} is gone)` : ''}.`);
  emit('graft', it, sp);
  return true;
}
// Returns how many plants became ripe.
// `age` counts grown seconds: the Hydroponics grow-lights make it run faster than the clock. It stops at ripe.
export function hydroTick(dt) {
  let ripened = 0;
  const speed = growSpeed(state.outpost.hydro);
  for (const t of state.hydro.troughs) {
    if (!t) continue;
    const grow = SEEDS[t.sp].grow;
    if (t.age >= grow) continue;
    t.age = Math.min(grow, t.age + dt * speed);
    if (t.age >= grow) ripened++;
  }
  return ripened;
}
export function plantSeed(i, sp) {
  const h = state.hydro;
  if (h.troughs[i] || !SEEDS[sp] || !(h.seeds[sp] > 0)) return false;
  h.seeds[sp]--;
  if (!h.seeds[sp]) delete h.seeds[sp];
  h.troughs[i] = { sp, age: 0 };
  emit('plant', i, sp);
  return true;
}
// Harvest a ripe plant: SAP_MIN..SAP_MAX sap, the seed back, maybe a spare. The trough empties.
export function harvest(i) {
  const h = state.hydro, t = h.troughs[i];
  if (!t || plantProgress(t) < 1) return null;
  const sp = SEEDS[t.sp], sap = SAP_MIN + Math.floor(rng() * (SAP_MAX - SAP_MIN + 1)), spare = rng() < SEED_SPARE;
  h.sap[t.sp] = (h.sap[t.sp] || 0) + sap;
  addSeed(t.sp, spare ? 2 : 1);
  // Cross-pollination (plan 5.3): each planted neighbour of another base species rolls once; the
  // first hit gives a hybrid seed.
  let hybrid = null;
  const odds = crossOdds(t, state.outpost.hydro);
  for (const [a, b] of troughNB(h.troughs.length)) {
    if (hybrid || (a !== i && b !== i)) continue;
    const o = h.troughs[a === i ? b : a];
    if (o && canCross(t.sp, o.sp) && rng() < odds) hybrid = hybridOf(t.sp, o.sp);
  }
  h.troughs[i] = null;
  h.harvests++;
  log(`🌿 Harvested ${sp.icon} <b>${sp.name}</b>: +${sap} sap, the seed back${spare ? ' and a <b>spare</b>' : ''}.`);
  emit('harvest', i, t.sp, sap);
  if (hybrid) {
    const first = !h.found.includes(hybrid);
    addSeed(hybrid);
    h.hybrids = (h.hybrids || 0) + 1;
    log(`🧬 Cross-pollination! A <b>${SEEDS[hybrid].name}</b> seed${first ? ' — a new hybrid for the seed book' : ''}.`, 'big');
    emit('hybrid', hybrid, first);
  }
  return { sp: t.sp, sap, spare, hybrid };
}
// Pull a plant up early: the seed goes back in the pouch, nothing else.
export function digUp(i) {
  const t = state.hydro.troughs[i];
  if (!t) return false;
  addSeed(t.sp);
  state.hydro.troughs[i] = null;
  return true;
}
// Nutrient packs (plan 5.4), bought with scrap, one of each per planting. A grow pack can't go on a ripe
// plant; a pollen pack only on one that can still cross.
export function canFeed(i, k) {
  const t = state.hydro.troughs[i];
  if (!t || !PACKS[k] || state.scrap < packCost(k, state)) return false;
  return k === 'grow' ? !t.fed && plantProgress(t) < 1 : !t.pollen && !SEEDS[t.sp].parents;
}
export function feed(i, k) {
  if (!canFeed(i, k)) return false;
  const t = state.hydro.troughs[i], S = SEEDS[t.sp];
  spend('packs', packCost(k, state));
  if (k === 'grow') { t.fed = true; t.age = Math.min(S.grow, t.age + S.grow * GROW_PACK); }
  else t.pollen = true;
  state.hydro.packs = (state.hydro.packs || 0) + 1;
  log(`${PACKS[k].icon} ${PACKS[k].name} for the ${S.icon} <b>${S.name}</b>: ${PACKS[k].text}.`);
  emit('feed', i, k);
  return true;
}
// Vault G (plan 5.4): The Meltdown's first kill opens the seed vault: one seed of each Precursor plant.
export function openVault() {
  const h = state.hydro;
  if (h.vault) return;
  h.vault = true;
  for (const k of VAULT_SEEDS) addSeed(k);
  log(`🌱 <b>Vault G</b> is open: ${VAULT_SEEDS.map(k => `${SEEDS[k].icon} <b>${SEEDS[k].name}</b>`).join(', ')} — Precursor seeds for the greenhouse.`, 'big');
  emit('vault');
}
export const ripePlants = () => state.hydro.troughs.filter(t => t && plantProgress(t) >= 1).length;

// ============================================================
//  Expeditions (plan C2.1): the Crawler and Signal contacts
// ============================================================
// Runs and trades count down in tick() and in offlineProgress (real time, uncapped, like construction).
// A finished run unloads by itself; the Crawler then waits in the Bay for its next run.
const EX = () => state.exped;
const rollCount = x => Math.floor(x) + (rng() < x % 1 ? 1 : 0);
// A route is any zone whose boss is beaten.
export const routeOpen = z => Number.isInteger(z) && z >= 0 && z < ZONES.length && (state.mastery[z] || 0) > 0;
export const routeTime = (len, mods = EX().mods) => Math.round(runLength(len).t * treadsTime(mods.treads));
// What a run brings back on average: { mat, n, factor, caches, seeds, signals }. `factor` is the
// Plating multiplier (< 1: the route is too hard and the haul and extras shrink).
export function runPreview(z, len, tools, mods = EX().mods) {
  const h = runLength(len).h, f = routeFactor(z, mods.plating), x = h * scannerMult(mods.scanner) * Math.min(1, f);
  return {
    mat: MATERIALS[z].id, factor: f,
    n: HAUL_RATE * h * cargoMult(mods.cargo) * (tools.includes('drill') ? 1 + DRILL_BONUS : 1) * f,
    caches: tools.includes('cutter') ? TOOLS.cutter.rate * x : 0,
    seeds: tools.includes('jars') && seedOfZone(z) ? TOOLS.jars.rate * x : 0,
    signals: tools.includes('booster') ? TOOLS.booster.rate * x : 0,
  };
}
export function addMat(id, n) { if (MAT[id] && n > 0) { EX().mats[id] = (EX().mats[id] || 0) + n; state.life.mats += n; } }
const takeMat = (id, n) => { const m = EX().mats; m[id] -= n; if (!(m[id] > 0)) delete m[id]; };
// The Bay is open: the first contacts are on the air.
function expedInit() { if (!EX().contacts.length) EX().contacts.push(...START_CONTACTS); }
// A boss or elite dropped its zone's material.
function dropMat(z) {
  const M = MATERIALS[z], n = MAT_DROP_N[0] + Math.floor(rng() * (MAT_DROP_N[1] - MAT_DROP_N[0] + 1));
  addMat(M.id, n);
  log(`${M.icon} Found <b>${n} ${M.name}</b>.`, 'loot');
  emit('mat', M.id, n);
}
export function sendCrawler(z, len, tools = []) {
  const e = EX();
  if (!expedOpen(state) || e.run || !routeOpen(z) || !runLength(len)) return false;
  tools = [...new Set(tools)].filter(t => TOOLS[t]);
  if (tools.length > toolSockets(e.mods)) return false;
  const time = routeTime(len);
  e.run = { z, len, tools, left: time, time, mods: { ...e.mods } };
  e.last = { z, len, tools: [...tools] };
  log(`🚚 The <b>Crawler</b> rolls out for ${ZONES[z].icon} <b>${ZONES[z].name}</b>, back in ${fmtTime(time)}.`);
  emit('crawlerOut', z);
  return true;
}
// The Crawler is home: roll the haul and the tools' extras from the modules it left with.
function crawlerBack() {
  const e = EX(), r = e.run, p = runPreview(r.z, r.len, r.tools, r.mods), M = MAT[p.mat];
  e.run = null;
  e.runs++;
  const res = { z: r.z, mat: p.mat, n: rollCount(p.n), parts: [], seeds: 0, contacts: [], boost: false };
  addMat(p.mat, res.n);
  for (let i = rollCount(p.caches); i > 0; i--) res.parts.push(makeItem((r.z + 1) * 10, undefined, 0, { minR: rng() < CACHE_PRECURSOR ? CACHE_MIN_R + 1 : CACHE_MIN_R }));
  const sp = seedOfZone(r.z);
  if (sp) { res.seeds = rollCount(p.seeds); if (res.seeds) addSeed(sp, res.seeds); }
  for (let i = rollCount(p.signals); i > 0; i--) {
    const c = Object.keys(CONTACTS).find(k => !e.contacts.includes(k));
    if (c) { e.contacts.push(c); res.contacts.push(c); } else res.boost = e.boost = true;
  }
  const extra = [
    res.parts.length && `${res.parts.length} sealed cache${res.parts.length > 1 ? 's' : ''}`,
    res.seeds && `${res.seeds} ${SEEDS[sp].icon} ${SEEDS[sp].name} seed${res.seeds > 1 ? 's' : ''}`,
    res.boost && 'a strong signal (better rate on the next trade)',
  ].filter(Boolean);
  log(`🚚 The <b>Crawler</b> is back from ${ZONES[r.z].icon} ${ZONES[r.z].name}: <b>+${res.n} ${M.icon} ${M.name}</b>${extra.length ? ` · ${extra.join(' · ')}` : ''}.`, 'big');
  for (const c of res.contacts) log(`📡 New Signal contact: ${CONTACTS[c].icon} <b>${CONTACTS[c].name}</b>. ${CONTACTS[c].text}`, 'big');
  for (const it of res.parts) addLoot(it);
  emit('crawlerBack', res);
  return res;
}
// Returns what came back this step ({ runs, trades }), or null.
export function expedTick(dt) {
  if (!expedOpen(state)) return null;
  expedInit();
  const e = EX(), out = { runs: [], trades: [] };
  if (e.run && (e.run.left -= dt) <= 0) out.runs.push(crawlerBack());
  for (const c of Object.keys(e.trades)) if ((e.trades[c].left -= dt) <= 0) out.trades.push(tradeBack(c));
  return out.runs.length || out.trades.length ? out : null;
}
// ============================================================
//  Firmware (plan C2.2): patches on the drone itself
// ============================================================
const FW = () => state.fw;
export const patchLevel = id => FW().lv[id] || 0;
function fwRingOpened(i) {
  const R = FW_RINGS[i];
  if (i === 0) log(`💾 <b>Firmware v${R.v} installed.</b> Tap Scrappy (or 💾 Firmware in the sidebar) to patch the drone with scrap and materials.`, 'big');
  else log(`💾 <b>Firmware v${R.v}</b>: a new ring of patches is open.`, 'big');
  emit('firmware', i);
}
// Why a patch can't be installed right now: 'locked' (its ring isn't open), 'max', 'mats', 'scrap'; null = it can.
export function patchBlock(id) {
  const P = FIRMWARE[id];
  if (!P || !PATCHES.includes(id) || !ringOpen(state, P.ring)) return 'locked';
  const l = patchLevel(id);
  if (l >= patchMax(id)) return 'max';
  const c = patchCost(id, l + 1);
  if (c.mats.some(m => (EX().mats[m.mat] || 0) < m.n)) return 'mats';
  if (state.scrap < c.scrap) return 'scrap';
  return null;
}
export function installPatch(id) {
  if (patchBlock(id)) return false;
  const P = FIRMWARE[id], l = patchLevel(id) + 1, c = patchCost(id, l);
  spend('firmware', c.scrap);
  for (const m of c.mats) takeMat(m.mat, m.n);
  FW().lv[id] = l;
  if (P.kind === 'key' && FW().key[id] == null) FW().key[id] = 0;
  clampHp();
  log(`💾 Patch installed: ${P.icon} <b>${P.name}</b>${patchMax(id) > 1 ? ` level ${l}` : ''}.`);
  const h = P.kind === 'hazard' && hazardOf(P.zone);
  if (h) log(`🛡️ Scrappy is protected from ${h.icon} <b>${h.name}</b> in ${ZONES[h.zone].icon} ${ZONES[h.zone].name}${h.bonus ? `. ${h.bonus}` : ''}.`, 'big');
  emit('patch', id, l);
  return true;
}
// Keystones: pick one of the two options; free to swap once installed.
export function pickKey(id, o) {
  const P = FIRMWARE[id];
  if (!P || P.kind !== 'key' || !patchLevel(id) || !P.opts[o] || FW().key[id] === o) return false;
  FW().key[id] = o;
  clampHp();
  log(`💾 ${P.name}: switched to ${P.opts[o].icon} <b>${P.opts[o].name}</b>.`);
  emit('patch', id, 1, o);   // the 4th arg marks a keystone swap, not a new install
  return true;
}

// ---- Crawler modules: scrap + one material per level ----
export function canUpgradeModule(m) {
  const l = EX().mods[m];
  if (!MODULES[m] || l >= MODULE_MAX) return false;
  const c = moduleCost(m, l + 1);
  return state.scrap >= c.scrap && (EX().mats[c.mat] || 0) >= c.n;
}
export function upgradeModule(m) {
  if (!expedOpen(state) || !canUpgradeModule(m)) return false;
  const e = EX(), l = e.mods[m] + 1, c = moduleCost(m, l);
  spend('crawler', c.scrap);
  takeMat(c.mat, c.n);
  e.mods[m] = l;
  log(`🚚 Crawler ${MODULES[m].icon} <b>${MODULES[m].name}</b> upgraded to <b>level ${l}</b>.`, 'big');
  emit('module', m, l);
  return true;
}
// ---- Signal contacts ----
// Parts a contact may take: cargo parts that aren't signature, grafted or in a loadout, weakest first.
export function spareParts() {
  const keep = loadoutIds();
  return state.inv.filter(it => !it.sig && !it.graft && !keep.has(it.id)).sort((a, b) => a.r - b.r || itemScore(a) - itemScore(b));
}
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
// What a contact takes for one trade: { n, text, ok, have }.
export function tradePrice(c) {
  const C = CONTACTS[c], h = state.hydro;
  if (C.wants === 'scrap') { const n = tradeScrap(state); return { n, text: `🔩${fmt(n)}`, ok: state.scrap >= n, have: state.scrap }; }
  const have = C.wants === 'parts' ? spareParts().length : total(C.wants === 'sap' ? h.sap : h.seeds);
  const what = { parts: 'spare parts', sap: 'sap (any plant)', seeds: 'seeds (any plant)' }[C.wants];
  return { n: C.n, text: `${C.n} ${what}`, ok: have >= C.n, have };
}
export const tradeGives = (c, z) =>
  Math.round(CONTACTS[c].gives * (CONTACTS[c].fav.includes(z) ? FAV_BONUS : 1) * (EX().boost ? BOOST_BONUS : 1));
// Take `n` from the biggest stacks first.
function takeStacks(o, n) {
  while (n > 0) {
    const k = Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    if (!k) return;
    const t = Math.min(n, o[k]);
    o[k] -= t; n -= t;
    if (!o[k]) delete o[k];
  }
}
export function startTrade(c, z) {
  const e = EX(), C = CONTACTS[c];
  if (!expedOpen(state) || !C || !e.contacts.includes(c) || e.trades[c] || !routeOpen(z)) return false;
  const p = tradePrice(c);
  if (!p.ok) return false;
  if (C.wants === 'scrap') spend('trade', p.n);
  else if (C.wants === 'parts') {
    for (const it of spareParts().slice(0, C.n)) state.inv.splice(state.inv.indexOf(it), 1);
  } else takeStacks(C.wants === 'sap' ? state.hydro.sap : state.hydro.seeds, C.n);
  const n = tradeGives(c, z), M = MATERIALS[z];
  e.boost = false;
  e.trades[c] = { z, n, left: C.time };
  log(`📡 Trade sent to ${C.icon} <b>${C.name}</b>: ${n} ${M.icon} ${M.name} in ${fmtTime(C.time)}.`);
  emit('trade', c);
  return true;
}
function tradeBack(c) {
  const e = EX(), t = e.trades[c], C = CONTACTS[c], M = MATERIALS[t.z];
  delete e.trades[c];
  e.traded++;
  addMat(M.id, t.n);
  log(`📡 ${C.icon} <b>${C.name}</b> delivered <b>${t.n} ${M.icon} ${M.name}</b>.`, 'big');
  emit('tradeBack', c, t);
  return { c, ...t };
}

// Auto-fuse: while a rarity the player turned on has a full set in cargo, fuse its weakest parts.
// Never touches protected parts. Results can complete a set of the next rarity, so it loops.
export function autoFuse() {
  if (!state.autoFuse.length) return 0;
  let n = 0;
  for (;;) {
    const g = fuseGroups(state.inv, fuseProtected(), state.outpost.recycler).find(g => state.autoFuse.includes(g.r));
    if (!g) return n;
    const ids = g.items.sort((a, b) => itemScore(a) - itemScore(b)).slice(0, FUSE_COUNT).map(it => it.id);
    if (!fuse(ids, true)) return n;
    n++;
  }
}
// "Pick 3" for a slot + rarity: the highest-level part (it sets the result's level) plus the two
// weakest others. Parts outside loadouts first.
export function fuseSuggest(slot, r) {
  const prot = fuseProtected();
  const pool = state.inv.filter(it => it.slot === slot && it.r === r && fusable(it, state.outpost.recycler) && !(state.retune && state.retune.id === it.id))
    .sort((a, b) => prot.has(a.id) - prot.has(b.id) || itemScore(a) - itemScore(b));
  if (pool.length < FUSE_COUNT) return [];
  const top = pool.reduce((m, it) => (it.lvl > m.lvl ? it : m), pool[0]);
  return [top, ...pool.filter(it => it !== top).slice(0, FUSE_COUNT - 1)].map(it => it.id);
}
// "Fuse all": every full set in cargo, loadout parts left alone. Highest rarity first, so the parts it
// makes don't chain into another fusion of the next rarity up. Each set uses fuseSuggest's pick.
export const fuseAllCount = () =>
  fuseGroups(state.inv, fuseProtected(), state.outpost.recycler).reduce((n, g) => n + Math.floor(g.items.length / FUSE_COUNT), 0);
export function fuseAll() {
  const groups = fuseGroups(state.inv, fuseProtected(), state.outpost.recycler).sort((a, b) => b.r - a.r);
  let n = 0;
  for (const { slot, r } of groups) {
    for (;;) {
      const prot = fuseProtected();
      const ids = fuseSuggest(slot, r).filter(id => !prot.has(id));
      if (ids.length < FUSE_COUNT || !fuse(ids)) break;
      n++;
    }
  }
  return n;
}
export function setAutoFuse(r, on) {
  state.autoFuse = state.autoFuse.filter(x => x !== r);
  if (on) { state.autoFuse.push(r); state.autoFuse.sort(); autoFuse(); }
}

// ============================================================
//  Loadouts
// ============================================================
// A loadout stores item ids per slot (null = "leave whatever is equipped").
export function loadoutIds() {
  const ids = new Set();
  for (const l of state.loadouts) for (const k in l.parts) if (l.parts[k] != null) ids.add(l.parts[k]);
  return ids;
}
export const loadoutsUsing = id => state.loadouts.filter(l => Object.values(l.parts).includes(id));
export const loadoutEmpty = i => Object.values(state.loadouts[i].parts).every(id => id == null);

const findOwned = ownedPart;

// Slots whose saved part no longer exists (salvaged since the set was saved).
export function loadoutMissing(i) {
  const l = state.loadouts[i];
  return Object.keys(l.parts).filter(k => l.parts[k] != null && !findOwned(l.parts[k]));
}

export function saveLoadout(i) {
  const l = state.loadouts[i];
  for (const k in l.parts) l.parts[k] = state.equipped[k] ? state.equipped[k].id : null;
  state.activeLoadout = i;
  log(`💾 Saved current parts to <b>${l.name}</b>`);
}

export function applyLoadout(i, quiet = false) {
  const l = state.loadouts[i];
  for (const k in l.parts) {
    const id = l.parts[k];
    if (id == null || (state.equipped[k] && state.equipped[k].id === id)) continue;
    if (state.inv.some(it => it.id === id)) equip(id);
  }
  state.activeLoadout = i;
  if (!quiet) log(`🔁 Switched to <b>${l.name}</b>`);
  emit('loadout', i);
}

export function clearLoadout(i) {
  const l = state.loadouts[i];
  for (const k in l.parts) l.parts[k] = null;
  l.trigger = 'never';
  if (state.activeLoadout === i) state.activeLoadout = null;
}

// Called whenever an enemy spawns; switches only when the wanted set changes, so manual
// tweaks to the active set are respected until the next stage type.
function autoSwitchLoadout() {
  const want = stageOf(state.lvl) === 10 ? 'boss' : 'normal';
  const i = state.loadouts.findIndex((l, j) => j < loadoutSlots(state) && l.trigger === want && !loadoutEmpty(j));
  if (i >= 0 && i !== state.activeLoadout) applyLoadout(i);
}

// ============================================================
//  Offline progress
// ============================================================
// Offline time farms at 50% efficiency: scrap, XP and parts, no stage progress. What it farms:
//  - a beaten boss in farm mode, if the drone would beat it inside the boss timer (incl. mastery
//    and signature parts);
//  - otherwise the current stage, or the one before it on a boss stage.
// Returns a summary for the welcome-back screen, or null if nothing happened.
export const OFFLINE_RATE = 0.5;
const OFFLINE_MAX_DROPS = 1000;

export function offlineProgress(now = Date.now()) {
  // An old save's construction finishes at once (upgrades are instant now).
  const done = buildTick();
  const built = done.length ? done : null;
  // Plants grow on real time too, and wait once ripe.
  hydroTick(Math.max(0, (now - state.lastSave) / 1000));
  const hydro = ripePlants() ? { ripe: ripePlants() } : null;
  // The Crawler and the trades too (plan C2.1).
  const exped = expedTick(Math.max(0, (now - state.lastSave) / 1000));
  const elapsed = Math.min(offlineCap(state), (now - state.lastSave) / 1000);
  // No fighting to report: still say what the Crawler and the contacts brought back.
  const quiet = () => (exped ? { elapsed, quiet: true, kills: 0, scrap: 0, levels: 0, found: 0, kept: 0, built, hydro, exped } : null);
  if (elapsed < 60) return quiet();
  const s = calcStats();
  let lvl = stageOf(state.lvl) === 10 ? state.lvl - 1 : state.lvl;
  let boss = false;
  const f = state.farm;
  if (f && stageOf(f) === 10 && isCleared(f) && fightEstimate(f, s).ok) { lvl = f; boss = true; }
  const est = fightEstimate(lvl, s);
  if (!est.ok) return quiet();
  const kills = Math.floor(elapsed / (est.ttk + (boss ? BOSS_RESPAWN : TRAVEL_TIME) * BAL.pace) * OFFLINE_RATE);
  if (!kills) return quiet();
  const scrap = kills * killScrap(lvl, boss) * BAL.scrapGain * (1 + s.scrap / 100);
  let seeds = null;
  if (hydroOpen(state) && seedOfZone(zoneOf(lvl))) {
    const exp = kills * (boss ? SEED_DROP.boss : SEED_DROP.normal), n = Math.floor(exp) + (rng() < exp % 1 ? 1 : 0);
    if (n) { seeds = { sp: seedOfZone(zoneOf(lvl)), n }; addSeed(seeds.sp, n); }
  }
  // A farmed boss rarely drops its zone's material (plan C2.1), at the same odds as online.
  let mats = null;
  if (boss && expedOpen(state)) {
    const M = MATERIALS[zoneOf(lvl)], drops = rollCount(kills * MAT_DROP.boss);
    let n = 0;
    for (let i = 0; i < drops; i++) n += MAT_DROP_N[0] + Math.floor(rng() * (MAT_DROP_N[1] - MAT_DROP_N[0] + 1));
    if (n) { addMat(M.id, n); mats = { mat: M.id, n }; }
  }
  const xp = kills * killXp(lvl, boss) * (1 + s.xp / 100);
  const lvBefore = state.level;
  earn('offline', scrap);
  state.totalKills += kills;
  gainXp(xp);

  // Parts: roll the drops (bosses: per kill, with mastery growing as we go), keep the best that fit
  // in cargo — signature parts first — and salvage the rest.
  const rolled = [];
  const z = zoneOf(lvl);
  const tierBefore = boss ? masteryTier(state.mastery[z] || 0) : 0;
  if (boss) {
    const n = Math.min(kills, OFFLINE_MAX_DROPS);
    for (let i = 0; i < n; i++) {
      const tier = masteryTier(state.mastery[z] || 0);
      const table = lootTable(lvl, tier);
      if (rng() < dropChanceWith(table, s.find)) rolled.push(makeItem(lvl, undefined, tier));
      if (rng() < table.sigChance) rolled.push(makeSignature(pick(table.sigs), lvl, tier));
      state.mastery[z] = (state.mastery[z] || 0) + 1;
    }
    state.mastery[z] += kills - n;
    state.bossKills += kills;
  } else {
    const expected = kills * dropChanceWith(lootTable(lvl), s.find);
    const drops = Math.min(OFFLINE_MAX_DROPS, Math.floor(expected) + (rng() < expected % 1 ? 1 : 0));
    for (let i = 0; i < drops; i++) rolled.push(makeItem(lvl));
  }
  const candidates = [];
  let salvagedScrap = 0, salvagedN = 0;
  for (const it of rolled) {
    if (autoSalvages(it)) { salvagedScrap += salvageValue(it); salvagedN++; } else candidates.push(it);
  }
  candidates.sort((a, b) => !!b.sig - !!a.sig || b.r - a.r || itemScore(b) - itemScore(a));
  // Signature parts that don't fit replace the weakest ordinary parts in cargo.
  const sigCount = candidates.filter(it => it.sig).length;
  if (sigCount > cargoMax(state) - state.inv.length) {
    const keep = loadoutIds();
    const victims = state.inv.filter(x => !x.sig && !keep.has(x.id)).sort((a, b) => a.r - b.r || itemScore(a) - itemScore(b))
      .slice(0, sigCount - Math.max(0, cargoMax(state) - state.inv.length));
    for (const v of victims) { salvagedScrap += salvageValue(v); salvagedN++; state.inv.splice(state.inv.indexOf(v), 1); }
  }
  // Best first; auto-fuse (if on) runs as parts land and frees room for more. The rest is salvaged.
  const kept = [], fusedBefore = state.workshop.fused;
  for (const it of candidates) {
    if (state.inv.length >= cargoMax(state)) autoFuse();
    if (state.inv.length < cargoMax(state)) { state.inv.push(it); kept.push(it); emit('newItem', it); autoFuse(); }
    else { salvagedScrap += salvageValue(it); salvagedN++; }
  }
  earn('offline', salvagedScrap);
  state.salvaged += salvagedN;

  return {
    elapsed, kills, scrap: scrap + salvagedScrap, levels: state.level - lvBefore,
    found: rolled.length, kept: kept.length, bestKept: kept[0] || null, fused: state.workshop.fused - fusedBefore, built, hydro, seeds, exped, mats,
    boss: boss ? ZONES[z].boss : null,
    sigs: kept.filter(it => it.sig),
    mastery: boss ? { from: tierBefore, to: masteryTier(state.mastery[z]) } : null,
    farmFailed: !!(f && stageOf(f) === 10 && !boss),
  };
}
