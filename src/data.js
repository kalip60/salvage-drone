// Static game data and pure balance formulas. No DOM, no state.

export const TICK = 0.1;                 // seconds per simulation step
export const KILLS_PER_STAGE = 1;          // one enemy per stage
export const INV_MAX = 30;
export const OFFLINE_CAP = 8 * 3600;
export const REBOOT_TIME = 3;
export const TRAVEL_TIME = 0.7;          // pause between enemies (the drone "flies" to the next one)
export const BOSS_TIME = 30;             // seconds to kill a boss before it escapes
export const WALL_FAILS = 3;             // failed attempts at one stage before we call it a wall
export const BOSS_RESPAWN = 3;           // pause before a farmed boss comes back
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

// Each zone has two loot tables: one for stages 1–9 and one for its boss (stage 10). `slots` and
// `arms` are relative weights (any scale); lootTable() turns them into percentages.
// Normal stages drop arms themed on the zone; every boss favours arms of the type the *next* boss
// is weak to, so farming the previous boss is the way through a gate.
export const ZONES = [
  { name: 'Suburb Ruins', icon: '🏚️',
    enemies: [
      { name: 'Rust Rat', icon: '🐀', weak: 'thermal' },
      { name: 'Feral Roomba', icon: '💿', weak: 'electric' },
      { name: 'Lawn Drone', icon: '🚁', weak: 'kinetic' },
    ],
    boss: { name: 'Lawnmower Warlord', icon: '🚜', weak: 'electric', resist: 'kinetic' },
    loot: { slots: { arm: 30, chassis: 25, sensor: 15, utility: 15, core: 15 }, arms: { kinetic: 50, thermal: 25, electric: 25 } },
    bossLoot: { slots: { arm: 40, chassis: 20, core: 20, sensor: 10, utility: 10 }, arms: { electric: 60, kinetic: 20, thermal: 20 } },
    art: { kind: 'suburb', sky: ['#f6a95b', '#6a3b4c'], sun: '#ffd98a', far: '#5a3d4b', mid: '#33232f', ground: ['#5c4631', '#241a12'] } },
  { name: 'Flooded Metro', icon: '🚇',
    enemies: [
      { name: 'Sewer Eel', icon: '🐍', weak: 'electric' },
      { name: 'Barnacle Bot', icon: '🦀', weak: 'corrosive', resist: 'kinetic' },
      { name: 'Turnstile Mimic', icon: '🚧', weak: 'thermal' },
    ],
    boss: { name: 'Tunnel Leviathan', icon: '🐋', weak: 'electric', resist: 'thermal' },
    loot: { slots: { core: 25, arm: 25, chassis: 20, utility: 15, sensor: 15 }, arms: { electric: 45, corrosive: 35, kinetic: 20 } },
    bossLoot: { slots: { arm: 40, core: 25, chassis: 15, sensor: 10, utility: 10 }, arms: { thermal: 60, electric: 25, corrosive: 15 } },
    art: { kind: 'metro', sky: ['#24576b', '#0b1c25'], sun: '#8fe0ff', far: '#1b4050', mid: '#0e2530', ground: ['#1f4b5b', '#081820'] } },
  { name: 'Dead Mall', icon: '🏬',
    enemies: [
      { name: 'Mannequin', icon: '🧍', weak: 'kinetic' },
      { name: 'Escalator Wurm', icon: '🪱', weak: 'corrosive' },
      { name: 'Mall-Cop Bot', icon: '👮', weak: 'signal', resist: 'electric' },
    ],
    boss: { name: 'Santa-Tron 9000', icon: '🎅', weak: 'thermal', resist: 'signal' },
    loot: { slots: { utility: 25, sensor: 25, arm: 20, chassis: 15, core: 15 }, arms: { thermal: 35, kinetic: 35, signal: 30 } },
    bossLoot: { slots: { arm: 40, utility: 20, sensor: 20, chassis: 10, core: 10 }, arms: { signal: 60, thermal: 25, kinetic: 15 } },
    art: { kind: 'mall', sky: ['#6b3479', '#1a0f25'], sun: '#ff8fe0', far: '#43244f', mid: '#26142f', ground: ['#3e2b45', '#160e1a'] } },
  { name: 'Server Farm', icon: '🖥️',
    enemies: [
      { name: 'Daemon', icon: '👾', weak: 'signal', resist: 'kinetic' },
      { name: 'Cable Spider', icon: '🕷️', weak: 'thermal' },
      { name: 'Fan Swarm', icon: '🌀', weak: 'corrosive' },
    ],
    boss: { name: 'Root Process', icon: '🧠', weak: 'signal', resist: 'electric' },
    loot: { slots: { sensor: 25, core: 25, arm: 20, utility: 15, chassis: 15 }, arms: { signal: 40, electric: 40, thermal: 20 } },
    bossLoot: { slots: { arm: 40, sensor: 20, core: 20, chassis: 10, utility: 10 }, arms: { signal: 50, corrosive: 25, electric: 25 } },
    art: { kind: 'server', sky: ['#12432f', '#05120c'], sun: '#6bffa8', far: '#133626', mid: '#0a1f16', ground: ['#1b3628', '#07120c'] } },
  { name: 'Reactor Zone', icon: '☢️',
    enemies: [
      { name: 'Glow Slime', icon: '🟢', weak: 'electric', resist: 'corrosive' },
      { name: 'Hazmat Husk', icon: '🧟', weak: 'thermal' },
      { name: 'Geiger Hound', icon: '🐕', weak: 'kinetic' },
    ],
    boss: { name: 'The Meltdown', icon: '💥', weak: 'signal', resist: 'thermal' },
    loot: { slots: { chassis: 30, core: 25, arm: 20, sensor: 15, utility: 10 }, arms: { corrosive: 40, thermal: 30, kinetic: 30 } },
    bossLoot: { slots: { arm: 30, chassis: 25, core: 25, sensor: 10, utility: 10 }, arms: { signal: 20, thermal: 20, corrosive: 20, electric: 20, kinetic: 20 } },
    art: { kind: 'reactor', sky: ['#77731f', '#1c1b08'], sun: '#e4ff5c', far: '#45441a', mid: '#29280d', ground: ['#4c4721', '#191709'] } },
];
export const MAX_LVL = ZONES.length * 10;

