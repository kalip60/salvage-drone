// The simulation: combat, loot, inventory, progression. Pure logic — no DOM.
// Side effects the player should see are announced with emit(); see events.js.

import {
  DMG, RARITIES, SLOTS, ARM_NAMES, ZONES, MAX_LVL, KILLS_PER_STAGE, INV_MAX, OFFLINE_CAP,
  REBOOT_TIME, TRAVEL_TIME, BOSS_TIME, WALL_FAILS, zoneOf, stageOf, enemyHp, enemyAtk, killXp,
  killScrap, xpNeeded, salvageValue, upgradeCost, itemStats, itemScore, lootTable, dropChanceWith,
} from './data.js';
import { state } from './state.js';
import { emit } from './events.js';
import { fmt } from './util.js';

// ---- RNG (seedable so the balance simulator is reproducible) ----
let rng = Math.random;
export function setRng(fn) { rng = fn; }
const rand = (a, b) => a + rng() * (b - a);
const pick = arr => arr[Math.floor(rng() * arr.length)];

// ---- Runtime (not saved) ----
export const rt = { hp: 1, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0 };
export function resetRuntime() {
  Object.assign(rt, { hp: calcStats().hp, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0 });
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
export function makeItem(lvl, slot) {
  const table = lootTable(lvl);
  const pool = slot ? table.parts.filter(p => p.slot === slot) : table.parts;
  const tot = pool.reduce((a, p) => a + p.chance, 0);
  const kind = pool[rollIndex(pool.map(p => p.chance / tot))];
  const r = rollIndex(table.rarities);
  const rar = RARITIES[r];
  const base = SLOTS[kind.slot].stats(lvl);
  const stats = {};
  for (const k in base) stats[k] = base[k] * rar.mult * rand(0.8, 1.2);
  const item = { id: state.nextId++, slot: kind.slot, r, lvl, up: 0, stats };
  let noun;
  if (kind.dmg) {
    item.dmg = kind.dmg;
    noun = pick(ARM_NAMES[item.dmg]);
  } else noun = pick(SLOTS[kind.slot].nouns);
  item.name = `${pick(rar.prefix)} ${noun}`;
  return item;
}

// Starting kit: a junk arm so the first fights feel snappy.
export function giveStarterKit() {
  state.equipped.arm = { id: state.nextId++, slot: 'arm', r: 0, lvl: 1, up: 0, dmg: 'kinetic', name: 'Bent Nail Driver', stats: { atk: 3 } };
}

// ============================================================
//  Stats
// ============================================================
export function calcStats() {
  const L = state.level;
  const s = {
    hp: 50 * Math.pow(1.08, L - 1), atk: 6 * Math.pow(1.08, L - 1), def: 1 + (L - 1) * 0.5,
    regen: 0.5 + (L - 1) * 0.1, spd: 0, crit: 5, find: 0, scrap: 0, xp: 0,
  };
  for (const slot in state.equipped) {
    const it = state.equipped[slot];
    if (!it) continue;
    const st = itemStats(it);
    for (const k in st) s[k] += st[k];
  }
  s.crit = Math.min(s.crit, 75);
  s.dmgType = state.equipped.arm ? state.equipped.arm.dmg : 'kinetic';
  s.interval = 1.4 / (1 + s.spd / 100);
  return s;
}

// ============================================================
//  Enemies & combat
// ============================================================
export function makeEnemy(lvl) {
  const z = ZONES[zoneOf(lvl)];
  const boss = stageOf(lvl) === 10;
  const t = boss ? z.boss : pick(z.enemies);
  const hp = enemyHp(lvl) * (boss ? 8 : 1) * rand(0.9, 1.1);
  return {
    ...t, boss, lvl, hp, maxHp: hp,
    atk: enemyAtk(lvl) * (boss ? 1.5 : 1), def: lvl * 0.4,
    interval: boss ? 2.4 : 2.0, timer: 0,
    timeLeft: boss ? BOSS_TIME : Infinity,
  };
}

export function hitDamage(s, e) {
  let mult = 1, tag = '';
  if (s.dmgType === e.weak) { mult = 1.5; tag = 'weak'; }
  else if (s.dmgType === e.resist) { mult = 0.6; tag = 'resist'; }
  return { dmg: Math.max(s.atk * 0.2, s.atk - e.def) * mult, tag };
}
export const takenDamage = (s, e) => Math.max(e.atk * 0.15, e.atk - s.def);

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
  rt.pTimer += dt;
  while (rt.pTimer >= s.interval && rt.enemy) {
    rt.pTimer -= s.interval;
    playerAttack(s, e);
  }
  if (!rt.enemy) return;
  if (e.boss) {
    e.timeLeft -= dt;
    if (e.timeLeft <= 0) return bossEscaped(e);
  }
  e.timer += dt;
  if (e.timer >= e.interval) {
    e.timer -= e.interval;
    const dmg = takenDamage(s, e) * rand(0.9, 1.1);
    rt.hp -= dmg;
    emit('hurt', dmg);
    if (rt.hp <= 0) onDeath();
  }
}

