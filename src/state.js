// Persistent game state, save/load and export/import.
// `state` is a live binding: importers always see the current object, even after load() replaces it.

import { LOADOUT_COUNT } from './data.js';

// The key never changes again — the save format version lives inside the save (`v`).
export const SAVE_KEY = 'salvage-drone-mvp-v1';
export const BACKUP_KEY = SAVE_KEY + '-backup';
export const CURRENT_V = 4;
// Saves older than this are not migrated: the game starts fresh (the old save is kept in BACKUP_KEY).
// v4 = named parts (Phase 3). Hard reset decided 2026-12-01 — the game isn't public yet.
const OLDEST_V = 4;
const EXPORT_PREFIX = 'SD1:';

const SLOT_KEYS = ['chassis', 'arm', 'core', 'sensor', 'utility'];
const emptyParts = () => Object.fromEntries(SLOT_KEYS.map(k => [k, null]));
export const newLoadouts = () =>
  Array.from({ length: LOADOUT_COUNT }, (_, i) => ({ name: `Set ${i + 1}`, parts: emptyParts(), trigger: 'never' }));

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
    parts: {},       // owned parts: part id → { stars, copies (toward the next star), up (upgrades) }
    equipped: emptyParts(),       // slot → part id
    dry: 0,                       // normal kills since the last part drop (bad-luck protection)
    pity: {},                     // zone index → boss kills since that boss's last Precursor
    loadouts: newLoadouts(),      // each: { name, parts: slot → part id, trigger }
    activeLoadout: null,          // index of the last loadout applied, or null
    wall: { lvl: 0, fails: 0 },   // consecutive deaths / boss escapes at one stage
    farm: 0,                      // stage being farmed (repeat it, never auto-advance), or 0
    mastery: {},                  // zone index → kills of that zone's boss
    totalKills: 0,
    bossKills: 0,
    bossEscapes: 0,
    deaths: 0,
    partDrops: 0,                 // every part drop, new or copy
    playTime: 0,
    fx: true,
    musicVol: 0.5,
    sfxVol: 0.7,
    muted: false,
    lastSave: Date.now(),
  };
}

export let state = newState();

export function setState(s) { state = s; }

// Turn any parsed save object into a complete current-version state. Throws on garbage and on saves
// from before OLDEST_V (load() then starts fresh; import shows the message).
export function migrate(data) {
  if (!data || typeof data !== 'object' || typeof data.v !== 'number' || !data.equipped || typeof data.equipped !== 'object') {
    throw new Error('This does not look like a Salvage Drone save.');
  }
  if (data.v > CURRENT_V) throw new Error('This save is from a newer version of the game.');
  if (data.v < OLDEST_V) throw new Error('This save is from before named parts and can no longer be loaded.');
  const s = Object.assign(newState(), data);
  s.equipped = Object.assign(emptyParts(), data.equipped);
  s.parts = Object.assign({}, data.parts);
  s.loadouts = newLoadouts().map((d, i) => {
    const l = data.loadouts && data.loadouts[i];
    return l ? { ...d, ...l, parts: Object.assign(emptyParts(), l.parts) } : d;
  });
  s.wall = Object.assign({ lvl: 0, fails: 0 }, data.wall);
  s.mastery = Object.assign({}, data.mastery);
  s.pity = Object.assign({}, data.pity);
  return s;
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
    if (typeof data.v === 'number' && data.v < OLDEST_V) {
      try { localStorage.setItem(BACKUP_KEY, raw); } catch (e) { /* ignore */ }
      return false;    // pre-named-parts save: start fresh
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
  if (!str.startsWith(EXPORT_PREFIX)) throw new Error('Save strings start with "SD1:". Copy the whole string and try again.');
  let data;
  try { data = JSON.parse(fromB64(str.slice(EXPORT_PREFIX.length))); } catch (e) {
    throw new Error('That save string is damaged or incomplete.');
  }
  return migrate(data);
}