export const zoneOf = lvl => Math.floor((lvl - 1) / 10);
export const stageOf = lvl => ((lvl - 1) % 10) + 1;

// ---- Balance formulas ----
// Drone base stats per level. Kept well below enemy growth so gates need better parts, not levels.
export const droneHp = L => 50 * Math.pow(1.05, L - 1);
export const droneAtk = L => 6 * Math.pow(1.05, L - 1);
export const enemyHp = l => 18 * Math.pow(1.19, l - 1);
export const enemyAtk = l => 3.5 * Math.pow(1.16, l - 1);
export const killXp = (lvl, boss) => 3 * Math.pow(1.14, lvl - 1) * (boss ? 5 : 1);
export const killScrap = (lvl, boss) => 2 * Math.pow(1.13, lvl - 1) * (boss ? 8 : 1);
export const xpNeeded = level => 15 * Math.pow(1.2, level - 1);
export const salvageValue = it => 3 * Math.pow(1.13, it.lvl - 1) * Math.pow(it.r + 1, 1.5) * (1 + it.up * 0.5);
export const upgradeCost = it => 8 * Math.pow(1.13, it.lvl - 1) * (it.r + 1) * Math.pow(1.45, it.up);

// ---- Statuses ----
// Conditions effects put on an enemy. Each lives in `enemy.st[id]` as { t: seconds left, ...state }.
//   takenMult  the enemy takes this much more damage while it has the status
//   atkMult    multiplier on the enemy's attack (Corrode stacks)
//   dps        damage per second (Burn), dealt in DOT_TICK steps
//   frozen     the enemy's attack timer stops (Stun)
export const DOT_TICK = 0.5;
export const STUN_BOSS_MULT = 0.5;      // bosses shrug stuns off twice as fast
export const STATUSES = {
  shock:   { name: 'Shock',   icon: '⚡', color: '#5ec8ff', dur: 3, takenMult: () => 1.2,
             text: () => 'takes +20% damage' },
  burn:    { name: 'Burn',    icon: '🔥', color: '#ff7a3d', dur: 3, dps: st => st.dps,
             text: st => `burning for ${Math.round(st.dps)}/s` },
  corrode: { name: 'Corrode', icon: '🧪', color: '#8be04e', dur: 6, maxStacks: 5, atkMult: st => 1 - 0.06 * st.stacks,
             text: st => `−${6 * st.stacks}% attack` },
  stun:    { name: 'Stun',    icon: '💫', color: '#ffe36b', dur: 0.5, frozen: true,
             text: () => "can't attack" },
};

