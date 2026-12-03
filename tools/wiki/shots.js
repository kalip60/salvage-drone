// Screenshot scenes for the in-game wiki, run inside the live game by tools/wiki/shots.mjs.
// Reuses the trailer's showcase save (tools/trailer/stage.js), adds Chapter 2 progress (Expedition Bay,
// Firmware) and stages each scene on the real game.

import * as S from '../trailer/stage.js';
import { emit } from '/src/events.js';
import { makeEnemy, hitDamage, calcStats } from '/src/sim.js';
import { ZONES, MATERIALS, TIPS } from '/src/data.js';
import { openMenu, showFirmware, lootModal, closeMenu, hideTip } from '/src/render.js';

const { rt } = S;
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);

let guard = null;
// Keep Scrappy up and the current enemy on the field (no reboots, no respawns mid-shot).
function immortal() {
  clearInterval(guard);
  guard = setInterval(() => {
    const m = calcStats().hp;
    if (rt.hp < m * 0.6) rt.hp = m * (0.8 + Math.random() * 0.1);
    if (rt.rebootT > 0) rt.rebootT = 0.01;
    if (!rt.enemy) rt.spawnT = 99;
  }, 50);
}

// A specific enemy at `lvl` with `left` of its HP remaining, tough enough to survive the shot.
function foe(lvl, { z = Math.floor((lvl - 1) / 10), pick = 0, boss = false, elite = false, arm, left = 0.6, timer = 17.4 } = {}) {
  const state = S.state;
  state.lvl = lvl;
  state.farm = 0;
  if (arm) state.equipped.arm.dmg = arm;
  const Z = ZONES[z];
  const def = boss ? Z.boss : elite ? { ...Z.enemies.find(e => e.name === Z.elite.art), ...Z.elite } : Z.enemies[pick];
  const e = makeEnemy(lvl, false, def);
  e.boss = boss; e.elite = elite;
  const s = calcStats();
  e.maxHp = Math.max(1, hitDamage(s, e).dmg * 400);
  e.hp = e.maxHp * left;
  e.atk = s.hp * 0.08 + s.def;
  if (boss) { e.timeMax = 30; e.timeLeft = timer; }
  rt.enemy = e; rt.lastEnemy = e;
  rt.pTimer = s.interval * 0.5;
  rt.hp = s.hp * 0.86;
  emit('spawn', e);
  S.renderPanels(); S.renderHUD();
  return e;
}

const clear = () => { closeMenu(); hideTip(); $('modal').hidden = true; };

// `ch2`: the page runs with Chapter 2 on (Bay and Firmware shots). Without it (`?ch2=0`) the save stops at
// the end of Chapter 1, so shots of Chapter 1 screens don't show Chapter 2 while it ships dark.
export async function setup(ch2 = false) {
  const beaten = ch2 ? 7 : 5;
  const s = S.showcase({ lvl: ch2 ? 64 : 44, level: ch2 ? 70 : 52, zonesBeaten: ch2 ? beaten : beaten - 1, arm: 'thermal', gear: 3 });   // showcase opens the stage after the last boss, which Chapter 1 alone doesn't have
  s.maxLvl = ch2 ? 71 : 50;
  for (let z = 0; z < beaten; z++) s.mastery[z] = Math.max(1, s.mastery[z] || 0);
  s.tut.tips = TIPS.map(t => t.id);      // every coach tip and tour already seen: no bubbles over the shots
  s.ach.init = false;   // unlock what the save has earned quietly: no toasts over the shots
  s.story.got = s.story.read = ['wake', 'boss0', 'boss1', 'boss2', 'boss3', 'boss4', ...(ch2 ? ['boss5', 'boss6'] : [])];
  s.outpost = { workshop: 5, recycler: 4, depot: 5, hydro: 4 };
  s.builds = {};
  // Expedition Bay: some materials, a few module levels, a last run to plan from.
  MATERIALS.forEach((m, i) => { s.exped.mats[m.id] = [140, 95, 62, 48, 75, 36, 28, 0, 0, 0][i] || 0; });
  s.exped.mods = { treads: 2, plating: 2, scanner: 3, cargo: 1 };
  s.exped.contacts = ['sorter', 'forklift', 'weather'];
  s.exped.runs = 23; s.exped.traded = 6;
  s.exped.last = { z: 5, len: 'mid', tools: ['drill', 'cutter', 'jars'] };
  // Firmware: v1.0 open with a few patches in.
  if (ch2) s.fw = { lv: { atk1: 4, hp1: 3, scrap1: 2, key1: 1 }, key: { key1: 1 }, seen: 2 };
  S.state.equipped.core.stats.spd = (S.state.equipped.core.stats.spd || 0) + 140;   // swings land mid-shot
  S.state.equipped.sensor.stats.crit = 24;
  immortal();
  document.body.classList.add('noev');   // no random events popping over a shot
  const st = document.createElement('style');   // nor achievement toasts
  st.textContent = '#achToast { display: none !important; }';
  document.head.append(st);
}

// Each scene stages the game and resolves once it's ready to capture.
export const scenes = {
  async fight() {         // a normal stage: Scrappy vs a Flooded Metro enemy, matchup chips showing
    clear(); S.showExplore();
    foe(13, { z: 1, pick: 1, arm: 'corrosive', left: 0.55 });
    await wait(2600);
  },
  async boss() {          // Dead Mall boss with its timer running
    clear(); S.showExplore();
    foe(30, { z: 2, boss: true, arm: 'thermal', left: 0.38, timer: 11.6 });
    await wait(2600);
  },
  async gear() {          // a part's menu open over the cargo
    clear(); S.showExplore();
    foe(44, { z: 4, pick: 1, arm: 'thermal', left: 0.7 });
    await wait(1200);
    const tile = document.querySelectorAll('#cargoGrid [data-action=itemMenu]')[2];
    const r = tile.getBoundingClientRect();
    openMenu(tile, r.right + 4, r.top);
    await wait(500);
  },
  async loot() {          // the stage's loot table
    clear(); S.showExplore();
    foe(30, { z: 2, boss: true, arm: 'thermal', left: 0.6, timer: 22 });
    await wait(800);
    lootModal(30);
    await wait(600);
  },
  async outpost() { clear(); rt.enemy = null; S.renderHUD(); S.showOutpost(null, 'map'); await wait(1600); },
  async workshop() {
    clear(); S.showOutpost(S.state.equipped.arm.id); await wait(1400);
  },
  async recycler() { clear(); S.showOutpost(null, 'recycler'); await wait(1400); },
  async greenhouse() { clear(); S.showOutpost(null, 'hydro'); await wait(1400); clear(); },
  async bay() { clear(); S.showOutpost(null, 'bay'); await wait(1400); clear(); },
  async firmware() { clear(); showFirmware('key1'); await wait(1200); },
};
