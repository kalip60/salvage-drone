// The simulation: combat, loot, parts, progression. Pure logic — no DOM.
// Side effects the player should see are announced with emit(); see events.js.

import {
  DMG, ZONES, MAX_LVL, KILLS_PER_STAGE, OFFLINE_CAP,
  REBOOT_TIME, TRAVEL_TIME, BOSS_TIME, BOSS_RESPAWN, WALL_FAILS, zoneOf, stageOf, enemyHp, enemyAtk, killXp,
  killScrap, xpNeeded, upgradeCost, itemStats, droneHp, droneAtk, MASTERY_NAMES, masteryTier,
  EFFECTS, STATUSES, DOT_TICK, STUN_BOSS_MULT,
} from './data.js';
import {
  PARTS, TIERS, partItem, isPrecursor, dropPool, precursorOf, starCopies, copyScrap, MAX_STARS,
  DROP_CHANCE, DRY_MAX, BOSS_DROP, PRE_CHANCE, PRE_PITY,
} from './parts.js';
import { state } from './state.js';
import { emit } from './events.js';
import { fmt } from './util.js';

// ---- RNG (seedable so the balance simulator is reproducible) ----
let rng = Math.random;
export function setRng(fn) { rng = fn; }
const rand = (a, b) => a + rng() * (b - a);
const pick = arr => arr[Math.floor(rng() * arr.length)];

