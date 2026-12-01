// Persistent game state + save/load. `state` is a live binding: importers always see the
// current object, even after load() replaces it.

export const SAVE_KEY = 'salvage-drone-mvp-v1';

export function newState() {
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

export let state = newState();

export function setState(s) { state = s; }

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
    const s = Object.assign(newState(), data);
    s.equipped = Object.assign(newState().equipped, data.equipped);
    state = s;
    return true;
  } catch (e) { return false; }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}
