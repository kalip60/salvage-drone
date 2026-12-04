// Persistent game state, save/load, migrations and export/import.
// `state` is a live binding: importers always see the current object, even after load() replaces it.

import { LOADOUT_COUNT, RARITIES, ZONES, EVENTS, TUTORIAL, TUTORIAL_DROPS, OBJECTIVES, OBJ_UNLOCKS, OBJ_OLD_BOSS_FROM,STORY, TIPS, SEEDS, TROUGHS, FIRST_SEED, HYDRO_ZONE,
  troughCount, regridTroughs, VAULT_ZONE, VAULT_SEEDS, ACHIEVEMENTS, CHAPTERS, SIGNATURES, MAT, MODULE_MAX, TOOLS, CONTACTS, runLength, FIRMWARE } from './data.js';
import { newTrack, cleanTrack } from './track.js';

// The key never changes again — the save format version lives inside the save (`v`).
export const SAVE_KEY = 'salvage-drone-mvp-v1';
export const BACKUP_KEY = SAVE_KEY + '-backup';
export const CURRENT_V = 19;
const EXPORT_PREFIX = 'SD1:';

const SLOT_KEYS = ['chassis', 'arm', 'core', 'sensor', 'utility'];
const emptyParts = () => Object.fromEntries(SLOT_KEYS.map(k => [k, null]));
export const newLoadouts = () =>
  Array.from({ length: LOADOUT_COUNT }, (_, i) => ({ name: `Set ${i + 1}`, parts: emptyParts(), trigger: 'never' }));

// Lifetime counters (plan: Achievements): crits landed, best single hit, scrap earned, best rarity ever
// held, bosses destroyed without taking a hit. Kept even when no achievement reads them yet, so later
// ones can count past play.
export const newLife = () => ({ crits: 0, bestHit: 0, scrap: 0, bestR: -1, flawless: 0, mats: 0 });

export const newHydro = () => ({ troughs: Array(TROUGHS).fill(null), seeds: {}, sap: {}, harvests: 0, found: [], hybrids: 0, packs: 0, vault: false, eliteSeeds: [] });

// Expeditions (plan C2.1): materials by MATERIALS id, Crawler module levels, the run out now
// ({ z, len, tools, left, time, mods } or null), the last plan (the Bay's planner starts from it), contacts
// found, trades in progress by contact ({ z, n, left }), each contact's picked material zone, and
// whether the next trade gets the Signal Booster's better rate.
export const newExped = () => ({ mats: {}, mods: { treads: 0, plating: 0, scanner: 0, cargo: 0 }, run: null, last: null,
  contacts: [], trades: {}, pick: {}, boost: false, runs: 0, traded: 0 });

// Firmware (plan C2.2): installed level by patch id, each installed keystone's picked option (0/1), and
// how many rings the player has seen (the sidebar badge flags a new one).
export const newFw = () => ({ lv: {}, key: {}, seen: 0 });