// ---- Effects ----
// What parts do beyond their stats. A part names an effect and a value; equipped parts with the same
// effect add their values together, then the effect's hooks run once with the total (sim.js calls them):
//   stats(s, v)            change the drone's stats (runs in calcStats)
//   dealMult(v, e, tag)    multiplier on each hit against enemy `e` (tag: 'weak' | 'resist' | '')
//   takenMult(v, e)        multiplier on damage the drone takes from `e`
//   onHit(v, c)            after each attack lands (c: see sim.js `fxCtx`)
//   onCrit(v, c)           after a critical attack lands (in addition to onHit)
//   onHurt(v, c)           after the drone takes a hit
//   incoming(v, c)         multiplier on one incoming hit, live only (0 = blocked); c.dmg is the hit
//   lethal(v, c)           a hit would destroy the drone: return true to survive it at 1 HP
//   fightStart(v, c)       when an enemy appears
//   pulse: { every: v => seconds, fire(v, c) }   repeats during a fight
//   est(v, s, e)           expected effect for fightEstimate (offline, farm checks, simulator):
//                          { dps: multiplier on drone damage, taken: multiplier on damage taken }
// Status chances are percentages; effects that don't touch the fight need no `est`. Effects without
// an `est` that do help in a fight (blocks, heals, thorns, stuns) are simply left out of estimates,
// which keeps them on the cautious side.
// Fight state lives on the enemy: `e.age` (seconds), `e.fight.attacks / blocked / stood`.
const chance = (c, v) => c.rng() * 100 < v;
const addStat = (k, text, icon) => ({ icon, text, stats: (s, v) => { s[k] += v; } });
export const EFFECTS = {
  // Plain stat bonuses (mostly affixes). Percent stats add percentage points.
  critAdd:   addStat('crit',  v => `+${v}% Crit`, '🎯'),
  spdAdd:    addStat('spd',   v => `+${v}% Atk Speed`, '⏱️'),
  scrapAdd:  addStat('scrap', v => `+${v}% Scrap Gain`, '🔩'),
  findAdd:   addStat('find',  v => `+${v}% Loot Find`, '🔍'),
  xpAdd:     addStat('xp',    v => `+${v}% XP Gain`, '✨'),
  regenPct:  { icon: '➕', text: v => `+${v}% Regen`, stats: (s, v) => { s.regen *= 1 + v / 100; } },

  bossDmg:  { icon: '👑', text: v => `+${v}% damage vs bosses`,
              dealMult: (v, e) => e.boss ? 1 + v / 100 : 1 },
  hpPct:    { icon: '❤️', text: v => `+${v}% Max HP`,
              stats: (s, v) => { s.hp *= 1 + v / 100; } },
  atkPct:   { icon: '⚔️', text: v => `+${v}% Attack`,
              stats: (s, v) => { s.atk *= 1 + v / 100; } },
  chain:    { icon: '⚡', text: v => `${v}% chance to strike twice`,
              onHit: (v, c) => { if (chance(c, v)) c.strike(1, 'chain'); },
              est: v => ({ dps: 1 + v / 100 }) },
  critDmg:  { icon: '🎯', text: v => `Crits deal +${v}% damage`,
              stats: (s, v) => { s.critMult += v / 100; } },
  weakDmg:  { icon: '💥', text: v => `+${v}% damage when hitting a weakness`,
              dealMult: (v, e, tag) => tag === 'weak' ? 1 + v / 100 : 1 },
  bossTime: { icon: '⏱️', text: v => `Bosses take ${v}s longer to escape`,
              stats: (s, v) => { s.bossTime += v; } },
  dmgTaken: { icon: '🛡️', text: v => `Take ${v}% less damage`,
              takenMult: v => 1 - v / 100 },

  // Status effects — the vocabulary for Phase 3's named parts. Estimates assume the status is up
  // about as often as its proc chance allows (a rough, slightly cautious guess).
  shockOnHit:   { icon: '⚡', text: v => `${v}% chance on hit to Shock (+20% damage taken, 3s)`,
                  onHit: (v, c) => { if (chance(c, v)) c.apply('shock'); },
                  est: (v, s) => ({ dps: 1 + 0.2 * upChance(v, STATUSES.shock.dur / s.interval) }) },
  burnOnHit:    { icon: '🔥', text: v => `${v}% chance on hit to Burn for 40% of the hit each second (3s)`,
                  onHit: (v, c) => { if (chance(c, v)) c.apply('burn', { dps: c.dmg * 0.4 }); },
                  est: (v, s) => ({ dps: 1 + 0.4 * s.interval * upChance(v, STATUSES.burn.dur / s.interval) }) },
  stunOnCrit:   { icon: '💫', text: v => `Crits Stun for ${v}s`,
                  onCrit: (v, c) => c.apply('stun', { dur: v }) },
  corrodeOnHurt:{ icon: '🧪', text: v => `${v}% chance when hit to Corrode the attacker (−6% attack per stack, max 5)`,
                  onHurt: (v, c) => { if (chance(c, v)) c.apply('corrode'); } },
  discharge:    { icon: '🔋', text: v => `Every 5s, discharge for ${v}% Attack`,
                  pulse: { every: () => 5, fire: (v, c) => c.strike(v / 100, 'pulse') },
                  est: (v, s) => ({ dps: 1 + (v / 100) * s.interval / 5 }) },
};
Object.assign(EFFECTS, {
  // Conditional damage.
  freshDmg:   { icon: '🆕', text: v => `+${v}% damage vs enemies above 80% HP`,
                dealMult: (v, e) => e.hp > e.maxHp * 0.8 ? 1 + v / 100 : 1,
                est: v => ({ dps: 1 + v / 100 * 0.2 }) },
  executeDmg: { icon: '🪓', text: v => `+${v}% damage vs enemies below 30% HP`,
                dealMult: (v, e) => e.hp < e.maxHp * 0.3 ? 1 + v / 100 : 1,
                est: v => ({ dps: 1 + v / 100 * 0.3 }) },
  rampAtk:    { icon: '📈', text: v => `+${v}% damage per second in a fight (max +${v * 10}%)`,
                dealMult: (v, e) => 1 + Math.min(e.age, 10) * v / 100,
                est: v => ({ dps: 1 + 5 * v / 100 }) },
  // More statuses.
  stunOnHit:     { icon: '💫', text: v => `${v}% chance on hit to Stun (0.5s)`,
                   onHit: (v, c) => { if (chance(c, v)) c.apply('stun'); } },
  corrodeOnHit:  { icon: '🧪', text: v => `${v}% chance on hit to Corrode (−6% attack per stack, max 5)`,
                   onHit: (v, c) => { if (chance(c, v)) c.apply('corrode'); } },
  burnOnCrit:    { icon: '🔥', text: v => `Crits Burn for ${v}% of the hit each second (3s)`,
                   onCrit: (v, c) => c.apply('burn', { dps: c.dmg * v / 100 }),
                   est: (v, s) => ({ dps: 1 + (v / 100) * s.critMult * s.interval * upChance(s.crit, STATUSES.burn.dur / s.interval) }) },
  statusDur:     { icon: '⏳', text: v => `Statuses you apply last ${v}% longer`,
                   stats: (s, v) => { s.statusDur += v; } },
  shockPulse:    { icon: '🌩️', text: v => `Every 5s, discharge for ${v}% Attack and Shock`,
                   pulse: { every: () => 5, fire: (v, c) => { c.strike(v / 100, 'pulse'); c.apply('shock'); } },
                   est: (v, s) => ({ dps: (1 + (v / 100) * s.interval / 5) * (1 + 0.2 * 0.6) }) },
  // Survival.
  thorns:        { icon: '🌵', text: v => `Return ${v}% of damage taken to the attacker`,
                   onHurt: (v, c) => c.deal(c.dmg * v / 100, 'thorns') },
  repairPulse:   { icon: '🔧', text: v => `Every 5s, repair ${v}% of Max HP`,
                   pulse: { every: () => 5, fire: (v, c) => c.heal(c.s.hp * v / 100) } },
  firstBlock:    { icon: '🚫', text: () => 'Block the first hit of every fight',
                   incoming: (v, c) => { if (c.e.fight.blocked) return 1; c.e.fight.blocked = true; return 0; } },
  lastStand:     { icon: '🫀', text: () => 'Once per fight, survive a killing blow at 1 HP',
                   lethal: (v, c) => { if (c.e.fight.stood) return false; c.e.fight.stood = true; return true; } },
  // Rule-breakers (Precursor parts).
  allWeak:       { icon: '🎯', text: () => 'Every hit counts as hitting a weakness (×1.5, ignores resistances)',
                   stats: s => { s.allWeak = true; } },
  thirdCrit:     { icon: '3️⃣', text: () => 'Every 3rd attack is a critical hit',
                   stats: s => { s.thirdCrit = true; } },
});

