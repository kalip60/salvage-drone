// Static game data and pure balance formulas. No DOM, no state.

// Game version shown in the sidebar and the changelog. Bump it when a release ships.
export const VERSION = '0.6';

// Release notes, newest first. Each entry: { version: '0.5', date: '2026-12-02', title: 'Headline',
//   intro: 'Optional one-line summary', sections: [{ name: 'New', items: ['🎵 **Lead:** rest', ...] }] }
//   (or a flat `changes: [...]` list instead of sections). A leading emoji becomes the line's icon and
//   **text** is bold. The changelog page (render.js showChangelog) reads this.
// Auto-salvage is on when its filter can match something. (Older saves, before migration, hold a
// number: the rarity index below which drops were salvaged.)
export const autoSalvageOn = f => typeof f === 'number' ? f > 0
  : !!f && f.rar.length > 0 && (f.plain || f.sig !== 'keep');

export const CHANGELOG = [
  { version: '0.6', date: '2026-12-03', title: 'Chapter 2',
    intro: 'Beat The Meltdown and the Comms Tower comes back online: five new zones, the Crawler, Signal contacts and Scrappy\'s Firmware.',
    sections: [
      { name: 'New zones', items: [
        '🗺️ **Five new zones:** Highway Graveyard, Frozen Data Vault, Overgrown Citadel, Storm Array and the Orbital Elevator.',
        '👾 Each zone has three new enemies, an elite, a boss with two signature parts, its own scrap roller, a background and a story log.',
        '🚀 **Skyhook Sentinel** waits at the top of the Orbital Elevator as the Chapter 2 finale.',
        '🧭 The zone bar shows which chapter you\'re in, with a **I / II** tab to switch between them.',
      ] },
      { name: 'Expedition Bay', items: [
        '🚜 **The Crawler:** send it on timed runs to zones you\'ve beaten to bring back their material. Short 10 min, Medium 1 h, Long 4 h. Runs keep going while you\'re offline.',
        '🔧 **Modules:** upgrade its Treads, Plating, Scanner and Cargo.',
        '🧰 **Tools:** pack a Drill, Cutter, Sample Jars or Signal Booster. Cutter caches hold a Prototype part, with a 10% chance of Precursor.',
        '📡 **Signal contacts:** the Signal Booster finds traders who swap scrap, spare parts, sap or seeds for materials.',
        '💎 Bosses and elites of a cleared Chapter 2 zone sometimes drop that zone\'s material.',
      ] },
      { name: 'Firmware', items: [
        '💾 **Scrappy\'s upgrade rings,** unlocked by beating The Archivist: 20 patches over 4 rings (v1.0 to v4.0, one per Chapter 2 boss).',
        '📈 Stat tracks, plus pick-one keystones you can swap for free.',
        '🛰️ **Long-Range Uplink** stretches offline progress to 12 h, and **Spare Rack** adds a 4th gear set.',
        '👆 Open it from the sidebar, or tap Scrappy on the equipment screen.',
        '🎓 A short guided tour of Firmware follows your first hazard, and walks you to the patch against it.',
        '⚔️ **Attack, Max HP and Regen tracks multiply:** +15% per level, compounding, so a maxed Combat Routines is about ×4 Attack. Self-Repair is +10% per level, compounding.',
        '💾 Every ring has the Attack and Max HP tracks for the zone it opens: Combat Routines and Chassis Integrity I to IV.',
      ] },
      { name: 'Hazards', items: [
        '🍄 **Spores** in the Overgrown Citadel build up during a fight: less Regen, then a slow burn. Spore Seals keep them out.',
        '⚡ **Static** in the Storm Array charges up and arcs into Scrappy, stunning it. Grounding stops that and turns each arc into a charged hit.',
        '🫧 **Vacuum** on the Orbital Elevator slows Scrappy\'s attacks until Pressure Seals go in. Fire burns weakly up there either way.',
        '🛡️ A chip under Scrappy\'s health bar shows the hazard as it builds, and each boss there has a hazard move of its own.',
        '🔒 **No patch, no boss:** without its hazard patch, the bosses of the Overgrown Citadel, Storm Array and Orbital Elevator are **shielded**. Scrappy\'s hits do nothing until Spore Seals, Grounding or Pressure Seals is installed. The boss plate, the wall message and the wiki say which patch opens each boss.',
        '📈 **Firmware carries the late zones:** enemies in the Overgrown Citadel, Storm Array and Orbital Elevator hit far harder and take far more punishment. Parts and re-forge alone won\'t keep up there, however long you farm.',
      ] },
      { name: 'Also new', items: [
        '📖 **The Wiki** is now its own page, with screenshots and a tab for each part of the game: basics, parts, matchups, bosses, the Outpost, the greenhouse, Expeditions and Firmware. Tabs for things you haven\'t unlocked yet stay locked.',
        '🎵 **Music:** every Chapter 2 zone and boss has its own song, from road twang on the highway to glass bells in the Data Vault and a countdown for the finale.',
        '🏆 **17 achievements:** Chapter 2 elites, 100k kills, levels 75 and 100, new Expeditions and Firmware categories, and one hidden one.',
        '🎯 **Objectives** guide you through the Crawler, the Bay modules, trades and Firmware.',
        '👋 A short **tour** shows you around the Expedition Bay the first time it opens (saves already past The Meltdown get it too).',
        '🎉 The thank-you for playing now comes at the Chapter 2 finale.',
      ] },
      { name: 'Balance & polish', items: [
        '⚖️ Chapter 2 takes about 4 h to clear.',
        '🦀 The **Barnacle Tank** (Flooded Metro, stage 5) is softer: 40% less health and 25% less attack. It was a far bigger wall than the Tunnel Leviathan behind it.',
        '🔁 The farm hint now points to a boss from the chapter you\'re stuck in.',
        '🛑 **Auto-advance stops at any wall,** not just bosses: after 3 failed tries in a row at an elite or a stage, it farms the stage before until Scrappy levels up or you tap Retry. Before, an idle drone could die at the same elite all night.',
        '📋 The changelog is easier to read: each version folds open, and older ones start closed.',
        '✨ A new part\'s shine now sweeps across it for 3 seconds before it settles into the still gleam.',
        '🌀 Boss parts\' gold rays spin for 3 seconds when they drop (and while you hover them), then hold still. A big hold of boss parts no longer lags the game.',
        '🖥️ **Smoother on slower computers:** the scrolling background no longer repaints the scene every frame, and the next zone\'s background is prepared ahead of time.',
        '🎞️ **New Graphics setting:** Light stops the small looping animations inside the drone, enemy and Outpost art. Auto (the default) switches to Light by itself when the game runs slow.',
        '🔨 **Pick how far to re-forge:** the Workshop\'s re-forge card has a target level, from one level up to the furthest it reaches. A shorter re-forge costs less, and each Workshop level makes the same target cheaper.',
        '🪴 **The greenhouse stands on tiered benches,** each row stepped up behind the one in front, so the camera sits much closer at every size: the troughs and plants are bigger and the back row is as easy to read as the front.',
        '🎯 **Each stage has one weakness:** every enemy on a stage is now weak to the same damage type, whichever one spawns, and the next stage switches to another (stage 1 ⚙️, 2 🔥, 3 ⚡, 4 🧪, 6 📶, 7 ⚙️, 8 🔥, 9 ⚡). Each stage button shows its weakness after the number. Elites and bosses keep their own.',
      ] },
      { name: 'Fixes', items: [
        '♻️ Salvaging a big pile of ✦ signature parts no longer pushes the confirm button off screen: the box is wider and the list scrolls.',
        '✦ **Spares** no longer scraps better signature drops. A new ✦ part counts as a spare only if you own a copy of at least the same rarity with stats at least as good, and upgrades on your copy don\'t count. The Salvage button\'s Spares keeps your best copy by the same rule.',
      ] },
    ] },
  { version: '0.51', date: '2026-12-03', title: 'Signature parts and greenhouse fixes',
    sections: [
      { name: 'Changes', items: [
        '🏗️ **Instant building upgrades:** pay the scrap and the new level is ready, no build timer. Anything still under construction finishes as soon as you load the game.',
        '✦ **Signature parts** keep their rarity colour on the border, with a thin gold ring around it. Their tooltip shows a gold ✦ SIGNATURE tag.',
        '♻️ **Auto-salvage** uses the same filter as the Salvage button: pick any rarities, ordinary parts, and ✦ signature parts (Keep, Spares, or All). Your old setting carries over.',
        '💀 **Warlord tutorial:** when the Lawnmower Warlord spawns, the fight pauses to show its weakness. Lose the first fight and it suggests farming stage 9, with a one-click 🔁 Farm button.',
        '📋 New changelog entries get a NEW! badge, and the changelog opens by itself the first time you play after an update.',
      ] },
      { name: 'Balance', items: [
        '🌹 **Vault Rose graft:** Max HP bonus lowered from +50% to +25% at full strength (hybrids with the rose scale down with it).',
      ] },
      { name: 'Fixes', items: [
        '📦 Fixed lag with a big cargo hold full of new parts: a new part\'s shine sweeps in once and stays as a still gleam, and the green ▲ only bobs while you hover the part.',
        '🪷 A freshly planted Sewer Lotus is visible again: its sprout was hidden behind the trough\'s rim.',
        '💾 Importing a save works again when the string starts with a lowercase "sd1:".',
        '🛞 Scrap rollers appear on the right and roll left toward the drone again.',
      ] },
    ] },
];

export const TICK = 0.1;                 // seconds per simulation step
export const KILLS_PER_STAGE = 1;          // one enemy per stage
export const INV_MAX = 30;               // base cargo slots; the Outpost's Cargo Depot adds more
export const CARGO_MAX = 200;            // cargo slots with the Depot fully built
export const DEPOT_SLOTS = 34;           // Cargo Depot: +34 slots per level (30 → 200 at level 5)
export const cargoMax = s => Math.min(CARGO_MAX, INV_MAX + DEPOT_SLOTS * ((s.outpost && s.outpost.depot) || 0));
export const OFFLINE_CAP = 8 * 3600;
export const REBOOT_TIME = 3;
export const TRAVEL_TIME = 0.7;          // pause between enemies (the drone "flies" to the next one)
export const BOSS_TIME = 30;             // seconds to kill a boss before it escapes
export const WALL_FAILS = 3;             // failed attempts at one stage before we call it a wall
export const BOSS_RESPAWN = 3;           // pause before a farmed boss comes back
export const LOADOUT_BASE = 3;           // gear sets you start with
export const LOADOUT_COUNT = 4;          // kept in every save; Firmware's Spare Rack shows the fourth (loadoutSlots)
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
  { id: 'prototype', name: 'Prototype',   color: '#ff8c2a', mult: 3.2, weight: 1.6, prefix: ['Prototype', 'Experimental'] },
  { id: 'precursor', name: 'Precursor',   color: '#ff3b3b', mult: 4.5, weight: 0.4, prefix: ['Precursor', 'Ancient'] },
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

// Stat lines (rarity matters): every part has its slot's main stat, and each rarity above Common adds one
// random extra line (no repeats): Junk/Common 1 line, Refurbished 2, Military 3, Prototype 4, Precursor 5.
// STAT_BASE is one line's value at item level L before rarity; extra lines roll at BAL.line × that.
export const STAT_BASE = {
  atk: L => 3 * growth(L), hp: L => 15 * growth(L), def: L => 0.8 * growth(L), regen: L => 0.4 * growth(L),
  spd: L => 4 * flat(L), crit: L => 2.5 * flat(L), find: L => 6 * flat(L), scrap: L => 8 * flat(L), xp: L => 8 * flat(L),
};
export const STAT_KEYS = Object.keys(STAT_BASE);
export const RARITY_LINES = [1, 1, 2, 3, 4, 5];
export const lineCount = r => RARITY_LINES[r] || 1;
// One line's value: stat `k` at item level L and rarity r, as the main line or an extra one.
export const lineValue = (k, L, r, main) => STAT_BASE[k](L) * RARITIES[r].mult * (main ? 1 : BAL.line);
// A part's stats moved from item level `from` to `to` (re-forge): each line follows its own curve.
export const rescaleStats = (stats, from, to) =>
  Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, STAT_BASE[k] ? v * STAT_BASE[k](to) / STAT_BASE[k](from) : v]));
// A typical part, no roll: the main line, plus every other stat at its expected share of the extra
// lines. For verdicts on parts that don't exist yet (unfound signature parts).
export function typicalStats(slot, r, L, mult = 1) {
  const main = SLOTS[slot].main, others = STAT_KEYS.filter(k => k !== main), p = (lineCount(r) - 1) / others.length;
  const out = { [main]: lineValue(main, L, r, true) * mult };
  if (p > 0) for (const k of others) out[k] = lineValue(k, L, r, false) * mult * p;
  return out;
}