export function newState() {
  return {
    v: CURRENT_V,
    scrap: 0,
    level: 1,
    xp: 0,
    lvl: 1,          // current stage (global 1..MAX_LVL)
    maxLvl: 1,       // highest unlocked stage
    kills: 0,
    autoAdvance: true,
    autoSalvage: { rar: [], plain: true, sig: 'keep' },   // new drops matching this filter are salvaged on arrival (sim.autoSalvages)
    salvageFilter: { rar: [0, 1], plain: true, sig: 'keep' },  // what the cargo Salvage button scraps (sim.bulkSalvageList)
    equipped: emptyParts(),
    inv: [],
    nextId: 1,
    loadouts: newLoadouts(),
    activeLoadout: null,          // index of the last loadout applied, or null
    wall: { lvl: 0, fails: 0 },   // consecutive deaths / boss escapes at one stage
    farm: 0,                      // stage being farmed (repeat it, never auto-advance), or 0
    mastery: {},                  // zone index → kills of that zone's boss
    sigsFound: {},                // SIGNATURES key → copies ever found (the loot table previews found ones)
    elites: {},                   // zone index → kills of that zone's stage-5 elite (0/absent = first-defeat drop pending)
    tut: { drops: 0, step: 0, skipped: false, tips: [], shown: [] },   // first-run tutorial: fixed drops given, prompt step; TIPS ids seen; `sticky` TIPS shown
    obj: { i: 0, unlocks: [] },   // objectives strip: current goal index, UI it has unlocked so far
    story: { got: [], read: [] }, // story logs (STORY ids): recovered, already opened
    workshop: { retunes: 0, reforges: 0, fused: 0, grafts: 0, donors: 0 },   // Outpost uses (stats, and the objective)
    autoFuse: [],                 // rarity indexes the Recycler fuses on its own
    outpost: { workshop: 0, recycler: 0, depot: 0, hydro: 0 },   // Outpost building levels
    builds: {},                   // constructions in progress: building key → seconds left
    retune: null,                 // a paid retune waiting for the player's pick: { id, opts: [dmg, dmg] }
    hydro: newHydro(),            // Hydroponics (plan 5): troughs [{ sp, age } | null], seeds and sap by species
    exped: newExped(),            // Expeditions (plan C2.1); saves from before them start empty, no version bump
    fw: newFw(),                  // Firmware (plan C2.2); saves from before it start empty, no version bump
    totalKills: 0,
    bossKills: 0,
    bossEscapes: 0,
    deaths: 0,
    salvaged: 0,
    rollers: 0,      // scrap rollers smashed — a plain counter, defaults fill it in for older saves
    happenings: { seen: {}, best: {} },   // random events (happenings.js): times seen and best score, by EVENTS id
    playTime: 0,
    life: newLife(),              // lifetime counters for achievements; older saves start them at load, no version bump
    ach: { got: [], init: true }, // achievements earned (ACHIEVEMENTS ids); init false = a save from before them (achievements.js)
    track: newTrack(),            // balance tracking (track.js); saves from before it start one at load, no version bump
    fx: true,
    motion: 'full',     // 'full' | 'reduced' | 'system' (follow prefers-reduced-motion)
    gfx: 'auto',        // Graphics: 'auto' (Light once frames run slow) | 'full' | 'light' (motion.js)
    motionNoted: false, // the "reduced to match your system" log line was shown, or a mode was picked
    feelings: 'chat',   // Scrappy's feelings: 'chat' (emotes + bubbles) | 'emotes' | 'off'
    stats: true,        // send anonymous play stats to GameAnalytics (analytics.js)
    musicVol: 0.5,
    sfxVol: 0.7,
    muted: false,
    clSeen: '',         // newest changelog version the player has seen
    clPrompted: '',     // newest version the "what's new" banner was shown for, so it appears once per update
    lastSave: Date.now(),
  };
}

export let state = newState();

export function setState(s) { state = s; }

