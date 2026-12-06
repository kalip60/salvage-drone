// Balance tracking: what a real player's run looked like, kept in the save (state.track) so an exported
// save string doubles as a play report. tools/track.mjs prints it next to the sim's numbers.
// Pure bookkeeping — never read by the game. Stage progress is also sent to GameAnalytics (analytics.js). Every list is capped so the save stays small.
//
//   since    { at, play, build }  when tracking started (epoch ms), playTime then (> 0 = an older save
//            that only started tracking mid-run), and the build it started on
//   stages   lvl → [play, level, deaths, escapes]  first clear of each stage: playTime, drone level,
//            and the failures at that stage before it fell
//   fails    lvl → [deaths, escapes]  every failure, by stage (farming included)
//   bosses   zone → { play, level, tries, gear }  first kill of each zone boss; gear is the equipped
//            kit as [slot, rarity, upgrades, item level, dmg type, sig key, graft] rows
//   income   source → scrap earned (kills, offline, salvage, objectives, rollers, rush)
//   spend    sink → scrap spent (upgrade, retune, reforge, build, packs, crawler, firmware, trade)
//   sessions [[start epoch s, online s, offline s credited at load]]  one per page load
//   curve    [[play, maxLvl, level, scrap earned so far]]  one point per `every` s of play (15 min to
//            start); when it fills up it keeps every other point and `every` doubles, so it spans the run

import { state } from './state.js';
import { gaCleared, gaFailed, gaBossFirstKill, gaOffline } from './analytics.js';
import { happytime, reportProgress } from './platform.js';
import { ZONES } from './data.js';

const CURVE_MAX = 400, SESSIONS_MAX = 300;

export function newTrack(play = 0, build = '') {
  return { since: { at: Date.now(), play, build }, stages: {}, fails: {}, bosses: {}, income: {}, spend: {}, sessions: [], curve: [], every: 900 };
}

// Repair a saved track (or start one for a save from before tracking). Throws nothing.
export function cleanTrack(t, playTime) {
  if (!t || typeof t !== 'object' || !t.since) return newTrack(playTime);
  const num = x => (Number.isFinite(+x) ? +x : 0);
  const rows = (o, len) => Object.fromEntries(Object.entries(o || {})
    .filter(([k, v]) => Number.isInteger(+k) && Array.isArray(v)).map(([k, v]) => [k, Array.from({ length: len }, (_, i) => num(v[i]))]));
  const money = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => Number.isFinite(+v)).map(([k, v]) => [k, +v]));
  const list = (a, len, max) => (Array.isArray(a) ? a.filter(Array.isArray).slice(-max).map(r => Array.from({ length: len }, (_, i) => num(r[i]))) : []);
  return {
    since: { at: num(t.since.at), play: num(t.since.play), build: String(t.since.build || '') },
    stages: rows(t.stages, 4), fails: rows(t.fails, 2),
    bosses: Object.fromEntries(Object.entries(t.bosses || {}).filter(([k, b]) => Number.isInteger(+k) && b && typeof b === 'object')
      .map(([k, b]) => [k, { play: num(b.play), level: num(b.level), tries: num(b.tries), gear: Array.isArray(b.gear) ? b.gear.filter(Array.isArray) : [] }])),
    income: money(t.income), spend: money(t.spend),
    sessions: list(t.sessions, 3, SESSIONS_MAX), curve: list(t.curve, 4, CURVE_MAX),
    every: Math.max(900, num(t.every)),
  };
}

const T = () => state.track;
const add = (o, k, n) => { o[k] = (o[k] || 0) + n; };
const failsAt = lvl => T().fails[lvl] || [0, 0];
const earned = () => Object.values(T().income).reduce((a, b) => a + b, 0);

// ---- Scrap: every change to state.scrap goes through these two ----
export function earn(src, n) {
  state.scrap += n;
  state.life.scrap += n;
  add(T().income, src, n);
}
export function spend(sink, n) {
  state.scrap -= n;
  add(T().spend, sink, n);
}

// ---- Progress ----
export function failed(lvl, escape) {
  const f = T().fails[lvl] ||= [0, 0];
  f[escape ? 1 : 0]++;
  if (!T().stages[lvl]) gaFailed(lvl);   // farming a cleared stage isn't a progression failure
}
export function cleared(lvl) {
  if (T().stages[lvl]) return;
  const [d, e] = failsAt(lvl);
  T().stages[lvl] = [Math.round(state.playTime), state.level, d, e];
  gaCleared(lvl);
}
// Gear as compact rows; dmg and sig only where they exist.
const kit = () => Object.entries(state.equipped).filter(([, it]) => it)
  .map(([slot, it]) => [slot, it.r, it.up || 0, it.lvl, it.dmg || '', it.sig || '', it.graft || '']);
export function bossFirstKill(zone, lvl) {
  const [d, e] = failsAt(lvl);
  T().bosses[zone] = { play: Math.round(state.playTime), level: state.level, tries: d + e + 1, gear: kit() };
  gaBossFirstKill(zone);
  happytime();
  reportProgress(100 * Object.keys(T().bosses).length / ZONES.length);
}

// ---- Time ----
export function tickTrack(dt) {
  const t = T(), s = t.sessions.at(-1);
  if (s) s[1] += dt;
  const last = t.curve.at(-1);
  if (last && state.playTime - last[0] < t.every) return;
  t.curve.push([Math.round(state.playTime), state.maxLvl, state.level, Math.round(earned())]);
  // Full: keep every other point and sample half as often from now on.
  if (t.curve.length > CURVE_MAX) { t.curve = t.curve.filter((_, i) => i % 2 === 0); t.every *= 2; }
}
// A page load. `offline` = seconds of offline progress credited (0 if none).
export function startSession(offline = 0) {
  const t = T();
  t.sessions.push([Math.round(Date.now() / 1000), 0, Math.round(offline)]);
  if (t.sessions.length > SESSIONS_MAX) t.sessions.shift();
  gaOffline(offline);
}