// Chance a status with proc chance v% is up, given `hits` attacks per status duration.
const upChance = (v, hits) => 1 - Math.pow(1 - v / 100, hits);

// ---- Boss signature parts & mastery ----
// Signature effects sit on top of the part's normal stats, so a signature part stays useful after
// its base stats fall behind. Values are fixed per part; upgrades raise the base stats.
// Two named parts per zone boss. A boss's signature arm has the damage type the *next* boss is weak to.
export const SIGNATURES = {
  warlordBlade:  { zone: 0, name: "Warlord's Blade",  slot: 'arm',     dmg: 'electric', effect: 'bossDmg',  value: 25 },
  mowerDeck:     { zone: 0, name: 'Mower Deck',       slot: 'chassis',                  effect: 'hpPct',    value: 20 },
  leviathanCoil: { zone: 1, name: 'Leviathan Coil',   slot: 'core',                     effect: 'chain',    value: 20 },
  abyssalLens:   { zone: 1, name: 'Abyssal Lens',     slot: 'sensor',                   effect: 'critDmg',  value: 60 },
  sleighCannon:  { zone: 2, name: 'Sleigh Cannon',    slot: 'arm',     dmg: 'signal',   effect: 'weakDmg',  value: 25 },
  naughtyList:   { zone: 2, name: 'Naughty List',     slot: 'utility',                  effect: 'bossTime', value: 8 },
  kernelSpike:   { zone: 3, name: 'Kernel Spike',     slot: 'arm',     dmg: 'signal',   effect: 'atkPct',   value: 20 },
  rootShell:     { zone: 3, name: 'Root Shell',       slot: 'chassis',                  effect: 'dmgTaken', value: 20 },
  meltdownCore:  { zone: 4, name: 'Meltdown Core',    slot: 'core',                     effect: 'atkPct',   value: 25 },
  halfLifeLens:  { zone: 4, name: 'Half-Life Lens',   slot: 'sensor',                   effect: 'critDmg',  value: 80 },
};
export const sigsOfZone = z => Object.keys(SIGNATURES).filter(k => SIGNATURES[k].zone === z);
export const SIG_MIN_RARITY = 3;        // signature parts are at least Military
export const SIG_STAT_MULT = 1.1;       // and roll a bit above a normal part of their rarity