export function spawn() {
  autoSwitchLoadout();
  rt.enemy = makeEnemy(state.lvl);
  rt.lastEnemy = rt.enemy;
  rt.pTimer = 0;
  emit('spawn', rt.enemy);
}

function playerAttack(s, e) {
  let { dmg, tag } = hitDamage(s, e);
  const crit = rng() * 100 < s.crit;
  if (crit) { dmg *= 2; tag = 'crit'; }
  dmg *= rand(0.9, 1.1);
  e.hp -= dmg;
  emit('hit', { type: s.dmgType, dmg, tag });
  if (e.hp <= 0) onKill(s, e);
}

function onKill(s, e) {
  const xp = killXp(e.lvl, e.boss) * (1 + s.xp / 100);
  const scrap = killScrap(e.lvl, e.boss) * (1 + s.scrap / 100);
  state.scrap += scrap;
  state.totalKills++;
  if (e.boss) { state.bossKills++; log(`${e.icon} <b>${e.name}</b> destroyed! +${fmt(scrap)} 🔩`, 'big'); }
  emit('kill', e);
  gainXp(xp);

  if (rng() < dropChanceWith(lootTable(e.lvl), s.find)) addLoot(makeItem(e.lvl));

  state.kills++;
  if (state.kills >= (e.boss ? 1 : KILLS_PER_STAGE)) stageCleared(e);
  rt.enemy = null;
  rt.spawnT = TRAVEL_TIME;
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
  state.deaths++;
  recordFailure(rt.enemy.lvl);
  emit('death');
  rt.enemy = null;
  rt.rebootT = REBOOT_TIME;
  state.kills = 0;
  if (state.lvl > 1) state.lvl--;
}

function bossEscaped(e) {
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
  state.lvl = lvl;
  state.kills = 0;
  if (rt.rebootT <= 0) { rt.enemy = null; rt.spawnT = TRAVEL_TIME * 0.6; emit('travel'); }
}

// ============================================================
//  Inventory actions
// ============================================================
function addLoot(it) {
  const rar = RARITIES[it.r];
  if (it.r < state.autoSalvage) {
    state.scrap += salvageValue(it); state.salvaged++;
    return;
  }
  if (state.inv.length >= INV_MAX) {
    const v = salvageValue(it); state.scrap += v; state.salvaged++;
    log(`Cargo full — auto-salvaged ${it.name} (+${fmt(v)} 🔩)`, 'bad');
    return;
  }
  state.inv.push(it);
  emit('loot', it);
  log(`📦 <span style="color:${rar.color}">${it.name}</span> <span class="muted">${rar.name} · L${it.lvl}</span>`, 'loot');
}

const clampHp = () => { rt.hp = Math.min(rt.hp, calcStats().hp); };

