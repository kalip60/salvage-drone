// Achievements (plan: Achievements) — checks data.js ACHIEVEMENTS about once a second of play and
// unlocks the ones that are done. Pure logic like sim.js (no DOM), so the balance simulator earns them
// too; the bonus itself is applied in sim.js calcStats (data.js achBonus).
//
// A save from before achievements (state.ach.init false) unlocks what it already earned quietly, with
// one summary log line, so long-time players don't start at zero.
//
// Events: achievement(a) — render.js shows a toast, feelings.js and audio.js react.

import { ACHIEVEMENTS, ACH_PCT, STAT_INFO } from './data.js';
import { state } from './state.js';
import { emit } from './events.js';

const CHECK_EVERY = 1;   // seconds of play
let wait = 0;

export const achBonusText = a => `+${ACH_PCT}% ${STAT_INFO[a.stat].icon} ${STAT_INFO[a.stat].name}`;

// `dt` = seconds of play since the last call; 0 checks right away.
export function checkAchievements(dt = 0) {
  if ((wait -= dt) > 0) return [];
  wait = CHECK_EVERY;
  const got = state.ach.got, fresh = [];
  for (const a of ACHIEVEMENTS) if (!got.includes(a.id) && a.done(state)) { got.push(a.id); fresh.push(a); }
  if (!state.ach.init) {
    state.ach.init = true;
    if (fresh.length) emit('log', `🏆 <b>Achievements</b> are here! You'd already earned <b>${fresh.length}</b> — their bonuses are on. See 🏆 Achievements.`, 'big');
    return fresh;
  }
  for (const a of fresh) {
    emit('log', `🏆 Achievement: <b>${a.icon} ${a.name}</b> <span class="muted">${achBonusText(a)}</span>`, 'big');
    emit('achievement', a);
  }
  return fresh;
}
