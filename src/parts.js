// Named parts: the catalog, drop rules and stars. Pure data and formulas — sim.js rolls the drops.
// Affixes and crates come in a later build step (see plan.md, Phase 3). Draft by Claude; edit freely.
//
// A part is the same item every time it drops, except for its rolled affixes:
//   name, flavor     fixed text
//   from             where it drops: an enemy name, 'boss', or 'starter' (the kit you begin with)
//   zone             zone index (ZONES)
//   slot             equipment slot (SLOTS); arms also have a damage type `dmg`
//   tier             index into TIERS (fixed — there is no rarity roll)
//   fx               signature effect(s): [{ id, v }] from EFFECTS (data.js); stars will raise `v`
// Base stats come from the slot formula at the part's item level × the tier's multiplier.

import { ZONES, SLOTS, BOSS_ILVL, EFFECTS, killScrap } from './data.js';

export const TIERS = [
  { id: 'salvaged',  name: 'Salvaged',  color: '#9aa0a8', mult: 1.2, affixCap: 1 },
  { id: 'milspec',   name: 'Mil-Spec',  color: '#4ea8ff', mult: 1.8, affixCap: 2 },
  { id: 'prototype', name: 'Prototype', color: '#b07cff', mult: 2.5, affixCap: 3 },
  { id: 'precursor', name: 'Precursor', color: '#ffb830', mult: 3.4, affixCap: 3, elite: true },
];
const [SAL, MIL, PRO, PRE] = [0, 1, 2, 3];

// Item level is fixed by the source: stage 8 of the zone for enemy parts, the boss stage + BOSS_ILVL
// for boss parts. Re-forge (later) raises it.
export const partIlvl = p => p.from === 'starter' ? 1 : p.from === 'boss' ? p.zone * 10 + 10 + BOSS_ILVL : p.zone * 10 + 8;