export function equip(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  const it = state.inv[idx];
  const old = state.equipped[it.slot];
  state.equipped[it.slot] = it;
  if (old) state.inv[idx] = old; else state.inv.splice(idx, 1);
  clampHp();
}
export function unequip(slot) {
  const it = state.equipped[slot];
  if (!it || state.inv.length >= INV_MAX) return;
  state.equipped[slot] = null;
  state.inv.push(it);
  clampHp();
}
export function salvage(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  state.scrap += salvageValue(state.inv[idx]);
  state.salvaged++;
  state.inv.splice(idx, 1);
  emit('salvage', 2);
}
export function salvageBelow(r) {
  let total = 0, n = 0;
  const keep = loadoutIds();
  state.inv = state.inv.filter(it => {
    if (it.r <= r && !keep.has(it.id)) { total += salvageValue(it); n++; return false; }
    return true;
  });
  state.scrap += total;
  state.salvaged += n;
  if (n) { log(`♻️ Salvaged ${n} parts for ${fmt(total)} 🔩`); emit('salvage', Math.min(6, n)); }
}
export function upgrade(slot) {
  const it = state.equipped[slot];
  if (!it) return;
  const c = upgradeCost(it);
  if (state.scrap < c) return;
  state.scrap -= c;
  it.up++;
  log(`🔧 ${it.name} upgraded to <b>+${it.up}</b>`);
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

const findOwned = id =>
  state.inv.find(it => it.id === id) || Object.values(state.equipped).find(it => it && it.id === id) || null;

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
  const i = state.loadouts.findIndex((l, j) => l.trigger === want && !loadoutEmpty(j));
  if (i >= 0 && i !== state.activeLoadout) applyLoadout(i);
}

// ============================================================
//  Offline progress
// ============================================================
// Estimate the kill rate on the current stage (never a boss: offline time farms the stage before it)
// and grant scrap, XP and parts at 50% efficiency. No stage progress offline.
// Returns a summary for the welcome-back screen, or null if nothing happened.
export const OFFLINE_RATE = 0.5;
const OFFLINE_MAX_DROPS = 1000;

export function offlineProgress(now = Date.now()) {
  const elapsed = Math.min(OFFLINE_CAP, (now - state.lastSave) / 1000);
  if (elapsed < 60) return null;
  const lvl = stageOf(state.lvl) === 10 ? state.lvl - 1 : state.lvl;
  const s = calcStats();
  const e = makeEnemy(lvl);
  const dps = hitDamage(s, e).dmg * (1 + s.crit / 100) / s.interval;
  const ttk = e.maxHp / dps;
  const netIn = takenDamage(s, e) / e.interval - s.regen;
  if (netIn > 0 && ttk >= s.hp / netIn) return null;
  const kills = Math.floor(elapsed / (ttk + TRAVEL_TIME) * OFFLINE_RATE);
  if (!kills) return null;
  const scrap = kills * killScrap(lvl, false) * (1 + s.scrap / 100);
  const xp = kills * killXp(lvl, false) * (1 + s.xp / 100);
  const lvBefore = state.level;
  state.scrap += scrap;
  state.totalKills += kills;
  gainXp(xp);

  // Parts: roll the expected number of drops, keep the best that fit in cargo, salvage the rest.
  const expected = kills * dropChanceWith(lootTable(lvl), s.find);
  const drops = Math.min(OFFLINE_MAX_DROPS, Math.floor(expected) + (rng() < expected % 1 ? 1 : 0));
  const candidates = [];
  let salvagedScrap = 0, salvagedN = 0;
  for (let i = 0; i < drops; i++) {
    const it = makeItem(lvl);
    if (it.r < state.autoSalvage) { salvagedScrap += salvageValue(it); salvagedN++; } else candidates.push(it);
  }
  candidates.sort((a, b) => b.r - a.r || itemScore(b) - itemScore(a));
  const room = Math.max(0, INV_MAX - state.inv.length);
  const kept = candidates.slice(0, room);
  for (const it of candidates.slice(room)) { salvagedScrap += salvageValue(it); salvagedN++; }
  state.inv.push(...kept);
  for (const it of kept) emit('newItem', it);
  state.scrap += salvagedScrap;
  state.salvaged += salvagedN;

  return {
    elapsed, kills, scrap: scrap + salvagedScrap, levels: state.level - lvBefore,
    found: drops, kept: kept.length, bestKept: kept[0] || null,
  };
}