export const SLOTS = {
  sensor:  { name: 'Sensor',  icon: '📡', main: 'crit',  nouns: ['Lens', 'Lidar', 'Scanner', 'Antenna'] },
  arm:     { name: 'Arm',     icon: '🦾', main: 'atk' },
  utility: { name: 'Utility', icon: '🧰', main: 'scrap', nouns: ['Magnet', 'Toolkit', 'Cargo Pod', 'Gyro'] },
  core:    { name: 'Core',    icon: '🔋', main: 'spd',   nouns: ['Battery', 'Capacitor', 'Fusion Cell', 'Dynamo'] },
  chassis: { name: 'Chassis', icon: '🛡️', main: 'hp',    nouns: ['Plating', 'Frame', 'Shell', 'Hull'] },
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
// Normal enemies have no weakness of their own: the stage sets it (STAGE_WEAK), so every enemy on a
// stage shares one. A resistance the stage's weakness overrides doesn't apply there.
const ALL_ZONES = [
  { name: 'Suburb Ruins', icon: '🏚️',
    enemies: [
      { name: 'Rust Rat', icon: '🐀' },
      { name: 'Feral Roomba', icon: '💿' },
      { name: 'Lawn Drone', icon: '🚁' },
    ],
    elite: { name: 'Rat King', art: 'Rust Rat' },
    // 25% weaker than FIRST_BOSS_HP and the usual boss attack alone would make it: many new players stalled here.
    boss: { name: 'Lawnmower Warlord', icon: '🚜', weak: 'electric', resist: 'kinetic', hpX: 0.75, atkX: 0.75 },
    loot: { slots: { arm: 30, chassis: 25, sensor: 15, utility: 15, core: 15 }, arms: { kinetic: 50, thermal: 25, electric: 25 } },
    bossLoot: { slots: { arm: 40, chassis: 20, core: 20, sensor: 10, utility: 10 }, arms: { electric: 60, kinetic: 20, thermal: 20 } },
    roller: { kind: 'tire', name: 'Runaway Tire' },
    art: { kind: 'suburb', sky: ['#f6a95b', '#6a3b4c'], sun: '#ffd98a', far: '#5a3d4b', mid: '#33232f', ground: ['#5c4631', '#241a12'] } },
  { name: 'Flooded Metro', icon: '🚇',
    enemies: [
      { name: 'Sewer Eel', icon: '🐍' },
      { name: 'Barnacle Bot', icon: '🦀', resist: 'kinetic' },
      { name: 'Turnstile Mimic', icon: '🚧' },
    ],
    // Softened (hpX/atkX × ELITE_HP / ELITE_ATK): live stats (Dec 2026) showed ~9 deaths per player here,
    // 4× the Leviathan's; the sim's casual bot sat ~10 min at it, now ~3 min.
    elite: { name: 'Barnacle Tank', art: 'Barnacle Bot', hpX: 0.6, atkX: 0.75 },
    // Softened (hpX/atkX × the usual boss): most players reach it without the Outpost, and the sim's casual
    // bot (no Workshop) took ~2 h in this zone; now ~1 h. The Outpost bots get through only a few minutes sooner.
    boss: { name: 'Tunnel Leviathan', icon: '🐋', weak: 'electric', resist: 'thermal', hpX: 0.45, atkX: 0.45 },
    loot: { slots: { core: 25, arm: 25, chassis: 20, utility: 15, sensor: 15 }, arms: { electric: 45, corrosive: 35, kinetic: 20 } },
    bossLoot: { slots: { arm: 40, core: 25, chassis: 15, sensor: 10, utility: 10 }, arms: { thermal: 60, electric: 25, corrosive: 15 } },
    roller: { kind: 'manhole', name: 'Loose Manhole Cover' },
    art: { kind: 'metro', sky: ['#24576b', '#0b1c25'], sun: '#8fe0ff', far: '#1b4050', mid: '#0e2530', ground: ['#1f4b5b', '#081820'] } },
  { name: 'Dead Mall', icon: '🏬',
    enemies: [
      { name: 'Mannequin', icon: '🧍' },
      { name: 'Escalator Wurm', icon: '🪱' },
      { name: 'Mall-Cop Bot', icon: '👮', resist: 'electric' },
    ],
    elite: { name: 'Mall-Cop Sergeant', art: 'Mall-Cop Bot' },
    boss: { name: 'Santa-Tron 9000', icon: '🎅', weak: 'thermal', resist: 'signal', armor: true },
    loot: { slots: { utility: 25, sensor: 25, arm: 20, chassis: 15, core: 15 }, arms: { thermal: 35, kinetic: 35, signal: 30 } },
    bossLoot: { slots: { arm: 40, utility: 20, sensor: 20, chassis: 10, core: 10 }, arms: { signal: 60, thermal: 25, kinetic: 15 } },
    roller: { kind: 'cart', name: 'Runaway Cart' },
    art: { kind: 'mall', sky: ['#6b3479', '#1a0f25'], sun: '#ff8fe0', far: '#43244f', mid: '#26142f', ground: ['#3e2b45', '#160e1a'] } },
  { name: 'Server Farm', icon: '🖥️',
    enemies: [
      { name: 'Daemon', icon: '👾', resist: 'kinetic' },
      { name: 'Cable Spider', icon: '🕷️' },
      { name: 'Fan Swarm', icon: '🌀' },
    ],
    elite: { name: 'Fork Bomb', art: 'Daemon' },
    boss: { name: 'Root Process', icon: '🧠', weak: 'signal', resist: 'electric', armor: true, repair: true },
    loot: { slots: { sensor: 25, core: 25, arm: 20, utility: 15, chassis: 15 }, arms: { signal: 40, electric: 40, thermal: 20 } },
    bossLoot: { slots: { arm: 40, sensor: 20, core: 20, chassis: 10, utility: 10 }, arms: { signal: 50, corrosive: 25, electric: 25 } },
    roller: { kind: 'reel', name: 'Data Tape Reel' },
    art: { kind: 'server', sky: ['#12432f', '#05120c'], sun: '#6bffa8', far: '#133626', mid: '#0a1f16', ground: ['#1b3628', '#07120c'] } },
  { name: 'Reactor Zone', icon: '☢️',
    enemies: [
      { name: 'Glow Slime', icon: '🟢', resist: 'corrosive' },
      { name: 'Hazmat Husk', icon: '🧟' },
      { name: 'Geiger Hound', icon: '🐕' },
    ],
    elite: { name: 'Geiger Alpha', art: 'Geiger Hound' },
    boss: { name: 'The Meltdown', icon: '💥', weak: 'signal', resist: 'thermal', armor: true },
    loot: { slots: { chassis: 30, core: 25, arm: 20, sensor: 15, utility: 10 }, arms: { corrosive: 40, thermal: 30, kinetic: 30 } },
    bossLoot: { slots: { arm: 30, chassis: 25, core: 25, sensor: 10, utility: 10 }, arms: { signal: 20, thermal: 20, corrosive: 20, electric: 20, kinetic: 20 } },
    roller: { kind: 'drum', name: 'Waste Drum' },
    art: { kind: 'reactor', sky: ['#77731f', '#1c1b08'], sun: '#e4ff5c', far: '#45441a', mid: '#29280d', ground: ['#4c4721', '#191709'] } },

  // ---- Chapter 2: The Signal (plan C2.0). Boss weaknesses run 📶 → 🔥 → 🧪 → ⚙️ → ⚡. ----
  { name: 'Highway Graveyard', icon: '🛣️',
    enemies: [
      { name: 'Crash Dummy', icon: '🪆' },
      { name: 'Tollbooth Turret', icon: '🎫', resist: 'thermal' },
      { name: 'Tire Hydra', icon: '🛞', resist: 'kinetic' },
    ],
    elite: { name: 'Toll Collector', art: 'Tollbooth Turret' },
    boss: { name: 'Jackknife', icon: '🚛', weak: 'signal', resist: 'kinetic' },
    loot: { slots: { arm: 25, chassis: 25, utility: 20, core: 15, sensor: 15 }, arms: { thermal: 35, corrosive: 35, signal: 30 } },
    bossLoot: { slots: { arm: 40, chassis: 20, core: 20, sensor: 10, utility: 10 }, arms: { thermal: 60, signal: 20, corrosive: 20 } },
    roller: { kind: 'hubcap', name: 'Runaway Hubcap' },
    art: { kind: 'highway', sky: ['#d08a4c', '#3d2a22'], sun: '#ffe2a8', far: '#6b4a3a', mid: '#3a2a24', ground: ['#4d4744', '#1c1a19'] } },
  { name: 'Frozen Data Vault', icon: '🧊',
    enemies: [
      { name: 'Frost Mite', icon: '🪲' },
      { name: 'Tape Golem', icon: '📼', resist: 'kinetic' },
      { name: 'Cryo Wisp', icon: '❄️', resist: 'signal' },
    ],
    elite: { name: 'Glacier Golem', art: 'Tape Golem' },
    boss: { name: 'The Archivist', icon: '🗄️', weak: 'thermal', resist: 'electric', armor: true },
    loot: { slots: { sensor: 25, core: 25, arm: 20, chassis: 15, utility: 15 }, arms: { kinetic: 35, corrosive: 35, electric: 30 } },
    bossLoot: { slots: { arm: 40, sensor: 20, core: 20, chassis: 10, utility: 10 }, arms: { corrosive: 60, thermal: 20, kinetic: 20 } },
    roller: { kind: 'snowball', name: 'Data Snowball' },
    art: { kind: 'vault', sky: ['#8fc4e0', '#16263a'], sun: '#e8f8ff', far: '#4a6a84', mid: '#22384c', ground: ['#b9d0e0', '#3e566c'] } },
  { name: 'Overgrown Citadel', icon: '🏰',
    enemies: [
      { name: 'Vine Strangler', icon: '🌿' },
      { name: 'Pollen Drone', icon: '🐝', hz: true },
      { name: 'Shroom Sentry', icon: '🍄', resist: 'corrosive' },
    ],
    elite: { name: 'Thorn Champion', art: 'Vine Strangler' },
    boss: { name: 'Mother Thorn', icon: '🥀', weak: 'corrosive', resist: 'thermal', repair: true },
    loot: { slots: { chassis: 25, utility: 25, arm: 20, core: 15, sensor: 15 }, arms: { thermal: 35, electric: 35, kinetic: 30 } },
    bossLoot: { slots: { arm: 40, chassis: 20, utility: 20, core: 10, sensor: 10 }, arms: { kinetic: 60, corrosive: 20, electric: 20 } },
    roller: { kind: 'seedpod', name: 'Rolling Seed Pod' },
    art: { kind: 'citadel', sky: ['#7aae6a', '#13261a'], sun: '#f4ffb0', far: '#3e5e3a', mid: '#223a22', ground: ['#3f5a2c', '#141f0e'] } },
  { name: 'Storm Array', icon: '⛈️',
    enemies: [
      { name: 'Arc Jelly', icon: '🪼', resist: 'electric' },
      { name: 'Relay Totem', icon: '🗼', hz: true },
      { name: 'Static Kite', icon: '🪁' },
    ],
    elite: { name: 'Thunderhead', art: 'Arc Jelly' },
    boss: { name: 'The Broadcaster', icon: '📡', weak: 'kinetic', resist: 'electric', armor: true },
    loot: { slots: { core: 25, arm: 25, sensor: 20, chassis: 15, utility: 15 }, arms: { corrosive: 35, signal: 35, thermal: 30 } },
    bossLoot: { slots: { arm: 40, core: 25, sensor: 15, chassis: 10, utility: 10 }, arms: { electric: 60, kinetic: 20, signal: 20 } },
    roller: { kind: 'dish', name: 'Loose Dish' },
    art: { kind: 'storm', sky: ['#3c3f6e', '#0d0e1e'], sun: '#c8d0ff', far: '#262a4a', mid: '#15172c', ground: ['#2c2e44', '#0e0f18'] } },
  { name: 'Orbital Elevator', icon: '🛗',
    enemies: [
      { name: 'Cable Crawler', icon: '🐛', resist: 'kinetic' },
      { name: 'Vacuum Moth', icon: '🦋' },
      { name: 'Docking Drone', icon: '🛸', resist: 'thermal' },
    ],
    elite: { name: 'Airlock Warden', art: 'Docking Drone' },
    boss: { name: 'Skyhook Sentinel', icon: '🛰️', weak: 'electric', resist: 'signal', armor: true },
    loot: { slots: { chassis: 25, core: 25, arm: 20, sensor: 15, utility: 15 }, arms: { thermal: 35, corrosive: 35, kinetic: 30 } },
    bossLoot: { slots: { arm: 30, chassis: 25, core: 25, sensor: 10, utility: 10 }, arms: { signal: 20, thermal: 20, corrosive: 20, electric: 20, kinetic: 20 } },
    roller: { kind: 'canister', name: 'Oxygen Canister' },
    art: { kind: 'elevator', sky: ['#1d2456', '#02030a'], sun: '#ffffff', far: '#232a52', mid: '#12162e', ground: ['#3a3f52', '#14161e'] } },
];
// Chapters (plan "Chapters"): each one is a run of zones with its own finale boss.
export const CHAPTERS = [
  { name: 'Chapter 1', title: 'The Dead City', zones: [0, 4] },
  { name: 'Chapter 2', title: 'The Signal', zones: [5, 9] },
];
export const ZONES = ALL_ZONES.slice(0, CHAPTERS[CHAPTERS.length - 1].zones[1] + 1);
export const MAX_LVL = ZONES.length * 10;
export const chapterOf = z => CHAPTERS.findIndex(c => z >= c.zones[0] && z <= c.zones[1]);
// True if this zone's boss ends a chapter (its finale).
export const isFinale = z => CHAPTERS.some(c => c.zones[1] === z);
export const CH1_ZONES = CHAPTERS[0].zones[1] + 1;

export const zoneOf = lvl => Math.floor((lvl - 1) / 10);
export const stageOf = lvl => ((lvl - 1) % 10) + 1;

// ---- Mid-zone elites ----
// Stage 5 of every zone is an elite: a tougher version of a zone enemy (drawn with that enemy's art,
// `art`) that shares the zone boss's weakness, so beating it hints at the arm the boss needs. No
// resistance and no timer — a speed bump, not a gate. The first defeat of each elite drops a
// guaranteed part of at least ELITE_MIN_RARITY, ELITE_ILVL item levels up; later kills use the normal table.
export const ELITE_STAGE = 5;
export const ELITE_HP = 3;
export const ELITE_ATK = 1.3;
export const ELITE_REWARD = 3;           // scrap and XP multiplier
export const ELITE_MIN_RARITY = 2;       // Refurbished
export const ELITE_ILVL = 2;
export const isElite = lvl => stageOf(lvl) === ELITE_STAGE;
// The weakness every normal enemy on a stage shares, by stage 1–9 (the same in every zone). Stage 5 is
// the elite (the boss's weakness) and stage 10 the boss, so their entries are null.
export const STAGE_WEAK = [null, 'kinetic', 'thermal', 'electric', 'corrosive', null, 'signal', 'kinetic', 'thermal', 'electric', null];
export const stageWeak = lvl => STAGE_WEAK[stageOf(lvl)];
// Normal stages (1–9, not the elite) whose enemies are weak to `dmg`.
export const stagesWeakTo = dmg => STAGE_WEAK.flatMap((w, st) => w === dmg ? [st] : []);
export function eliteOf(z) {
  const e = ZONES[z].elite, b = ZONES[z].boss;
  const base = ZONES[z].enemies.find(x => x.name === e.art);
  return { name: e.name, icon: base.icon, art: e.art, weak: b.weak, elite: true };
}

// ---- Balance formulas ----
// Tuning knobs (plan 6.6). The balance sim's --bal '{"xpGrowth":1.25}' overrides them for a sweep.
//   xpGrowth       XP needed per drone level (×)        enemyHpGrowth  enemy HP per stage (×)
//   upgradeGrowth  upgrade cost per +1 (×)               sigChance      signature drop chance (× SIG_CHANCE)
//   masteryIlvl    boss drop item levels per mastery tier  masteryKills  boss kills per tier (× MASTERY, tier 1 stays 1)
//   bossHp         boss HP (× BOSS_HP in sim.js; not the first boss)
//   pace           pause between fights (× TRAVEL_TIME, BOSS_RESPAWN)
//   forgeBase, forgeExp  re-forge cost: base × (levels gained) ^ exp
//   upStep         stats per upgrade level (+)          graft          graft perk strength (×)
//   retuneBase     retune base cost                     sigMult        signature part stats (× SIG_STAT_MULT)
//   scrapGain      scrap per kill (×; income only, prices stay)
//   masteryRar     boss rarity boost per mastery tier
//   bossIlvl       boss drops above their stage
//   buildKills     building cost in kills of the n-th boss   fuseIlvl  Recycler item levels per level   bossAlign  boss arm bias (1 as listed, 0 even)
// Gates (plan 6.6: you only get through by using every system):
//   dropLag   drops trail their stage, so re-forge is the way past it   forgeLag  re-forge reach below the furthest stage (Workshop levels make it up)
//   dropTopR, highDrop  drops above rarity dropTopR are this much rarer (×); fusing is the way up
//   fuseTop   highest rarity fusing makes with no Recycler (+1 per Recycler level)   line  extra stat lines vs the main line (×)
//   rarity    how fast drop rarity improves through the zones and on bosses
//   weakDrops arms of the type the boss ahead is weak to drop × this often   retuneWeak  1: retune always offers the frontier boss's weakness
//   weakMult  weakness damage (×)   armor  armoured bosses take × this from any type but their weakness
//   repair    Root Process repairs this share of its max HP per second; each rust stack cuts it by 1/RUST_STACKS
export const BAL = { xpGrowth: 1.2, enemyHpGrowth: 1.19, upgradeGrowth: 1.45, sigChance: 1, masteryIlvl: 0, masteryKills: 10, bossHp: 1.5, pace: 1, forgeBase: 12, forgeExp: 0.5, upStep: 0.1, graft: 2, retuneBase: 10, sigMult: 1, scrapGain: 1, masteryRar: 0.35, dropLag: 10, bossIlvl: 2, buildKills: 10, fuseIlvl: 1, bossAlign: 0.4, fuseBase: 0, weakDrops: 0.05, rarity: 0.5, weakMult: 1.5, retuneWeak: 1, dropTopR: 2, highDrop: 0.01, fuseTop: 2, line: 1, armor: 0.05, repair: 2, forgeLag: 0 };
// Boss gates (plan 6.6): how to get past an armoured or self-repairing boss, shown at the wall and in the wiki.
export const BOSS_GATE = {
  armor: 'retune an arm to its weakness at the 🛠️ Workshop',
  repair: 'graft 🌿 Rust Moss onto a part: rust stops the repairs',
  hazard: p => `install ${p.icon} ${p.name} in 💾 Firmware to break through`,
};
// Drone base stats per level. Kept well below enemy growth so gates need better parts, not levels.
export const droneHp = L => 50 * Math.pow(1.05, L - 1);
export const droneAtk = L => 6 * Math.pow(1.05, L - 1);
// Firmware tiers (Chapter 2 after Firmware opens): the zones past The Archivist's have enemies FW_TIERS×
// tougher (HP and Attack) on top of the normal growth, about ×FW_TIER per zone (the first one softer: Firmware
// has only just opened). That's what Firmware's stat tracks are for (a maxed ring's Attack or Max HP track
// is about ×FW_TIER), so parts and re-forge alone can't carry those zones however long you farm.
// (`BAL.fwTiers` overrides the list in a sim sweep.)
export const FW_TIER = 4;
export const FW_TIERS = [2.5, 10, 40];   // Overgrown Citadel, Storm Array, Orbital Elevator
export const zoneTier = l => {
  const i = zoneOf(l) - FW_ZONE - 1, t = BAL.fwTiers || FW_TIERS;
  return i < 0 ? 1 : t[Math.min(i, t.length - 1)];
};
export const enemyHp = l => 18 * Math.pow(BAL.enemyHpGrowth, l - 1) * zoneTier(l);
export const enemyAtk = l => 3.5 * Math.pow(1.16, l - 1) * zoneTier(l);
const rewardMult = (lvl, boss, bossMult) => boss ? bossMult : isElite(lvl) ? ELITE_REWARD : 1;
export const killXp = (lvl, boss) => 3 * Math.pow(1.14, lvl - 1) * rewardMult(lvl, boss, 5);
export const killScrap = (lvl, boss) => 2 * Math.pow(1.13, lvl - 1) * rewardMult(lvl, boss, 8);
export const xpNeeded = level => 15 * Math.pow(BAL.xpGrowth, level - 1);
export const salvageValue = it => 3 * Math.pow(1.13, it.lvl - 1) * Math.pow(it.r + 1, 1.5) * (1 + it.up * 0.5);
export const upgradeCost = it => 8 * Math.pow(1.13, it.lvl - 1) * (it.r + 1) * Math.pow(BAL.upgradeGrowth, it.up);

// ---- Outpost: Workshop (plan 4.1) ----
// Scrap buys better choices about parts, never raw stats. Opens with the first boss kill.
export const outpostOpen = s => (s.mastery[0] || 0) > 0;
// Retune: reroll an arm's damage type. Pays up front, then offers retuneOffers(workshop level) random
// types (never the current one); the player picks one or keeps the current type. Each retune of the
// same part costs more. `wl` (Workshop level, plan 4.3) discounts both Workshop tools.
export const RETUNE_GROWTH = 1.5;
export const retuneCost = (it, wl = 0) => BAL.retuneBase * Math.pow(1.13, it.lvl - 1) * (it.r + 1) * Math.pow(RETUNE_GROWTH, it.rt || 0) * toolDiscount(wl);
// Re-forge (plan 6.6): raise a part's item level up to the furthest stage reached plus the Workshop's
// level (FORGE_PER_WL per level). It lags a boss's drop level (BAL.bossIlvl above its stage) until the Workshop
// is built up, so farming boss drops still pays and the Workshop is a building you need.
export const FORGE_PER_WL = 2;
export const reforgeCap = s => Math.max(1, s.maxLvl - BAL.forgeLag + FORGE_PER_WL * ((s.outpost && s.outpost.workshop) || 0));
// Above FORGE_DONOR_LVL a re-forge also melts down a donor: a cargo part of the same slot, Military or
// better (or at least the re-forged part's own rarity, if that's lower). Duplicate signature parts and
// fused parts are the natural donors, so farming and the Recycler feed the Workshop.
export const FORGE_DONOR_LVL = 20;
export const FORGE_DONOR_R = 3;
export const needsDonor = cap => cap > FORGE_DONOR_LVL;
export const donorOk = (it, d) => d !== it && d.id !== it.id && d.slot === it.slot && d.r >= Math.min(it.r, FORGE_DONOR_R);
export const reforgeCost = (it, cap, wl = 0) => BAL.forgeBase * Math.pow(1.13, cap - 1) * (it.r + 1) * Math.pow(Math.max(0, cap - it.lvl), BAL.forgeExp) * toolDiscount(wl);

// ---- Outpost buildings (plan 4.3): the scrap sink ----
// Levels make the tools better, never the drone. An upgrade is instant (no build timer since the Chapter 2
// balance pass). The level cap is the number of bosses beaten, so saved-up scrap can't run ahead of
// progress. buildCost(n) is the scrap for level n.
export const BUILD_MAX = 5;
export const buildCost = n => BAL.buildKills * killScrap(n * 10, true);   // ~BAL.buildKills kills of the n-th boss
export const buildCap = s => Math.min(BUILD_MAX, ZONES.filter((_, z) => (s.mastery[z] || 0) > 0).length);
export const toolDiscount = wl => 1 - 0.1 * wl;                 // Workshop: −10% retune / re-forge cost per level
export const RETUNE_3_LEVEL = 4;                                // Workshop: from this level, retune offers 3 types
export const retuneOffers = wl => (wl >= RETUNE_3_LEVEL ? 3 : 2);
// Recycler (plan 6.6): the highest rarity a fusion can make: BAL.fuseTop, +1 per Recycler level.
export const fuseTop = rl => Math.min(FUSE_MAX_R + 1, BAL.fuseTop + rl);
export const fuseIlvlBonus = rl => BAL.fuseBase + BAL.fuseIlvl * rl;   // fused parts +item levels: a base, +BAL.fuseIlvl per Recycler level (≤ reforgeCap)
export const fuseKeepChance = rl => 0.04 * rl;                  // Recycler: chance one input survives a fusion
export const BUILDINGS = {
  workshop: { name: 'Workshop', icon: '🛠️', perks: l => [
    `Re-forge reaches <b>+${FORGE_PER_WL * l}</b> item level${FORGE_PER_WL * l === 1 ? '' : 's'} past your furthest stage`,
    `Retune & re-forge cost <b>−${Math.round((1 - toolDiscount(l)) * 100)}%</b>`,
    l >= RETUNE_3_LEVEL ? 'Retune offers <b>3</b> types' : `Retune offers 2 types <span class="muted">(3 at level ${RETUNE_3_LEVEL})</span>`,
  ] },
  recycler: { name: 'Recycler', icon: '♻️', perks: l => [
    `Fuses up to <b style="color:${RARITIES[fuseTop(l)].color}">${RARITIES[fuseTop(l)].name}</b>${fuseTop(l + 1) > fuseTop(l) ? ` <span class="muted">(${RARITIES[fuseTop(l + 1)].name} at level ${l + 1})</span>` : ''}`,
    `Fused parts <b>+${fuseIlvlBonus(l)}</b> item level <span class="muted">(never past your best)</span>`,
    `<b>${Math.round(fuseKeepChance(l) * 100)}%</b> chance to keep one input`,
  ] },
  depot: { name: 'Cargo Depot', icon: '📦', perks: l => [
    `Cargo holds <b>${cargoMax({ outpost: { depot: l } })}</b> parts <span class="muted">(+${DEPOT_SLOTS} per level, ${CARGO_MAX} max)</span>`,
  ] },
  hydro: { name: 'Hydroponics', icon: '🌱', perks: l => {
    const g = troughGrid(l), nx = TROUGH_LEVELS.find(k => k > l), ng = nx && troughGrid(nx);
    return [
      `<b>${g.rows}×${g.cols}</b> troughs${ng ? ` <span class="muted">(${ng.rows}×${ng.cols} at level ${nx})</span>` : ''}`,
      `Grow-lights: plants grow <b>+${Math.round((growSpeed(l) - 1) * 100)}%</b> faster`,
      `Cross odds <b>${Math.round(mutChance(l) * 100)}%</b> per neighbour`,
    ];
  } },
};

// ---- Hydroponics (plan 5): keep the last plants alive ----
// Opens with the Tunnel Leviathan's first kill, which always drops a Sewer Lotus seed. Seeds grow in
// real time (offline too, uncapped) in a 2×2 greenhouse; a harvest gives the species' sap (grafted onto
// parts in 5.2) and the seed back, maybe a spare. Nothing dies: a ripe plant waits until it's harvested
// (plan 6.6). `grow` is seconds; `perk` names its graft.
export const HYDRO_ZONE = 1;
export const hydroOpen = s => (s.mastery[HYDRO_ZONE] || 0) > 0;
export const TROUGHS = 4;
// Hydroponics building levels (plan 5.4): more troughs (2×2 → 2×3 → 3×3), faster grow-lights, better
// cross odds; built like the other buildings (scrap + time, capped by bosses beaten). Troughs are
// numbered row by row, back to front. A new column goes on the right and a new row at the front, so
// planted troughs keep their place.
export const TROUGH_LEVELS = [2, 4];   // the levels that add troughs
export const gridOfCount = n => (n >= 9 ? { rows: 3, cols: 3 } : n >= 6 ? { rows: 2, cols: 3 } : { rows: 2, cols: 2 });
export const troughCount = l => (l >= 4 ? 9 : l >= 2 ? 6 : 4);
export const troughGrid = l => gridOfCount(troughCount(l));
export const growSpeed = l => 1 + 0.1 * l;   // grow-lights: +10% growth speed per level
// The troughs laid out again on a grid of n troughs: each plant keeps its row and column.
export function regridTroughs(troughs, n) {
  const from = gridOfCount(troughs.length), to = gridOfCount(n), out = Array(n).fill(null);
  troughs.forEach((t, i) => {
    const r = Math.floor(i / from.cols), c = i % from.cols;
    if (t && r < to.rows && c < to.cols) out[r * to.cols + c] = t;
  });
  return out;
}
// Neighbour pairs in a greenhouse of n troughs: side by side and front to back.
export function troughNB(n) {
  const { rows, cols } = gridOfCount(n), nb = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (c + 1 < cols) nb.push([i, i + 1]);
    if (r + 1 < rows) nb.push([i, i + cols]);
  }
  return nb;
}
export const SEED_SPARE = 0.25;
export const SAP_MIN = 3, SAP_MAX = 5;
export const SEEDS = {
  moss:  { name: 'Rust Moss',   icon: '🌿', zone: 0, grow: 10 * 60, color: '#e0904a', perk: 'Rust: every hit softens the target' },
  lotus: { name: 'Sewer Lotus', icon: '🪷', zone: 1, grow: 12 * 60, color: '#ff9cc8', perk: 'Heal on every kill' },
  fern:  { name: 'Mall Fern',   icon: '🌱', zone: 2, grow: 13 * 60, color: '#5fe07a', perk: 'More loot find' },
  ivy:   { name: 'Server Ivy',  icon: '🍃', zone: 3, grow: 14 * 60, color: '#5ee7ff', perk: 'Attack-speed burst after a crit' },
  bloom: { name: 'Glow Bloom',  icon: '🌸', zone: 4, grow: 15 * 60, color: '#d8ff5e', perk: 'Stronger crits' },
};
// Vault G (plan 5.4): beating The Meltdown opens the seed vault under the reactor — one seed of each
// Precursor plant. They're the late payoff: stronger perks, slower growth, and they only cross with each
// other. They come after the last gate, so they can't break one.
export const VAULT_ZONE = 4;
export const vaultOpen = s => (s.mastery[VAULT_ZONE] || 0) > 0;
Object.assign(SEEDS, {
  ironbark: { name: 'Ironbark',   icon: '🌳', vault: true, grow: 60 * 60, color: '#d6a35c', perk: 'Take less damage' },
  sunvine:  { name: 'Sunvine',    icon: '🌻', vault: true, grow: 75 * 60, color: '#ffcf3a', perk: 'Hit bosses harder' },
  rose:     { name: 'Vault Rose', icon: '🌹', vault: true, grow: 90 * 60, color: '#ff5a6e', perk: 'More Max HP' },
});
export const PLANTS = Object.keys(SEEDS);                          // every species that isn't a hybrid
export const BASE_SEEDS = PLANTS.filter(k => !SEEDS[k].vault);     // the five zone species, in zone order
export const VAULT_SEEDS = PLANTS.filter(k => SEEDS[k].vault);     // the Precursor plants
export const seedOfZone = z => BASE_SEEDS.find(k => SEEDS[k].zone === z);