export const PARTS = {
  nailDriver:     { zone: 0, from: 'starter', slot: 'arm', dmg: 'kinetic', tier: SAL, name: 'Bent Nail Driver',
                    flavor: 'Found it in a drawer. It mostly works.', fx: [] },

  // ---------------- 🏚️ Suburb Ruins ----------------
  nestTorch:      { zone: 0, from: 'Rust Rat', slot: 'arm', dmg: 'thermal', tier: SAL, name: 'Nest Torch',
                    flavor: 'Lined with stolen insulation. It burns fast.', fx: [{ id: 'burnOnHit', v: 15 }] },
  gnawedWire:     { zone: 0, from: 'Rust Rat', slot: 'sensor', tier: SAL, name: 'Gnawed Wire',
                    flavor: 'Still sparks. Sometimes.', fx: [{ id: 'stunOnHit', v: 5 }] },
  chargingProng:  { zone: 0, from: 'Feral Roomba', slot: 'arm', dmg: 'electric', tier: SAL, name: 'Charging Prong',
                    flavor: 'It found the dock. Then the dock found you.', fx: [{ id: 'shockOnHit', v: 10 }] },
  dustBin:        { zone: 0, from: 'Feral Roomba', slot: 'utility', tier: SAL, name: 'Dust Bin',
                    flavor: 'Crumbs, coins and one wedding ring.', fx: [{ id: 'scrapAdd', v: 15 }] },
  trimmerSpool:   { zone: 0, from: 'Lawn Drone', slot: 'arm', dmg: 'kinetic', tier: SAL, name: 'Trimmer Spool',
                    flavor: 'Whirrs twice for every swing.', fx: [{ id: 'chain', v: 8 }] },
  rotorHub:       { zone: 0, from: 'Lawn Drone', slot: 'core', tier: MIL, name: 'Rotor Hub',
                    flavor: 'Spins up. Never spins down.', fx: [{ id: 'rampAtk', v: 2 }] },
  warlordBlade:   { zone: 0, from: 'boss', slot: 'arm', dmg: 'electric', tier: MIL, name: "Warlord's Blade",
                    flavor: 'A mower blade on a stick, held like a sceptre.', fx: [{ id: 'bossDmg', v: 25 }] },
  rotaryDeck:     { zone: 0, from: 'boss', slot: 'chassis', tier: PRO, name: 'Rotary Deck',
                    flavor: 'It never stopped mowing.', fx: [{ id: 'corrodeOnHurt', v: 50 }, { id: 'hpPct', v: 10 }] },
  warlordEye:     { zone: 0, from: 'boss', slot: 'sensor', tier: PRE, name: "Warlord's Eye",
                    flavor: 'It counted every blade of grass. Then it counted you.', fx: [{ id: 'thirdCrit', v: 1 }] },

  // ---------------- 🚇 Flooded Metro ----------------
  eelBattery:     { zone: 1, from: 'Sewer Eel', slot: 'core', tier: SAL, name: 'Eel Battery',
                    flavor: "Still twitches when it's wet.", fx: [{ id: 'discharge', v: 60 }] },
  eelWhip:        { zone: 1, from: 'Sewer Eel', slot: 'arm', dmg: 'electric', tier: MIL, name: 'Eel Whip',
                    flavor: 'Slippery to hold. Worse to be hit by.', fx: [{ id: 'shockOnHit', v: 20 }] },
  barnaclePlating:{ zone: 1, from: 'Barnacle Bot', slot: 'chassis', tier: SAL, name: 'Barnacle Plating',
                    flavor: "Something still lives in it. It's on your side.", fx: [{ id: 'dmgTaken', v: 8 }] },
  brineSprayer:   { zone: 1, from: 'Barnacle Bot', slot: 'arm', dmg: 'corrosive', tier: SAL, name: 'Brine Sprayer',
                    flavor: 'Salt water, under pressure, forever.', fx: [{ id: 'corrodeOnHit', v: 20 }] },
  turnstileCounter:{ zone: 1, from: 'Turnstile Mimic', slot: 'utility', tier: SAL, name: 'Turnstile Counter',
                    flavor: 'Click. Click. Click. Every kill counted.', fx: [{ id: 'xpAdd', v: 15 }] },
  fareGate:       { zone: 1, from: 'Turnstile Mimic', slot: 'chassis', tier: MIL, name: 'Fare Gate',
                    flavor: 'No ticket, no entry. It pushes back.', fx: [{ id: 'thorns', v: 30 }] },
  boilerHarpoon:  { zone: 1, from: 'boss', slot: 'arm', dmg: 'thermal', tier: MIL, name: 'Boiler Harpoon',
                    flavor: 'Fired from a steam pipe the Leviathan swallowed.', fx: [{ id: 'burnOnHit', v: 25 }] },
  abyssalLens:    { zone: 1, from: 'boss', slot: 'sensor', tier: PRO, name: 'Abyssal Lens',
                    flavor: 'It has never seen sunlight. It sees you fine.', fx: [{ id: 'critDmg', v: 60 }] },
  leviathanCoil:  { zone: 1, from: 'boss', slot: 'core', tier: PRE, name: 'Leviathan Coil',
                    flavor: 'Static builds in the deep.', fx: [{ id: 'shockPulse', v: 200 }] },

  // ---------------- 🏬 Dead Mall ----------------
  displayArm:     { zone: 2, from: 'Mannequin', slot: 'arm', dmg: 'kinetic', tier: SAL, name: 'Display Arm',
                    flavor: 'Posed mid-wave for eleven years.', fx: [{ id: 'freshDmg', v: 25 }] },
  glassEyes:      { zone: 2, from: 'Mannequin', slot: 'sensor', tier: SAL, name: 'Glass Eyes',
                    flavor: 'They follow you around the room.', fx: [{ id: 'findAdd', v: 15 }] },
  handrailBelt:   { zone: 2, from: 'Escalator Wurm', slot: 'chassis', tier: MIL, name: 'Handrail Belt',
                    flavor: 'Keeps moving, no matter what.', fx: [{ id: 'regenPct', v: 30 }] },
  stepGrinder:    { zone: 2, from: 'Escalator Wurm', slot: 'arm', dmg: 'corrosive', tier: MIL, name: 'Step Grinder',
                    flavor: 'Mind the gap.', fx: [{ id: 'corrodeOnHit', v: 30 }] },
  stunBaton:      { zone: 2, from: 'Mall-Cop Bot', slot: 'arm', dmg: 'signal', tier: SAL, name: 'Stun Baton',
                    flavor: 'Mall policy: no loitering.', fx: [{ id: 'stunOnHit', v: 10 }] },
  clearanceTag:   { zone: 2, from: 'Mall-Cop Bot', slot: 'utility', tier: MIL, name: 'Clearance Tag',
                    flavor: 'Everything must go.', fx: [{ id: 'scrapAdd', v: 35 }] },
  chimneyFlue:    { zone: 2, from: 'boss', slot: 'core', tier: MIL, name: 'Chimney Flue',
                    flavor: 'Warm air, rising forever.', fx: [{ id: 'repairPulse', v: 4 }] },
  naughtyList:    { zone: 2, from: 'boss', slot: 'utility', tier: PRO, name: 'Naughty List',
                    flavor: 'He checked it twice.', fx: [{ id: 'bossTime', v: 8 }] },
  sleighCannon:   { zone: 2, from: 'boss', slot: 'arm', dmg: 'signal', tier: PRE, name: 'Sleigh Cannon',
                    flavor: 'Delivers to every address.', fx: [{ id: 'allWeak', v: 1 }] },

  // ---------------- 🖥️ Server Farm ----------------
  forkBomb:       { zone: 3, from: 'Daemon', slot: 'arm', dmg: 'signal', tier: MIL, name: 'Fork Bomb',
                    flavor: 'It copies itself. So do your hits.', fx: [{ id: 'chain', v: 20 }] },
  zombieProcess:  { zone: 3, from: 'Daemon', slot: 'core', tier: SAL, name: 'Zombie Process',
                    flavor: 'Killed years ago. Still running.', fx: [{ id: 'regenPct', v: 25 }] },
  silkCable:      { zone: 3, from: 'Cable Spider', slot: 'utility', tier: SAL, name: 'Silk Cable',
                    flavor: 'Strong enough to hang a server rack.', fx: [{ id: 'findAdd', v: 20 }] },
  webShooter:     { zone: 3, from: 'Cable Spider', slot: 'arm', dmg: 'electric', tier: MIL, name: 'Web Shooter',
                    flavor: 'Sticky, and conductive.', fx: [{ id: 'stunOnHit', v: 12 }] },
  heatSink:       { zone: 3, from: 'Fan Swarm', slot: 'chassis', tier: SAL, name: 'Heat Sink',
                    flavor: 'Rated for 90°C. Survived 400.', fx: [{ id: 'dmgTaken', v: 10 }] },
  swarmBlade:     { zone: 3, from: 'Fan Swarm', slot: 'arm', dmg: 'kinetic', tier: SAL, name: 'Swarm Blade',
                    flavor: 'A thousand tiny cuts, very fast.', fx: [{ id: 'executeDmg', v: 30 }] },
  rootAccess:     { zone: 3, from: 'boss', slot: 'sensor', tier: MIL, name: 'Root Access',
                    flavor: 'Every flag, forever true.', fx: [{ id: 'statusDur', v: 50 }] },
  kernelSpike:    { zone: 3, from: 'boss', slot: 'arm', dmg: 'signal', tier: PRO, name: 'Kernel Spike',
                    flavor: 'Ring zero. No appeal.', fx: [{ id: 'atkPct', v: 20 }, { id: 'shockOnHit', v: 20 }] },
  sudoShell:      { zone: 3, from: 'boss', slot: 'chassis', tier: PRE, name: 'sudo Shell',
                    flavor: 'Permission denied.', fx: [{ id: 'firstBlock', v: 1 }, { id: 'lastStand', v: 1 }] },

  // ---------------- ☢️ Reactor Zone ----------------
  glowJar:        { zone: 4, from: 'Glow Slime', slot: 'core', tier: MIL, name: 'Glow Jar',
                    flavor: "Don't drink it. Don't even look at it.", fx: [{ id: 'discharge', v: 100 }] },
  slimeCoat:      { zone: 4, from: 'Glow Slime', slot: 'chassis', tier: SAL, name: 'Slime Coat',
                    flavor: 'Anything that bites it regrets it.', fx: [{ id: 'corrodeOnHurt', v: 30 }] },
  hazmatVisor:    { zone: 4, from: 'Hazmat Husk', slot: 'sensor', tier: MIL, name: 'Hazmat Visor',
                    flavor: 'Rated for the end of the world. It was right.', fx: [{ id: 'critDmg', v: 40 }] },
  leadApron:      { zone: 4, from: 'Hazmat Husk', slot: 'chassis', tier: MIL, name: 'Lead Apron',
                    flavor: 'Heavy enough to stop almost anything.', fx: [{ id: 'hpPct', v: 20 }] },
  geigerClicker:  { zone: 4, from: 'Geiger Hound', slot: 'utility', tier: MIL, name: 'Geiger Clicker',
                    flavor: 'Clicks faster near anything worth killing.', fx: [{ id: 'xpAdd', v: 25 }] },
  houndJaw:       { zone: 4, from: 'Geiger Hound', slot: 'arm', dmg: 'kinetic', tier: MIL, name: 'Hound Jaw',
                    flavor: "It doesn't let go.", fx: [{ id: 'executeDmg', v: 50 }, { id: 'chain', v: 10 }] },
  meltdownCore:   { zone: 4, from: 'boss', slot: 'core', tier: PRO, name: 'Meltdown Core',
                    flavor: 'Critical mass, barely contained.', fx: [{ id: 'atkPct', v: 25 }, { id: 'burnOnHit', v: 20 }] },
  controlRod:     { zone: 4, from: 'boss', slot: 'arm', dmg: 'electric', tier: PRO, name: 'Control Rod',
                    flavor: 'Pulled out the moment it all went wrong.', fx: [{ id: 'shockOnHit', v: 40 }] },
  halfLifeLens:   { zone: 4, from: 'boss', slot: 'sensor', tier: PRE, name: 'Half-Life Lens',
                    flavor: 'It decays. So do they.', fx: [{ id: 'burnOnCrit', v: 50 }, { id: 'statusDur', v: 100 }] },
};
for (const k in PARTS) PARTS[k].id = k;