// ---- Migrations: MIGRATIONS[n] upgrades a v-n save to v-(n+1). Never edit a shipped step. ----
const MIGRATIONS = {
  // v2: loadouts, wall tracking, boss escapes. All new top-level fields — defaults fill them in,
  // this step only exists so the chain is explicit.
  1: s => { s.loadouts = newLoadouts(); s.activeLoadout = null; },
  // v3: farm mode + per-boss mastery. Per-boss kills weren't tracked before, so every boss the
  // save has already beaten starts at 1 kill (mastery tier I).
  2: s => {
    s.farm = 0;
    s.mastery = {};
    for (let z = 0; z < 5; z++) if ((s.maxLvl || 1) > (z + 1) * 10) s.mastery[z] = 1;
  },
  // v4: first-run tutorial. Existing saves are past it: no fixed drops, no prompts.
  3: s => { s.tut = { drops: TUTORIAL_DROPS.length, step: TUTORIAL.length, skipped: false }; },
  // v5: motion setting. Follows the system until the player picks a mode.
  4: s => { s.motion = 'system'; s.motionNoted = false; },
  // v6: mid-zone elites. Elites the save is already past count as beaten (no first-defeat drop). The
  // tutorial gained an elite step at index 4, so saves already past step 4 shift by one.
  5: s => {
    s.elites = {};
    for (let z = 0; z < 5; z++) if ((s.maxLvl || 1) > z * 10 + 5) s.elites[z] = 1;
    if (s.tut && s.tut.step >= 4) s.tut.step = Math.min(s.tut.step + 1, TUTORIAL.length);
  },
  // v7: objectives strip. Saves past the tutorial (or the first boss) unlock all the progressive UI
  // at once; goals they have already done are skipped without a reward.
  6: s => {
    const played = !s.tut || s.tut.skipped || s.tut.step >= TUTORIAL.length || (s.maxLvl || 1) > 10;
    s.obj = { i: 0, unlocks: played ? [...OBJ_UNLOCKS] : [] };
    if (played) {
      const sv = { mastery: {}, loadouts: [], farm: 0, autoSalvage: null, ...s };
      while (s.obj.i < OBJECTIVES.length && OBJECTIVES[s.obj.i].done(sv)) s.obj.i++;
    }
  },
  // v8: story logs. Existing saves get the boot log and one per boss already beaten, all unread.
  7: s => {
    s.story = { got: ['wake'], read: [] };
    for (let z = 0; z < 5; z++) if (s.mastery && s.mastery[z] > 0) s.story.got.push('boss' + z);
  },
  // v9: the sets panel unlocks on a full kit, with a one-off tip, and a "fill every slot" goal went in
  // at objective index 1. Saves that already show the panel keep it and skip the tip. Step 6 runs
  // against the current objectives list, so only saves that were already v7+ shift their goal index.
  8: (s, from) => {
    if (s.obj && from >= 7 && s.obj.i >= 1) s.obj.i++;
    const had = !!(s.obj && Array.isArray(s.obj.unlocks) && s.obj.unlocks.includes('loadouts'));
    if (s.tut) s.tut.tips = had ? ['sets'] : [];
  },
  // v10: the tutorial gained a junk-chassis drop at index 1 (stage 3) and a salvage step at index 3.
  // Saves that already got the electric arm shift past the new drop; saves past stage 3 skip it.
  // Saves done with the tutorial (step 3 set it to the current lengths) stay capped at the end.
  9: s => {
    if (!s.tut) return;
    if (s.tut.drops >= 2 || (s.tut.drops === 1 && (s.maxLvl || 1) > 3)) s.tut.drops = Math.min(s.tut.drops + 1, TUTORIAL_DROPS.length);
    if (s.tut.step >= 3) s.tut.step = Math.min(s.tut.step + 1, TUTORIAL.length);
  },
  // v11: Outpost Workshop. A "use the Workshop" goal went in at objective index 5; as in step 8, only
  // saves that were already v7+ shift (older ones ran step 6 against the current list). Saves past it
  // skip the goal; the Outpost tip still introduces the panel.
  10: (s, from) => {
    s.workshop = { retunes: 0, reforges: 0 };
    s.retune = null;
    if (s.obj && from >= 7 && s.obj.i >= 5) s.obj.i++;
  },
  // v12: Outpost Recycler. Auto-fuse starts off; fusions are counted with the Workshop uses.
  11: s => {
    s.autoFuse = [];
    s.workshop = Object.assign({ retunes: 0, reforges: 0 }, s.workshop, { fused: 0 });
  },
  // v13: Outpost buildings. Everything starts at level 0 with nothing under construction.
  12: s => { s.outpost = { workshop: 0, recycler: 0 }; s.build = null; },
  // v14: motion defaults to Full instead of Follow system (Windows often asks for reduced motion without
  // the player meaning it). Saves still on 'system' almost all got it as the old default, so they move too.
  13: s => { if (s.motion === 'system' || s.motion === undefined) s.motion = 'full'; },
  // v15: signature parts found, for the loot table. Older saves count the copies they still have.
  14: s => {
    s.sigsFound = {};
    for (const it of [...(s.inv || []), ...Object.values(s.equipped || {})])
      if (it && it.sig) s.sigsFound[it.sig] = (s.sigsFound[it.sig] || 0) + 1;
  },
  // v16: Hydroponics. Saves that already beat the Tunnel Leviathan get the Sewer Lotus seed its first
  // kill now drops. (5.2 added hydro.found and parts' optional `graft`; migrate() fills them in.)
  15: s => {
    s.hydro = newHydro();
    if (s.mastery && s.mastery[HYDRO_ZONE] > 0) { s.hydro.seeds[FIRST_SEED] = 1; s.hydro.found = [FIRST_SEED]; }
  },
  // v17 (plan 6.6): Military and better parts carry an extra Atk Speed line. Old ones get it now.
  // (Stat lines replaced that line later; parts that already have it keep it.)
  16: s => {
    const parts = [...(s.inv || []), ...Object.values(s.equipped || {})];
    const spd = [0, 0, 0, 20, 40, 70];
    for (const it of parts) if (it && it.stats && spd[it.r]) it.stats.spd = (it.stats.spd || 0) + spd[it.r];
  },
  // v18: the tutorial's opening weakness bubble (index 1) went out; weakness is taught with the Electric
  // arm instead. Saves past it shift back by one.
  17: s => { if (s.tut && s.tut.step >= 2) s.tut.step--; },
  // v19: that bubble is back at index 1. Saves that ran step 17 as v18 saves and are past index 0 shift
  // forward again (a v17 save that was on the bubble itself skips it).
  18: s => { if (s.tut && s.tut.step >= 1) s.tut.step = Math.min(s.tut.step + 1, TUTORIAL.length); },
};

