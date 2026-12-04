// Trailer staging helpers, loaded into the live game page by tools/trailer/record.mjs.
// They swap in a crafted "showcase" save and steer the running game (no reloads), so the trailer
// shows the real game: real rendering, real combat, real procedural music and sound.

import { state, setState, newState } from '/src/state.js';
import { ZONES, RARITIES, OBJ_UNLOCKS, TUTORIAL, TUTORIAL_DROPS, SEEDS, troughCount, regridTroughs } from '/src/data.js';
import { rt, makeItem, makeSignature, resetRuntime, spawn, travel, calcStats, equip } from '/src/sim.js';
import { renderPanels, renderHUD, showOutpost, showExplore, closeMenu, hideTip } from '/src/render.js';
import { calm } from '/src/feelings.js';

const SLOTS = ['chassis', 'arm', 'core', 'sensor', 'utility'];

// A part of a chosen slot / rarity / damage type at stage `lvl` (re-rolls until it matches).
// Each zone's table rolls only some arm types, so an arm of a type this stage can't drop comes from the
// nearest stage that can (its item level is set back to this stage's).
export function part(lvl, slot, r, dmg) {
  const it = rollPart(lvl, slot, r, dmg);
  if (it || !dmg) return it;
  for (const d of [-10, 10, -20, 20, -30, 30, -40]) {
    const l = lvl + d;
    if (l < 1 || l > 50) continue;
    const x = rollPart(l, slot, r, dmg);
    if (x) { x.lvl = rollPart(lvl, slot, r).lvl; return x; }
  }
  throw new Error(`no ${dmg} ${slot} in any loot table`);
}
function rollPart(lvl, slot, r, dmg) {
  for (let i = 0; i < 400; i++) {
    const it = makeItem(lvl, slot, 3);
    if (dmg && it.dmg !== dmg) continue;
    if (it.r !== r) { // rarity is rolled from the loot table; force it and rescale the lines
      const k = RARITIES[r].mult / RARITIES[it.r].mult;
      for (const s in it.stats) it.stats[s] *= k;
      it.r = r;
      it.name = it.name.replace(new RegExp('^(' + RARITIES.flatMap(x => x.prefix).join('|') + ')'), RARITIES[r].prefix[0]);
    }
    return it;
  }
}

// A mid-game showcase save: tutorial done, every UI unlocked, the Outpost built up, a full cargo of
// colourful parts, plants growing. `lvl` is the stage to stand on; `power` scales the drone.
export function showcase({ lvl = 12, level = 30, gear = 3, arm = 'electric', zonesBeaten = 4 } = {}) {
  const s = newState();
  setState(s);
  Object.assign(s, {
    level, lvl, maxLvl: Math.max(lvl, zonesBeaten * 10 + 1), scrap: 48210, autoAdvance: false,
    tut: { drops: TUTORIAL_DROPS.length, step: TUTORIAL.length, skipped: false, tips: ['rollers', 'rollRush', 'recycler', 'outpost', 'hydro', 'graft', 'sets'], shown: [] },
    obj: { i: 99, unlocks: [...OBJ_UNLOCKS] },
    story: { got: ['wake', 'boss0', 'boss1', 'boss2', 'boss3'], read: ['wake', 'boss0', 'boss1', 'boss2', 'boss3'] },
    totalKills: 4218, bossKills: 61, playTime: 3 * 3600 + 1240, fx: true, motion: 'full', motionNoted: true,
    musicVol: 0.6, sfxVol: 0.75, muted: false,
    outpost: { workshop: 3, recycler: 2, depot: 3, hydro: 4 },
    builds: { recycler: 1500 },
  });
  for (let z = 0; z < zonesBeaten; z++) { s.mastery[z] = 12 - z * 2; s.elites[z] = 3; }
  const top = Math.max(lvl, 10);
  for (const slot of SLOTS) s.equipped[slot] = part(top + 6, slot, slot === 'arm' ? 5 : gear + (slot === 'core' ? 1 : 0), slot === 'arm' ? arm : null);
  // Cargo: a rainbow of rarities.
  const rar = [5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 0, 0, 3, 4, 2, 1, 0, 2, 3, 1, 5];
  rar.forEach((r, i) => s.inv.push(part(top, SLOTS[i % 5], r)));
  s.inv.push(makeSignature('warlordBlade', 10, 3), makeSignature('leviathanCoil', 20, 3));
  // Greenhouse: a 3×3 of plants at different stages.
  const n = troughCount(s.outpost.hydro);
  const kinds = ['moss', 'lotus', 'fern', 'ivy', 'bloom', 'lotus', 'fern', 'moss', 'ivy'];
  s.hydro.troughs = regridTroughs(Array(4).fill(null), n).map((_, i) =>
    i === 4 ? null : { sp: kinds[i], age: SEEDS[kinds[i]].grow * [1, 0.7, 0.45, 1, 0, 0.25, 0.9, 0.6, 0.35][i] });
  for (const k of ['moss', 'lotus', 'fern', 'ivy', 'bloom']) { s.hydro.seeds[k] = 3; s.hydro.sap[k] = 6; }
  s.hydro.found = ['moss', 'lotus', 'fern', 'ivy', 'bloom'];
  s.hydro.harvests = 34;
  closeMenu(); hideTip();
  document.getElementById('modal').hidden = true;
  showExplore();
  resetRuntime();
  renderPanels();
  spawn();
  renderHUD();
  calm();
  return s;
}

// Jump to a stage (any, unlocking it first) and fight right away.
export function goTo(lvl, { arm } = {}) {
  state.maxLvl = Math.max(state.maxLvl, lvl);
  if (arm && state.equipped.arm.dmg !== arm) state.equipped.arm.dmg = arm;
  if (state.lvl === lvl) { rt.enemy = null; rt.spawnT = 0.2; }
  else travel(lvl);
  renderPanels(); renderHUD();
}

// Combat pace for the camera: scale the drone's damage so a fight lasts about `secs`.
export function pace(secs) {
  const s = calcStats(), e = rt.enemy;
  return { hits: secs / s.interval, hp: e ? e.maxHp : 0 };
}

export { state, rt, spawn, travel, calcStats, equip, renderPanels, renderHUD, showOutpost, showExplore, ZONES };
