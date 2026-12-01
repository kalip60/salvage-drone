'use strict';

// ============================================================
//  Config & data
// ============================================================
const SAVE_KEY = 'salvage-drone-mvp-v1';
const TICK = 0.1;                 // seconds per simulation step
const KILLS_PER_STAGE = 8;
const INV_MAX = 30;
const OFFLINE_CAP = 8 * 3600;
const REBOOT_TIME = 3;
const TRAVEL_TIME = 0.7;          // pause between enemies (the drone "flies" to the next one)

const DMG = {
  kinetic:   { name: 'Kinetic',   icon: '⚙️', color: '#d9dee5' },
  thermal:   { name: 'Thermal',   icon: '🔥', color: '#ff7a3d' },
  electric:  { name: 'Electric',  icon: '⚡', color: '#5ec8ff' },
  corrosive: { name: 'Corrosive', icon: '🧪', color: '#8be04e' },
  signal:    { name: 'Signal',    icon: '📶', color: '#d77bff' },
};

const RARITIES = [
  { id: 'junk',      name: 'Junk',        color: '#9aa0a8', mult: 1.0, weight: 50,  prefix: ['Bent', 'Rusty', 'Dented'] },
  { id: 'common',    name: 'Common',      color: '#e3e8ef', mult: 1.3, weight: 30,  prefix: ['Salvaged', 'Basic', 'Patched'] },
  { id: 'refurb',    name: 'Refurbished', color: '#5fd068', mult: 1.7, weight: 13,  prefix: ['Refurbished', 'Tuned'] },
  { id: 'military',  name: 'Military',    color: '#4ea8ff', mult: 2.3, weight: 5,   prefix: ['Mil-Spec', 'Hardened'] },
  { id: 'prototype', name: 'Prototype',   color: '#b07cff', mult: 3.2, weight: 1.6, prefix: ['Prototype', 'Experimental'] },
  { id: 'precursor', name: 'Precursor',   color: '#ffb830', mult: 4.5, weight: 0.4, prefix: ['Precursor', 'Ancient'] },
];

const STAT_INFO = {
  hp:    { name: 'Max HP',     icon: '❤️' },
  atk:   { name: 'Attack',     icon: '⚔️' },
  def:   { name: 'Defense',    icon: '🛡️' },
  regen: { name: 'Regen',      icon: '➕', suffix: '/s' },
  spd:   { name: 'Atk Speed',  icon: '⏱️', suffix: '%' },
  crit:  { name: 'Crit',       icon: '🎯', suffix: '%' },
  find:  { name: 'Loot Find',  icon: '🔍', suffix: '%' },
  scrap: { name: 'Scrap Gain', icon: '🔩', suffix: '%' },
  xp:    { name: 'XP Gain',    icon: '✨', suffix: '%' },
};

const growth = L => Math.pow(1.15, L - 1);
const flat = L => 1 + L * 0.01;

const SLOTS = {
  sensor:  { name: 'Sensor',  icon: '📡', nouns: ['Lens', 'Lidar', 'Scanner', 'Antenna'],
             stats: L => ({ crit: 2.5 * flat(L), find: 6 * flat(L) }) },
  arm:     { name: 'Arm',     icon: '🦾',
             stats: L => ({ atk: 3 * growth(L) }) },
  utility: { name: 'Utility', icon: '🧰', nouns: ['Magnet', 'Toolkit', 'Cargo Pod', 'Gyro'],
             stats: L => ({ scrap: 8 * flat(L), xp: 8 * flat(L) }) },
  core:    { name: 'Core',    icon: '🔋', nouns: ['Battery', 'Capacitor', 'Fusion Cell', 'Dynamo'],
             stats: L => ({ spd: 4 * flat(L), regen: 0.4 * growth(L) }) },
  chassis: { name: 'Chassis', icon: '🛡️', nouns: ['Plating', 'Frame', 'Shell', 'Hull'],
             stats: L => ({ hp: 15 * growth(L), def: 0.8 * growth(L) }) },
};
const ARM_NAMES = {
  kinetic: ['Nail Driver', 'Rivet Gun', 'Piston Fist'],
  thermal: ['Plasma Torch', 'Flamer'],
  electric: ['Arc Welder', 'Taser Prong'],
  corrosive: ['Acid Sprayer', 'Rust Injector'],
  signal: ['Jammer Dish', 'Virus Uplink'],
};

const ZONES = [
  { name: 'Suburb Ruins', icon: '🏚️',
    enemies: [
      { name: 'Rust Rat', icon: '🐀', weak: 'thermal' },
      { name: 'Feral Roomba', icon: '💿', weak: 'electric' },
      { name: 'Lawn Drone', icon: '🚁', weak: 'kinetic' },
    ],
    boss: { name: 'Lawnmower Warlord', icon: '🚜', weak: 'electric', resist: 'kinetic' },
    art: { kind: 'suburb', sky: ['#f6a95b', '#6a3b4c'], sun: '#ffd98a', far: '#5a3d4b', mid: '#33232f', ground: ['#5c4631', '#241a12'] } },
  { name: 'Flooded Metro', icon: '🚇',
    enemies: [
      { name: 'Sewer Eel', icon: '🐍', weak: 'electric' },
      { name: 'Barnacle Bot', icon: '🦀', weak: 'corrosive', resist: 'kinetic' },
      { name: 'Turnstile Mimic', icon: '🚧', weak: 'thermal' },
    ],
    boss: { name: 'Tunnel Leviathan', icon: '🐋', weak: 'electric', resist: 'thermal' },
    art: { kind: 'metro', sky: ['#24576b', '#0b1c25'], sun: '#8fe0ff', far: '#1b4050', mid: '#0e2530', ground: ['#1f4b5b', '#081820'] } },
  { name: 'Dead Mall', icon: '🏬',
    enemies: [
      { name: 'Mannequin', icon: '🧍', weak: 'kinetic' },
      { name: 'Escalator Wurm', icon: '🪱', weak: 'corrosive' },
      { name: 'Mall-Cop Bot', icon: '👮', weak: 'signal', resist: 'electric' },
    ],
    boss: { name: 'Santa-Tron 9000', icon: '🎅', weak: 'thermal', resist: 'signal' },
    art: { kind: 'mall', sky: ['#6b3479', '#1a0f25'], sun: '#ff8fe0', far: '#43244f', mid: '#26142f', ground: ['#3e2b45', '#160e1a'] } },
  { name: 'Server Farm', icon: '🖥️',
    enemies: [
      { name: 'Daemon', icon: '👾', weak: 'signal', resist: 'kinetic' },
      { name: 'Cable Spider', icon: '🕷️', weak: 'thermal' },
      { name: 'Fan Swarm', icon: '🌀', weak: 'corrosive' },
    ],
    boss: { name: 'Root Process', icon: '🧠', weak: 'signal', resist: 'electric' },
    art: { kind: 'server', sky: ['#12432f', '#05120c'], sun: '#6bffa8', far: '#133626', mid: '#0a1f16', ground: ['#1b3628', '#07120c'] } },
  { name: 'Reactor Zone', icon: '☢️',
    enemies: [
      { name: 'Glow Slime', icon: '🟢', weak: 'electric', resist: 'corrosive' },
      { name: 'Hazmat Husk', icon: '🧟', weak: 'thermal' },
      { name: 'Geiger Hound', icon: '🐕', weak: 'kinetic' },
    ],
    boss: { name: 'The Meltdown', icon: '💥', weak: 'signal', resist: 'thermal' },
    art: { kind: 'reactor', sky: ['#77731f', '#1c1b08'], sun: '#e4ff5c', far: '#45441a', mid: '#29280d', ground: ['#4c4721', '#191709'] } },
];
const MAX_LVL = ZONES.length * 10;