// Turn any parsed save object into a complete current-version state. Throws on garbage.
export function migrate(data) {
  if (!data || typeof data !== 'object' || typeof data.v !== 'number' || !Array.isArray(data.inv) ||
      !data.equipped || typeof data.equipped !== 'object') {
    throw new Error('This does not look like a Salvage Drone save.');
  }
  if (data.v > CURRENT_V) throw new Error('This save is from a newer version of the game.');
  const from = data.v;
  for (let v = data.v; v < CURRENT_V; v++) {
    MIGRATIONS[v](data, from);
    data.v = v + 1;
  }
  const s = Object.assign(newState(), data);
  s.equipped = Object.assign(emptyParts(), data.equipped);
  s.loadouts = newLoadouts().map((d, i) => {
    const l = data.loadouts && data.loadouts[i];
    return l ? { ...d, ...l, parts: Object.assign(emptyParts(), l.parts) } : d;
  });
  s.wall = Object.assign({ lvl: 0, fails: 0 }, data.wall);
  s.mastery = Object.assign({}, data.mastery);
  s.elites = Object.assign({}, data.elites);
  s.sigsFound = Object.assign({}, data.sigsFound);
  s.tut = Object.assign(newState().tut, data.tut);
  s.tut.tips = Array.isArray(s.tut.tips) ? s.tut.tips.filter(id => TIPS.some(t => t.id === id)) : [];
  s.tut.shown = Array.isArray(s.tut.shown) ? s.tut.shown.filter(id => TIPS.some(t => t.id === id)) : [];
  s.obj = Object.assign(newState().obj, data.obj);
  s.obj.unlocks = Array.isArray(s.obj.unlocks) ? s.obj.unlocks.filter(u => OBJ_UNLOCKS.includes(u)) : [];
  // Find the current goal by id, so goals added mid-list (and Chapter 2 being on or off) don't shift it.
  const goalAt = id => OBJECTIVES.findIndex(g => g.id === id);
  s.obj.i = Math.max(0, Math.floor(+s.obj.i || 0));
  if (typeof s.obj.at === 'string') {
    // The "Save a Boss loadout" goal went out and the Workshop goal moved up to follow the first boss:
    // a save stuck on the loadout goal moves to the Workshop one.
    if (s.obj.at === 'loadout') s.obj.at = 'workshop';
    const j = goalAt(s.obj.at);
    s.obj.i = j >= 0 ? j : Math.min(s.obj.i, OBJECTIVES.length);
  } else if (s.obj.i >= OBJ_OLD_BOSS_FROM) {
    const j = goalAt('boss' + (s.obj.i - 6));
    s.obj.i = j >= 0 ? j + 1 : OBJECTIVES.length;
  }
  const ids = a => Array.isArray(a) ? [...new Set(a.filter(id => STORY.some(e => e.id === id)))] : [];
  s.story = { got: ids(data.story && data.story.got), read: ids(data.story && data.story.read) };
  s.workshop = Object.assign(newState().workshop, data.workshop);
  // Random events: known ids only, whole counts. Saves from before them start empty (no version bump).
  const evCounts = o => Object.fromEntries(Object.entries(o || {})
    .filter(([k, n]) => EVENTS.some(e => e.id === k) && Number.isFinite(+n) && +n >= 0).map(([k, n]) => [k, Math.floor(+n)]));
  s.happenings = { seen: evCounts(data.happenings && data.happenings.seen), best: evCounts(data.happenings && data.happenings.best) };
  s.outpost = Object.assign(newState().outpost, data.outpost);
  for (const k in s.outpost) s.outpost[k] = Math.max(0, Math.min(5, Math.floor(+s.outpost[k] || 0)));
  // Constructions in progress; saves from before parallel building hold one as build: { b, left }.
  const bds = Object.assign({}, data.builds);
  if (data.build && data.build.b) bds[data.build.b] = data.build.left;
  s.builds = Object.fromEntries(Object.entries(bds).filter(([b, t]) => b in s.outpost && Number.isFinite(+t)).map(([b, t]) => [b, +t]));
  delete s.build;
  // Hydroponics: known species only, whole counts, troughs with a valid plant or empty.
  const hd = data.hydro || {}, counts = o => Object.fromEntries(Object.entries(o || {})
    .filter(([k, n]) => SEEDS[k] && Number.isFinite(+n) && +n > 0).map(([k, n]) => [k, Math.floor(+n)]));
  // The trough grid follows the Hydroponics level (plan 5.4); nutrient packs mark a planting (fed, pollen).
  const saved = Array.isArray(hd.troughs) && [4, 6, 9].includes(hd.troughs.length) ? hd.troughs : Array(TROUGHS).fill(null);
  s.hydro = {
    troughs: regridTroughs(saved.map(t => t && SEEDS[t.sp] && Number.isFinite(+t.age)
      ? { sp: t.sp, age: Math.max(0, +t.age), ...(t.fed ? { fed: true } : {}), ...(t.pollen ? { pollen: true } : {}) } : null), troughCount(s.outpost.hydro)),
    seeds: counts(hd.seeds), sap: counts(hd.sap), harvests: Math.max(0, Math.floor(+hd.harvests || 0)),
    hybrids: Math.max(0, Math.floor(+hd.hybrids || 0)), packs: Math.max(0, Math.floor(+hd.packs || 0)), vault: !!hd.vault,
    // Zones whose elite has dropped its guaranteed seed (plan 6.6); older saves start with none.
    eliteSeeds: Array.isArray(hd.eliteSeeds) ? [...new Set(hd.eliteSeeds.filter(z => Number.isInteger(z) && z >= 0 && z < ZONES.length))] : [],
  };
  // Species ever found (first-find log lines); saves from before 5.2 count what they hold.
  const h = s.hydro, held = [...Object.keys(h.seeds), ...Object.keys(h.sap), ...h.troughs.filter(Boolean).map(t => t.sp)];
  h.found = [...new Set([...(Array.isArray(hd.found) ? hd.found : []), ...held])].filter(k => SEEDS[k]);
  // Vault G (plan 5.4): saves that beat The Meltdown before it held seeds get them now.
  if (!h.vault && s.mastery[VAULT_ZONE] > 0) {
    h.vault = true;
    for (const k of VAULT_SEEDS) { h.seeds[k] = (h.seeds[k] || 0) + 1; if (!h.found.includes(k)) h.found.push(k); }
  }
  // A graft must name a species (signature parts have a socket too since plan 6.6).
  for (const it of [...s.inv, ...Object.values(s.equipped)]) if (it && it.graft && !SEEDS[it.graft]) delete it.graft;
  s.exped = cleanExped(data.exped);
  s.fw = cleanFw(data.fw);
  s.autoFuse = Array.isArray(data.autoFuse) ? [...new Set(data.autoFuse.filter(r => Number.isInteger(r) && r >= 0 && r <= 4))].sort() : [];
  const r = data.retune;
  s.retune = r && Array.isArray(r.opts) && r.opts.length ? { id: r.id, opts: [...r.opts] } : null;
  // Older saves had a single "up to rarity" picker (salvageUpTo); it becomes the rarity list.
  const up = Number.isInteger(data.salvageUpTo) ? Math.max(0, Math.min(4, data.salvageUpTo)) : 1;
  const filter = (f, rar) => ({
    rar: Array.isArray(f.rar) ? [...new Set(f.rar.filter(r => Number.isInteger(r) && r >= 0 && r < RARITIES.length))].sort() : rar,
    plain: f.plain !== false,
    sig: ['keep', 'extra', 'all'].includes(f.sig) ? f.sig : 'keep',
  });
  s.salvageFilter = filter(data.salvageFilter || {}, Array.from({ length: up + 1 }, (_, i) => i));
  delete s.salvageUpTo;
  // Auto-salvage used to be a number (salvage ordinary drops below that rarity index); it is now the
  // same kind of filter as the Salvage button's. No version bump.
  const as = data.autoSalvage;
  s.autoSalvage = as && typeof as === 'object' ? filter(as, [])
    : filter({}, Array.from({ length: Math.max(0, Math.min(RARITIES.length, Math.floor(+as || 0))) }, (_, i) => i));
  s.clSeen = typeof data.clSeen === 'string' ? data.clSeen : '';
  s.track = cleanTrack(data.track, +s.playTime || 0);
  // Lifetime counters: non-negative numbers. Saves from before them count scrap from the balance
  // track and the best rarity they hold; crits and the rest start at 0.
  const lf = data.life || {}, nn = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  s.life = {
    crits: Math.floor(nn(lf.crits)), bestHit: nn(lf.bestHit), flawless: Math.floor(nn(lf.flawless)),
    scrap: data.life ? nn(lf.scrap) : Object.values(s.track.income).reduce((a, b) => a + b, 0),
    // Materials brought home (plan C2.1): saves from before this counter start with what they hold now.
    mats: Math.floor(lf.mats != null ? nn(lf.mats) : Object.values(s.exped.mats).reduce((a, b) => a + b, 0)),
    bestR: Math.max(Number.isInteger(lf.bestR) ? Math.min(lf.bestR, RARITIES.length - 1) : -1,
      ...[...s.inv, ...Object.values(s.equipped)].map(it => (it && Number.isInteger(it.r) ? it.r : -1))),
  };
  // Achievements: known ids only. A save from before them has none and isn't initialised yet.
  const ag = data.ach || {};
  s.ach = { got: Array.isArray(ag.got) ? [...new Set(ag.got.filter(id => ACHIEVEMENTS.some(a => a.id === id)))] : [], init: !!data.ach && ag.init !== false };
  fitChapters(s);
  if (!['full', 'reduced', 'system'].includes(s.motion)) s.motion = 'full';
  if (!['auto', 'full', 'light'].includes(s.gfx)) s.gfx = 'auto';
  if (!['chat', 'emotes', 'off'].includes(s.feelings)) s.feelings = 'chat';
  s.stats = s.stats !== false;
  return s;
}

