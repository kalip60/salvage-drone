// Static game data and pure balance formulas. No DOM, no state.

export const TICK = 0.1;                 // seconds per simulation step
export const KILLS_PER_STAGE = 8;
export const INV_MAX = 30;
export const OFFLINE_CAP = 8 * 3600;
export const REBOOT_TIME = 3;
export const TRAVEL_TIME = 0.7;          // pause between enemies (the drone "flies" to the next one)
export const BOSS_TIME = 30;             // seconds to kill a boss before it escapes
export const WALL_FAILS = 3;             // failed attempts at one stage before we call it a wall
export const LOADOUT_COUNT = 3;
export const LOADOUT_TRIGGERS = {
  never:  { name: 'Manual only',   icon: '' },
  normal: { name: 'Normal stages', icon: '⚔️' },
  boss:   { name: 'Boss stages',   icon: '👑' },
};

export const DMG = {
  kinetic:   { name: 'Kinetic',   icon: '⚙️', color: '#d9dee5' },
  thermal:   { name: 'Thermal',   icon: '🔥', color: '#ff7a3d' },
  electric:  { name: 'Electric',  icon: '⚡', color: '#5ec8ff' },
  corrosive: { name: 'Corrosive', icon: '🧪', color: '#8be04e' },
  signal:    { name: 'Signal',    icon: '📶', color: '#d77bff' },
};

export const RARITIES = [
  { id: 'junk',      name: 'Junk',        color: '#9aa0a8', mult: 1.0, weight: 50,  prefix: ['Bent', 'Rusty', 'Dented'] },
  { id: 'common',    name: 'Common',      color: '#e3e8ef', mult: 1.3, weight: 30,  prefix: ['Salvaged', 'Basic', 'Patched'] },
  { id: 'refurb',    name: 'Refurbished', color: '#5fd068', mult: 1.7, weight: 13,  prefix: ['Refurbished', 'Tuned'] },
  { id: 'military',  name: 'Military',    color: '#4ea8ff', mult: 2.3, weight: 5,   prefix: ['Mil-Spec', 'Hardened'] },
  { id: 'prototype', name: 'Prototype',   color: '#b07cff', mult: 3.2, weight: 1.6, prefix: ['Prototype', 'Experimental'] },
  { id: 'precursor', name: 'Precursor',   color: '#ffb830', mult: 4.5, weight: 0.4, prefix: ['Precursor', 'Ancient'] },
];

export const STAT_INFO = {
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

export const growth = L => Math.pow(1.15, L - 1);
export const flat = L => 1 + L * 0.01;

export const SLOTS = {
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
export const ARM_NAMES = {
  kinetic: ['Nail Driver', 'Rivet Gun', 'Piston Fist'],
  thermal: ['Plasma Torch', 'Flamer'],
  electric: ['Arc Welder', 'Taser Prong'],
  corrosive: ['Acid Sprayer', 'Rust Injector'],
  signal: ['Jammer Dish', 'Virus Uplink'],
};

export const ZONES = [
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
export const MAX_LVL = ZONES.length * 10;

export const zoneOf = lvl => Math.floor((lvl - 1) / 10);
export const stageOf = lvl => ((lvl - 1) % 10) + 1;

// ---- Balance formulas ----
export const enemyHp = l => 18 * Math.pow(1.19, l - 1);
export const enemyAtk = l => 3.5 * Math.pow(1.16, l - 1);
export const killXp = (lvl, boss) => 3 * Math.pow(1.14, lvl - 1) * (boss ? 5 : 1);
export const killScrap = (lvl, boss) => 2 * Math.pow(1.13, lvl - 1) * (boss ? 8 : 1);
export const xpNeeded = level => 15 * Math.pow(1.2, level - 1);
export const salvageValue = it => 3 * Math.pow(1.13, it.lvl - 1) * Math.pow(it.r + 1, 1.5) * (1 + it.up * 0.5);
export const upgradeCost = it => 8 * Math.pow(1.13, it.lvl - 1) * (it.r + 1) * Math.pow(1.45, it.up);

export const itemStats = it => {
  const m = 1 + it.up * 0.1;
  const out = {};
  for (const k in it.stats) out[k] = it.stats[k] * m;
  return out;
};
// Rough "how good is this" number used for the green ▲ hint in cargo.
export const SCORE_W = { atk: 1, hp: 0.2, def: 3, regen: 3, spd: 1, crit: 1, find: 0.5, scrap: 0.5, xp: 0.5 };
export function itemScore(it) {
  const s = itemStats(it);
  let t = 0;
  for (const k in s) t += s[k] * (SCORE_W[k] || 0);
  return t;
}