// ============================================================
//  Helpers
// ============================================================
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const zoneOf = lvl => Math.floor((lvl - 1) / 10);
const stageOf = lvl => ((lvl - 1) % 10) + 1;

function fmt(n) {
  if (!isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a < 10) return String(Math.round(n * 10) / 10);
  if (a < 1000) return String(Math.round(n));
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  let i = -1, v = a;
  while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
  return (n < 0 ? '-' : '') + v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + units[i];
}
const fmtStat = (k, v) => fmt(v) + (STAT_INFO[k].suffix || '');
function fmtTime(s) {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}

// ============================================================
//  State
// ============================================================
function newState() {
  return {
    v: 1,
    scrap: 0,
    level: 1,
    xp: 0,
    lvl: 1,          // current stage (global 1..MAX_LVL)
    maxLvl: 1,       // highest unlocked stage
    kills: 0,
    autoAdvance: true,
    autoSalvage: 0,  // salvage drops with rarity index below this
    equipped: { chassis: null, arm: null, core: null, sensor: null, utility: null },
    inv: [],
    nextId: 1,
    totalKills: 0,
    bossKills: 0,
    deaths: 0,
    salvaged: 0,
    playTime: 0,
    fx: true,
    lastSave: Date.now(),
  };
}
let state = newState();
let saveTimer = null;
const rt = { hp: 1, enemy: null, lastEnemy: null, pTimer: 0, spawnT: 0, rebootT: 0, log: [], newIds: new Set() };

// ============================================================
//  Items
// ============================================================
function rollRarity(lvl, boss) {
  const z = zoneOf(lvl);
  const w = RARITIES.map((r, i) => r.weight * (i >= 2 ? Math.pow(1 + z * 0.35 + (boss ? 1.5 : 0), i - 1) : 1));
  if (boss) w[0] = 0;
  let roll = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { roll -= w[i]; if (roll <= 0) return i; }
  return 0;
}

function makeItem(lvl, boss, slot) {
  slot = slot || pick(Object.keys(SLOTS));
  const r = rollRarity(lvl, boss);
  const rar = RARITIES[r];
  const base = SLOTS[slot].stats(lvl);
  const stats = {};
  for (const k in base) stats[k] = base[k] * rar.mult * rand(0.8, 1.2);
  const item = { id: state.nextId++, slot, r, lvl, up: 0, stats };
  let noun;
  if (slot === 'arm') {
    item.dmg = pick(Object.keys(DMG));
    noun = pick(ARM_NAMES[item.dmg]);
  } else noun = pick(SLOTS[slot].nouns);
  item.name = `${pick(rar.prefix)} ${noun}`;
  return item;
}

const itemStats = it => {
  const m = 1 + it.up * 0.1;
  const out = {};
  for (const k in it.stats) out[k] = it.stats[k] * m;
  return out;
};
// Rough "how good is this" number used for the green ▲ hint in cargo.
const SCORE_W = { atk: 1, hp: 0.2, def: 3, regen: 3, spd: 1, crit: 1, find: 0.5, scrap: 0.5, xp: 0.5 };
function itemScore(it) {
  const s = itemStats(it);
  let t = 0;
  for (const k in s) t += s[k] * (SCORE_W[k] || 0);
  return t;
}
const salvageValue = it => 3 * Math.pow(1.13, it.lvl - 1) * Math.pow(it.r + 1, 1.5) * (1 + it.up * 0.5);
const upgradeCost = it => 8 * Math.pow(1.13, it.lvl - 1) * (it.r + 1) * Math.pow(1.45, it.up);