// Expeditions: known ids and zones only, whole non-negative counts. A run or trade to a zone past this
// build's last one (a save from a build with more zones) is dropped; materials are kept.
function cleanExped(e) {
  const d = newExped(), okZ = v => Number.isInteger(v) && v >= 0 && v < ZONES.length, num = v => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  if (!e || typeof e !== 'object') return d;
  for (const [k, n] of Object.entries(e.mats || {})) if (MAT[k] && num(n) >= 1) d.mats[k] = Math.floor(num(n));
  for (const m in d.mods) d.mods[m] = Math.min(MODULE_MAX, Math.floor(num(e.mods && e.mods[m])));
  const tools = a => (Array.isArray(a) ? [...new Set(a.filter(t => TOOLS[t]))].slice(0, 3) : []);
  const r = e.run;
  if (r && okZ(r.z) && runLength(r.len) && Number.isFinite(+r.left) && num(r.time))
    d.run = { z: r.z, len: r.len, tools: tools(r.tools), left: +r.left, time: +r.time, mods: Object.assign({ ...d.mods }, r.mods) };
  const l = e.last;
  if (l && okZ(l.z) && runLength(l.len)) d.last = { z: l.z, len: l.len, tools: tools(l.tools) };
  d.contacts = Array.isArray(e.contacts) ? [...new Set(e.contacts.filter(c => CONTACTS[c]))] : [];
  for (const [c, t] of Object.entries(e.trades || {}))
    if (d.contacts.includes(c) && t && okZ(t.z) && num(t.n) && Number.isFinite(+t.left)) d.trades[c] = { z: t.z, n: Math.floor(num(t.n)), left: +t.left };
  for (const [c, v] of Object.entries(e.pick || {})) if (CONTACTS[c] && okZ(v)) d.pick[c] = v;
  d.boost = !!e.boost;
  d.runs = Math.floor(num(e.runs));
  d.traded = Math.floor(num(e.traded));
  return d;
}