export const partsFrom = (zone, from) => Object.values(PARTS).filter(p => p.zone === zone && p.from === from);
export const isPrecursor = p => p.tier === PRE;

// ---------------- Drops ----------------
// Normal enemies: DROP_CHANCE per kill (× Loot Find), guaranteed after DRY_MAX kills without one.
// Bosses: BOSS_DROP per kill (× Loot Find) for one of their non-Precursor parts, plus a separate
// Precursor roll that grows with mastery and is guaranteed by the PRE_PITY-th kill since the last one.
export const DROP_CHANCE = 0.015;
export const DRY_MAX = 120;
export const BOSS_DROP = 0.12;
export const PRE_CHANCE = [0.01, 0.012, 0.015, 0.02, 0.03];   // by mastery tier
export const PRE_PITY = 40;
// Which part drops, given that one does: Salvaged 3 : Mil-Spec 1 from enemies; Mil-Spec 2 : Prototype 1 from bosses.
export const dropWeight = p => p.from === 'boss' ? [0, 2, 1, 0][p.tier] : [3, 1, 0, 0][p.tier];
// What a kill can drop: [{ part, chance }] given that a part drops (sums to 1).
export function dropPool(zone, from) {
  const ps = partsFrom(zone, from).filter(p => dropWeight(p) > 0);
  const tot = ps.reduce((a, p) => a + dropWeight(p), 0);
  return ps.map(p => ({ part: p, chance: dropWeight(p) / tot }));
}
export const precursorOf = zone => partsFrom(zone, 'boss').find(isPrecursor);