// ============================================================
//  Stats
// ============================================================
function calcStats() {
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
const enemyHp = l => 18 * Math.pow(1.19, l - 1);
const enemyAtk = l => 3.5 * Math.pow(1.16, l - 1);

function makeEnemy(lvl) {
  const z = ZONES[zoneOf(lvl)];
  const boss = stageOf(lvl) === 10;
  const t = boss ? z.boss : pick(z.enemies);
  const hp = enemyHp(lvl) * (boss ? 8 : 1) * rand(0.9, 1.1);
  return {
    ...t, boss, lvl, hp, maxHp: hp,
    atk: enemyAtk(lvl) * (boss ? 1.5 : 1), def: lvl * 0.4,
    interval: boss ? 2.4 : 2.0, timer: 0,
  };
}

function hitDamage(s, e) {
  let mult = 1, tag = '';
  if (s.dmgType === e.weak) { mult = 1.5; tag = 'weak'; }
  else if (s.dmgType === e.resist) { mult = 0.6; tag = 'resist'; }
  return { dmg: Math.max(s.atk * 0.2, s.atk - e.def) * mult, tag };
}
const takenDamage = (s, e) => Math.max(e.atk * 0.15, e.atk - s.def);

function tick(dt) {
  state.playTime += dt;
  const s = calcStats();
  if (rt.rebootT > 0) {
    rt.rebootT -= dt;
    if (rt.rebootT <= 0) { rt.hp = s.hp; fxRevive(); spawn(); }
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
  e.timer += dt;
  if (e.timer >= e.interval) {
    e.timer -= e.interval;
    const dmg = takenDamage(s, e) * rand(0.9, 1.1);
    rt.hp -= dmg;
    fxEnemyHit(dmg);
    if (rt.hp <= 0) onDeath();
  }
}

function spawn() {
  rt.enemy = makeEnemy(state.lvl);
  rt.lastEnemy = rt.enemy;
  rt.pTimer = 0;
  fxSpawn(rt.enemy);
}

function playerAttack(s, e) {
  let { dmg, tag } = hitDamage(s, e);
  const crit = Math.random() * 100 < s.crit;
  if (crit) { dmg *= 2; tag = 'crit'; }
  dmg *= rand(0.9, 1.1);
  e.hp -= dmg;
  fxPlayerHit(s.dmgType, dmg, tag);
  if (e.hp <= 0) onKill(s, e);
}

function onKill(s, e) {
  const xp = 3 * Math.pow(1.14, e.lvl - 1) * (e.boss ? 5 : 1) * (1 + s.xp / 100);
  const scrap = 2 * Math.pow(1.13, e.lvl - 1) * (e.boss ? 8 : 1) * (1 + s.scrap / 100);
  state.scrap += scrap;
  state.totalKills++;
  if (e.boss) { state.bossKills++; log(`${e.icon} <b>${e.name}</b> destroyed! +${fmt(scrap)} 🔩`, 'big'); }
  fxKill(e);
  gainXp(xp);

  if (e.boss || Math.random() < 0.22 * (1 + s.find / 100)) addLoot(makeItem(e.lvl, e.boss));

  state.kills++;
  if (state.kills >= (e.boss ? 1 : KILLS_PER_STAGE)) stageCleared(e);
  rt.enemy = null;
  rt.spawnT = TRAVEL_TIME;
}

function stageCleared(e) {
  state.kills = 0;
  if (state.lvl === state.maxLvl) {
    if (state.maxLvl < MAX_LVL) {
      state.maxLvl++;
      if (e.boss) log(`🗺️ New zone unlocked: <b>${ZONES[zoneOf(state.maxLvl)].name}</b>`, 'big');
    } else if (e.boss) {
      log('☢️ The Reactor falls silent. You have cleared the dead city — for now.', 'big');
    }
  }
  if (state.autoAdvance && state.lvl < state.maxLvl) state.lvl++;
}

function onDeath() {
  log(`💀 Destroyed by ${rt.enemy.name}. Rebooting…`, 'bad');
  state.deaths++;
  fxDown();
  rt.enemy = null;
  rt.rebootT = REBOOT_TIME;
  state.kills = 0;
  if (state.lvl > 1) state.lvl--;
}

function gainXp(x) {
  state.xp += x;
  let need;
  while (state.xp >= (need = xpNeeded())) {
    state.xp -= need;
    state.level++;
    rt.hp = calcStats().hp;
    log(`⬆️ Level up! Now <b>LV ${state.level}</b>`, 'big');
    fxLevelUp();
  }
}
const xpNeeded = () => 15 * Math.pow(1.2, state.level - 1);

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
  rt.newIds.add(it.id);
  fxLoot(it);
  log(`📦 <span style="color:${rar.color}">${it.name}</span> <span class="muted">${rar.name} · L${it.lvl}</span>`, 'loot');
}

function equip(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  const it = state.inv[idx];
  const old = state.equipped[it.slot];
  state.equipped[it.slot] = it;
  if (old) state.inv[idx] = old; else state.inv.splice(idx, 1);
  clampHp();
}
function unequip(slot) {
  const it = state.equipped[slot];
  if (!it || state.inv.length >= INV_MAX) return;
  state.equipped[slot] = null;
  state.inv.push(it);
  clampHp();
}
function salvage(id) {
  const idx = state.inv.findIndex(i => i.id === id);
  if (idx < 0) return;
  state.scrap += salvageValue(state.inv[idx]);
  state.salvaged++;
  state.inv.splice(idx, 1);
  fxCoins(null, 2);
}
function salvageBelow(r) {
  let total = 0, n = 0;
  state.inv = state.inv.filter(it => {
    if (it.r <= r) { total += salvageValue(it); n++; return false; }
    return true;
  });
  state.scrap += total;
  state.salvaged += n;
  if (n) { log(`♻️ Salvaged ${n} parts for ${fmt(total)} 🔩`); fxCoins(null, Math.min(6, n)); }
}
function upgrade(slot) {
  const it = state.equipped[slot];
  if (!it) return;
  const c = upgradeCost(it);
  if (state.scrap < c) return;
  state.scrap -= c;
  it.up++;
  log(`🔧 ${it.name} upgraded to <b>+${it.up}</b>`);
}
function clampHp() { rt.hp = Math.min(rt.hp, calcStats().hp); }

function log(html, cls = '') {
  rt.log.unshift(`<div class="${cls}">${html}</div>`);
  rt.log.length = Math.min(rt.log.length, 60);
  rt.logDirty = true;
}

// ============================================================
//  Art: drone SVG + zone backgrounds
// ============================================================
function droneSVG(o, uid) {
  const accent = o.accent || '#ffb020', eye = o.eye || '#5ee7ff', arm = o.arm || DMG.kinetic.color, flame = o.flame || '#ffb347';
  return `<svg viewBox="0 0 142 132" width="100%" height="100%" overflow="visible" aria-hidden="true">
  <defs>
    <linearGradient id="${uid}b" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f2f5f8"/><stop offset=".3" stop-color="#a9b5c1"/><stop offset="1" stop-color="#46505c"/></linearGradient>
    <radialGradient id="${uid}e"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${eye}"/><stop offset="1" stop-color="${eye}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}f" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="${flame}"/><stop offset="1" stop-color="${flame}" stop-opacity="0"/></radialGradient>
  </defs>
  <g class="d-flame"><ellipse cx="62" cy="106" rx="15" ry="24" fill="url(#${uid}f)"/></g>
  <rect x="51" y="86" width="22" height="11" rx="3" fill="#2a3038" stroke="#14181d" stroke-width="3"/>
  <line x1="62" y1="22" x2="62" y2="8" stroke="#14181d" stroke-width="5" stroke-linecap="round"/>
  <line x1="62" y1="22" x2="62" y2="8" stroke="#7d8896" stroke-width="2"/>
  <circle class="d-blink" cx="62" cy="7" r="5" fill="#ff4d4d" stroke="#14181d" stroke-width="2"/>
  <path d="M32 62 L18 72" stroke="#14181d" stroke-width="10" stroke-linecap="round"/>
  <path d="M32 62 L18 72" stroke="#5d6773" stroke-width="5" stroke-linecap="round"/>
  <rect x="22" y="18" width="80" height="72" rx="26" fill="url(#${uid}b)" stroke="#14181d" stroke-width="4"/>
  <path d="M32 38 Q62 25 92 38" stroke="#fff" stroke-opacity=".4" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="34" y="34" width="60" height="32" rx="16" fill="#0a1013" stroke="#14181d" stroke-width="4"/>
  <circle class="d-eye" cx="72" cy="50" r="15" fill="url(#${uid}e)"/>
  <circle cx="72" cy="50" r="5" fill="#fff"/>
  <rect x="40" y="72" width="44" height="12" rx="4" fill="${accent}" stroke="#14181d" stroke-width="3"/>
  <path d="M47 72 l6 12 M57 72 l6 12 M67 72 l6 12 M77 72 l5 10" stroke="#14181d" stroke-opacity=".45" stroke-width="3"/>
  <circle cx="31" cy="31" r="2.5" fill="#14181d" opacity=".55"/><circle cx="93" cy="31" r="2.5" fill="#14181d" opacity=".55"/>
  <g class="d-arm">
    <path d="M96 62 L112 66" stroke="#14181d" stroke-width="11" stroke-linecap="round"/>
    <path d="M96 62 L112 66" stroke="#8592a0" stroke-width="6" stroke-linecap="round"/>
    <rect x="107" y="57" width="24" height="17" rx="4" fill="#3a424c" stroke="#14181d" stroke-width="3"/>
    <rect x="125" y="60" width="10" height="11" rx="2" fill="${arm}" stroke="#14181d" stroke-width="2.5"/>
    <circle cx="137" cy="65.5" r="6" fill="${arm}" opacity=".55"/>
  </g>
</svg>`;
}
function droneLook() {
  const e = state.equipped;
  return {
    accent: e.chassis ? RARITIES[e.chassis.r].color : '#ffb020',
    eye: e.sensor ? RARITIES[e.sensor.r].color : '#5ee7ff',
    arm: DMG[e.arm ? e.arm.dmg : 'kinetic'].color,
    flame: e.core ? RARITIES[e.core.r].color : '#ffb347',
  };
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const svgUrl = inner =>
  `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300" viewBox="0 0 800 300">${inner}</svg>`)}")`;

function artFar(a, rnd) {
  let s = '', x = 0;
  while (x < 790) {
    const w = Math.min(40 + rnd() * 70, 800 - x);
    if (w < 18) break;
    const h = 60 + rnd() * 140, top = 235 - h;
    s += `<path d="M${x} 235 L${x} ${top + rnd() * 14} L${x + w * .3} ${top} L${x + w * .55} ${top + rnd() * 22} L${x + w * .8} ${top + rnd() * 8} L${x + w} ${top + 10 + rnd() * 10} L${x + w} 235Z" fill="${a.far}"/>`;
    for (let wy = top + 22; wy < 225; wy += 15)
      for (let wx = x + 6; wx < x + w - 8; wx += 11)
        if (rnd() < 0.1) s += `<rect x="${wx}" y="${wy}" width="5" height="7" fill="${a.sun}" opacity="${(.15 + rnd() * .35).toFixed(2)}"/>`;
    x += w + rnd() * 14;
  }
  return s;
}