// Firmware: known patches only, whole levels up to each patch's max, keystone picks 0 or 1.
function cleanFw(f) {
  const d = newFw();
  if (!f || typeof f !== 'object') return d;
  for (const [id, l] of Object.entries(f.lv || {})) if (FIRMWARE[id] && Number.isFinite(+l) && +l >= 1) d.lv[id] = Math.min(FIRMWARE[id].max || 1, Math.floor(+l));
  for (const [id, o] of Object.entries(f.key || {})) if (FIRMWARE[id] && FIRMWARE[id].kind === 'key' && (o === 0 || o === 1)) d.key[id] = o;
  d.seen = Math.max(0, Math.floor(+f.seen || 0));
  return d;
}

// Chapters (plan C2.0). The number of zones depends on the build (older builds had only Chapter 1), so this runs on
// every load rather than as a migration step:
// - a save from a build with more zones steps back to the last zone this one has;
// - a save that beat a chapter's finale before the next chapter existed moves on to its first stage,
//   and gets that chapter's opening log.
function fitChapters(s) {
  const top = ZONES.length * 10;
  if (s.maxLvl > top) s.maxLvl = top;
  if (s.lvl > s.maxLvl) s.lvl = s.maxLvl;
  if (s.farm > top) s.farm = 0;
  if (s.wall && s.wall.lvl > top) s.wall = { lvl: 0, fails: 0 };
  for (const it of [...s.inv, ...Object.values(s.equipped)]) if (it && it.sig && !(SIGNATURES[it.sig] && SIGNATURES[it.sig].zone < ZONES.length)) delete it.sig;
  for (const c of CHAPTERS.slice(0, -1)) {
    const end = c.zones[1];
    if (!(s.mastery[end] > 0)) continue;
    if (s.maxLvl === (end + 1) * 10) s.maxLvl++;
    if (!s.story.got.includes('signal')) s.story.got.push('signal');
  }
}