// ---------------- Stars ----------------
// A copy of a part you own adds toward its next star. ★2/★3/★4/★5 take 1/2/3/4 copies (Precursor:
// half, rounded up). Each star past ★1 raises its effects by STAR_FX. Copies past ★5 become scrap.
export const MAX_STARS = 5;
const STAR_COPIES = [1, 2, 3, 4];
export const starCopies = (p, stars) => Math.ceil(STAR_COPIES[stars - 1] / (isPrecursor(p) ? 2 : 1));
export const STAR_FX = 0.15;
export const starMult = stars => 1 + STAR_FX * (stars - 1);
export const copyScrap = p => 3 * killScrap(partIlvl(p), p.from === 'boss');

// The item a game system works with: catalog part + what the player has done to it.
//   { id, slot, dmg, tier, name, lvl (item level), up (upgrades), stars, copies, stats, fx }
// Effect values with fractional parts are kept to one decimal.
export function partItem(id, own = { stars: 1, copies: 0, up: 0 }) {
  const p = PARTS[id], lvl = partIlvl(p), m = TIERS[p.tier].mult;
  const base = SLOTS[p.slot].stats(lvl), stats = {};
  for (const k in base) stats[k] = base[k] * m;
  const sm = starMult(own.stars);
  return {
    id, slot: p.slot, dmg: p.dmg, tier: p.tier, name: p.name, lvl, up: own.up, stars: own.stars, copies: own.copies,
    stats, fx: p.fx.map(f => ({ id: f.id, v: Math.round(f.v * sm * 10) / 10 })),
  };
}