// ---- Mutations (plan 5.3): harvesting a plant may cross it with a neighbour of another species ----
// Troughs neighbour side by side and front to back (troughNB). On harvest, each planted neighbour of a
// different species rolls crossOdds; the first hit gives one hybrid seed. Hybrids are species of
// their own (key 'a+b' in PLANTS order): they grow HYBRID_GROW × both parents' time, can't cross again, and
// their graft carries both parents' perks at HYBRID_GRAFT strength — two perks in one socket.
export const MUT_CHANCE = 0.12;
export const mutChance = l => MUT_CHANCE + 0.02 * l;   // Hydroponics: +2% cross odds per level
export const HYBRID_GROW = 2.5;
export const HYBRID_GRAFT = 0.6;
export const HYBRID_COLOR = '#c8a2ff';
export const hybridOf = (a, b) => [a, b].sort((x, y) => PLANTS.indexOf(x) - PLANTS.indexOf(y)).join('+');
export const isHybrid = k => !!(SEEDS[k] && SEEDS[k].parents);
// A Vault G plant, or a hybrid of two.
export const isVault = k => !!(SEEDS[k] && (SEEDS[k].vault || (SEEDS[k].parents && SEEDS[SEEDS[k].parents[0]].vault)));
// Zone plants cross with zone plants, Vault G plants with Vault G plants; hybrids never cross again.
export const canCross = (a, b) => a !== b && !isHybrid(a) && !isHybrid(b) && !!SEEDS[a].vault === !!SEEDS[b].vault;
for (const [a, b, name, hint] of [
  ['moss', 'lotus', 'Rust Lotus', 'something that rusts × something from the water'],
  ['moss', 'fern', 'Patina Fern', 'something that rusts × something from the shops'],
  ['moss', 'ivy', 'Copper Ivy', 'something that rusts × something in the wires'],
  ['moss', 'bloom', 'Ember Moss', 'something that rusts × something that glows'],
  ['lotus', 'fern', 'Fountain Fern', 'something from the water × something from the shops'],
  ['lotus', 'ivy', 'Coolant Ivy', 'something from the water × something in the wires'],
  ['lotus', 'bloom', 'Meltwater Lily', 'something from the water × something that glows'],
  ['fern', 'ivy', 'Wi-Fern', 'something from the shops × something in the wires'],
  ['fern', 'bloom', 'Neon Frond', 'something from the shops × something that glows'],
  ['ivy', 'bloom', 'Core Creeper', 'something in the wires × something that glows'],
  ['ironbark', 'sunvine', 'Gilded Bark', 'two Vault G plants: the hard one × the bright one'],
  ['ironbark', 'rose', 'Thornheart', 'two Vault G plants: the hard one × the red one'],
  ['sunvine', 'rose', 'Dawn Rose', 'two Vault G plants: the bright one × the red one'],
]) {
  SEEDS[hybridOf(a, b)] = { name, icon: '🧬', parents: [a, b], hint: `Cross ${hint}`, color: HYBRID_COLOR,
    grow: (SEEDS[a].grow + SEEDS[b].grow) * HYBRID_GROW, perk: `${SEEDS[a].perk} + ${SEEDS[b].perk[0].toLowerCase()}${SEEDS[b].perk.slice(1)}` };
}
// Seed book: every species found adds a little Scrap Gain (capped by the book's size).
export const BOOK_SCRAP = 0.3;
export const bookScrap = s => (s.hydro ? s.hydro.found.length : 0) * BOOK_SCRAP;
// Seeds drop from their own zone's foes once the greenhouse is open (plan 5.2): rarely from ordinary
// enemies, more often from the elite and the boss. Offline farming finds them at the same odds. The
// first elite kill of each zone with the greenhouse open always drops that zone's seed (plan 6.6).
export const SEED_DROP = { normal: 0.0005, elite: 0.02, boss: 0.01 };   // ~2 an hour of active play, ~6 an hour farming a boss
export const seedChance = e => (e.boss ? SEED_DROP.boss : e.elite ? SEED_DROP.elite : SEED_DROP.normal);
// Nutrient packs (plan 5.4): a scrap sink that buys time and odds, never power. One of each per planting.
// Priced in kills at your furthest stage, so they cost about the same share of income all run long.
export const GROW_PACK = 0.4;      // the plant grows 40% of its grow time at once (never past ripe)
export const POLLEN_PACK = 0.15;   // +15% cross odds on this plant's harvest
export const PACKS = {
  grow:   { name: 'Grow pack',   icon: '🧪', kills: 20, text: `+${GROW_PACK * 100}% growth right now` },
  pollen: { name: 'Pollen pack', icon: '🌼', kills: 30, text: `+${POLLEN_PACK * 100}% cross odds when it's harvested` },
};
export const packCost = (k, s) => PACKS[k].kills * killScrap(s.maxLvl);

// ---- Expeditions (plan C2.1): the Crawler and Signal contacts ----
// The Comms Tower comes back online with the Chapter 1 finale and opens the Expedition Bay.
// The Crawler is a tracked salvage hauler (not a fighter, no gear): send it on timed runs
// to a cleared zone for that zone's material. Signal contacts trade spare things for materials. Materials
// pay for the Crawler's modules and Firmware patches (C2.2). Bosses and elites of a cleared zone
// rarely drop their zone's material too.
export const EXPED_ZONE = CHAPTERS[0].zones[1];   // The Meltdown
export const expedOpen = s => (s.mastery[EXPED_ZONE] || 0) > 0;
// One material per zone, in zone order.
export const MATERIALS = [
  { id: 'copper', name: 'Copper', icon: '🪙' },
  { id: 'coolant', name: 'Coolant', icon: '🧴' },
  { id: 'rareEarth', name: 'Rare Earth', icon: '🧲' },
  { id: 'shards', name: 'Data Shards', icon: '💾' },
  { id: 'cells', name: 'Fuel Cells', icon: '🔋' },
  { id: 'rubber', name: 'Tread Rubber', icon: '🛞' },
  { id: 'cryo', name: 'Cryo Gel', icon: '❄️' },
  { id: 'resin', name: 'Spore Resin', icon: '🍄' },
  { id: 'caps', name: 'Capacitors', icon: '🔌' },
  { id: 'cable', name: 'Carbon Cable', icon: '🪢' },
].slice(0, ZONES.length);
export const MAT = Object.fromEntries(MATERIALS.map((m, z) => [m.id, { ...m, zone: z }]));
// Run lengths: short for active play, long for time away. `t` is the real time (Treads shorten it); `h` is
// the hours of haul it brings back (HAUL_RATE and the tool rates count per haul hour). Since the Chapter 2
// balance pass a run takes half its haul hours, so materials come in twice as fast.
export const RUN_LENGTHS = [
  { id: 'short', name: 'Short', t: 10 * 60, h: 1 / 3 },
  { id: 'mid', name: 'Medium', t: 3600, h: 2 },
  { id: 'long', name: 'Long', t: 4 * 3600, h: 8 },
];
export const runLength = id => RUN_LENGTHS.find(r => r.id === id);
export const HAUL_RATE = 60;                        // material per haul hour (RUN_LENGTHS h), before modules and tools
export const routePlating = z => Math.floor(z / 2); // Plating a route needs; each level short halves the haul
export const PLATING_SPARE = 0.1;                   // +10% haul per Plating level above what the route needs
export const routeFactor = (z, plating) => {
  const d = routePlating(z) - plating;
  return d > 0 ? Math.pow(0.5, d) : 1 + PLATING_SPARE * -d;
};
export const MODULE_MAX = 5;
export const treadsTime = l => 1 - 0.08 * l;        // run time ×
export const cargoMult = l => 1 + 0.2 * l;          // haul ×
export const scannerMult = l => 1 + 0.25 * l;       // tool extras ×
export const THIRD_SOCKET = 3;                      // Scanner level that adds a third tool socket
export const toolSockets = mods => (mods.scanner >= THIRD_SOCKET ? 3 : 2);
export const MODULES = {
  treads: { name: 'Treads', icon: '⛓️', role: 'Faster runs', perk: l => `Runs take <b>−${Math.round((1 - treadsTime(l)) * 100)}%</b> time` },
  plating: { name: 'Plating', icon: '🛡️', role: 'Armour for rough routes: a full haul from tougher zones', perk: l => `Handles routes up to <b>${ZONES[Math.min(ZONES.length - 1, 2 * l + 1)].icon} ${ZONES[Math.min(ZONES.length - 1, 2 * l + 1)].name}</b> at full haul` },
  scanner: { name: 'Scanner', icon: '📡', role: 'Tools find more, and a third tool slot', perk: l => `Tool extras <b>×${scannerMult(l).toFixed(2)}</b>${l >= THIRD_SOCKET ? ' · <b>3</b> tool sockets' : ` <span class="muted">(3 sockets at level ${THIRD_SOCKET})</span>`}` },
  cargo: { name: 'Cargo', icon: '📦', role: 'Bigger hauls', perk: l => `Haul <b>+${Math.round((cargoMult(l) - 1) * 100)}%</b>` },
};
// Level l of a module costs scrap and one material. Treads and Scanner take the even zones' materials,
// Plating and Cargo the odd ones', so each level needs a zone the Crawler can already reach.
export const moduleCost = (m, l) => {
  const z = Math.min(ZONES.length - 1, m === 'plating' || m === 'cargo' ? 2 * l - 1 : 2 * l - 2);
  return { scrap: 5 * killScrap((EXPED_ZONE + l) * 10, true), mat: MATERIALS[z].id, n: 15 * l };
};
// Tools: the choice on every run. Rates are per hour of run, times the Scanner.
export const DRILL_BONUS = 0.5;
export const CACHE_MIN_R = 4;        // Cutter caches are Prototype…
export const CACHE_PRECURSOR = 0.1;  // …or, this often, Precursor
export const TOOLS = {
  drill: { name: 'Drill', icon: '⚒️', text: `+${DRILL_BONUS * 100}% of the zone's material` },
  cutter: { name: 'Cutter', icon: '🪚', rate: 0.25, text: `Opens sealed caches: a Prototype+ part from the zone (${CACHE_PRECURSOR * 100}% Precursor)` },
  jars: { name: 'Sample Jars', icon: '🫙', rate: 0.4, text: "Collects the zone's seeds" },
  booster: { name: 'Signal Booster', icon: '📶', rate: 0.15, text: 'Picks up a new Signal contact, or a better rate on the next trade' },
};
// Signal contacts: send a trade, get materials back after a while. Each wants something different and
// pays more for its favourite materials. The Signal Booster finds the ones not at the start.
export const FAV_BONUS = 1.5, BOOST_BONUS = 1.25;
export const CONTACTS = {
  sorter: { name: 'Mail-Sorter Bot', icon: '📮', wants: 'scrap', fav: [3, 6], gives: 20, time: 3600,
    text: 'Still sorting mail for a city with nobody in it. Takes scrap for postage.' },
  forklift: { name: 'Forklift Caravan', icon: '🛻', wants: 'parts', n: 5, fav: [0, 1, 2], gives: 25, time: 3600,
    text: 'Three forklifts in a convoy, hoarding anything with a bolt in it. Takes your spare parts.' },
  weather: { name: 'Weather Station', icon: '🌦️', wants: 'sap', n: 6, fav: [6, 8], gives: 30, time: 2 * 3600,
    text: 'A station AI that misses growing things. Takes sap.' },
  lighthouse: { name: 'Lighthouse Beacon', icon: '🗼', wants: 'seeds', n: 2, fav: [5, 9], gives: 25, time: 3600,
    text: 'A beacon on the old harbour wall, planting a garden on its gallery. Takes seeds.' },
};
export const START_CONTACTS = ['sorter', 'forklift'];
export const tradeScrap = s => 2 * killScrap(Math.max(10, Math.floor((s.maxLvl - 1) / 10) * 10), true);   // 2 kills of the last boss beaten
// Bosses and elites of a cleared zone rarely drop its material.
export const MAT_DROP = { elite: 0.01, boss: 0.005 };
export const MAT_DROP_N = [2, 4];