// ---- Runtime (not saved) ----
// `pulse` holds per-effect timers for the current fight.
export const rt = { hp: 1, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0, pulse: {} };
export function resetRuntime() {
  Object.assign(rt, { hp: calcStats().hp, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0, pulse: {} });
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

// Owned parts as items (see parts.js partItem). `item(id)` is null for parts you don't own.
export const item = id => (id && state.parts[id] ? partItem(id, state.parts[id]) : null);
export const ownedItems = () => Object.keys(state.parts).map(item);
export function equippedItems() {
  const out = {};
  for (const slot in state.equipped) out[slot] = item(state.equipped[slot]);
  return out;
}

// Starting kit: a junk arm so the first fights feel snappy.
export function giveStarterKit() {
  state.parts.nailDriver = { stars: 1, copies: 0, up: 0 };
  state.equipped.arm = 'nailDriver';
}

// ============================================================
//  Stats
// ============================================================
// Drone stats from level + parts. Both default to the live state; the simulator passes other gear
// to ask "what if". `s.fx` lists the active effects: [{ id, def, v }], one entry per effect with the
// values of every equipped part that has it added together.
export function calcStats(equipped = equippedItems(), level = state.level) {
  const L = level;
  const s = {
    hp: droneHp(L), atk: droneAtk(L), def: 1 + (L - 1) * 0.5,
    regen: 0.5 + (L - 1) * 0.1, spd: 0, crit: 5, find: 0, scrap: 0, xp: 0,
  };
  const values = {};
  for (const slot in equipped) {
    const it = equipped[slot];
    if (!it) continue;
    const st = itemStats(it);
    for (const k in st) s[k] += st[k];
    for (const f of itemEffects(it)) values[f.id] = (values[f.id] || 0) + f.v;
  }
  s.critMult = 2;
  s.bossTime = BOSS_TIME;
  s.statusDur = 0;          // % longer statuses
  s.allWeak = false;        // every hit counts as a weakness hit
  s.thirdCrit = false;      // every 3rd attack is a crit
  s.fx = Object.keys(values).map(id => ({ id, def: EFFECTS[id], v: values[id] }));
  for (const f of s.fx) if (f.def.stats) f.def.stats(s, f.v);
  s.crit = Math.min(s.crit, 75);
  s.dmgType = equipped.arm ? equipped.arm.dmg : 'kinetic';
  s.interval = 1.4 / (1 + s.spd / 100);
  return s;
}

// The effects a part brings: [{ id, v }] (already scaled by its stars).
export const itemEffects = it => it.fx || [];

// ============================================================
//  Enemies & combat
// ============================================================
// `avg` = no random rolls (estimates). `foe` picks a specific enemy type (default: random / the boss).
export function makeEnemy(lvl, avg = false, foe = null) {
  const z = ZONES[zoneOf(lvl)];
  const boss = stageOf(lvl) === 10;
  const t = foe || (boss ? z.boss : pick(z.enemies));
  const hp = enemyHp(lvl) * (boss ? BOSS_HP : 1) * (avg ? 1 : rand(0.9, 1.1));
  return {
    ...t, boss, lvl, hp, maxHp: hp, st: {}, age: 0, fight: { attacks: 0, blocked: false, stood: false },
    atk: enemyAtk(lvl) * (boss ? 1.5 : 1), def: lvl * 0.4,
    interval: boss ? 2.4 : 2.0, timer: 0,
    timeLeft: boss ? BOSS_TIME : Infinity, timeMax: boss ? BOSS_TIME : Infinity,
  };
}
export const BOSS_HP = 8;

// Product of a status hook over the enemy's current statuses (1 when it has none).
const statusMult = (e, key) => {
  let m = 1;
  for (const id in e.st || {}) { const f = STATUSES[id][key]; if (f) m *= f(e.st[id]); }
  return m;
};

export function hitDamage(s, e) {
  let mult = 1, tag = '';
  if (s.dmgType === e.weak || s.allWeak) { mult = 1.5; tag = 'weak'; }
  else if (s.dmgType === e.resist) { mult = 0.6; tag = 'resist'; }
  for (const f of s.fx) if (f.def.dealMult) mult *= f.def.dealMult(f.v, e, tag);
  mult *= statusMult(e, 'takenMult');
  return { dmg: Math.max(s.atk * 0.2, s.atk - e.def) * mult, tag };
}
export function takenDamage(s, e) {
  const atk = e.atk * statusMult(e, 'atkMult');
  let mult = 1;
  for (const f of s.fx) if (f.def.takenMult) mult *= f.def.takenMult(f.v, e);
  return Math.max(atk * 0.15, atk - s.def) * mult;
}

// Expected fight against `lvl` with stats `s` (no randomness). For normal stages this is the
// toughest-for-you enemy of the zone. Used by offline progress, farm checks and the simulator.
//   ttk      seconds to kill          survive  seconds of fighting the drone can afford per enemy
//                                              (a normal stage's 8 fights share one HP bar; Infinity = never dies)
//   limit    boss timer (Infinity for normal enemies)
//   ok       the drone wins in time
export function fightEstimate(lvl, s = calcStats()) {
  const z = ZONES[zoneOf(lvl)];
  const foes = stageOf(lvl) === 10 ? [z.boss] : z.enemies;
  let worst = null;
  for (const foe of foes) {
    const e = makeEnemy(lvl, true, foe);
    const hit = hitDamage(s, e).dmg;
    const crit = s.thirdCrit ? s.crit / 100 + (1 - s.crit / 100) / 3 : s.crit / 100;
    let dpsMult = 1, takenMult = 1;
    for (const f of s.fx) if (f.def.est) { const x = f.def.est(f.v, s, e); dpsMult *= x.dps || 1; takenMult *= x.taken || 1; }
    const dps = hit * (1 + crit * (s.critMult - 1)) * dpsMult / s.interval;
    const ttk = e.maxHp / dps;
    const netIn = takenDamage(s, e) * takenMult / e.interval - s.regen;
    // A normal stage is KILLS_PER_STAGE fights back to back with little time to regen, so the drone
    // has to last the whole stage: its HP is shared across those fights.
    const fights = e.boss ? 1 : KILLS_PER_STAGE;
    const survive = netIn > 0 ? s.hp / netIn / fights : Infinity;
    const limit = e.boss ? s.bossTime : Infinity;
    const r = { ttk, survive, limit, ok: ttk < survive && ttk < limit, boss: e.boss };
    if (!worst || r.ttk / Math.min(r.survive, r.limit) > worst.ttk / Math.min(worst.survive, worst.limit)) worst = r;
  }
  return worst;
}

export function tick(dt) {
  state.playTime += dt;
  const s = calcStats();
  if (rt.rebootT > 0) {
    rt.rebootT -= dt;
    if (rt.rebootT <= 0) { rt.hp = s.hp; emit('revive'); spawn(); }
    return;
  }
  rt.hp = Math.min(s.hp, rt.hp + s.regen * dt);
  if (!rt.enemy) {
    rt.spawnT -= dt;
    if (rt.spawnT <= 0) spawn();
    return;
  }
  const e = rt.enemy;
  e.age += dt;
  rt.pTimer += dt;
  while (rt.pTimer >= s.interval && rt.enemy) {
    rt.pTimer -= s.interval;
    playerAttack(s, e);
  }
  if (rt.enemy) tickStatuses(s, e, dt);
  if (rt.enemy) tickPulses(s, e, dt);
  if (!rt.enemy) return;
  if (e.boss) {
    e.timeLeft -= dt;
    if (e.timeLeft <= 0) return bossEscaped(e);
  }
  if (statusFrozen(e)) return;
  e.timer += dt;
  if (e.timer >= e.interval) {
    e.timer -= e.interval;
    let dmg = takenDamage(s, e) * rand(0.9, 1.1);
    const c = fxCtx(s, e, { dmg });
    for (const f of s.fx) if (f.def.incoming) dmg *= f.def.incoming(f.v, c);
    if (dmg <= 0) { emit('block'); return; }
    rt.hp -= dmg;
    emit('hurt', dmg);
    if (rt.hp <= 0 && s.fx.some(f => f.def.lethal && f.def.lethal(f.v, c))) { rt.hp = 1; emit('lastStand'); }
    if (rt.hp <= 0) return onDeath();
    c.dmg = dmg;
    runHook(s, 'onHurt', c);
  }
}

export function spawn() {
  autoSwitchLoadout();
  rt.enemy = makeEnemy(state.lvl);
  if (rt.enemy.boss) rt.enemy.timeLeft = rt.enemy.timeMax = calcStats().bossTime;
  rt.lastEnemy = rt.enemy;
  rt.pTimer = 0;
  rt.pulse = {};
  emit('spawn', rt.enemy);
  const s = calcStats();
  runHook(s, 'fightStart', fxCtx(s, rt.enemy));
}

// ============================================================
//  Effects & statuses
// ============================================================
// What an effect hook gets to work with:
//   s, e, rng          drone stats, the enemy, the RNG
//   dmg, tag, crit     the attack that triggered it (onHit/onCrit), or the hit taken (onHurt: dmg)
//   alive()            the enemy is still up
//   strike(mult, tag)  an extra hit for mult × a normal hit (no crit, triggers no further effects)
//   deal(dmg, tag)     flat damage to the enemy (no multipliers), e.g. thorns
//   heal(hp)           repair the drone
//   apply(id, opts)    put a status on the enemy (opts: dur, dps); durations grow with s.statusDur
function fxCtx(s, e, extra = {}) {
  const up = () => rt.enemy === e && e.hp > 0;
  return {
    s, e, rng, dmg: 0, tag: '', crit: false, ...extra,
    alive: up,
    strike: (mult, tag) => { if (up()) dealDamage(s, e, hitDamage(s, e).dmg * mult * rand(0.9, 1.1), { type: s.dmgType, tag }); },
    deal: (dmg, tag) => { if (up()) dealDamage(s, e, dmg, { type: s.dmgType, tag }); },
    heal: hp => { rt.hp = Math.min(s.hp, rt.hp + hp); emit('heal', hp); },
    apply: (id, opts = {}) => {
      if (!up()) return;
      const dur = (opts.dur ?? STATUSES[id].dur) * (1 + s.statusDur / 100);
      applyStatus(e, id, { ...opts, dur });
    },
  };
}
function runHook(s, hook, c) {
  for (const f of s.fx) {
    if (!f.def[hook] || rt.enemy !== c.e) continue;
    f.def[hook](f.v, c);
  }
}

// Damage from any source. Attacks and effect strikes are 'hit' events (drawn as beams); damage over
// time is a 'dot' event.
function dealDamage(s, e, dmg, { type, tag = '', dot = null }) {
  e.hp -= dmg;
  if (dot) emit('dot', { id: dot, dmg }); else emit('hit', { type, dmg, tag });
  if (e.hp <= 0 && rt.enemy === e) onKill(s, e);
}

export function applyStatus(e, id, opts = {}) {
  const d = STATUSES[id];
  let dur = opts.dur ?? d.dur;
  if (d.frozen && e.boss) dur *= STUN_BOSS_MULT;
  const cur = e.st[id];
  if (cur) {
    cur.t = cur.max = Math.max(cur.t, dur);
    if (d.maxStacks) cur.stacks = Math.min(d.maxStacks, cur.stacks + 1);
    if (opts.dps) cur.dps = Math.max(cur.dps, opts.dps);
  } else {
    e.st[id] = { t: dur, max: dur, stacks: 1, dps: opts.dps || 0, tick: 0 };
  }
  emit('status', { id, e, st: e.st[id], fresh: !cur });
}
const statusFrozen = e => Object.keys(e.st).some(id => STATUSES[id].frozen);

function tickStatuses(s, e, dt) {
  for (const id of Object.keys(e.st)) {
    const st = e.st[id], d = STATUSES[id];
    if (d.dps) {
      st.tick += dt;
      while (st.tick >= DOT_TICK - 1e-9 && rt.enemy === e) {
        st.tick -= DOT_TICK;
        dealDamage(s, e, d.dps(st) * DOT_TICK, { dot: id });
      }
      if (rt.enemy !== e) return;
    }
    st.t -= dt;
    if (st.t <= 1e-9) { delete e.st[id]; emit('statusEnd', { id, e }); }
  }
}

function tickPulses(s, e, dt) {
  for (const f of s.fx) {
    if (!f.def.pulse || rt.enemy !== e) continue;
    rt.pulse[f.id] = (rt.pulse[f.id] || 0) + dt;
    const every = f.def.pulse.every(f.v);
    if (rt.pulse[f.id] >= every) { rt.pulse[f.id] -= every; f.def.pulse.fire(f.v, fxCtx(s, e)); }
  }
}

function playerAttack(s, e) {
  let { dmg, tag } = hitDamage(s, e);
  e.fight.attacks++;
  const crit = (s.thirdCrit && e.fight.attacks % 3 === 0) || rng() * 100 < s.crit;
  if (crit) { dmg *= s.critMult; tag = 'crit'; }
  dmg *= rand(0.9, 1.1);
  dealDamage(s, e, dmg, { type: s.dmgType, tag });
  if (rt.enemy !== e) return;
  const c = fxCtx(s, e, { dmg, tag, crit });
  runHook(s, 'onHit', c);
  if (crit) runHook(s, 'onCrit', c);
}

function onKill(s, e) {
  const xp = killXp(e.lvl, e.boss) * (1 + s.xp / 100);
  const scrap = killScrap(e.lvl, e.boss) * (1 + s.scrap / 100);
  state.scrap += scrap;
  state.totalKills++;
  let tier = 0;
  if (e.boss) {
    const z = zoneOf(e.lvl);
    tier = masteryTier(state.mastery[z] || 0);
    state.bossKills++;
    state.mastery[z] = (state.mastery[z] || 0) + 1;
    log(`${e.icon} <b>${e.name}</b> destroyed! +${fmt(scrap)} 🔩`, 'big');
    const nt = masteryTier(state.mastery[z]);
    if (nt > tier) { log(`🏅 ${e.name} mastery <b>${MASTERY_NAMES[nt]}</b> — better Precursor odds`, 'big'); emit('mastery', z, nt); }
  }
  emit('kill', e);
  gainXp(xp);

  for (const id of rollDrops(e, tier, s.find)) grantPart(id);

  state.kills++;
  if (state.kills >= (e.boss ? 1 : KILLS_PER_STAGE)) stageCleared(e);
  rt.enemy = null;
  rt.spawnT = e.boss && state.farm === e.lvl ? BOSS_RESPAWN : TRAVEL_TIME;
}

function stageCleared(e) {
  state.kills = 0;
  if (state.wall.lvl === state.lvl) state.wall = { lvl: 0, fails: 0 };
  if (state.lvl === state.maxLvl) {
    if (state.maxLvl < MAX_LVL) {
      state.maxLvl++;
      if (e.boss) log(`🗺️ New zone unlocked: <b>${ZONES[zoneOf(state.maxLvl)].name}</b>`, 'big');
    } else if (e.boss) {
      log('☢️ The Reactor falls silent. You have cleared the dead city — for now.', 'big');
    }
  }
  if (state.farm === state.lvl) return;   // farm mode: repeat this stage
  if (state.autoAdvance && state.lvl < state.maxLvl && !(state.lvl + 1 === state.maxLvl && bossPaused())) state.lvl++;
}

// ---- Walls: repeated failures (deaths or boss escapes) at the same stage ----
function recordFailure(lvl) {
  if (state.wall.lvl === lvl) state.wall.fails++;
  else state.wall = { lvl, fails: 1 };
  if (bossPaused() && state.wall.fails === WALL_FAILS) {
    const b = ZONES[zoneOf(lvl)].boss;
    log(`🛑 Auto-advance won't retry <b>${b.name}</b> until you do. It's weak to ${DMG[b.weak].icon} ${DMG[b.weak].name}.`, 'bad');
  }
}
// The stage the player keeps failing at, or null.
export const wallStage = () => (state.wall.fails >= WALL_FAILS && state.wall.lvl === state.maxLvl ? state.wall.lvl : null);
// Auto-advance stops walking into the frontier boss after WALL_FAILS failures in a row.
export const bossPaused = () =>
  state.wall.lvl === state.maxLvl && stageOf(state.maxLvl) === 10 && state.wall.fails >= WALL_FAILS;

function onDeath() {
  log(`💀 Destroyed by ${rt.enemy.name}. Rebooting…`, 'bad');
  if (state.farm) { state.farm = 0; log('🔁 Farming stopped — this stage is too tough right now.', 'bad'); }
  state.deaths++;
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
    rt.spawnT = BOSS_RESPAWN;
    return;
  }
  log(`⏱️ <b>${e.name}</b> got away! Falling back to regroup.`, 'bad');
  state.bossEscapes++;
  recordFailure(e.lvl);
  emit('escape', e);
  rt.enemy = null;
  rt.spawnT = TRAVEL_TIME;
  state.kills = 0;
  if (state.lvl > 1) state.lvl--;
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

export function travel(lvl) {
  if (lvl < 1 || lvl > state.maxLvl || lvl === state.lvl) return;
  if (state.farm && state.farm !== lvl) state.farm = 0;
  state.lvl = lvl;
  state.kills = 0;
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

// Where to farm to get past a wall at `lvl`. If the wall is a boss and you don't own an arm of the
// type it's weak to, the latest cleared source of such an arm (a beaten boss, or a cleared stage of
// that enemy's zone). Otherwise the most recent beaten boss, else stage 9 of the wall's zone.
// Returns { lvl, dmg, part } (part = the arm to hunt, or null) or null.
export function farmTarget(lvl) {
  if (!lvl) return null;
  const z = zoneOf(lvl);
  const weak = stageOf(lvl) === 10 ? ZONES[z].boss.weak : null;
  const sourceLvl = p => {
    if (p.from === 'boss') { const bl = p.zone * 10 + 10; return bl !== lvl && isCleared(bl) ? bl : 0; }
    for (let st = Math.min(lvl - 1, p.zone * 10 + 9); st > p.zone * 10; st--) if (isCleared(st)) return st;
    return 0;
  };
  if (weak && !ownedItems().some(it => it.dmg === weak)) {
    const arms = Object.values(PARTS).filter(p => p.slot === 'arm' && p.dmg === weak && !isPrecursor(p) && sourceLvl(p))
      .sort((a, b) => sourceLvl(b) - sourceLvl(a));
    if (arms.length) return { lvl: sourceLvl(arms[0]), dmg: weak, part: arms[0].id };
  }
  for (let zz = z; zz >= 0; zz--) {
    const bl = zz * 10 + 10;
    if (bl !== lvl && isCleared(bl)) return { lvl: bl, dmg: null, part: null };
  }
  const st9 = z * 10 + 9;
  if (st9 !== lvl && isCleared(st9)) return { lvl: st9, dmg: null, part: null };
  return null;
}

// ============================================================
//  Parts: drops, stars, equip, upgrade
// ============================================================
// Roll what a kill drops: a list of part ids (usually empty). Updates bad-luck counters.
// `e` needs { lvl, boss, name }; `tier` is the boss's mastery tier at the time of the kill.
export function rollDrops(e, tier = 0, find = 0) {
  const z = zoneOf(e.lvl), out = [];
  const pickFrom = pool => pool.length ? pool[rollIndex(pool.map(x => x.chance))].part.id : null;
  if (e.boss) {
    const pre = precursorOf(z);
    state.pity[z] = (state.pity[z] || 0) + 1;
    if (pre && (state.pity[z] >= PRE_PITY || rng() < PRE_CHANCE[tier])) { out.push(pre.id); state.pity[z] = 0; }
    if (rng() < Math.min(1, BOSS_DROP * (1 + find / 100))) out.push(pickFrom(dropPool(z, 'boss')));
  } else {
    state.dry++;
    if (state.dry >= DRY_MAX || rng() < Math.min(1, DROP_CHANCE * (1 + find / 100))) {
      state.dry = 0;
      out.push(pickFrom(dropPool(z, e.name)));
    }
  }
  return out.filter(Boolean);
}

// Add one drop of a part. Returns what happened: 'new' | 'copy' | 'star' | 'scrap'.
// `quiet` skips the log (offline progress summarises instead).
export function grantPart(id, quiet = false) {
  const p = PARTS[id], tier = TIERS[p.tier];
  const name = `<span style="color:${tier.color}">${p.name}</span>`;
  state.partDrops++;
  let own = state.parts[id], kind;
  if (!own) {
    own = state.parts[id] = { stars: 1, copies: 0, up: 0 };
    kind = 'new';
    if (!quiet) log(`✨ New part: ${name} <span class="muted">${tier.name} ${p.slot}</span>`, 'big');
  } else if (own.stars >= MAX_STARS) {
    const v = copyScrap(p);
    state.scrap += v;
    kind = 'scrap';
    if (!quiet) emit('salvage', 2);
    if (!quiet) log(`📦 ${name} copy — already ★${MAX_STARS}, recycled for +${fmt(v)} 🔩`, 'loot');
  } else {
    own.copies++;
    if (own.copies >= starCopies(p, own.stars)) {
      own.stars++; own.copies = 0; kind = 'star';
      if (!quiet) log(`⭐ ${name} reached <b>★${own.stars}</b>`, 'big');
    } else {
      kind = 'copy';
      if (!quiet) log(`📦 ${name} copy · ★${own.stars} (${own.copies}/${starCopies(p, own.stars)} to next star)`, 'loot');
    }
  }
  emit('loot', item(id), kind);
  if (kind === 'new') emit('newPart', id);
  return kind;
}

const clampHp = () => { rt.hp = Math.min(rt.hp, calcStats().hp); };

export function equip(id) {
  if (!state.parts[id]) return;
  state.equipped[PARTS[id].slot] = id;
  clampHp();
}
export function unequip(slot) {
  if (!state.equipped[slot]) return;
  state.equipped[slot] = null;
  clampHp();
}
export function upgrade(slot) {
  const it = item(state.equipped[slot]);
  if (!it) return;
  const c = upgradeCost(it);
  if (state.scrap < c) return;
  state.scrap -= c;
  state.parts[it.id].up++;
  log(`🔧 ${it.name} upgraded to <b>+${it.up + 1}</b>`);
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

const findOwned = id => state.parts[id] || null;

// Slots whose saved part isn't owned (only possible with hand-edited saves).
export function loadoutMissing(i) {
  const l = state.loadouts[i];
  return Object.keys(l.parts).filter(k => l.parts[k] != null && !findOwned(l.parts[k]));
}

export function saveLoadout(i) {
  const l = state.loadouts[i];
  for (const k in l.parts) l.parts[k] = state.equipped[k] || null;
  state.activeLoadout = i;
  log(`💾 Saved current parts to <b>${l.name}</b>`);
}

export function applyLoadout(i, quiet = false) {
  const l = state.loadouts[i];
  for (const k in l.parts) {
    const id = l.parts[k];
    if (id == null || state.equipped[k] === id) continue;
    if (state.parts[id]) equip(id);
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
  const i = state.loadouts.findIndex((l, j) => l.trigger === want && !loadoutEmpty(j));
  if (i >= 0 && i !== state.activeLoadout) applyLoadout(i);
}

// ============================================================
//  Offline progress
// ============================================================
// Offline time farms at 50% efficiency: scrap, XP and parts, no stage progress. What it farms:
//  - a beaten boss in farm mode, if the drone would beat it inside the boss timer (incl. mastery
//    and Precursor rolls);
//  - otherwise the current stage, or the one before it on a boss stage.
// Every kill rolls drops like online (up to OFFLINE_MAX_ROLLS kills; the rest give scrap and XP only).
// Returns a summary for the welcome-back screen, or null if nothing happened.
export const OFFLINE_RATE = 0.5;
const OFFLINE_MAX_ROLLS = 20000;

export function offlineProgress(now = Date.now()) {
  const elapsed = Math.min(OFFLINE_CAP, (now - state.lastSave) / 1000);
  if (elapsed < 60) return null;
  const s = calcStats();
  let lvl = stageOf(state.lvl) === 10 ? state.lvl - 1 : state.lvl;
  let boss = false;
  const f = state.farm;
  if (f && stageOf(f) === 10 && isCleared(f) && fightEstimate(f, s).ok) { lvl = f; boss = true; }
  const est = fightEstimate(lvl, s);
  if (!est.ok) return null;
  const kills = Math.floor(elapsed / (est.ttk + (boss ? BOSS_RESPAWN : TRAVEL_TIME)) * OFFLINE_RATE);
  if (!kills) return null;
  const scrapBefore = state.scrap;
  state.scrap += kills * killScrap(lvl, boss) * (1 + s.scrap / 100);
  const xp = kills * killXp(lvl, boss) * (1 + s.xp / 100);
  const lvBefore = state.level;
  state.totalKills += kills;
  gainXp(xp);

  const z = zoneOf(lvl);
  const tierBefore = boss ? masteryTier(state.mastery[z] || 0) : 0;
  const got = { new: [], star: [], copy: 0, scrap: 0 };
  const rolls = Math.min(kills, OFFLINE_MAX_ROLLS);
  for (let i = 0; i < rolls; i++) {
    const e = boss ? { lvl, boss: true, name: ZONES[z].boss.name } : { lvl, boss: false, name: pick(ZONES[z].enemies).name };
    const tier = boss ? masteryTier(state.mastery[z] || 0) : 0;
    if (boss) state.mastery[z] = (state.mastery[z] || 0) + 1;
    for (const id of rollDrops(e, tier, s.find)) {
      const k = grantPart(id, true);
      if (k === 'new') got.new.push(id);
      else if (k === 'star') got.star.push(id);
      else got[k]++;
    }
  }
  if (boss) { state.mastery[z] += kills - rolls; state.bossKills += kills; }

  return {
    elapsed, kills, scrap: state.scrap - scrapBefore, levels: state.level - lvBefore,
    newParts: got.new, stars: [...new Set(got.star)], copies: got.copy, recycled: got.scrap,
    boss: boss ? ZONES[z].boss : null,
    mastery: boss ? { from: tierBefore, to: masteryTier(state.mastery[z]) } : null,
    farmFailed: !!(f && stageOf(f) === 10 && !boss),
  };
}
