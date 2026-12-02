// Screenshot scenes for the itch.io page, run inside the live game by tools/itch/shots.mjs.
// Reuses the trailer's showcase save (tools/trailer/stage.js) and stages each scene on the real game.

import * as S from '../trailer/stage.js';
import { emit } from '/src/events.js';
import { makeEnemy, hitDamage, calcStats } from '/src/sim.js';
import { ZONES } from '/src/data.js';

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
  state.maxLvl = Math.max(state.maxLvl, lvl);
  state.lvl = lvl;
  state.farm = 0;
  if (arm) state.equipped.arm.dmg = arm;
  const Z = ZONES[z];
  const def = boss ? Z.boss : elite ? { ...Z.enemies.find(e => e.name === Z.elite.art), ...Z.elite } : Z.enemies[pick];
  const e = makeEnemy(lvl, false, def);
  e.boss = boss; e.elite = elite;
  const s = calcStats();
  const hit = hitDamage(s, e).dmg;
  e.maxHp = Math.max(1, hit * 400);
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

// Faster swings and more crits than the gear would give, so a still catches a hit mid-flight.
function snappy() {
  S.state.equipped.core.stats.spd = (S.state.equipped.core.stats.spd || 0) + 140;
  S.state.equipped.sensor.stats.crit = 24;
}

export async function setup() {
  S.showcase({ lvl: 40, level: 42, zonesBeaten: 4, arm: 'electric' });
  // Unlock what the showcase save has earned quietly (the path for old saves): no toasts over the shots.
  S.state.ach.init = false;
  snappy();
  immortal();
  document.body.classList.add('noev');   // no random events popping over a shot
}

// Each scene stages the game and resolves once it's ready to capture.
export const scenes = {
  async boss() {          // Suburb Ruins: the Lawnmower Warlord, boss timer ticking
    S.showExplore();
    foe(10, { z: 0, boss: true, arm: 'electric', left: 0.42, timer: 14.2 });
    await wait(2600);
  },
  async mall() {          // Dead Mall: the elite, cargo full of loot
    S.showExplore();
    foe(25, { z: 2, elite: true, arm: 'thermal', left: 0.55 });
    await wait(2600);
  },
  async metro() {         // Flooded Metro: the Tunnel Leviathan
    S.showExplore();
    foe(20, { z: 1, boss: true, arm: 'electric', left: 0.7, timer: 21.6 });
    await wait(2600);
  },
  async outpost() {       // the base map
    rt.enemy = null; S.renderHUD();
    S.showOutpost(null, 'map');
    await wait(1200);
  },
  async greenhouse() {    // plants growing in the hydroponics bay
    rt.enemy = null; S.renderHUD();
    S.showOutpost(null, 'hydro');
    await wait(1200);
    $('modal').hidden = true;
  },
  async reactor() {       // Reactor Zone: The Meltdown
    S.showExplore();
    foe(50, { z: 4, boss: true, arm: 'signal', left: 0.33, timer: 9.8 });
    await wait(2600);
  },
};