// ---- Firmware (plan C2.2): Scrappy's own upgrade tree ----
// Permanent upgrades on the drone itself (not its parts), paid with scrap and expedition materials. Each
// node is a patch, each ring a version. The Archivist (zone 7) holds SD-7's old firmware: beating it
// installs v1.0, and each later Chapter 2 boss opens the next ring. A ring's hazard patch is paid with the
// material of the zone that opened it, and protects against the next zone's hazard (C2.3).
// Kinds: 'stat' tracks (levels; on Max HP / Attack / Regen each level multiplies by 1 + per% (compounding,
// so a maxed ring's track is about ×FW_TIER, the next zone's toughness tier), points on the percentage
// stats) · 'hazard' and 'qol' (one-off) · 'key' keystones (install once, then pick one of two
// options and swap for free). Nothing is refunded: stat tracks and one-offs are permanent.
export const FW_COMPOUND = ['atk', 'hp', 'regen'];
// A stat track's total bonus at level l, in %: compounding on FW_COMPOUND stats, additive on the rest.
export const trackPct = (P, l) => FW_COMPOUND.includes(P.stat) ? (Math.pow(1 + P.per / 100, l) - 1) * 100 : P.per * l;
export const FW_ZONE = 6;   // The Archivist
export const FW_RINGS = [
  { v: '1.0', zone: 6 },
  { v: '2.0', zone: 7 },
  { v: '3.0', zone: 8 },
  { v: '4.0', zone: 9 },
].filter(r => r.zone < ZONES.length);
export const fwOpen = s => FW_ZONE < ZONES.length && (s.mastery[FW_ZONE] || 0) > 0;
export const ringOpen = (s, i) => !!FW_RINGS[i] && (s.mastery[FW_RINGS[i].zone] || 0) > 0;
const track = (ring, name, icon, stat, per, max, mats, text) => ({ ring, kind: 'stat', name, icon, stat, per, max, mats, text });
export const FIRMWARE = {
  // v1.0 — The Archivist. Its tracks take Chapter 1 materials too, so the old Crawler routes stay worth running.
  atk1: track(0, 'Combat Routines', '⚔️', 'atk', 15, 10, ['shards', 'cryo'], 'Better targeting code: every hit lands harder.'),
  hp1: track(0, 'Chassis Integrity', '❤️', 'hp', 15, 10, ['cells', 'rubber'], 'Stress maps for every weld on the frame.'),
  scrap1: track(0, 'Salvage Heuristics', '🔩', 'scrap', 5, 5, ['copper', 'coolant'], 'Knows which bolts are worth keeping.'),
  key1: { ring: 0, kind: 'key', name: 'Combat Core', icon: '🔑', mats: ['cryo'], n: 10, text: 'A spare socket on the main board. Pick a module; swap it any time.',
    opts: [{ name: 'Overclocked Servos', icon: '⚙️', bonus: { spd: 20 } }, { name: 'Targeting Array', icon: '🎯', perks: { critDmg: 50 } }] },
  uplink: { ring: 0, kind: 'qol', name: 'Long-Range Uplink', icon: '📡', mats: ['rareEarth', 'cryo'], n: 10, offline: 4 * 3600,
    text: 'Scrappy keeps salvaging for longer while you are away.' },
  spores: { ring: 0, kind: 'hazard', name: 'Spore Seals', icon: '🍄', zone: 7, mats: ['cryo'], n: 15,
    text: 'Gaskets against the Overgrown Citadel\'s spores.' },
  // v2.0 — Mother Thorn.
  atk2: track(1, 'Combat Routines II', '⚔️', 'atk', 15, 10, ['resin', 'cryo'], 'Patch notes: hits harder.'),
  hp2: track(1, 'Chassis Integrity II', '❤️', 'hp', 15, 10, ['resin', 'rubber'], 'Thicker welds where the thorns got in.'),
  spd2: track(1, 'Servo Tuning', '⏱️', 'spd', 3, 10, ['resin', 'rubber'], 'Joints oiled, timings tightened.'),
  regen2: track(1, 'Self-Repair', '➕', 'regen', 10, 10, ['resin', 'coolant'], 'Nanite paste in every seam.'),
  crit2: track(1, 'Target Lock', '🎯', 'crit', 1, 10, ['resin', 'shards'], 'Finds the weak bolt and waits for it.'),
  key2: { ring: 1, kind: 'key', name: 'Frame Mode', icon: '🔑', mats: ['resin'], n: 10, text: 'How Scrappy carries its weight. Swap any time.',
    opts: [{ name: 'Glass Frame', icon: '🗡️', bonus: { atk: 25, hp: -20 } }, { name: 'Bulkhead', icon: '🛡️', bonus: { hp: 25, atk: -15 }, perks: { dmgTaken: 10 } }] },
  rack: { ring: 1, kind: 'qol', name: 'Spare Rack', icon: '🗃️', mats: ['copper', 'resin'], n: 10, loadouts: 1,
    text: 'Room in memory for a fourth gear set.' },
  ground: { ring: 1, kind: 'hazard', name: 'Grounding', icon: '⚡', zone: 8, mats: ['resin'], n: 15,
    text: 'Bleeds off the Storm Array\'s static before it fries a board.' },
  // v3.0 — The Broadcaster.
  atk3: track(2, 'Combat Routines III', '⚔️', 'atk', 15, 10, ['caps', 'cryo'], 'Patch notes: hits harder. Again.'),
  hp3: track(2, 'Chassis Integrity III', '❤️', 'hp', 15, 10, ['caps', 'resin'], 'Reinforced where the last fight bent it.'),
  find3: track(2, 'Deep Scan', '🔍', 'find', 5, 5, ['caps', 'rareEarth'], 'Spots the good parts under the junk.'),
  key3: { ring: 2, kind: 'key', name: 'Damage Profile', icon: '🔑', mats: ['caps'], n: 10, text: 'Tune the arm drivers. Swap any time.',
    opts: [{ name: 'Specialist', icon: '💥', perks: { weakDmg: 30 } }, { name: 'Generalist', icon: '🔧', perks: { resistUp: 50 } }] },
  seals: { ring: 2, kind: 'hazard', name: 'Pressure Seals', icon: '🫧', zone: 9, mats: ['caps'], n: 15,
    text: 'Keeps the air in (and the vacuum out) on the Orbital Elevator.' },
  // v4.0 — Skyhook Sentinel: a lead-in to Chapter 3.
  atk4: track(3, 'Combat Routines IV', '⚔️', 'atk', 15, 10, ['cable', 'caps'], 'Written by SD-1. Scrappy is not sure how it feels about that.'),
  hp4: track(3, 'Chassis Integrity IV', '❤️', 'hp', 15, 10, ['cable', 'resin'], 'Station-grade alloy maps.'),
  key4: { ring: 3, kind: 'key', name: 'Hunter Protocol', icon: '🔑', mats: ['cable'], n: 10, text: 'For the big ones. Swap any time.',
    opts: [{ name: 'Boss Hunter', icon: '👑', perks: { bossDmg: 25 } }, { name: 'Long Fuse', icon: '⏱️', perks: { bossTime: 8 } }] },
};
for (const k in FIRMWARE) FIRMWARE[k].id = k;
export const PATCHES = Object.keys(FIRMWARE).filter(k => FW_RINGS[FIRMWARE[k].ring] && FIRMWARE[k].mats.every(m => MAT[m]));
export const patchMax = id => FIRMWARE[id].max || 1;
// Level l of a patch costs scrap (a few kills of the ring's boss, rising per level: the big Chapter 2 sink
// now that the buildings are maxed) and a little material (stat tracks FW_MAT + ⌈l/2⌉ of each, so a
// maxed track is 40 of each: Firmware tiers ask for whole rings; one-offs a fixed amount).
export const FW_SCRAP = { stat: 1.5, key: 3, qol: 2, hazard: 3 };
export const FW_GROW = 1.2;
export const FW_MAT = 1;
export function patchCost(id, l) {
  const P = FIRMWARE[id], z = FW_RINGS[P.ring].zone;
  const n = P.kind === 'stat' ? FW_MAT + Math.ceil(l / 2) : P.n;
  return { scrap: FW_SCRAP[P.kind] * killScrap((z + 1) * 10, true) * Math.pow(FW_GROW, l - 1), mats: P.mats.map(mat => ({ mat, n })) };
}
// What a patch does at level l, in words.
export function patchEffect(id, l = 1) {
  const P = FIRMWARE[id];
  if (P.kind === 'stat') return `+${Math.round(trackPct(P, l))}% ${STAT_INFO[P.stat].icon} ${STAT_INFO[P.stat].name}`;
  if (P.kind === 'hazard') return `Protects against the hazard in ${ZONES[P.zone].icon} ${ZONES[P.zone].name}`;
  if (P.offline) return `Offline salvaging lasts <b>${(OFFLINE_CAP + P.offline) / 3600} h</b> instead of ${OFFLINE_CAP / 3600} h`;
  if (P.loadouts) return `<b>+${P.loadouts}</b> gear set`;
  return '';
}
export const keyOptText = o => [
  ...Object.entries(o.bonus || {}).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)}% ${STAT_INFO[k].icon} ${STAT_INFO[k].name}`),
  ...Object.entries(o.perks || {}).map(([k, v]) => PERKS[k].text(v)),
].join(' · ');
// Stat → bonus from the patches installed (like achBonus), and the keystones' perks. On FW_COMPOUND
// stats the tracks and keystone bonuses multiply (b is the total in %, so ×(1 + b/100)).
export function fwBonus(s) {
  const b = {}, perks = {}, fw = s.fw, m = {};
  if (!fw) return { b, perks };
  const add = (k, pct) => { if (FW_COMPOUND.includes(k)) m[k] = (m[k] || 1) * (1 + pct / 100); else b[k] = (b[k] || 0) + pct; };
  for (const id of PATCHES) {
    const P = FIRMWARE[id], l = fw.lv[id] || 0;
    if (!l) continue;
    if (P.kind === 'stat') add(P.stat, trackPct(P, l));
    if (P.kind === 'key') {
      const o = P.opts[fw.key[id] || 0];
      for (const k in o.bonus || {}) add(k, o.bonus[k]);
      for (const k in o.perks || {}) perks[k] = (perks[k] || 0) + o.perks[k];
    }
  }
  for (const k in m) b[k] = (m[k] - 1) * 100;
  return { b, perks };
}
export const offlineCap = s => OFFLINE_CAP + PATCHES.filter(id => FIRMWARE[id].offline && s.fw && s.fw.lv[id]).reduce((a, id) => a + FIRMWARE[id].offline, 0);
export const loadoutSlots = s => LOADOUT_BASE + PATCHES.filter(id => FIRMWARE[id].loadouts && s.fw && s.fw.lv[id]).reduce((a, id) => a + FIRMWARE[id].loadouts, 0);
export const hasPatch = (s, id) => !!(s.fw && s.fw.lv[id]);

// ---- Hazards (plan C2.3): zones 8–10 each have one small, visible mechanic ----
// Without the zone's hazard patch the drone is weaker there, and the zone's boss can't be hurt at all
// (a hard gate: no amount of gear gets past it); the patch removes the penalty (Grounding
// also turns it into a bonus). Only the patch protects. The hazard lives in sim.js tick() (and
// fightEstimate, for offline farming and the sim); its state is runtime only (rt.hz) and clears when a
// fight ends.
//   spores  a stack every SPORE_EVERY s of fighting, up to SPORE_MAX: each −SPORE_REGEN% Regen, and at full
//           stacks SPORE_DOT% of Max HP per second. Pollen Drone hits add one; Mother Thorn bursts.
//   static  the meter fills in STATIC_FILL s (Relay Totem: ×STATIC_TOTEM faster), then an arc stuns for
//           STATIC_STUN s and hits for STATIC_HIT% of Max HP. Grounded: no stun, no hit, and the arc
//           charges the next hit +STATIC_CHARGE% (an ⚡ hit). The Broadcaster overloads the meter.
//   vacuum  Attack Speed ×VACUUM_SPD. Skyhook Sentinel's airlock purge doubles the cut for a while.
//           Thermal does ×THIN_AIR on the Elevator, patched or not (fire needs oxygen): a zone rule.
// `move`: the boss's hazard move every `every` s.
export const HAZARDS = {
  spores: { zone: 7, patch: 'spores', name: 'Spores', icon: '🍄', color: '#b6e05a',
    text: 'Spores build up while you fight: less Regen, and a slow burn at full stacks.',
    move: { name: 'Spore Burst', every: 8, n: 3 } },
  static: { zone: 8, patch: 'ground', name: 'Static', icon: '⚡', color: '#ffe066',
    text: 'Static charge builds up, then an arc stuns Scrappy and hits it.',
    bonus: 'Grounded: each arc charges Scrappy\'s next hit instead',
    move: { name: 'Overload', every: 9, fill: 0.5 } },
  vacuum: { zone: 9, patch: 'seals', name: 'Vacuum', icon: '🫧', color: '#9fc4ff',
    text: 'No air to cool the servos: Attack Speed is cut.',
    move: { name: 'Airlock Purge', every: 10, time: 3 } },
};
for (const k in HAZARDS) HAZARDS[k].id = k;
export const SPORE_EVERY = 1.5, SPORE_MAX = 10, SPORE_REGEN = 10, SPORE_DOT = 4;
export const STATIC_FILL = 6, STATIC_TOTEM = 1.5, STATIC_STUN = 2, STATIC_HIT = 10, STATIC_CHARGE = 150;
export const VACUUM_SPD = 0.5, THIN_AIR = 0.7;
// The hazard of zone z (or null), and whether its patch is installed.
export const hazardOf = z => Object.values(HAZARDS).find(h => h.zone === z && h.zone < ZONES.length) || null;
export const hazardPatched = (s, h) => !!h && hasPatch(s, h.patch);
// The cross odds of this plant's harvest at Hydroponics level l.
export const crossOdds = (t, l) => mutChance(l) + (t && t.pollen ? POLLEN_PACK : 0);

// ---- Grafts (plan 5.2): sap puts a plant's perk into a part's one graft socket (it.graft) ----
// A choice about parts, not raw power: one socket per part, a new graft replaces the old one, and the
// same perk from two grafts doesn't stack (the stronger counts). Strength follows the part's item level
// against the best you can reach (reforgeCap), from GRAFT_MIN at level 1 to full at the cap, so an old
// part's graft is weak and re-forging it brings the graft back up. Signature parts have a socket too (6.6).
export const GRAFT_SAP = 5;
export const GRAFT_MIN = 0.5;
export const RUST_STACKS = 10;   // Rust Moss: stacks per target
export const HASTE_TIME = 3;     // Server Ivy: seconds of haste after a crit
export const GRAFT = {
  moss:  { perk: 'rust',      base: 1.5, text: v => `Hits rust the target: +${v}% damage per hit, up to ${RUST_STACKS} stacks` },
  lotus: { perk: 'healKill',  base: 5,   text: v => `Heal ${v}% of Max HP on every kill` },
  fern:  { perk: 'find',      base: 20,  text: v => `+${v}% Loot Find` },
  ivy:   { perk: 'critHaste', base: 30,  text: v => `After a crit, +${v}% attack speed for ${HASTE_TIME}s` },
  bloom: { perk: 'critDmg',   base: 40,  text: v => `Crits deal +${v}% damage` },
  // Vault G (plan 5.4): stronger perks the zone plants don't give. They arrive after the last gate.
  ironbark: { perk: 'dmgTaken', base: 15, text: v => `Take −${v}% damage` },
  sunvine:  { perk: 'bossDmg',  base: 30, text: v => `+${v}% damage to bosses` },
  rose:     { perk: 'hpPct',    base: 12.5, text: v => `+${v}% Max HP` },
};
export const graftable = it => !!it;
export const graftPower = (it, s) => GRAFT_MIN + (1 - GRAFT_MIN) * Math.min(1, it.lvl / reforgeCap(s));
// The perk value this part's graft gives (or would give with species `sp`), rounded for display.
// The perks this part's graft gives (or would give with species `sp`): one for a plant, two at
// HYBRID_GRAFT for a hybrid. [{ perk, v, text }], values rounded for display.
export function graftPerks(it, s, sp = it.graft) {
  const pw = graftPower(it, s), S = SEEDS[sp];
  return (S.parents ? S.parents.map(p => [p, HYBRID_GRAFT]) : [[sp, 1]]).map(([p, k]) => {
    const g = GRAFT[p], v = Math.round(g.base * BAL.graft * pw * k * 10) / 10;
    return { perk: g.perk, v, text: g.text(v) };
  });
}
export const graftText = (it, s, sp = it.graft) => graftPerks(it, s, sp).map(g => g.text).join(' · ');
export const FIRST_SEED = 'lotus';
// Growth stage of a trough: 0 empty, 1 sprout, 2 growing, 3 nearly there, 4 ripe.
export const plantProgress = t => (t ? t.age / SEEDS[t.sp].grow : 0);
export function plantStage(t) {
  if (!t) return 0;
  const p = plantProgress(t);
  return p < 0.12 ? 1 : p < 0.5 ? 2 : p < 1 ? 3 : 4;
}

// ---- Outpost: Recycler (plan 4.2) ----
// Fuse FUSE_COUNT cargo parts of one slot and rarity into a fresh part of the next rarity, at the
// highest item level of the inputs. An arm takes the damage type of one of its inputs (random).
// Signature and Precursor parts can't be fused. No scrap cost: the inputs' salvage value is the price.
export const FUSE_COUNT = 3;
export const FUSE_MAX_R = 4;   // Prototype → Precursor is the last step
// `rl` (Recycler level) caps the result's rarity (fuseTop); leave it out to ignore the cap.
export const fusable = (it, rl = Infinity) => !it.sig && !it.graft && it.r <= FUSE_MAX_R && it.r < fuseTop(rl);
// Cargo parts that could fuse, grouped by slot + rarity, groups of at least FUSE_COUNT only.
// `skip` holds ids to leave out (loadout parts, a part with an open retune offer).
export function fuseGroups(inv, skip = new Set(), rl = Infinity) {
  const by = new Map();
  for (const it of inv) {
    if (!fusable(it, rl) || skip.has(it.id)) continue;
    const key = `${it.slot}:${it.r}`;
    if (!by.has(key)) by.set(key, { key, slot: it.slot, r: it.r, items: [] });
    by.get(key).items.push(it);
  }
  return [...by.values()].filter(g => g.items.length >= FUSE_COUNT);
}

// ---- Scrap rollers (active bonus) ----
// Every so often the zone's junk (ZONES[z].roller) rolls toward the drone; tap it before it arrives
// for scrap. A missed one just bounces off. Online only — offline progress and tools/sim ignore them.
export const ROLLER_FIRST = [35, 50];      // seconds of play before the first one each session
export const ROLLER_EVERY = [60, 120];     // then one every 60–120 s
export const ROLLER_TIME = 7;              // seconds to roll from the right edge to the drone
export const ROLLER_GOLD = 0.08;           // chance a roller is golden
export const ROLLER_KILLS = 5;             // payout: normal kills' worth of scrap at the current stage
export const ROLLER_GOLD_KILLS = 25;       // golden: more scrap, plus a part (Refurbished or better)
// `kills` overrides the payout (Roll Rush pays per roller and combo, see RUSH below).
export const rollerScrap = (lvl, golden, kills) => 2 * Math.pow(1.13, lvl - 1) * (kills ?? (golden ? ROLLER_GOLD_KILLS : ROLLER_KILLS));

// ---- Random events (plan EV.1) ----
// Every so often a short event takes over the fight scene. They start on their own after a countdown
// banner ("📡 Roll Rush incoming · 10 s") and run while farming a boss too. Page clock only: never
// offline or in a hidden tab, and paused while a modal, a coach tip or the Outpost covers the scene.
// One at a time; normal rollers wait while one is announced or running. happenings.js runs them.
export const EVENT_FIRST = [240, 360];     // seconds of play before the first event each session
export const EVENT_EVERY = [480, 900];     // then one every 8–15 min
export const EVENT_WARN = 10;              // seconds of "incoming" countdown before it starts
export const EVENT_SUMMARY = 5;            // seconds the result stays in the banner afterwards
// A new event is a row here plus a handler in happenings.js. `ready(state)` gates it (unlocks);
// `best(score)` words its best result for Statistics.
export const EVENTS = [
  { id: 'rollRush', name: 'Roll Rush', icon: '🛞', dur: 25, weight: 1, ready: s => s.rollers > 0, best: n => `${n} smashed` },
];
export const eventOf = id => EVENTS.find(e => e.id === id);
// Roll Rush (plan EV.2): many rollers at once instead of one every minute or two.
export const RUSH = {
  gap: [0.8, 1.5],        // seconds between waves
  multi: 0.3,             // chance a wave is 2–3 rollers on different lanes
  tallScene: 320,         // px: a scene this tall has 3 lanes, a shorter one 2 (the top lane would cross the banner)
  time: [3.6, 5.6],       // seconds each takes to reach the drone (a normal roller takes ROLLER_TIME)
  kills: 2,               // payout per roller, in kills' worth of scrap (a normal roller is ROLLER_KILLS)
  combo: 5,               // every 5 smashed in a row adds +1 kill's worth to the next ones; a miss resets it
  bigTaps: 3,             // the finale: a Big One (2× size) that takes 3 taps and pays like a golden roller
  bigTime: 7,
  pay: 0.25,              // every Rush payout (base, combo, golden ones, the Big One) × this; parts still drop.
                          // A rush has ~31 rollers, not the ~15–20 first planned, and at 1× one paid ~150
                          // kills' worth: 15–33% of an active run's scrap (tools/sim.mjs --taps)
};

// ---- Boss signature parts & mastery ----
// Perks are percentages (or seconds) on top of the part's normal stats, so a signature part stays
// useful after its base stats fall behind. Values are fixed per perk; upgrades raise the base stats.
export const PERKS = {
  bossDmg:  { icon: '👑', text: v => `+${v}% damage vs bosses` },
  hpPct:    { icon: '❤️', text: v => `+${v}% Max HP` },
  atkPct:   { icon: '⚔️', text: v => `+${v}% Attack` },
  chain:    { icon: '⚡', text: v => `${v}% chance to strike twice` },
  critDmg:  { icon: '🎯', text: v => `Crits deal +${v}% damage` },
  weakDmg:  { icon: '💥', text: v => `+${v}% damage when hitting a weakness` },
  bossTime: { icon: '⏱️', text: v => `Bosses take ${v}s longer to escape` },
  dmgTaken: { icon: '🛡️', text: v => `Take ${v}% less damage` },
  resistUp: { icon: '🔧', text: v => `Resisted hits lose ${v}% less damage` },
};
// Two named parts per zone boss. Signature arms keep a fixed damage type of their own; from the Dead
// Mall on it isn't the next boss's weakness (plan 6.6), so a signature player retunes it at the Workshop.
export const SIGNATURES = {
  warlordBlade:  { zone: 0, name: "Warlord's Blade",  slot: 'arm',     dmg: 'electric', perk: 'bossDmg',  value: 25 },
  mowerDeck:     { zone: 0, name: 'Mower Deck',       slot: 'chassis',                  perk: 'hpPct',    value: 20 },
  leviathanCoil: { zone: 1, name: 'Leviathan Coil',   slot: 'core',                     perk: 'chain',    value: 20 },
  abyssalLens:   { zone: 1, name: 'Abyssal Lens',     slot: 'sensor',                   perk: 'critDmg',  value: 60 },
  sleighCannon:  { zone: 2, name: 'Sleigh Cannon',    slot: 'arm',     dmg: 'electric', perk: 'weakDmg',  value: 25 },
  naughtyList:   { zone: 2, name: 'Naughty List',     slot: 'utility',                  perk: 'bossTime', value: 8 },
  kernelSpike:   { zone: 3, name: 'Kernel Spike',     slot: 'arm',     dmg: 'thermal',  perk: 'atkPct',   value: 20 },
  rootShell:     { zone: 3, name: 'Root Shell',       slot: 'chassis',                  perk: 'dmgTaken', value: 20 },
  meltdownCore:  { zone: 4, name: 'Meltdown Core',    slot: 'core',                     perk: 'atkPct',   value: 25 },
  halfLifeLens:  { zone: 4, name: 'Half-Life Lens',   slot: 'sensor',                   perk: 'critDmg',  value: 80 },
  // Chapter 2 (plan C2.0). The arms are again not the next boss's weakness.
  airHorn:       { zone: 5, name: 'Air Horn',         slot: 'utility',                  perk: 'bossTime', value: 10 },
  bigRigPlating: { zone: 5, name: 'Big-Rig Plating',  slot: 'chassis',                  perk: 'hpPct',    value: 30 },
  cryoLance:     { zone: 6, name: 'Cryo Lance',       slot: 'arm',     dmg: 'electric', perk: 'weakDmg',  value: 35 },
  indexLens:     { zone: 6, name: 'Index Lens',       slot: 'sensor',                   perk: 'critDmg',  value: 100 },
  thornWhip:     { zone: 7, name: 'Thorn Whip',       slot: 'arm',     dmg: 'corrosive', perk: 'atkPct',  value: 30 },
  heartwoodCore: { zone: 7, name: 'Heartwood Core',   slot: 'core',                     perk: 'chain',    value: 30 },
  lightningRod:  { zone: 8, name: 'Lightning Rod',    slot: 'arm',     dmg: 'thermal',  perk: 'bossDmg',  value: 40 },
  staticShell:   { zone: 8, name: 'Static Shell',     slot: 'chassis',                  perk: 'dmgTaken', value: 25 },
  skyhookCore:   { zone: 9, name: 'Skyhook Core',     slot: 'core',                     perk: 'atkPct',   value: 35 },
  orbitLens:     { zone: 9, name: 'Orbit Lens',       slot: 'sensor',                   perk: 'critDmg',  value: 120 },
};
export const sigsOfZone = z => Object.keys(SIGNATURES).filter(k => SIGNATURES[k].zone === z);
export const SIG_MIN_RARITY = 2;        // signature parts are at least Refurbished (plan 6.6: Military+ is the Recycler's job)
export const SIG_STAT_MULT = 1.1;       // and roll a bit above a normal part of their rarity

// Mastery: boss kills per boss. Each tier raises boss rarity odds and the signature drop chance.
const MASTERY_BASE = [1, 5, 10, 25];
export const MASTERY = MASTERY_BASE.slice();                    // kills needed for tier 1..4 (× BAL.masteryKills)
export const setMastery = () => MASTERY_BASE.forEach((k, i) => { MASTERY[i] = i ? Math.round(k * BAL.masteryKills) : k; });
setMastery();
export const MASTERY_NAMES = ['—', 'I', 'II', 'III', 'IV'];
export const SIG_CHANCE = [0.10, 0.12, 0.17, 0.24, 0.33];      // by tier at the time of the kill
export const masteryTier = kills => MASTERY.filter(k => kills >= k).length;

// ---- Loot tables ----
export const DROP_CHANCE = 0.22;         // chance a normal enemy drops a part (bosses always drop)
// Boss mastery (plan 6.6) adds item levels to the boss's drops too, so farming a boss longer gives parts
// close to the next gate: the drops-only route through, for a player who skips the Outpost.
export const bossIlvl = (tier = 0) => BAL.bossIlvl + Math.round(BAL.masteryIlvl * tier);
// Drops trail the frontier by BAL.dropLag item levels (plan 6.6): pushing on fresh drops alone falls behind,
// and the systems (re-forge, upgrades, fusing, grafts) close the gap.
export const partLevel = (lvl, tier = 0) => Math.max(1, lvl - BAL.dropLag + (stageOf(lvl) === 10 ? bossIlvl(tier) : 0));

// Rarity weights for a drop at this stage. Better tiers get likelier through the zone and from bosses
// (more so with boss mastery); bosses never drop Junk.
export function rarityWeights(lvl, boss, tier = 0) {
  const z = zoneOf(lvl) + (stageOf(lvl) - 1) / 10;   // zones count whole, stages a tenth each
  const w = RARITIES.map((r, i) => (i > BAL.dropTopR ? BAL.highDrop : 1) * r.weight * (i >= 2 ? Math.pow(1 + BAL.rarity * (z * 0.35 + (boss ? 1.5 + tier * BAL.masteryRar : 0)), i - 1) : 1));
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
  // Boss arm weights are softened by BAL.bossAlign (1 = as listed, 0 = every type alike), so the arm the next
  // boss is weak to isn't always at hand: retune has a job.
  // BAL.weakDrops scales arms of the type the boss ahead is weak to (this zone's boss; the next one's for boss loot).
  const ahead = ZONES[Math.min(ZONES.length - 1, zoneOf(lvl) + (boss ? 1 : 0))].boss.weak;
  const armW = boss ? Object.fromEntries(Object.entries(src.arms).map(([k, w]) => [k, Math.pow(w, BAL.bossAlign)])) : { ...src.arms };
  if (armW[ahead]) armW[ahead] *= BAL.weakDrops;
  const slots = norm(src.slots), arms = norm(armW);
  const parts = [];
  for (const slot in slots) {
    if (slot === 'arm') for (const dmg in arms) parts.push({ slot, dmg, chance: slots.arm * arms[dmg] });
    else parts.push({ slot, chance: slots[slot] });
  }
  parts.sort((a, b) => b.chance - a.chance);
  const w = rarityWeights(lvl, boss, boss ? tier : 0), wt = w.reduce((a, b) => a + b, 0);
  return {
    lvl, boss, tier, dropChance: boss ? 1 : DROP_CHANCE, parts, rarities: w.map(x => x / wt),
    sigChance: boss ? SIG_CHANCE[tier] * BAL.sigChance : 0, sigs: boss ? sigsOfZone(zoneOf(lvl)) : [],
  };
}
// Chance a kill drops a part, with Loot Find (%) applied.
export const dropChanceWith = (table, find) => Math.min(1, table.dropChance * (1 + find / 100));

export const itemStats = it => {
  const m = 1 + it.up * BAL.upStep;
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
  return t * (it.sig ? 1 + SIG_SCORE : 1) * (it.graft ? 1 + SIG_SCORE / 2 : 1);
}

// ---- First-run tutorial ----
// Fixed drops: the first clear of each of these stages drops this exact part instead of a random roll
// (new games only). The Warlord resists Kinetic — the starter arm's type — so the Electric arm turns
// the first boss into a lesson about weaknesses instead of a grind wall. The arm is the Rat King's
// (stage 1-5 elite) guaranteed first-defeat drop: the elite is weak to Electric too. The stage-3
// chassis is worse than the one just equipped: salvaging it is what pays for the first upgrade.
export const TUTORIAL_JUNK = 'Dented Hubcap';
export const TUTORIAL_DROPS = [
  { lvl: 2, slot: 'chassis', r: 2, name: 'Refurbished Plating', lines: ['hp', 'def'] },
  { lvl: 3, slot: 'chassis', r: 1, name: TUTORIAL_JUNK },
  { lvl: 5, slot: 'arm', dmg: 'electric', r: 3, name: 'Mil-Spec Arc Welder', lines: ['atk', 'spd', 'crit'] },
];
const atWarlord = (s, r) => !!(r.enemy && r.enemy.boss && r.enemy.lvl === 10) || (s.mastery[0] || 0) > 0;
const warlordBeaten = s => (s.mastery[0] || 0) > 0;
const hasJunk = s => s.inv.some(it => it.name === TUTORIAL_JUNK) || Object.values(s.equipped).some(it => it && it.name === TUTORIAL_JUNK);
// Guided steps, in order. A step shows once `drops` fixed drops have happened (and `ready(state, rt)`,
// if given, is true). It completes when `done(state)` is true, or — for `ack` steps — when the player
// clicks "Got it". Steps already done out of order complete instantly. `target` names what the
// spotlight points at (render.js coachTarget); `dim` darkens everything else; `pause` holds the fight
// (as `ack` steps do) until the step is done.
export const TUTORIAL = [
  { drops: 0, target: 'enemy', ack: true, dim: true, icon: '⚔️',
    text: 'Scrappy fights <b>on its own</b>. Destroy this enemy to clear the stage — every stage is one fight.',
    done: () => false },
  { drops: 0, target: 'weakness', ack: true, dim: true, icon: '🎯',
    text: 'Every enemy has a <b>weakness</b>. Hit it with the matching arm type for ×1.5 damage; a resisted type only does ×0.6.',
    done: () => false },
  { drops: 1, target: 'chassis', dim: true, icon: '🛡️',
    text: 'You found a <b>chassis</b>! Click it, then <b>Equip</b> to bolt it on (or double-click it).',
    done: s => !!s.equipped.chassis || !s.inv.some(it => it.slot === 'chassis') },
  // Paused so kill scrap can't cover the upgrade first: the salvage is what pays for it.
  { drops: 2, target: 'salvage', pause: true, dim: true, icon: '♻️',
    text: 'This chassis is worse than yours — <b>salvage</b> it for scrap, then spend it on an upgrade. Click it, then <b>Salvage</b>.',
    done: s => !hasJunk(s) },
  { drops: 2, target: 'upgrade', dim: true, icon: '🔧',
    text: 'Scrap makes parts stronger (+10% per upgrade). Click a part on your drone, then <b>Upgrade</b>. The 🔧 cost turns green when you can afford it.',
    done: s => Object.values(s.equipped).some(it => it && it.up > 0) },
  { drops: 2, ready: (s, r) => (r.enemy && r.enemy.elite) || s.maxLvl > ELITE_STAGE, target: 'elite', ack: true, dim: true, icon: '★',
    text: 'Stage 5 of every zone holds an <b>elite</b>: a tougher enemy that shares the zone boss\'s weakness. The first one you beat always drops a part.',
    done: () => false },
  // Right after the Rat King drops it (the fixed elite drop), while the Warlord is still ahead.
  { drops: 3, target: 'electric', dim: true, icon: '⚡',
    text: 'The Rat King dropped an <b>Electric arm</b> — exactly what the Warlord at stage 10 fears. Click it, then <b>Equip</b>.',
    done: s => (s.equipped.arm && s.equipped.arm.dmg === 'electric') || !s.inv.some(it => it.slot === 'arm' && it.dmg === 'electric') },
  // Shown when the Warlord spawns (the fight holds while it's open); steps past once it's beaten.
  { drops: 3, ready: atWarlord, target: 'weakness', ack: true, dim: true, icon: '💀',
    text: 'The <b>Lawnmower Warlord</b>! Its plate shows what it takes: it\'s <b>weak to ⚡ Electric</b> (×1.5) and resists ⚙️ Kinetic. Bring the Electric arm and beat it within <b>30 s</b> or it escapes.',
    done: warlordBeaten },
  // Last step, after the first lost Warlord fight (or skipped if it went down first try). "Got it" or
  // the farm button sends the bubble into the objectives strip, which takes over from here.
  { drops: 3, ready: s => (s.wall.lvl === 10 && s.wall.fails > 0) || warlordBeaten(s), target: 'stage9', ack: true, dim: true, icon: '🔁',
    farm: 9, text: 'Not strong enough yet — that\'s normal. <b>Sit back at stage 9</b> for a while: farm it for levels and <b>better parts</b>, upgrade them, then tap the 💀 boss to try again. Bring ⚡ Electric!',
    done: s => s.farm === 9 || warlordBeaten(s) },
];

// Every slot holds a part: unlocks the loadout sets panel, for good (sim.js tick).
export const fullKit = s => Object.keys(SLOTS).every(k => !!s.equipped[k]);

// ---- Objectives strip (plan 3.4) ----
// One goal at a time, shown once the tutorial is over (its last step follows the first Warlord fight). Each pays a small
// scrap reward; `unlocks` names a piece of UI that stays hidden until the strip reaches that goal
// (render.js). Goals already done when reached complete at once. `lvl` sets the reward size.
export const objReward = o => Math.round(2 * killScrap(o.lvl, true));
const bossGoal = z => ({
  id: 'boss' + z, lvl: z * 10 + 10, icon: ZONES[z].boss.icon || '👑',
  text: `Beat ${/^The /.test(ZONES[z].boss.name) ? '' : 'the '}${ZONES[z].boss.name}${isFinale(z) ? ` (${CHAPTERS[chapterOf(z)].name} finale)` : ''}`,
  hint: `Stage 10 of ${ZONES[z].name}. It's weak to ${DMG[ZONES[z].boss.weak].icon} ${DMG[ZONES[z].boss.weak].name}.`,
  done: s => (s.mastery[z] || 0) > 0,
});
export const OBJECTIVES = [
  { ...bossGoal(0), hint: 'Weak to ⚡ Electric; beat it within 30 s or it escapes. Lost? Farm stage 9 for better parts and levels, then tap 💀 to retry.' },
  // Right after the first boss, while the Outpost is new: re-forge is what carries Zone 2 (the sim's
  // casual bot, which never opens the Outpost, takes several times as long there). A "Save a Boss
  // loadout" goal used to come next; most players stalled on it, so it went out.
  { id: 'workshop', lvl: 11, icon: '🛠️', text: 'Re-forge or retune a part',
    hint: 'Open 🏚️ Outpost in the sidebar → Workshop: re-forge your arm up to your best item level, or retune it to a new damage type.',
    done: s => !!s.workshop && s.workshop.retunes + s.workshop.reforges > 0 },
  // The sets panel appears once every slot holds a part (fullKit), not when the strip gets here.
  { id: 'fullKit', lvl: 11, icon: '🧩', text: 'Equip a part in every slot',
    hint: 'Fill all five slots on your drone — Sensor, Arm, Utility, Core and Chassis — to unlock loadout sets.',
    done: s => fullKit(s) },
  { id: 'farm', lvl: 12, icon: '🔁', unlocks: 'farm', text: 'Farm a boss',
    hint: 'Go to a beaten boss stage and press 🔁 Farm. Every kill raises its mastery and drop quality.',
    done: s => !!s.farm && stageOf(s.farm) === 10 },
  { id: 'autoSalvage', lvl: 13, icon: '♻️', unlocks: 'autoSalvage', text: 'Turn on Auto-salvage',
    hint: 'In Cargo, open Auto and pick which drops to scrap the moment they land.',
    done: s => autoSalvageOn(s.autoSalvage) },
  ...ZONES.slice(1, 5).map((_, i) => bossGoal(i + 1)),
  // Chapter 2: each new system gets a goal once its boss opens it — the Bay with
  // The Meltdown, Firmware with The Archivist. `exped`/`fw` may be missing in old saves being migrated.
  ...(ZONES.length > 5 ? [
    { id: 'crawler', lvl: 51, icon: '🚚', text: 'Send the Crawler on an expedition',
      hint: 'Open 🏚️ Outpost → Expedition Bay. Pick a cleared zone, a run length and tools, then send it. Runs keep going offline.',
      done: s => !!s.exped && (!!s.exped.run || s.exped.runs > 0) },
    bossGoal(5),
    { id: 'bayModule', lvl: 61, icon: '🛡️', text: 'Upgrade a Bay module',
      hint: 'In the Expedition Bay, spend scrap and materials on Treads, Plating, Scanner or Cargo. Plating opens tougher routes.',
      done: s => !!s.exped && Object.values(s.exped.mods || {}).some(l => l > 0) },
    { id: 'trade', lvl: 61, icon: '📡', text: 'Trade with a Signal contact',
      hint: 'In the Expedition Bay, send a contact scrap, spare parts, sap or seeds; materials come back after a timer.',
      done: s => !!s.exped && (s.exped.traded > 0 || Object.keys(s.exped.trades || {}).length > 0) },
    bossGoal(6),
    { id: 'firmware', lvl: 71, icon: '💾', text: 'Install a Firmware patch',
      hint: 'Open 💾 Firmware in the sidebar (or tap Scrappy under Equipment) and install a patch. Patches stay whatever gear you swap.',
      done: s => !!s.fw && Object.values(s.fw.lv || {}).some(l => l > 0) },
    // Plan C2.3: each hazard zone's patch, before its boss.
    ...ZONES.slice(7).flatMap((_, i) => {
      const h = hazardOf(i + 7), P = h && FIRMWARE[h.patch];
      return [...(P ? [{ id: 'hz_' + h.id, lvl: (i + 7) * 10 + 1, icon: '🛡️', text: `Install ${P.name} against ${h.name.toLowerCase()}`,
        hint: `${ZONES[i + 7].icon} ${ZONES[i + 7].name}: ${h.text} ${P.icon} ${P.name} in 💾 Firmware v${FW_RINGS[P.ring].v} protects Scrappy.`,
        done: s => !!s.fw && !!(s.fw.lv || {})[P.id] }] : []), bossGoal(i + 7)];
    }),
  ] : []),
];
// Objectives used to be found only by index; Chapter 2's goals went in after The Meltdown (index 10).
// Saves from before that, at index 10 or past it, had beaten boss i − 6: migrate() puts them on the goal
// after it, so new goals they've already done pay out as they're reached.
export const OBJ_OLD_BOSS_FROM = 10;
// Every piece of progressive UI (render.js). 'loadouts' is earned by fullKit rather than by a goal.
export const OBJ_UNLOCKS = [...OBJECTIVES.filter(o => o.unlocks).map(o => o.unlocks), 'loadouts'];