// Mastery: boss kills per boss. Each tier raises boss rarity odds and the signature drop chance.
export const MASTERY = [1, 5, 10, 25];                         // kills needed for tier 1..4
export const MASTERY_NAMES = ['—', 'I', 'II', 'III', 'IV'];
export const SIG_CHANCE = [0.10, 0.12, 0.17, 0.24, 0.33];      // by tier at the time of the kill
export const masteryTier = kills => MASTERY.filter(k => kills >= k).length;

// ---- Loot tables ----
export const DROP_CHANCE = 0.22;         // chance a normal enemy drops a part (bosses always drop)
export const BOSS_ILVL = 6;              // boss drops are this many item levels above the boss's stage
export const partLevel = lvl => lvl + (stageOf(lvl) === 10 ? BOSS_ILVL : 0);

// Rarity weights for a drop at this stage. Better tiers get likelier through the zone and from bosses
// (more so with boss mastery); bosses never drop Junk.
export function rarityWeights(lvl, boss, tier = 0) {
  const z = zoneOf(lvl) + (stageOf(lvl) - 1) / 10;   // zones count whole, stages a tenth each
  const w = RARITIES.map((r, i) => r.weight * (i >= 2 ? Math.pow(1 + z * 0.35 + (boss ? 1.5 + tier * 0.35 : 0), i - 1) : 1));
  if (boss) w[0] = 0;
  return w;
}