export function save() {
  state.lastSave = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* storage unavailable */ }
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    if (typeof data.v === 'number' && data.v < CURRENT_V) {
      try { localStorage.setItem(BACKUP_KEY, raw); } catch (e) { /* ignore */ }
    }
    state = migrate(data);
    return true;
  } catch (e) { return false; }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

// ---- Export / import: "SD1:" + base64(UTF-8 JSON) ----
const toB64 = str => {
  let bin = '';
  for (const b of new TextEncoder().encode(str)) bin += String.fromCharCode(b);
  return btoa(bin);
};
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));

export function exportSave() {
  return EXPORT_PREFIX + toB64(JSON.stringify({ ...state, lastSave: Date.now() }));
}

// Returns a migrated state object; throws an Error with a player-friendly message.
export function parseImport(text) {
  const str = String(text || '').replace(/\s+/g, '');
  // The prefix is matched case-insensitively ("sd1:" works too): notes apps, chat clients and phone
  // keyboards sometimes change its case. The base64 after it is case-sensitive and left alone.
  if (str.slice(0, EXPORT_PREFIX.length).toUpperCase() !== EXPORT_PREFIX) throw new Error('Save strings start with "SD1:". Copy the whole string and try again.');
  let data;
  try { data = JSON.parse(fromB64(str.slice(EXPORT_PREFIX.length))); } catch (e) {
    throw new Error('That save string is damaged or incomplete.');
  }
  return migrate(data);
}