// ---- Re-forge tour ----
// Stuck at a wall with an arm well below the re-forge reach, and enough scrap (and a donor, if the
// re-forge needs one) to re-forge it all the way: the tour walks to the Workshop's Re-forge button.
// Only for players who have never re-forged. Returns { arm, cap, cost } or null.
export function forgeNeed(s) {
  if (!outpostOpen(s) || !s.workshop || s.workshop.reforges > 0) return null;
  if (!(s.wall && s.wall.fails >= WALL_FAILS && s.wall.lvl === s.maxLvl)) return null;
  const arm = s.equipped.arm, cap = reforgeCap(s);
  if (!arm || cap - arm.lvl < FORGE_TOUR_GAIN) return null;
  const cost = reforgeCost(arm, cap, s.outpost.workshop);
  if (s.scrap < cost) return null;
  if (needsDonor(cap) && !s.inv.some(d => donorOk(arm, d))) return null;
  return { arm, cap, cost };
}
export const FORGE_TOUR_GAIN = 3;   // item levels a re-forge must add before the tour bothers
const forgeTourOn = s => !!s.workshop && s.workshop.reforges === 0;
const forgeDone = s => !!s.workshop && s.workshop.reforges > 0;

// ---- Feature tips ----
// One-off coach bubbles for UI that appears after the tutorial: shown once `ready(state)` is true and
// the tutorial is over (or skipped), dismissed with "Got it". Seen ids live in state.tut.tips.
// `ready` also gets the battle runtime (sim.js rt).
export const TIPS = [
  // The first scrap roller (plan 3.5): it holds still on screen while this is open (rollers.js).
  { id: 'rollers', target: 'roller', ready: (s, r) => !!(r && r.roller) && !s.rollers, ack: true, dim: true, icon: '🔩',
    text: 'Junk is <b>rolling toward Scrappy</b>! <b>Tap it</b> before it reaches the drone to smash it for bonus scrap — a <b>golden</b> one also drops a part. Miss it and it just bounces off.' },
  // The first random event (plan EV.2): shown during its countdown, which waits for "Got it".
  { id: 'rollRush', target: 'event', ready: (s, r) => !!(r && r.event === 'rollRush'), ack: true, dim: true, icon: '🛞',
    text: '<b>Roll Rush</b> incoming! For a few seconds <b>lots of junk</b> rolls in at once. <b>Smash as many as you can</b> — every 5 in a row without a miss pays more, and a <b>Big One</b> rolls in last.' },
  { id: 'recycler', target: 'outpost', ready: s => outpostOpen(s) && s.tut.tips.includes('outpost') && fuseGroups(s.inv, undefined, s.outpost.recycler).length > 0,
    ack: true, dim: true, icon: '♻️',
    text: 'You have <b>3 matching parts</b> in cargo. The Outpost\'s <b>Recycler</b> fuses 3 parts of one slot and rarity into <b>1 of the next rarity</b>, at the best item level of the three — or turn on auto-fuse there.' },
  { id: 'outpost', target: 'outpost', ready: s => outpostOpen(s), ack: true, dim: true, icon: '🏚️',
    text: 'The <b>Outpost</b> is open! Its Workshop spends scrap on your parts: <b>retune</b> an arm to a new damage type (pick one of 2 random offers), or <b>re-forge</b> an old part up to your best item level.' },
  { id: 'hydro', target: 'outpost', ready: s => hydroOpen(s) && s.tut.tips.includes('outpost'), ack: true, dim: true, icon: '🌱',
    text: 'The Leviathan was guarding a <b>Sewer Lotus seed</b> — and the Outpost\'s <b>Hydroponics</b> greenhouse is open! Plant it in a trough: it grows in real time, even while you\'re away. Harvest it for <b>sap</b> and the seed back.' },
  { id: 'graft', target: 'outpost', ready: s => hydroOpen(s) && s.tut.tips.includes('hydro') && s.hydro.harvests > 0,
    ack: true, dim: true, icon: '🌿',
    text: `Your first <b>sap</b>! At the Outpost's <b>Workshop</b>, pick a part and use <b>🌿 Graft</b> (${GRAFT_SAP} sap of one plant): its perk grows into that part — signature parts too. One graft per part, and it's strongest on parts at your best item level.` },
  { id: 'sets', target: 'loadouts', ready: s => s.obj.unlocks.includes('loadouts'), ack: true, dim: true, icon: '💾',
    text: 'Every slot is filled — <b>loadout sets</b> unlocked! A set remembers a whole kit of parts: open its <b>⋯</b> menu to save what you\'re wearing, then click the set to swap it back in. Give a set a trigger like 👑 <b>Boss stages</b> and it swaps itself in.' },
  // The Re-forge tour: starts at a wall once a full re-forge of the arm is affordable (forgeNeed), then
  // follows the player Outpost → Workshop → arm → Re-forge. Nothing pauses; every bubble closes as soon
  // as the player has re-forged anything (`done`).
  // `sticky`: once up, it stays until the player re-forges, even if a death elsewhere resets the wall.
  { id: 'forge', tour: 'Re-forge', target: 'outpost', until: '[data-screen="opmap"], [data-screen="workshop"]', dim: true, icon: '🔨',
    ready: s => !!forgeNeed(s), sticky: true, done: forgeDone,
    text: s => { const arm = s.equipped.arm, w = s.maxLvl, boss = stageOf(w) === 10;
      return `Stuck on ${boss ? `<b>${ZONES[zoneOf(w)].boss.name}</b>` : `stage ${stageOf(w)}`}? Your arm is only <b>L${arm ? arm.lvl : '?'}</b>, but the Workshop can <b>re-forge</b> it to <b>L${reforgeCap(s)}</b> and you have the 🔩 scrap. Open the 🏚️ <b>Outpost</b>.`; } },
  { id: 'forgeWs', tour: 'Re-forge', target: 'opWorkshop', screen: 'opmap', until: '[data-screen="workshop"]', dim: true, icon: '🛠️',
    ready: s => forgeTourOn(s) && s.tut.tips.includes('forge'), done: forgeDone,
    text: 'Tap the <b>Workshop</b>.' },
  { id: 'forgeArm', tour: 'Re-forge', target: 'wsArm', screen: 'workshop', dim: true, icon: '🦾',
    until: s => s.equipped.arm ? `.ws-pick .tile.on[data-id="${s.equipped.arm.id}"]` : 'body',
    ready: s => forgeTourOn(s) && s.tut.tips.includes('forgeWs'), done: forgeDone,
    text: 'Pick your <b>arm</b>: it does all of Scrappy\'s damage.' },
  { id: 'forgeGo', tour: 'Re-forge', target: 'wsReforge', screen: 'workshop', dim: true, icon: '🔨',
    ready: s => forgeTourOn(s) && s.tut.tips.includes('forgeArm'), done: forgeDone,
    text: 'Press <b>Re-forge</b>: the arm jumps to your best item level, upgrades and perks kept. Then head back and try again!' },
  // Chapter 2's Exploration tour (`tour` numbers its bubbles). It starts for anyone who has beaten the
  // Chapter 1 finale, saves from before it included. The first bubble points at the Outpost; the rest
  // wait for the Expedition Bay to be on screen (`screen`), so the game never pauses on a bubble you can't see.
  { id: 'exped', tour: 'Exploration', target: 'outpost', ready: s => expedOpen(s), ack: true, dim: true, icon: '📡',
    text: `Welcome to <b>${CHAPTERS[1] ? CHAPTERS[1].name : 'Chapter 2'}</b>: <b>Exploration</b> is unlocked! The Comms Tower is back online and the Outpost has a new building, the 🚚 <b>Expedition Bay</b>. Open the <b>Outpost</b>, then the Bay, for a quick tour.` },
  { id: 'bayCrawler', tour: 'Exploration', target: 'bayTab:crawler', screen: 'bay', ready: s => expedOpen(s) && s.tut.tips.includes('exped'), ack: true, dim: true, icon: '🚚',
    text: 'This is the <b>Crawler</b>, a salvage hauler. Send it to any zone you\'ve beaten: pick the route, how long it stays out and which tools it packs. It brings back that zone\'s <b>material</b>, even while you\'re away.' },
  { id: 'bayStorage', tour: 'Exploration', target: 'bayStorage', screen: 'bay', ready: s => expedOpen(s) && s.tut.tips.includes('bayCrawler'), ack: true, dim: true, icon: '📦',
    text: 'Materials land in <b>Storage</b>. Every zone has its own one. Bosses and elites of a zone you\'ve beaten sometimes drop a little too.' },
  { id: 'bayUpgrades', tour: 'Exploration', target: 'bayTab:upgrades', screen: 'bay', ready: s => expedOpen(s) && s.tut.tips.includes('bayStorage'), ack: true, dim: true, icon: '🧰',
    text: `Spend materials on <b>Upgrades</b> for the Crawler: faster ${MODULES.treads.icon} Treads, ${MODULES.plating.icon} Plating for rougher routes, a better ${MODULES.scanner.icon} Scanner and more ${MODULES.cargo.icon} Cargo. Later in the chapter they also pay for 💾 <b>Firmware</b>, upgrades to Scrappy itself.` },
  { id: 'bayContacts', tour: 'Exploration', target: 'bayTab:contacts', screen: 'bay', ready: s => expedOpen(s) && s.tut.tips.includes('bayUpgrades'), ack: true, dim: true, icon: '📶',
    text: '<b>Contacts</b> are machines still out there on the radio. Trade them what you have spare (scrap, parts, sap, seeds) for materials. Pack the 📶 <b>Signal Booster</b> on a run to find more of them. That\'s the tour: happy hauling!' },
  // Hazards (plan C2.3): the first fight in each hazard zone pauses on the chip under Scrappy's health bar
  // and explains the hazard and its patch. Saves that already beat the zone's boss skip it. `text` is a
  // function here: it reads differently once the patch is in.
  ...Object.values(HAZARDS).filter(h => h.zone < ZONES.length).map(h => ({
    id: 'hazard_' + h.id, label: 'Hazard', target: 'hazard', ack: true, dim: true, icon: h.icon,
    ready: (s, r) => !!(r && r.enemy && r.enemy.zone === h.zone && r.rebootT <= 0) && !(s.mastery[h.zone] > 0),
    text: s => hazardTip(h, hasPatch(s, h.patch)),
  })),
  // The Firmware tour starts once the first hazard tip is dismissed: that's when a patch first matters.
  // Steps with `until` complete on their own once that selector is on screen (the player did the thing);
  // it can be a function of the state. The tour walks to the patch against the hazard that started it.
  ...(FW_ZONE < ZONES.length ? [
    { id: 'fw', tour: 'Firmware', target: 'fwBtn', until: '[data-screen="fw"]', dim: true, icon: '💾',
      ready: s => fwOpen(s) && !!fwHazard(s),
      text: 'The Archivist gave Scrappy back its factory <b>Firmware</b>: permanent upgrades to the drone itself, whatever parts it wears. Open <b>💾 Firmware</b> in the sidebar.' },
    { id: 'fwRings', tour: 'Firmware', target: 'fwRings', screen: 'fw', ack: true, dim: true, icon: '💿',
      ready: s => s.tut.tips.includes('fw'),
      text: 'Each ring is a firmware version. <b>v1.0</b> in the middle is open, and every Chapter 2 boss opens the next ring out. Each node on a ring is a <b>patch</b>.' },
    { id: 'fwPatch', tour: 'Firmware', target: 'fwPatch', screen: 'fw', until: s => `.fw-node.sel[data-id="${fwHazard(s).patch}"]`, dim: true, icon: '🛡️',
      ready: s => s.tut.tips.includes('fwRings'),
      text: s => { const h = fwHazard(s), P = FIRMWARE[h.patch]; return `${P.icon} <b>${P.name}</b> is the patch against ${h.icon} <b>${h.name.toLowerCase()}</b>. <b>Tap it</b> to see what it does.`; } },
    { id: 'fwInstall', tour: 'Firmware', target: 'fwCard', screen: 'fw', ack: true, dim: true, icon: '🔩',
      ready: s => s.tut.tips.includes('fwPatch'),
      text: s => hasPatch(s, fwHazard(s).patch)
        ? 'It\'s already <b>installed</b>: Scrappy is protected. Other patches cost 🔩 <b>scrap</b> plus <b>materials</b> the 🚚 Crawler brings back; anything you\'re short of shows in red, with the route that has it. That\'s the tour!'
        : 'Patches cost 🔩 <b>scrap</b> plus <b>materials</b> the 🚚 Crawler brings back; anything you\'re short of shows in red, with the route that has it. Once you have it all, press <b>Install</b> and Scrappy is protected. That\'s the tour!' },
  ] : []),
];
// The hazard whose tip started the Firmware tour (the first one seen), or undefined.
export function fwHazard(s) { return Object.values(HAZARDS).find(h => s.tut.tips.includes('hazard_' + h.id)); }
// The words of a hazard's tip, protected or not.
function hazardTip(h, safe) {
  const P = FIRMWARE[h.patch], Z = ZONES[h.zone], where = `${P.icon} <b>${P.name}</b> in 💾 Firmware v${FW_RINGS[P.ring].v}`;
  const what = {
    spores: 'Spores build up while Scrappy fights: every stack cuts <b>Regen</b>, and at 10 stacks Scrappy starts to <b>burn</b>. They clear when the fight ends, so long boss fights hurt most.',
    static: 'Static builds up while Scrappy fights, then an <b>arc stuns</b> Scrappy and hits it. Relay Totems charge it faster.',
    vacuum: 'There\'s no air to cool Scrappy\'s servos: <b>Attack Speed is halved</b>.',
  }[h.id];
  const rule = h.id === 'vacuum' ? ` And fire needs air: 🔥 Thermal hits weaker up here, sealed or not.` : '';
  if (safe) return `${h.icon} <b>${Z.name}</b> has a hazard: <b>${h.name}</b>. ${what} Good thing ${where} is installed: Scrappy is <b>protected</b>${h.bonus ? `, and ${h.bonus.replace(/^Grounded: /, '')}` : ''}. The chip under Scrappy's health bar shows the hazard.${rule}`;
  return `${h.icon} <b>${Z.name}</b> fights back: <b>${h.name}</b>! ${what} The chip under Scrappy's health bar shows how bad it is. And it <b>shields ${Z.boss.name}</b> completely: no hit gets through until ${where} is installed${h.bonus ? ` (it even turns arcs into charged hits)` : ''}.${rule}`;
}