function artMid(a, rnd) {
  const c = a.mid;
  const rpick = arr => arr[Math.floor(rnd() * arr.length)];
  let s = '';
  if (a.kind === 'suburb') {
    let x = 10;
    while (x < 700) {
      const w = 80 + rnd() * 45, h = 55 + rnd() * 30, top = 232 - h;
      s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${c}"/>`;
      s += rnd() < .7
        ? `<path d="M${x - 8} ${top + 1} L${x + w / 2} ${top - 36} L${x + w + 8} ${top + 1}Z" fill="${c}"/>`
        : `<path d="M${x - 6} ${top + 1} L${x + w * .3} ${top - 28} L${x + w * .45} ${top - 8} L${x + w * .6} ${top - 20} L${x + w + 6} ${top + 1}Z" fill="${c}"/>`;
      s += `<rect x="${x + 12}" y="${top + 14}" width="17" height="14" fill="${a.sun}" opacity="${rnd() < .4 ? .55 : .08}"/>`;
      s += `<rect x="${x + w - 30}" y="${top + 14}" width="17" height="14" fill="${a.sun}" opacity="${rnd() < .3 ? .55 : .08}"/>`;
      s += `<rect x="${x + w / 2 - 8}" y="${232 - 30}" width="16" height="30" fill="#000" opacity=".35"/>`;
      x += w + 25 + rnd() * 30;
      if (rnd() < .7 && x < 760) {
        s += `<path d="M${x} 232 L${x} 160 M${x} 192 L${x - 16} 174 M${x} 180 L${x + 14} 160 M${x} 168 L${x - 9} 150 M${x + 8} 170 L${x + 20} 166" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
        x += 34;
      }
    }
    for (let fx = 0; fx < 800; fx += 22) s += `<rect x="${fx}" y="214" width="4" height="18" fill="${c}"/>`;
    s += `<rect x="0" y="218" width="800" height="3" fill="${c}"/>`;
  } else if (a.kind === 'metro') {
    s += `<rect x="0" y="0" width="800" height="28" fill="${c}"/>`;
    for (let x = 0; x < 800; x += 200) {
      s += `<rect x="${x + 10}" y="28" width="26" height="204" fill="${c}"/>`;
      s += `<path d="M${x + 36} 28 Q${x + 110} 80 ${x + 210} 28" stroke="${c}" stroke-width="12" fill="none"/>`;
      s += `<line x1="${x + 110}" y1="28" x2="${x + 110}" y2="66" stroke="${c}" stroke-width="2"/>`;
      s += `<circle cx="${x + 110}" cy="70" r="6" fill="${a.sun}" opacity="${rnd() < .6 ? .8 : .15}"/>`;
      s += `<circle cx="${x + 110}" cy="70" r="20" fill="${a.sun}" opacity=".08"/>`;
    }
    s += `<rect x="300" y="150" width="240" height="80" rx="14" fill="${c}"/>`;
    for (let wx = 318; wx < 520; wx += 38) s += `<rect x="${wx}" y="166" width="26" height="22" rx="3" fill="${a.sun}" opacity="${rnd() < .3 ? .35 : .07}"/>`;
  } else if (a.kind === 'mall') {
    const neon = ['#ff5ec4', '#5ee7ff', '#ffd35e'];
    for (let x = 0; x < 800; x += 200) {
      const top = 110 + rnd() * 20;
      s += `<rect x="${x + 14}" y="${top}" width="170" height="${232 - top}" fill="${c}"/>`;
      s += `<rect x="${x + 28}" y="${top + 34}" width="142" height="${232 - top - 34}" fill="#000" opacity=".3"/>`;
      const n = rpick(neon);
      s += `<rect x="${x + 50}" y="${top + 10}" width="100" height="14" rx="3" fill="${n}" opacity="${rnd() < .6 ? .75 : .2}"/>`;
      s += `<rect x="${x + 40}" y="${top + 2}" width="120" height="30" rx="6" fill="${n}" opacity=".08"/>`;
      s += `<path d="M${x + 196} 232 L${x + 196} 186 M${x + 196} 188 q-14 -10 -22 2 M${x + 196} 188 q14 -12 22 0 M${x + 196} 188 q-4 -16 -14 -18 M${x + 196} 188 q4 -16 16 -16" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
  } else if (a.kind === 'server') {
    const leds = ['#6bffa8', '#6bffa8', '#6bffa8', '#ffb020', '#ff4d4d'];
    s += `<rect x="0" y="0" width="800" height="18" fill="${c}"/>`;
    let x = 8;
    while (x < 760) {
      for (let k = 0; k < 4 && x < 760; k++) {
        s += `<rect x="${x}" y="72" width="44" height="160" fill="${c}" stroke="#000" stroke-opacity=".3"/>`;
        for (let ly = 82; ly < 226; ly += 11) {
          s += `<rect x="${x + 5}" y="${ly}" width="34" height="7" fill="#000" opacity=".25"/>`;
          s += `<circle cx="${x + 10}" cy="${ly + 3.5}" r="1.8" fill="${rpick(leds)}" opacity="${(.3 + rnd() * .7).toFixed(2)}"/>`;
          if (rnd() < .5) s += `<circle cx="${x + 16}" cy="${ly + 3.5}" r="1.8" fill="${rpick(leds)}" opacity="${(.3 + rnd() * .7).toFixed(2)}"/>`;
        }
        s += `<path d="M${x + 22} 18 Q${x + 30} 50 ${x + 22} 72" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none"/>`;
        x += 48;
      }
      x += 40 + rnd() * 30;
    }
  } else if (a.kind === 'reactor') {
    for (const tx of [40, 430]) {
      s += `<path d="M${tx} 232 C${tx + 14} 170 ${tx + 10} 130 ${tx + 22} 70 L${tx + 118} 70 C${tx + 130} 130 ${tx + 126} 170 ${tx + 140} 232Z" fill="${c}"/>`;
      s += `<rect x="${tx + 22}" y="66" width="96" height="8" fill="#000" opacity=".25"/>`;
      for (let i = 0; i < 5; i++) s += `<circle cx="${tx + 50 + rnd() * 40}" cy="${50 - i * 14 - rnd() * 8}" r="${18 + i * 6}" fill="#fff" opacity="${(.05 + rnd() * .05).toFixed(2)}"/>`;
    }
    s += `<rect x="0" y="196" width="800" height="9" fill="${c}"/>`;
    for (let px = 0; px < 800; px += 90) s += `<rect x="${px}" y="190" width="14" height="21" fill="${c}"/>`;
    for (const hx of [250, 650]) {
      s += `<rect x="${hx + 13}" y="160" width="4" height="72" fill="${c}"/>`;
      s += `<path d="M${hx} 180 L${hx + 15} 154 L${hx + 30} 180Z" fill="#ffd400" opacity=".85" stroke="#000" stroke-width="2"/>`;
      s += `<rect x="${hx + 14}" y="163" width="2.5" height="9" fill="#000"/><rect x="${hx + 14}" y="174" width="2.5" height="2.5" fill="#000"/>`;
    }
  }
  return s;
}

function artGround(a, rnd) {
  let s = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.ground[0]}"/><stop offset="1" stop-color="${a.ground[1]}"/></linearGradient></defs>`;
  s += `<rect x="0" y="228" width="800" height="72" fill="url(#g)"/><rect x="0" y="228" width="800" height="3" fill="#fff" opacity=".14"/>`;
  if (a.kind === 'suburb') {
    for (let x = 0; x < 800; x += 80) s += `<rect x="${x + 12}" y="266" width="44" height="4" rx="2" fill="#f2dfa0" opacity=".3"/>`;
    for (let i = 0; i < 5; i++) { const x = rnd() * 760; s += `<path d="M${x} 240 l12 8 l-4 10 l14 6" stroke="#000" stroke-opacity=".35" stroke-width="2" fill="none"/>`; }
  } else if (a.kind === 'metro') {
    s += `<rect x="0" y="252" width="800" height="48" fill="${a.sun}" opacity=".07"/>`;
    for (let i = 0; i < 18; i++) { const x = rnd() * 770, y = 258 + rnd() * 36; s += `<path d="M${x} ${y} q8 -4 16 0 q8 4 16 0" stroke="${a.sun}" stroke-opacity=".3" stroke-width="1.5" fill="none"/>`; }
    s += `<rect x="0" y="238" width="800" height="3" fill="#000" opacity=".5"/><rect x="0" y="246" width="800" height="3" fill="#000" opacity=".5"/>`;
  } else if (a.kind === 'mall' || a.kind === 'server') {
    const col = a.kind === 'server' ? a.sun : '#fff';
    for (let x = 0; x <= 800; x += 50) s += `<line x1="${x}" y1="231" x2="${x - 30}" y2="300" stroke="${col}" stroke-opacity=".09"/>`;
    for (const y of [248, 272]) s += `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="${col}" stroke-opacity=".08"/>`;
  } else if (a.kind === 'reactor') {
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 190 + rnd() * 60, y = 262 + rnd() * 22;
      s += `<ellipse cx="${x}" cy="${y}" rx="40" ry="8" fill="${a.sun}" opacity=".15"/><ellipse cx="${x}" cy="${y}" rx="24" ry="4.5" fill="${a.sun}" opacity=".5"/>`;
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 780 + 10, y = 238 + rnd() * 56, r = 2 + rnd() * 6;
    s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * 1.6).toFixed(1)}" ry="${r.toFixed(1)}" fill="#000" opacity="${(.15 + rnd() * .2).toFixed(2)}"/>`;
  }
  return s;
}