// ---------------- Affixes ----------------
// Rolled on each copy, all different on one part. `v` is rolled uniformly in [lo, hi] (rounded to
// `step`); roll quality = where it landed. Pools: weights per zone theme, plus `any` for every zone.
// Precursor parts also roll one from ELITE_AFFIXES.
export const AFFIXES = {
  atk:      { effect: 'atkPct',     lo: 4,  hi: 12, step: 1 },
  hp:       { effect: 'hpPct',      lo: 5,  hi: 15, step: 1 },
  crit:     { effect: 'critAdd',    lo: 2,  hi: 6,  step: 0.5 },
  spd:      { effect: 'spdAdd',     lo: 4,  hi: 12, step: 1 },
  regen:    { effect: 'regenPct',   lo: 10, hi: 30, step: 1 },
  scrap:    { effect: 'scrapAdd',   lo: 8,  hi: 20, step: 1 },
  find:     { effect: 'findAdd',    lo: 8,  hi: 20, step: 1 },
  xp:       { effect: 'xpAdd',      lo: 8,  hi: 20, step: 1 },
  boss:     { effect: 'bossDmg',    lo: 8,  hi: 20, step: 1 },
  weak:     { effect: 'weakDmg',    lo: 8,  hi: 20, step: 1 },
  critDmg:  { effect: 'critDmg',    lo: 15, hi: 40, step: 1 },
  fresh:    { effect: 'freshDmg',   lo: 15, hi: 35, step: 1 },
  execute:  { effect: 'executeDmg', lo: 15, hi: 35, step: 1 },
  ramp:     { effect: 'rampAtk',    lo: 1,  hi: 3,  step: 0.5 },
  chain:    { effect: 'chain',      lo: 4,  hi: 10, step: 1 },
  armor:    { effect: 'dmgTaken',   lo: 3,  hi: 8,  step: 1 },
  thorns:   { effect: 'thorns',     lo: 10, hi: 25, step: 1 },
  shock:    { effect: 'shockOnHit', lo: 5,  hi: 15, step: 1 },
  burn:     { effect: 'burnOnHit',  lo: 5,  hi: 15, step: 1 },
  corrode:  { effect: 'corrodeOnHit', lo: 5, hi: 15, step: 1 },
  stun:     { effect: 'stunOnHit',  lo: 3,  hi: 8,  step: 1 },
  spite:    { effect: 'corrodeOnHurt', lo: 10, hi: 25, step: 1 },
  zap:      { effect: 'discharge',  lo: 40, hi: 100, step: 5 },
  linger:   { effect: 'statusDur',  lo: 15, hi: 40, step: 1 },
};
export const ELITE_AFFIXES = {
  eliteCritDmg: { effect: 'critDmg',  lo: 40, hi: 80, step: 1 },
  eliteChain:   { effect: 'chain',    lo: 10, hi: 20, step: 1 },
  eliteTime:    { effect: 'bossTime', lo: 3,  hi: 6,  step: 0.5 },
  eliteAtk:     { effect: 'atkPct',   lo: 15, hi: 25, step: 1 },
};
// Weights. Common flat affixes appear everywhere; conditional ones are rarer; each zone leans on its theme.
export const AFFIX_POOLS = {
  any:  { atk: 10, hp: 10, crit: 8, spd: 8, regen: 6, boss: 3, weak: 3, critDmg: 3, armor: 3 },
  0: { thorns: 6, ramp: 4, burn: 5, scrap: 4 },                        // suburb: scrappy, hot, spiteful
  1: { shock: 7, corrode: 5, zap: 4, chain: 4 },                        // metro: water and wires
  2: { scrap: 7, find: 7, xp: 6, stun: 4, fresh: 4 },                   // mall: everything on sale
  3: { chain: 6, linger: 5, stun: 5, shock: 4 },                        // server farm: procs and glitches
  4: { burn: 6, corrode: 5, execute: 5, spite: 4, critDmg: 4 },         // reactor: decay and fallout
};
export const affixPool = zone => ({ ...AFFIX_POOLS.any, ...Object.fromEntries(
  Object.entries(AFFIX_POOLS[zone] || {}).map(([k, w]) => [k, (AFFIX_POOLS.any[k] || 0) + w])) });

// Sanity: every effect and source exists (thrown at load so typos show up at once).
for (const p of Object.values(PARTS)) {
  for (const f of p.fx) if (!EFFECTS[f.id]) throw new Error(`Part ${p.id}: unknown effect ${f.id}`);
  if (p.from !== 'boss' && p.from !== 'starter' && !ZONES[p.zone].enemies.some(e => e.name === p.from)) throw new Error(`Part ${p.id}: no enemy ${p.from} in zone ${p.zone}`);
}
for (const a of [...Object.values(AFFIXES), ...Object.values(ELITE_AFFIXES)]) {
  if (!EFFECTS[a.effect]) throw new Error(`Affix: unknown effect ${a.effect}`);
}