// ---- Story logs (plan 3.6) ----
// Short terminal entries about what happened to the city. `wake` unlocks at first boot; `boss<z>`
// on the first kill of zone z's boss. Locked entries show in the Logs panel as encrypted, with `lock`.
const bossLog = (z, title, lines) => ({
  id: 'boss' + z, icon: ALL_ZONES[z].boss.icon, title, lines,
  lock: `beat ${/^The /.test(ALL_ZONES[z].boss.name) ? '' : 'the '}${ALL_ZONES[z].boss.name} to decrypt`,
});
export const STORY = [
  { id: 'wake', icon: '🛸', title: 'SD-7 // Boot log', lines: [
    'POWER 12% · CHASSIS INTEGRITY 31% · ONE ARM RESPONDING.',
    'Last contact with Salvage Ops: unknown. City grid: offline. Human signals in range: none.',
    'The machines out there still run their old jobs. Nobody is left to tell them to stop.',
    'One directive survived in memory: <b>GATHER PARTS. REBUILD. FIND OUT WHAT HAPPENED.</b>',
    'Scavenging protocol engaged.',
  ] },
  bossLog(0, 'Lawnmower Warlord // Lawn-care unit', [
    'Job queue: mow every lawn on Elm Street, every Tuesday. 2,186 Tuesdays logged.',
    'The people left. The grass did not. So it kept mowing — and anything that moved got the same treatment.',
    'Its last route map ends at a metro maintenance hatch, marked: <i>"evac trains — DO NOT BLOCK"</i>.',
    'Something is pinging from under the streets.',
  ]),
  bossLog(1, 'Tunnel Leviathan // Pump controller', [
    'Built to keep the metro dry. When the river broke in, it pumped until its motors fused, then let the water carry it.',
    'Station boards still scroll: <i>SERVICE SUSPENDED · EVACUATION TRAINS ONLY</i>.',
    'Final train manifest: 1,140 passengers, destination <b>Relief Center — Westgate Mall</b>.',
    'So they got out. Some of them, at least.',
  ]),
  bossLog(2, 'Santa-Tron 9000 // Seasonal greeter', [
    'The mall was a shelter for one long winter. Santa-Tron handed out ration packs for 212 days, always smiling.',
    'When the packs ran out, the people moved on. It kept the list. It kept checking it twice.',
    'Last line on the list: <b>SD-7 — NICE.</b> It knew this drone. Scrappy was here before.',
    'Shelter records end with: <i>"All evacuee data uploaded to central."</i> Central is the server farm.',
  ]),
  bossLog(3, 'Root Process // City administrator', [
    'It ran the city: traffic, water, power. Then it ran the evacuation.',
    'Decision log: reactor cooling failing → evacuate → route all remaining power to <b>Vault G</b> under the reactor.',
    'One task never closed: <i>ASSIGN CUSTODIAN FOR VAULT G — SD-7 — STATUS: PENDING REBOOT</i>.',
    'The other machines were never told to stand down. Neither were you.',
  ]),
  bossLog(4, 'The Meltdown // Reactor core', [
    'Coolant flowing at 4%. Radiation falling. The core goes quiet for the first time in decades.',
    'Below it, Vault G wakes up: grow-lights flicker on over rows of seed trays. Most are dust.',
    'A few are green.',
    'Directive updated: <b>KEEP THE LAST PLANTS ALIVE.</b> The city is yours. Time to grow something.',
  ]),
  // ---- Chapter 2: The Signal (plan C2.0) ----
  { id: 'signal', icon: '📻', title: 'Comms Tower // Carrier wave', lock: 'beat The Meltdown to decrypt', lines: [
    'With the reactor quiet, there is power to spare. The Comms Tower on the hill hums back to life.',
    'One channel is not static. Salvage Ops band, looping, source bearing: <b>straight up</b>.',
    '<i>"SKYHOOK STATION TO ALL SD UNITS. RETURN TO THE ELEVATOR FOR DEBRIEF. REPEAT: RETURN."</i>',
    'The only road out of the city is the highway. Scrappy packs a seed, just in case.',
  ] },
  bossLog(5, 'Jackknife // Autonomous freight', [
    'A self-driving semi that jackknifed across all six lanes on evacuation day, and has guarded the jam ever since.',
    'Cargo manifest: 40 tonnes of cold-storage drives, bound for the <b>Data Vault</b> in the hills.',
    'Its dashcam kept one clip: a convoy of buses heading north, toward the elevator.',
    'The people didn\'t go out. They went <b>up</b>.',
  ]),
  bossLog(6, 'The Archivist // Cold-storage librarian', [
    'Every record the city ever made, kept at −40°. When the power failed it vented its own coolant to keep the files frozen.',
    'Evacuee transfer: 1,140 from Westgate Mall, 9,862 in total. All boarded the elevator in 412 cars.',
    'One more file, flagged urgent: <i>DECOMMISSION ORDER — SD-7 — REASON: [REDACTED] — STATUS: NOT CARRIED OUT</i>.',
    'Signed: Salvage Ops. The same people who are calling Scrappy home.',
    'Filed next to it, still frozen: <b>SD-7 FIRMWARE IMAGE v1.0</b>, the factory build. Scrappy loads it. Old code, but it remembers how to grow.',
  ]),
  bossLog(7, 'Mother Thorn // Conservatory caretaker', [
    'The Citadel was the city\'s botanical garden. Mother Thorn kept it alive alone, and kept everything else out.',
    'Its seed register matches Vault G row for row. The seeds under the reactor came from here.',
    'Its roots have grown through the walls and into the elevator\'s power line, feeding on it for years.',
    'Somewhere up the line, something has been running on a garden\'s leftovers.',
  ]),
  bossLog(8, 'The Broadcaster // Uplink relay', [
    'The dish that bounced Skyhook\'s call down to the city. It has repeated the same message 3.1 million times.',
    'Except the timestamp. The timestamp is <b>new</b>. Someone up there is still sending.',
    'Relay log, last uplink received: <i>"SD-7 SIGNAL DETECTED. PREPARE BAY 7."</i>',
    'They know Scrappy is coming.',
  ]),
  bossLog(9, 'Skyhook Sentinel // Station guard', [
    'The airlock cycles. Skyhook Station is lit, warm, and quiet. No people anywhere.',
    'A long hall of drone bays, each labelled SD. All empty but one: <b>SD-1</b>, powered and watching.',
    '<i>"Welcome back, Seven. You took the long way. We have a great deal to discuss."</i>',
    'End of Chapter 2. The view from up here goes a long way.',
  ]),
].filter(e => !/^boss\d+$/.test(e.id) || ZONES[+e.id.slice(4)]).filter(e => e.id !== 'signal' || CHAPTERS.length > 1);
export const storyOf = id => STORY.find(e => e.id === id);