const norm = w => { const t = Object.values(w).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / t])); };

// Everything a stage can drop, with probabilities (0–1).
//   dropChance  chance per kill that a part drops (before Loot Find, which multiplies it)
//   parts       [{ slot, dmg?, chance }] — chance of each kind, given that a part drops (sums to 1);
//               arms are split by damage type
//   rarities    [chance per RARITIES index] given that a part drops (sums to 1)
//   sigChance   bosses only: chance per kill of an extra signature part (one of `sigs`, equal odds)
// `tier` is the boss mastery tier (ignored for normal stages).
export function lootTable(lvl, tier = 0) {
  const zone = ZONES[zoneOf(lvl)];
  const boss = stageOf(lvl) === 10;
  const src = boss ? zone.bossLoot : zone.loot;
  const slots = norm(src.slots), arms = norm(src.arms);
  const parts = [];
  for (const slot in slots) {
    if (slot === 'arm') for (const dmg in arms) parts.push({ slot, dmg, chance: slots.arm * arms[dmg] });
    else parts.push({ slot, chance: slots[slot] });
  }
  parts.sort((a, b) => b.chance - a.chance);
  const w = rarityWeights(lvl, boss, boss ? tier : 0), wt = w.reduce((a, b) => a + b, 0);
  return {
    lvl, boss, tier, dropChance: boss ? 1 : DROP_CHANCE, parts, rarities: w.map(x => x / wt),
    sigChance: boss ? SIG_CHANCE[tier] : 0, sigs: boss ? sigsOfZone(zoneOf(lvl)) : [],
  };
}
// Chance a kill drops a part, with Loot Find (%) applied.
export const dropChanceWith = (table, find) => Math.min(1, table.dropChance * (1 + find / 100));

export const itemStats = it => {
  const m = 1 + it.up * 0.1;
  const out = {};
  for (const k in it.stats) out[k] = it.stats[k] * m;
  return out;
};
// Rough "how good is this" number used for the green ▲ hint in cargo.
export const SCORE_W = { atk: 1, hp: 0.2, def: 3, regen: 3, spd: 1, crit: 1, find: 0.5, scrap: 0.5, xp: 0.5 };
// Signature parts count extra for their perk (a rough, context-free guess).
export const SIG_SCORE = 0.3;
export function itemScore(it) {
  const s = itemStats(it);
  let t = 0;
  for (const k in s) t += s[k] * (SCORE_W[k] || 0);
  return t * (it.sig ? 1 + SIG_SCORE : 1);
}