const artCache = {};
function zoneArt(z) {
  if (artCache[z]) return artCache[z];
  const a = ZONES[z].art;
  const rnd = mulberry32(1234 + z * 77);
  return (artCache[z] = {
    sky: `radial-gradient(circle at 76% 28%, ${a.sun} 0, ${a.sun} 3.2%, ${a.sun}66 4.6%, transparent 22%), linear-gradient(${a.sky[0]}, ${a.sky[1]})`,
    far: svgUrl(artFar(a, rnd)),
    mid: svgUrl(artMid(a, rnd)),
    ground: svgUrl(artGround(a, rnd)),
    fog: a.sky[1],
  });
}

// ============================================================
//  Effects (visual only)
// ============================================================
const fxOn = () => state.fx && !document.hidden;
function restartClass(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function scenePoint(unitId, fy = 0.55) {
  const scene = $('scene').getBoundingClientRect();
  const r = $(unitId).querySelector('.sprite').getBoundingClientRect();
  return { x: r.left - scene.left + r.width * (unitId === 'playerUnit' ? 0.95 : 0.5), y: r.top - scene.top + r.height * fy };
}
function fxNumber(text, unitId, cls) {
  if (!fxOn()) return;
  const p = scenePoint(unitId, 0.2);
  const el = document.createElement('div');
  el.className = 'num ' + cls;
  el.textContent = text;
  el.style.left = (p.x + rand(-26, 26)) + 'px';
  el.style.top = p.y + 'px';
  $('fx').appendChild(el);
  el.animate([
    { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: .2 },
    { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 },
  ], { duration: 900, easing: 'ease-out' }).onfinish = () => el.remove();
}
function fxSparks(x, y, color, n = 8, spread = 40) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.background = color; el.style.boxShadow = `0 0 6px ${color}`;
    $('fx').appendChild(el);
    const ang = Math.random() * Math.PI * 2, d = rand(spread * .4, spread);
    el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d + 10}px) scale(.2) rotate(${rand(90, 360)}deg)`, opacity: 0 },
    ], { duration: rand(350, 650), easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => el.remove();
  }
}
function fxPlayerHit(type, dmg, tag) {
  if (!fxOn()) return;
  restartClass($('playerUnit'), 'attack');
  const color = DMG[type].color;
  const from = scenePoint('playerUnit', 0.5), to = scenePoint('enemyUnit', 0.5);
  const bolt = document.createElement('div');
  bolt.className = 'bolt';
  bolt.style.left = from.x + 'px'; bolt.style.top = from.y + 'px';
  bolt.style.background = `radial-gradient(#fff 20%, ${color} 55%, transparent 72%)`;
  bolt.style.boxShadow = `0 0 14px 4px ${color}88`;
  $('fx').appendChild(bolt);
  bolt.animate([
    { transform: 'translate(0,0) scale(.6)' },
    { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(1.2)` },
  ], { duration: 170, easing: 'ease-in' }).onfinish = () => {
    bolt.remove();
    fxSparks(to.x, to.y, color, tag === 'crit' ? 14 : 7, tag === 'crit' ? 60 : 36);
    restartClass($('enemyUnit'), 'hurt');
    fxNumber((tag === 'crit' ? 'CRIT ' : '') + fmt(dmg), 'enemyUnit', tag || '');
    if (tag === 'crit') restartClass($('scene'), 'shake');
  };
}
function fxEnemyHit(dmg) {
  if (!fxOn()) return;
  restartClass($('enemyUnit'), 'attack');
  setTimeout(() => {
    restartClass($('playerUnit'), 'hurt');
    const p = scenePoint('playerUnit', 0.5);
    fxSparks(p.x - 40, p.y, '#ff6b5e', 6, 30);
    fxNumber('-' + fmt(dmg), 'playerUnit', 'taken');
  }, 110);
}
function fxSpawn(e) {
  const unit = $('enemyUnit'), sp = $('enemySprite');
  unit.classList.remove('dead');
  sp.textContent = e.icon;
  sp.classList.toggle('boss', e.boss);
  $('enemyName').textContent = e.name;
  $('enemyLv').textContent = e.boss ? '👑 BOSS' : `LV ${e.lvl}`;
  if (fxOn()) restartClass(unit, 'enter');
}
function fxKill(e) {
  const unit = $('enemyUnit');
  unit.classList.remove('enter');
  unit.classList.add('dead');
  if (!fxOn()) return;
  const p = scenePoint('enemyUnit', 0.5);
  fxSparks(p.x, p.y, '#ffb020', e.boss ? 30 : 14, e.boss ? 110 : 60);
  fxSparks(p.x, p.y, '#cfd6de', 8, 50);
  if (e.boss) restartClass($('scene'), 'shake');
  fxCoins(unit, e.boss ? 6 : 2);
}
function fxDown() { $('playerUnit').classList.add('down'); if (fxOn()) restartClass($('scene'), 'shake'); }
function fxRevive() { $('playerUnit').classList.remove('down'); }
function fxLevelUp() {
  if (!fxOn()) return;
  fxNumber('LEVEL UP!', 'playerUnit', 'lvl');
  const p = scenePoint('playerUnit', 0.5);
  fxSparks(p.x - 40, p.y, '#8fd0ff', 18, 70);
}

function flyTo(el, fromRect, toRect, duration, delay = 0) {
  const sx = fromRect.left + fromRect.width / 2, sy = fromRect.top + fromRect.height / 2;
  const ex = toRect.left + toRect.width / 2, ey = toRect.top + toRect.height / 2;
  el.style.left = sx + 'px'; el.style.top = sy + 'px';
  document.body.appendChild(el);
  const midX = (sx + ex) / 2 + rand(-40, 40), midY = Math.min(sy, ey) - rand(40, 90);
  return el.animate([
    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
    { transform: `translate(calc(-50% + ${rand(-20, 20)}px), calc(-50% - 30px)) scale(1.1)`, opacity: 1, offset: .25 },
    { transform: `translate(calc(-50% + ${midX - sx}px), calc(-50% + ${midY - sy}px)) scale(1)`, opacity: 1, offset: .6 },
    { transform: `translate(calc(-50% + ${ex - sx}px), calc(-50% + ${ey - sy}px)) scale(.5)`, opacity: .6 },
  ], { duration, delay, easing: 'ease-in-out', fill: 'backwards' });
}
function fxCoins(fromEl, n) {
  if (!fxOn()) return;
  const from = (fromEl || $('cargoGrid')).getBoundingClientRect();
  const target = $('scrapIcon');
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'flyer';
    c.textContent = '🔩';
    flyTo(c, from, target.getBoundingClientRect(), 750, i * 70).onfinish = () => {
      c.remove();
      restartClass(target, 'pulse');
      setTimeout(() => target.classList.remove('pulse'), 150);
    };
  }
}
function fxLoot(it) {
  if (!fxOn()) return;
  const rar = RARITIES[it.r];
  const el = document.createElement('div');
  el.className = `flyer tile ${rar.id}`;
  el.style.setProperty('--rc', rar.color);
  el.innerHTML = `<span class="ticon">${SLOTS[it.slot].icon}</span>`;
  const from = $('enemyUnit').querySelector('.sprite').getBoundingClientRect();
  flyTo(el, from, $('cargoCount').getBoundingClientRect(), 1100).onfinish = () => el.remove();
}

// ============================================================
//  Rendering
// ============================================================
function setHTML(el, html) { if (el._html !== html) { el.innerHTML = html; el._html = html; } }

function statLines(it, compareTo) {
  const st = itemStats(it), cmp = compareTo ? itemStats(compareTo) : null;
  let html = '';
  if (it.dmg) {
    const changed = compareTo && compareTo.dmg !== it.dmg;
    html += `<div><span>Damage type</span><span style="color:${DMG[it.dmg].color}">${DMG[it.dmg].icon} ${DMG[it.dmg].name}${changed ? ` <span class="muted">(was ${DMG[compareTo.dmg].icon})</span>` : ''}</span></div>`;
  }
  for (const k in st) {
    let delta = '';
    if (cmp) {
      const d = st[k] - (cmp[k] || 0);
      if (Math.abs(d) > 0.05) delta = ` <span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${fmt(Math.abs(d))}</span>`;
    }
    html += `<div><span class="muted">${STAT_INFO[k].icon} ${STAT_INFO[k].name}</span><span>${fmtStat(k, st[k])}${delta}</span></div>`;
  }
  return html;
}

function tileHTML(it, attrs = '', extra = '', badge = '') {
  const rar = RARITIES[it.r];
  return `<div class="tile ${rar.id}${extra}" style="--rc:${rar.color}" ${attrs}>
    <span class="ticon">${SLOTS[it.slot].icon}</span>
    <span class="tlv">L${it.lvl}</span>
    ${it.up ? `<span class="tup">+${it.up}</span>` : ''}
    ${it.dmg ? `<span class="tdmg" style="--dc:${DMG[it.dmg].color}">${DMG[it.dmg].icon}</span>` : ''}
    ${badge}
  </div>`;
}

function renderCargo() {
  const sorted = [...state.inv].sort((a, b) => b.r - a.r || b.lvl - a.lvl || a.id - b.id);
  let html = '';
  for (const it of sorted) {
    const eq = state.equipped[it.slot];
    const better = !eq || itemScore(it) > itemScore(eq);
    html += tileHTML(it, `data-action="itemMenu" data-id="${it.id}"`, rt.newIds.has(it.id) ? ' new' : '',
      better ? '<span class="tbetter" title="Better than equipped">▲</span>' : '');
  }
  for (let i = state.inv.length; i < INV_MAX; i++) html += '<div class="tile empty"></div>';
  setHTML($('cargoGrid'), html);
  rt.newIds.clear();
  $('cargoCount').textContent = `${state.inv.length} / ${INV_MAX}`;
}

function renderDoll() {
  const slotHTML = slot => {
    const it = state.equipped[slot];
    const tile = it
      ? tileHTML(it, `data-action="eqMenu" data-slot="${slot}"`)
      : `<div class="tile ghost"><span class="ticon">${SLOTS[slot].icon}</span></div>`;
    return `<div class="doll-slot">${tile}<span class="slot-label">${SLOTS[slot].name}</span></div>`;
  };
  const html = `<div class="doll-col">${slotHTML('sensor')}${slotHTML('arm')}${slotHTML('utility')}</div>
    <div class="doll-center"><div class="doll-drone">${droneSVG(droneLook(), 'doll')}</div></div>
    <div class="doll-col">${slotHTML('core')}${slotHTML('chassis')}</div>`;
  setHTML($('doll'), html);
}

function renderAttrs() {
  const s = calcStats();
  let html = '';
  for (const k of Object.keys(STAT_INFO)) {
    html += `<div class="attr"><span class="ai">${STAT_INFO[k].icon}</span><span class="an">${STAT_INFO[k].name}</span><span class="av">${fmtStat(k, s[k])}</span></div>`;
  }
  html += `<div class="attr"><span class="ai">💨</span><span class="an">Attack every</span><span class="av">${s.interval.toFixed(2)}s</span></div>`;
  html += `<div class="attr wide"><span class="ai">${DMG[s.dmgType].icon}</span><span class="an">Damage type</span><span class="av" style="color:${DMG[s.dmgType].color}">${DMG[s.dmgType].name}</span></div>`;
  setHTML($('attrs'), html);
}

function renderScene() {
  const z = zoneOf(state.lvl);
  if (rt.sceneZone !== z) {
    rt.sceneZone = z;
    const art = zoneArt(z);
    $('laySky').style.background = art.sky;
    $('layFar').style.backgroundImage = art.far;
    $('layMid').style.backgroundImage = art.mid;
    $('layGround').style.backgroundImage = art.ground;
    $('scene').style.setProperty('--fog', art.fog);
  }
  const look = JSON.stringify(droneLook());
  if (rt.droneLook !== look) {
    rt.droneLook = look;
    $('playerSprite').innerHTML = droneSVG(droneLook(), 'scene');
    $('logoDrone').innerHTML = droneSVG(droneLook(), 'logo');
  }
}

function renderStageNav() {
  const z = zoneOf(state.lvl);
  let pips = '';
  for (let st = 1; st <= 10; st++) {
    const l = z * 10 + st;
    const cls = l === state.lvl ? 'cur' : l < state.maxLvl ? 'done' : l === state.maxLvl ? 'open' : 'locked';
    pips += `<button class="pip ${cls}${st === 10 ? ' boss' : ''}" data-action="goto" data-lvl="${l}" ${l > state.maxLvl ? 'disabled' : ''} title="${st === 10 ? 'Boss' : 'Stage ' + st}">${st === 10 ? '💀' : st}</button>`;
  }
  setHTML($('pips'), pips);
  const zb = ZONES.map((zz, i) => {
    const unlocked = state.maxLvl > i * 10;
    return `<button class="zbtn${i === z ? ' active' : ''}" data-action="zone" data-z="${i}" ${unlocked ? '' : 'disabled'} title="${unlocked ? zz.name : 'Locked'}">${unlocked ? zz.icon : '🔒'}</button>`;
  }).join('');
  setHTML($('zoneButtons'), zb);
}

function renderHUD() {
  const s = calcStats();
  const z = ZONES[zoneOf(state.lvl)], st = stageOf(state.lvl);
  $('scrap').textContent = fmt(state.scrap);
  $('zoneIcon').textContent = z.icon;
  $('zoneName').textContent = z.name;
  const tag = $('stageTag');
  tag.textContent = st === 10 ? 'BOSS' : `Stage ${st}/10`;
  tag.classList.toggle('boss', st === 10);

  const need = st === 10 ? 1 : KILLS_PER_STAGE;
  const cleared = state.lvl < state.maxLvl;
  $('stageProg').style.width = (cleared ? 100 : state.kills / need * 100) + '%';
  $('stageProgText').textContent = cleared ? 'Stage cleared — farming' : st === 10 ? 'Defeat the boss to unlock the next zone' : `Enemies destroyed ${state.kills} / ${need}`;
  $('autoAdv').checked = state.autoAdvance;
  document.querySelector('[data-action=prev]').disabled = state.lvl <= 1;
  document.querySelector('[data-action=next]').disabled = state.lvl >= state.maxLvl;

  $('playerHp').style.width = Math.max(0, rt.hp / s.hp * 100) + '%';
  $('playerHpText').textContent = `${fmt(Math.max(0, rt.hp))} / ${fmt(s.hp)}`;
  $('plvl').textContent = state.level;
  $('plvl2').textContent = state.level;
  $('xpFill').style.width = (state.xp / xpNeeded() * 100) + '%';
  $('xpText').textContent = `${fmt(state.xp)} / ${fmt(xpNeeded())} XP`;
  $('reboot').hidden = rt.rebootT <= 0;
  $('playerUnit').classList.toggle('moving', !rt.enemy && rt.rebootT <= 0);

  const e = rt.enemy || rt.lastEnemy;
  if (e) {
    $('enemyHp').style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
    $('enemyHpText').textContent = `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`;
    let m = `<div class="chip">Weak to <span style="color:${DMG[e.weak].color}">${DMG[e.weak].icon} ${DMG[e.weak].name}</span>${e.resist ? ` · Resists <span style="color:${DMG[e.resist].color}">${DMG[e.resist].icon}</span>` : ''}</div>`;
    if (s.dmgType === e.weak) m += `<div class="chip good">✔ Super effective ×1.5</div>`;
    else if (s.dmgType === e.resist) m += `<div class="chip bad">✖ Resisted ×0.6 — swap your arm</div>`;
    setHTML($('matchup'), m);
  }

  // Sidebar objective
  const pct = (state.maxLvl - 1) / (MAX_LVL - 1) * 100;
  $('missionText').textContent = state.maxLvl >= MAX_LVL ? 'Silence the Reactor (final boss)' : `Push to the ${ZONES[ZONES.length - 1].name}`;
  $('missionFill').style.width = pct + '%';
  $('missionSub').textContent = `Furthest: ${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`;

  if (rt.logDirty) { $('log').innerHTML = rt.log.join(''); rt.logDirty = false; }
}

function renderPanels() {
  renderCargo();
  renderDoll();
  renderAttrs();
  renderStageNav();
  renderScene();
  const sel = $('autoSalvage');
  if (document.activeElement !== sel) {
    const opts = ['Off', ...RARITIES.slice(1, 5).map(r => `< ${r.name}`)];
    setHTML(sel, opts.map((o, i) => `<option value="${i}" ${state.autoSalvage === i ? 'selected' : ''}>${o}</option>`).join(''));
  }
}

// ============================================================
//  Tooltip & context menu
// ============================================================
function findItem(el) {
  if (el.dataset.id) return { it: state.inv.find(i => i.id === +el.dataset.id), equipped: false };
  if (el.dataset.slot) return { it: state.equipped[el.dataset.slot], equipped: true };
  return {};
}
function tooltipHTML(it, equipped) {
  const rar = RARITIES[it.r];
  const cmp = equipped ? undefined : state.equipped[it.slot];
  const foot = equipped
    ? `Upgrade cost 🔩${fmt(upgradeCost(it))} · click for actions`
    : `Salvage 🔩${fmt(salvageValue(it))} · click for actions · double-click to equip`;
  return `<div class="tt-head"><span class="tt-icon">${SLOTS[it.slot].icon}</span>
      <div><div class="tt-name">${it.name}${it.up ? ` +${it.up}` : ''}</div>
      <div class="tt-sub">${rar.name} ${SLOTS[it.slot].name} · Level ${it.lvl}${equipped ? ' · <b>Equipped</b>' : ''}</div></div></div>
    <div class="tt-stats">${statLines(it, cmp)}</div>
    ${!equipped && !cmp ? '<div class="tt-note up">Empty slot — free upgrade!</div>' : ''}
    ${!equipped && cmp ? `<div class="tt-note muted">Compared with your ${cmp.name}${cmp.up ? ' +' + cmp.up : ''}</div>` : ''}
    <div class="tt-foot">${foot}</div>`;
}
function showTip(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return hideTip();
  const tip = $('tooltip');
  tip.style.setProperty('--rc', RARITIES[it.r].color);
  tip.innerHTML = tooltipHTML(it, equipped);
  tip.hidden = false;
  placeFloating(tip, x + 16, y + 16);
}
function hideTip() { $('tooltip').hidden = true; }
function placeFloating(el, x, y) {
  const w = el.offsetWidth, h = el.offsetHeight;
  if (x + w > innerWidth - 8) x = Math.max(8, x - w - 32);
  if (y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
function openMenu(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return closeMenu();
  const rar = RARITIES[it.r];
  let html = `<div class="ctx-title" style="color:${rar.color}">${SLOTS[it.slot].icon} ${it.name}${it.up ? ' +' + it.up : ''}</div>`;
  if (equipped) {
    const c = upgradeCost(it);
    html += `<button class="primary" data-action="upgrade" data-slot="${it.slot}" ${state.scrap < c ? 'disabled' : ''}>🔧 Upgrade (🔩${fmt(c)})</button>`;
    html += `<button data-action="unequip" data-slot="${it.slot}" ${state.inv.length >= INV_MAX ? 'disabled' : ''}>⬇ Unequip</button>`;
  } else {
    html += `<button class="primary" data-action="equip" data-id="${it.id}">⬆ Equip</button>`;
    html += `<button data-action="salvage" data-id="${it.id}">♻ Salvage (+🔩${fmt(salvageValue(it))})</button>`;
  }
  const m = $('ctx');
  m.innerHTML = html;
  m.hidden = false;
  placeFloating(m, x, y);
  hideTip();
}
function closeMenu() { $('ctx').hidden = true; }

// ============================================================
//  Modals
// ============================================================
function showModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; }
function statsModal() {
  const rows = [
    ['Drone level', state.level],
    ['Furthest stage', `${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`],
    ['Machines destroyed', fmt(state.totalKills)],
    ['Bosses destroyed', fmt(state.bossKills)],
    ['Times rebooted', fmt(state.deaths)],
    ['Parts salvaged', fmt(state.salvaged)],
    ['Time played', fmtTime(state.playTime)],
  ];
  showModal(`<h2>📊 Statistics</h2>${rows.map(([k, v]) => `<div class="kv"><span class="muted">${k}</span><b>${v}</b></div>`).join('')}`);
}
function settingsModal() {
  showModal(`<h2>⚙️ Settings</h2>
    <div class="kv"><span>Combat effects</span><label class="switch"><input type="checkbox" id="fxToggle" ${state.fx ? 'checked' : ''}><span class="knob"></span></label></div>
    <p class="muted" style="font-size:12px">The game saves automatically every 10 seconds.</p>
    <button class="wide" data-action="resetSave" style="border-color:#ff6b5e;color:#ffb3ab">🗑 Wipe save and restart</button>`);
}

// ============================================================
//  Input
// ============================================================
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (!ev.target.closest('#ctx') && !(el && /Menu$/.test(el.dataset.action))) closeMenu();
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  switch (a) {
    case 'prev': if (state.lvl > 1) travel(state.lvl - 1); break;
    case 'next': if (state.lvl < state.maxLvl) travel(state.lvl + 1); break;
    case 'goto': travel(+el.dataset.lvl); break;
    case 'zone': travel(+el.dataset.z * 10 + 1); break;
    case 'itemMenu': case 'eqMenu': openMenu(el, ev.clientX + 4, ev.clientY + 4); return;
    case 'equip': equip(+el.dataset.id); closeMenu(); break;
    case 'unequip': unequip(el.dataset.slot); closeMenu(); break;
    case 'salvage': salvage(+el.dataset.id); closeMenu(); break;
    case 'salvageBelow': salvageBelow(+el.dataset.r); break;
    case 'upgrade': {
      // Keep the menu open so repeated upgrades are quick.
      const m = $('ctx'), x = parseFloat(m.style.left), y = parseFloat(m.style.top);
      upgrade(el.dataset.slot);
      renderPanels();
      const tile = document.querySelector(`[data-action="eqMenu"][data-slot="${el.dataset.slot}"]`);
      if (tile) openMenu(tile, x, y);
      break;
    }
    case 'openStats': statsModal(); return;
    case 'openSettings': settingsModal(); return;
    case 'resetSave': if (confirm('Wipe your save and start over? This cannot be undone.')) resetGame(); return;
    case 'closeModal': $('modal').hidden = true; return;
  }
  renderPanels(); renderHUD();
});
document.addEventListener('dblclick', ev => {
  const el = ev.target.closest('[data-action="itemMenu"]');
  if (!el) return;
  equip(+el.dataset.id); closeMenu(); hideTip(); renderPanels();
});
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest('[data-action="itemMenu"],[data-action="eqMenu"]');
  if (el && $('ctx').hidden) showTip(el, ev.clientX, ev.clientY); else hideTip();
});
document.addEventListener('mousemove', ev => {
  const tip = $('tooltip');
  if (!tip.hidden) placeFloating(tip, ev.clientX + 16, ev.clientY + 16);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { closeMenu(); $('modal').hidden = true; } });
document.addEventListener('change', ev => {
  if (ev.target.id === 'autoAdv') state.autoAdvance = ev.target.checked;
  if (ev.target.id === 'autoSalvage') state.autoSalvage = +ev.target.value;
  if (ev.target.id === 'fxToggle') state.fx = ev.target.checked;
});
function travel(lvl) {
  if (lvl < 1 || lvl > state.maxLvl || lvl === state.lvl) return;
  state.lvl = lvl;
  state.kills = 0;
  if (rt.rebootT <= 0) { rt.enemy = null; rt.spawnT = TRAVEL_TIME * 0.6; $('enemyUnit').classList.add('dead'); }
}

// ============================================================
//  Parallax camera
// ============================================================
let camX = 0, camV = 0, lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const travelling = !rt.enemy && rt.rebootT <= 0;
  camV += ((travelling ? 260 : 6) - camV) * Math.min(1, dt * 5);
  camX += camV * dt;
  $('layFar').style.backgroundPositionX = (-camX * 0.2) + 'px';
  $('layMid').style.backgroundPositionX = (-camX * 0.5) + 'px';
  $('layGround').style.backgroundPositionX = (-camX) + 'px';
  requestAnimationFrame(frame);
}

// ============================================================
//  Save / load / offline
// ============================================================
function save() {
  state.lastSave = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* storage unavailable */ }
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    state = Object.assign(newState(), data);
    state.equipped = Object.assign(newState().equipped, data.equipped);
    return true;
  } catch (e) { return false; }
}
function resetGame() {
  window.removeEventListener('beforeunload', save);
  clearInterval(saveTimer);
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  location.reload();
}
window.resetGame = resetGame;

// Offline: estimate kill rate at the current stage, grant scrap + XP at 50% efficiency.
function offlineProgress() {
  const elapsed = Math.min(OFFLINE_CAP, (Date.now() - state.lastSave) / 1000);
  if (elapsed < 60) return;
  const s = calcStats();
  const e = makeEnemy(state.lvl);
  const dps = hitDamage(s, e).dmg * (1 + s.crit / 100) / s.interval;
  const ttk = e.maxHp / dps;
  const netIn = takenDamage(s, e) / e.interval - s.regen;
  if (netIn > 0 && ttk >= s.hp / netIn) return;
  const kills = Math.floor(elapsed / (ttk + TRAVEL_TIME) * 0.5);
  if (!kills) return;
  const scrap = kills * 2 * Math.pow(1.13, e.lvl - 1) * (e.boss ? 8 : 1) * (1 + s.scrap / 100);
  const xp = kills * 3 * Math.pow(1.14, e.lvl - 1) * (e.boss ? 5 : 1) * (1 + s.xp / 100);
  const lvBefore = state.level;
  state.scrap += scrap;
  state.totalKills += kills;
  gainXp(xp);
  showModal(`<h2>🛰️ While you were away</h2>
    <p class="muted">Scrappy kept scavenging for ${fmtTime(elapsed)}.</p>
    <div class="kv"><span>🎯 Machines destroyed</span><b>${fmt(kills)}</b></div>
    <div class="kv"><span>🔩 Scrap collected</span><b>+${fmt(scrap)}</b></div>
    <div class="kv"><span>⬆️ Levels gained</span><b>+${state.level - lvBefore}</b></div>`);
}

// ============================================================
//  Boot
// ============================================================
function start() {
  const loaded = load();
  if (!loaded) {
    // Starting kit: a junk arm so the first fights feel snappy.
    state.equipped.arm = { id: state.nextId++, slot: 'arm', r: 0, lvl: 1, up: 0, dmg: 'kinetic', name: 'Bent Nail Driver', stats: { atk: 3 } };
    log('🛸 SD-7 online. Power at 12%. Scavenging protocol engaged.', 'big');
  } else {
    log('🛸 SD-7 rebooted from saved state.');
    offlineProgress();
  }
  rt.hp = calcStats().hp;
  renderPanels();
  spawn();
  renderHUD();

  let last = performance.now(), acc = 0;
  setInterval(() => {
    const now = performance.now();
    acc += Math.min(60, (now - last) / 1000);   // cap catch-up when the tab was throttled
    last = now;
    while (acc >= TICK) { tick(TICK); acc -= TICK; }
    renderHUD();
  }, 100);
  setInterval(renderPanels, 400);
  saveTimer = setInterval(save, 10000);
  window.addEventListener('beforeunload', save);
  requestAnimationFrame(frame);
}
start();