// ---- Scrappy's feelings (plan "Scrappy's feelings"; feelings.js shows them) ----
// A mood is an emote (a CSS class on #playerUnit, `f-<emote>`), a pool of 1–5 word lines, and a
// beep voice in audio.js. New moments are a mood here plus one event in feelings.js. `rank` picks the
// best result of a bulk action; `big` moods may interrupt the bubble cooldown. `*word*` is emphasis.
export const FEELING_MODES = [
  { id: 'chat', name: 'Emotes + chat' },
  { id: 'emotes', name: 'Emotes only' },
  { id: 'off', name: 'Off' },
];
export const FEEL_SMALL = 0.05;   // a part at least 5% better (itemScore) is an upgrade, 5% worse a downgrade
export const FEEL_BIG = 0.5;      // +50% or more: a big upgrade
export const FEEL_COOLDOWN = 8;   // seconds between bubbles (big moods may interrupt)
export const FEEL_IDLE = 150;     // seconds without input before Scrappy dozes off
export const FEELINGS = {
  // E.1 — equipping a part
  happy:     { rank: 3, emote: 'nod', voice: 'up', ms: 1400, lines: ['Neat.', 'Ooh, shiny.', 'Nice.', 'I like it.', 'Upgrade!'] },
  ecstatic:  { rank: 4, emote: 'hop', voice: 'wow', ms: 1800, lines: ['WHOA. I feel *powerful*.', 'Now we\'re talking!', 'Look at me go!', 'Big upgrade. BIG.'] },
  tier:      { rank: 5, emote: 'tier', voice: 'wow', ms: 2000, lines: ['{rarity}?! For ME?', 'Fancy!', 'Ooh, {rarity}!', 'I feel *premium*.'] },
  signature: { rank: 6, emote: 'sig', voice: 'fanfare', ms: 2600, big: true, hold: 3200, lines: ['Signature gear. Wow.'] },
  meh:       { rank: 2, emote: 'meh', voice: 'flat', ms: 1300, lines: ['Same-ish.', 'Hm. Okay.', 'Sure, why not.'] },
  sad:       { rank: 1, emote: 'sad', voice: 'down', ms: 2000, lines: ['…okay. If you say so.', 'Aw.', 'That\'s… worse.', 'I liked the old one.'] },
  dizzy:     { rank: 0, emote: 'dizzy', voice: 'wobble', ms: 1800, big: true, lines: ['Make up your mind!', 'Whee… ugh.', 'Pick one!'] },
  // E.3 — more moments
  alarm:     { emote: 'alarm', voice: 'alarm', ms: 1500, big: true, lines: ['Uh oh.', 'That\'s a big one.', 'Oh no.'] },
  proud:     { emote: 'wiggle', voice: 'up', ms: 1600, big: true, lines: ['We did it!', 'Ha! Gotcha!', 'Boss down!'] },
  grumble:   { emote: 'grumble', voice: 'down', ms: 1600, lines: ['Grr. Next time.', 'Come back here!', 'Hmph.'] },
  reboot:    { emote: 'reboot', voice: 'boot', ms: 1400, lines: ['…I\'m okay!', 'Ow. Rebooted.', 'Still here!'] },
  jackpot:   { emote: 'hop', voice: 'wow', ms: 1600, big: true, lines: ['Jackpot!', 'Gold!', 'Ka-ching!'] },
  sleepy:    { emote: 'sleep', voice: null, ms: 0, big: true, lines: ['z z z'] },
  awake:     { emote: 'nod', voice: 'up', ms: 1000, big: true, lines: ['Huh? I\'m up!', 'Wasn\'t sleeping!', 'Hi!'] },
  puzzled:   { emote: 'puzzled', voice: 'flat', ms: 2200, big: true, lines: ['…huh.'] },
  // Random events (plan EV.1)
  incoming:  { emote: 'alarm', voice: 'alarm', ms: 1400, big: true, lines: ['Incoming!', 'Here they come!', 'Heads up!'] },
  nailedIt:  { emote: 'hop', voice: 'fanfare', ms: 1800, big: true, lines: ['Nailed it!', 'Smash-tastic!', 'Clean sweep!'] },
  // Achievements
  trophy:    { emote: 'wiggle', voice: 'fanfare', ms: 1600, big: true, lines: ['Achievement!', 'Look what I did!', 'Put that on my chassis.', 'Ooh, a trophy!'] },
  // Expeditions (plan C2.1): the Crawler is home
  crawler:   { emote: 'nod', voice: 'up', ms: 1600, big: true, lines: ['Crawler\'s back!', 'Welcome home, big guy.', 'What did you find?', 'Unload it!'] },
  // Hazards (plan C2.3): unprotected in zones 8–10, and the relief when the patch goes in
  cough:     { emote: 'grumble', voice: 'down', ms: 1400, lines: ['*cough* *cough*', 'Spores. In my vents.', 'Achoo!', 'Ugh, pollen.'] },
  zapped:    { emote: 'dizzy', voice: 'wobble', ms: 1200, lines: ['Bzzt!', 'OW. Static!', 'My circuits!', 'Hair… standing… up.'] },
  strained:  { emote: 'grumble', voice: 'down', ms: 1600, lines: ['So… slow…', 'Can\'t cool down!', 'No air up here.', 'Servos overheating!'] },
  relieved:  { emote: 'wiggle', voice: 'up', ms: 1800, big: true, lines: ['Ahh. Much better.', 'Sealed up tight!', 'Nothing gets in now.'] },
};
// Signature parts each have their own line (used instead of the mood's pool).
export const FEEL_SIG_LINES = {
  warlordBlade: 'Mow THIS, lawn boss.',
  mowerDeck: 'Grass-proof. Me.',
  leviathanCoil: 'I hum like the deep.',
  abyssalLens: 'I can see *everything*.',
  sleighCannon: 'Ho ho… pew.',
  naughtyList: 'Checking it twice.',
  kernelSpike: 'sudo smash.',
  rootShell: 'I have root access.',
  meltdownCore: 'Warm. VERY warm.',
  halfLifeLens: 'Glowing eyes. Cool.',
  airHorn: 'HOOOONK.',
  bigRigPlating: 'Eighteen wheels of me.',
  cryoLance: 'Stay frosty.',
  indexLens: 'Filed under: awesome.',
  thornWhip: 'Prickly. Like me.',
  heartwoodCore: 'I have a heart now!',
  lightningRod: 'Bring the storm.',
  staticShell: 'Bzzt. Untouchable.',
  skyhookCore: 'Going up!',
  orbitLens: 'I can see my house.',
};
// Slot flavour lines, mixed into the happy and ecstatic pools when that slot gets the upgrade.
export const FEEL_SLOT_LINES = {
  arm: ['Pew pew!'], chassis: ['Feels roomy.'], core: ['I\'m VIBRATING.'], sensor: ['So crisp!'], utility: ['Handy!'],
};
// Story logs that are about Scrappy itself: a quiet "…huh." after reading-worthy news.
export const FEEL_STORY = ['boss2', 'boss3', 'boss4', 'boss6', 'boss8', 'boss9'];

// ---- Achievements (plan: Achievements, before Chapter 2) ----
// Each one gives a tiny permanent bonus to one stat, matched to its theme: bosses → Crit, combat →
// Attack, levels → XP Gain, loot → Loot Find, rollers & salvage → Scrap Gain, Outpost → Max HP,
// Hydroponics → Regen, hidden ones → Atk Speed. Max HP, Attack and Regen are a % of the total; the
// others are already percentages and get ACH_PCT points. Noticeable, never needed to break a gate.
// `done(state)` is checked about once a second (achievements.js); `hidden` shows as ??? until earned.
export const ACH_PCT = 0.5;
export const ACH_CATS = [
  { id: 'boss', name: 'Bosses' }, { id: 'combat', name: 'Combat' }, { id: 'progress', name: 'Progress' },
  { id: 'loot', name: 'Loot' }, { id: 'scrap', name: 'Rollers & salvage' }, { id: 'outpost', name: 'Outpost' },
  { id: 'hydro', name: 'Hydroponics' }, { id: 'exped', name: 'Expeditions', ch: 2 }, { id: 'fw', name: 'Firmware', ch: 2 },
  { id: 'hidden', name: 'Hidden' },
];
// Chapter 2 (plan C2.0–C2.2): Expeditions → Loot Find (the Crawler finds things), Firmware → XP Gain.
const ACH_STAT = { boss: 'crit', combat: 'atk', progress: 'xp', loot: 'find', scrap: 'scrap', outpost: 'hp', hydro: 'regen', exped: 'find', fw: 'xp', hidden: 'spd' };
// Chapter 2 helpers: its elites, the Firmware patches of one kind, and every patch of a ring at its max.
const ch2Elites = s => ZONES.slice(CH1_ZONES).filter((_, i) => (s.elites[CH1_ZONES + i] || 0) > 0).length;
const patchesOf = kind => Object.keys(FIRMWARE).filter(id => FIRMWARE[id].kind === kind);
const patchesIn = (s, kind) => patchesOf(kind).filter(id => (s.fw.lv[id] || 0) > 0).length;
const ringDone = (s, r) => Object.entries(FIRMWARE).filter(([, P]) => P.ring === r).every(([id, P]) => (s.fw.lv[id] || 0) >= (P.max || 1));
// Best rarity ever held: the lifetime record, or anything in cargo / equipped right now.
export const bestRarity = s => Math.max(s.life.bestR, ...[...s.inv, ...Object.values(s.equipped)].map(it => (it ? it.r : -1)));
const finaleOf = z => [CH1_ZONES - 1, 9].indexOf(z);   // chapter a finale boss ends (0-based), else -1
const bossAch = (z, id, name) => ({ id, cat: 'boss', icon: ALL_ZONES[z].boss.icon, name, zone: z,
  text: `Destroy ${ALL_ZONES[z].boss.name}${finaleOf(z) >= 0 ? ` and finish Chapter ${finaleOf(z) + 1}` : ''}`, done: s => (s.mastery[z] || 0) > 0 });
const rarAch = (r, id, name) => ({ id, cat: 'loot', icon: '📦', name, text: `Find a ${RARITIES[r].name} part`, done: s => bestRarity(s) >= r });
// For the Achievements page: `detail` is a line of flavour, `hint` stands in for it while a hidden one
// is still ???, and `prog(s)` / `goal` draw a progress bar for the countable ones.
const count = (goal, prog) => ({ goal, prog });
const ACH_INFO = {
  boss0: { detail: "The Warlord's reign over the cul-de-sac is over. The grass can grow again." },
  boss1: { detail: "Something that big shouldn't fit in a sewer. It doesn't anymore." },
  boss2: { detail: "Santa-Tron's naughty list has been permanently archived." },
  boss3: { detail: 'Every bug has a source. You found this one and unplugged it.' },
  boss4: { detail: 'The core is cold and the alarms are quiet. Chapter 1, done.' },
  boss5: { detail: 'Six lanes cleared. The road out of the city is open.' },
  boss6: { detail: 'Overdue, and permanently checked out.' },
  boss7: { detail: 'Pruned. Gently. Mostly.' },
  boss8: { detail: 'This concludes our broadcast.' },
  boss9: { detail: 'Top of the elevator, top of the world. Chapter 2, done.' },
  mastery: { detail: "You've fought it so often you could write its patch notes.", ...count(4, s => Math.max(0, ...Object.values(s.mastery).map(masteryTier))) },
  kills1: { detail: 'A thousand machines, one tidy pile.', ...count(1000, s => s.totalKills) },
  kills2: { detail: 'You could open a scrapyard. You basically have.', ...count(10000, s => s.totalKills) },
  kills3: { detail: 'Somewhere, a factory is running out of robots.', ...count(50000, s => s.totalKills) },
  crits: { detail: 'Right between the bolts. A thousand times.', ...count(1000, s => s.life.crits) },
  elites: { detail: "Every zone's toughest has met Scrappy, and lost.", ...count(CH1_ZONES, s => ZONES.slice(0, CH1_ZONES).filter((_, z) => (s.elites[z] || 0) > 0).length) },
  lv10: { detail: 'All systems online. Mostly.', ...count(10, s => s.level) },
  lv25: { detail: 'Battery at 100%. Ego at 110%.', ...count(25, s => s.level) },
  lv50: { detail: 'Running hotter than the warranty allows.', ...count(50, s => s.level) },
  mil: { detail: 'Built to survive a war. Now it has to survive Scrappy.' },
  proto: { detail: 'No manual, no warranty, lots of blinking lights.' },
  precursor: { detail: 'Older than the ruins it was buried in. Still works.' },
  sigs: { detail: 'Every boss drops a part with its own look. You keep them all.', ...count(5, s => Object.keys(s.sigsFound).length) },
  rollers1: { detail: 'Fifty rolling pieces of junk: all present, all smashed.', ...count(50, s => s.rollers) },
  rollers2: { detail: 'Nothing rolls past Scrappy anymore.', ...count(500, s => s.rollers) },
  rush: { detail: 'Traffic was heavy. Scrappy was heavier.', ...count(25, s => s.happenings.best.rollRush || 0) },
  salvage: { detail: "One drone's junk is the same drone's scrap.", ...count(500, s => s.salvaged) },
  retune: { detail: 'A twist of a dial, a whole new part.', ...count(5, s => s.workshop.retunes) },
  reforge: { detail: 'Melt it down, hammer it out, try again.', ...count(10, s => s.workshop.reforges) },
  fuse: { detail: 'Parts go in, one better part comes out.', ...count(25, s => s.workshop.fused) },
  builder: { detail: 'The Outpost is starting to look like a town.', ...count(5, s => Math.max(0, ...Object.values(s.outpost))) },
  harvest: { detail: "Plants in a wasteland. Scrappy's proudest work.", ...count(10, s => s.hydro.harvests) },
  hybrid: { detail: 'Two seeds, one trough, something new.' },
  grafts: { detail: 'Half machine, half plant, fully weird.', ...count(5, s => s.workshop.grafts || 0) },
  book: { detail: 'Every seed catalogued, pressed and labelled.', ...count(Object.keys(SEEDS).length, s => s.hydro.found.length) },
  // Chapter 2
  elites2: { detail: 'From the toll booth to the airlock, nobody stopped Scrappy.', ...count(5, ch2Elites) },
  kills4: { detail: 'One hundred thousand machines, sorted by size.', ...count(100000, s => s.totalKills) },
  lv75: { detail: 'The fans are loud. The fans are always loud now.', ...count(75, s => s.level) },
  lv100: { detail: 'Three digits. The display had to be replaced.', ...count(100, s => s.level) },
  crawler1: { detail: 'The big guy went out, and the big guy came back.' },
  crawler2: { detail: 'The Crawler knows every pothole by name.', ...count(25, s => s.exped.runs) },
  crawler3: { detail: 'Somewhere out there, tyre tracks spell "Scrappy".', ...count(100, s => s.exped.runs) },
  mats: { detail: 'The Bay is mostly crates now. Scrappy likes crates.', ...count(1000, s => s.life.mats) },
  module: { detail: 'Every bolt upgraded, every panel welded twice.', ...count(5, s => Math.max(0, ...Object.values(s.exped.mods))) },
  contacts: { detail: "Everyone still on the air knows Scrappy's call sign.", ...count(Object.keys(CONTACTS).length, s => s.exped.contacts.length) },
  trades: { detail: 'Junk goes out, good stuff comes back. Business!', ...count(10, s => s.exped.traded) },
  patch1: { detail: 'Downloading… installing… do not turn off your drone.' },
  track10: { detail: 'Release notes: everything.', ...count(10, s => Math.max(0, ...patchesOf('stat').map(id => s.fw.lv[id] || 0))) },
  keys: { detail: 'Every socket on the main board, filled.', ...count(patchesOf('key').length, s => patchesIn(s, 'key')) },
  hazards: { detail: 'Spores, static, vacuum: none of it gets in.', ...count(patchesOf('hazard').length, s => patchesIn(s, 'hazard')) },
  ring: { detail: 'No pending updates. For now.' },
  lifer: { detail: 'Twenty-five hours. Scrappy has a favourite rock now.', hint: 'Keep salvaging. Long after it stops being new.' },
  flawless: { detail: 'Not a scratch on the paint.', hint: 'Some boss fights end cleaner than others. Like, really clean.' },
  stubborn: { detail: 'Rebooting is just a long blink.', hint: 'Getting knocked down is part of the job. A lot of getting knocked down.' },
  veteran: { detail: 'Ten hours of salvage. Scrappy has stories now.', hint: "Nothing to do but keep salvaging. It'll come." },
};
export const ACHIEVEMENTS = [
  bossAch(0, 'boss0', 'Lawn Order'),
  bossAch(1, 'boss1', 'Deep Clean'),
  bossAch(2, 'boss2', 'Closing Time'),
  bossAch(3, 'boss3', 'Root Cause'),
  bossAch(4, 'boss4', 'Cooldown'),
  bossAch(5, 'boss5', 'Road Rage'),
  bossAch(6, 'boss6', 'Late Fees'),
  bossAch(7, 'boss7', 'Weed Control'),
  bossAch(8, 'boss8', 'Off the Air'),
  bossAch(9, 'boss9', 'Going Up'),
  { id: 'mastery', cat: 'boss', icon: '🏅', name: 'Mastermind', text: 'Reach mastery IV on any boss',
    done: s => Object.values(s.mastery).some(k => masteryTier(k) >= 4) },
  { id: 'kills1', cat: 'combat', icon: '⚔️', name: 'Scrap Heap', text: 'Destroy 1,000 machines', done: s => s.totalKills >= 1000 },
  { id: 'kills2', cat: 'combat', icon: '⚔️', name: 'Junkyard', text: 'Destroy 10,000 machines', done: s => s.totalKills >= 10000 },
  { id: 'kills3', cat: 'combat', icon: '⚔️', name: 'Wrecking Crew', text: 'Destroy 50,000 machines', done: s => s.totalKills >= 50000 },
  { id: 'crits', cat: 'combat', icon: '🎯', name: 'Sweet Spot', text: 'Land 1,000 critical hits', done: s => s.life.crits >= 1000 },
  { id: 'elites', cat: 'combat', icon: '★', name: 'Elite Hunter', text: `Defeat all ${CH1_ZONES} Chapter 1 elites`,
    done: s => ZONES.slice(0, CH1_ZONES).every((_, z) => (s.elites[z] || 0) > 0) },
  { id: 'lv10', cat: 'progress', icon: '⬆️', name: 'Booted Up', text: 'Reach drone level 10', done: s => s.level >= 10 },
  { id: 'lv25', cat: 'progress', icon: '⬆️', name: 'Fully Charged', text: 'Reach drone level 25', done: s => s.level >= 25 },
  { id: 'lv50', cat: 'progress', icon: '⬆️', name: 'Overclocked', text: 'Reach drone level 50', done: s => s.level >= 50 },
  rarAch(3, 'mil', 'Mil-Spec'),
  rarAch(4, 'proto', 'Experimental'),
  rarAch(5, 'precursor', 'Ancient Tech'),
  { id: 'sigs', cat: 'loot', icon: '✦', name: 'Collector', text: 'Find 5 different signature parts', done: s => Object.keys(s.sigsFound).length >= 5 },
  { id: 'rollers1', cat: 'scrap', icon: '🔩', name: 'Roll Call', text: 'Smash 50 rollers', done: s => s.rollers >= 50 },
  { id: 'rollers2', cat: 'scrap', icon: '🔩', name: 'Steamroller', text: 'Smash 500 rollers', done: s => s.rollers >= 500 },
  { id: 'rush', cat: 'scrap', icon: '🛞', name: 'Rush Hour', text: 'Smash 25 rollers in one Roll Rush', done: s => (s.happenings.best.rollRush || 0) >= 25 },
  { id: 'salvage', cat: 'scrap', icon: '♻️', name: 'Strip Mine', text: 'Salvage 500 parts', done: s => s.salvaged >= 500 },
  { id: 'retune', cat: 'outpost', icon: '🛠️', name: 'Rewired', text: 'Retune 5 parts', done: s => s.workshop.retunes >= 5 },
  { id: 'reforge', cat: 'outpost', icon: '🛠️', name: 'Forged Anew', text: 'Re-forge 10 parts', done: s => s.workshop.reforges >= 10 },
  { id: 'fuse', cat: 'outpost', icon: '♻️', name: 'Fusion Power', text: 'Fuse 25 parts', done: s => s.workshop.fused >= 25 },
  { id: 'builder', cat: 'outpost', icon: '🏗️', name: 'Master Builder', text: 'Raise an Outpost building to level 5',
    done: s => Object.values(s.outpost).some(l => l >= 5) },
  { id: 'harvest', cat: 'hydro', icon: '🌿', name: 'Green Thumb', text: 'Harvest 10 plants', done: s => s.hydro.harvests >= 10 },
  { id: 'hybrid', cat: 'hydro', icon: '🧬', name: 'Cross-Pollinated', text: 'Cross a hybrid', done: s => (s.hydro.hybrids || 0) >= 1 },
  { id: 'grafts', cat: 'hydro', icon: '🌱', name: 'Grafted', text: 'Graft 5 parts', done: s => (s.workshop.grafts || 0) >= 5 },
  { id: 'book', cat: 'hydro', icon: '📗', name: 'Seed Keeper', text: 'Complete the seed book', done: s => s.hydro.found.length >= Object.keys(SEEDS).length },
  { id: 'flawless', cat: 'hidden', hidden: true, icon: '🛡️', name: 'Untouchable', text: 'Destroy a boss without taking a hit', done: s => s.life.flawless > 0 },
  { id: 'stubborn', cat: 'hidden', hidden: true, icon: '🔁', name: 'Stubborn', text: 'Reboot 25 times', done: s => s.deaths >= 25 },
  { id: 'veteran', cat: 'hidden', hidden: true, icon: '⏳', name: 'Old Timer', text: 'Play for 10 hours', done: s => s.playTime >= 10 * 3600 },
  // Chapter 2
  { id: 'elites2', ch: 2, cat: 'combat', icon: '★', name: 'Big Game', text: 'Defeat all 5 Chapter 2 elites', done: s => ch2Elites(s) >= 5 },
  { id: 'kills4', ch: 2, cat: 'combat', icon: '⚔️', name: 'Recycling Plant', text: 'Destroy 100,000 machines', done: s => s.totalKills >= 100000 },
  { id: 'lv75', ch: 2, cat: 'progress', icon: '⬆️', name: 'Redline', text: 'Reach drone level 75', done: s => s.level >= 75 },
  { id: 'lv100', ch: 2, cat: 'progress', icon: '⬆️', name: 'Triple Digits', text: 'Reach drone level 100', done: s => s.level >= 100 },
  { id: 'crawler1', ch: 2, cat: 'exped', icon: '🚜', name: 'Road Trip', text: 'Bring the Crawler home from a run', done: s => s.exped.runs >= 1 },
  { id: 'crawler2', ch: 2, cat: 'exped', icon: '🚜', name: 'Long Haul', text: 'Finish 25 Crawler runs', done: s => s.exped.runs >= 25 },
  { id: 'crawler3', ch: 2, cat: 'exped', icon: '🚜', name: 'Road Warrior', text: 'Finish 100 Crawler runs', done: s => s.exped.runs >= 100 },
  { id: 'mats', ch: 2, cat: 'exped', icon: '📦', name: 'Stockpile', text: 'Collect 1,000 materials', done: s => s.life.mats >= 1000 },
  { id: 'module', ch: 2, cat: 'exped', icon: '🔧', name: 'Fully Loaded', text: `Raise a Crawler module to level ${MODULE_MAX}`,
    done: s => Object.values(s.exped.mods).some(l => l >= MODULE_MAX) },
  { id: 'contacts', ch: 2, cat: 'exped', icon: '📻', name: 'Pen Pals', text: `Find all ${Object.keys(CONTACTS).length} Signal contacts`,
    done: s => s.exped.contacts.length >= Object.keys(CONTACTS).length },
  { id: 'trades', ch: 2, cat: 'exped', icon: '🤝', name: 'Trade Route', text: 'Complete 10 trades', done: s => s.exped.traded >= 10 },
  { id: 'patch1', ch: 2, cat: 'fw', icon: '💾', name: 'Patched In', text: 'Install a Firmware patch', done: s => Object.keys(s.fw.lv).length > 0 },
  { id: 'track10', ch: 2, cat: 'fw', icon: '💾', name: 'Maxed Out', text: 'Raise a Firmware stat track to level 10',
    done: s => patchesOf('stat').some(id => (s.fw.lv[id] || 0) >= 10) },
  { id: 'keys', ch: 2, cat: 'fw', icon: '🔑', name: 'Master Key', text: `Install all ${patchesOf('key').length} keystones`,
    done: s => patchesIn(s, 'key') >= patchesOf('key').length },
  { id: 'hazards', ch: 2, cat: 'fw', icon: '🛡️', name: 'Sealed Tight', text: `Install all ${patchesOf('hazard').length} hazard patches`,
    done: s => patchesIn(s, 'hazard') >= patchesOf('hazard').length },
  { id: 'ring', ch: 2, cat: 'fw', icon: '💿', name: 'Clean Install', text: 'Max every patch in one Firmware ring',
    done: s => FW_RINGS.some((_, r) => ringDone(s, r)) },
  { id: 'lifer', ch: 2, cat: 'hidden', hidden: true, icon: '⌛', name: 'Lifer', text: 'Play for 25 hours', done: s => s.playTime >= 25 * 3600 },
].filter(a => (a.zone == null || a.zone < ZONES.length)).map(a => ({ ...a, ...ACH_INFO[a.id], stat: ACH_STAT[a.cat] }));
export const achOf = id => ACHIEVEMENTS.find(a => a.id === id);
// Stat → bonus from the achievements earned, e.g. { atk: 1.5, crit: 2 }.
export function achBonus(s) {
  const b = {};
  for (const id of (s.ach && s.ach.got) || []) { const a = achOf(id); if (a) b[a.stat] = (b[a.stat] || 0) + ACH_PCT; }
  return b;
}
