#!/usr/bin/env node
// Balance report from a real player's save (state.track, see src/track.js).
//
//   node tools/track.mjs <save>  [--csv curve.csv] [--stages]
//
// <save> is a file holding an exported save string ("SD1:…", from ⚙️ Settings → Export), or the string
// itself; "-" or nothing reads stdin. (Long strings are too big for a Windows command line: use a file.) Prints the run in the shape of `npm run sim`: zone boss times, the longest gates,
// failures, where the scrap came from and went, and how the player played (sessions, offline share).
// --stages lists every stage; --csv writes the progression curve (play hours, stage, level, scrap earned).

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ZONES, RARITIES, SIGNATURES, DMG, SEEDS, zoneOf, stageOf } from '../src/data.js';
import { parseImport } from '../src/state.js';
import { fmt, fmtTime } from '../src/util.js';

const argv = process.argv.slice(2);
const flag = k => argv.includes('--' + k);
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const src = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--csv');
const raw = !src || src === '-' ? readFileSync(0, 'utf8') : existsSync(src) ? readFileSync(src, 'utf8') : src;

let s;
try { s = parseImport(raw.trim()); } catch (e) { console.error('✖ ' + e.message); process.exit(1); }
const T = s.track;
const stageName = lvl => `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl) === 10 ? 'boss' : stageOf(lvl)}`;
const pct = (n, all) => `${Math.round(n / (all || 1) * 100)}%`;
const med = xs => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : 0; };

// ---- Who / how long ----
const online = T.sessions.reduce((n, r) => n + r[1], 0), offline = T.sessions.reduce((n, r) => n + r[2], 0);
console.log(`Save: drone LV ${s.level} · stage ${stageName(s.maxLvl)} (${s.maxLvl}) · ${fmtTime(s.playTime)} played · ${s.deaths} deaths · ${s.bossEscapes} boss escapes`);
console.log(`Tracked since ${new Date(T.since.at).toISOString().slice(0, 16).replace('T', ' ')} UTC` +
  (T.since.build ? ` · build ${T.since.build}` : '') +
  (T.since.play > 0 ? ` · ⚠ started mid-run at ${fmtTime(T.since.play)} played: earlier stages and scrap are missing` : ''));
if (T.sessions.length) {
  const days = Math.max(0, Date.now() / 1000 - T.sessions[0][0]) / 86400;
  console.log(`Sessions: ${T.sessions.length} over ${days.toFixed(1)} days · median ${fmtTime(med(T.sessions.map(r => r[1])))} online` +
    ` · ${fmtTime(online)} online + ${fmtTime(offline)} offline credited (${pct(offline, online + offline)} offline)`);
}

// ---- Zones: first boss kills (compare with the sim's "zones:" line) ----
console.log('\nZone bosses (first kill)       play time   drone LV   tries   gear');
for (let z = 0; z < ZONES.length; z++) {
  const b = T.bosses[z];
  if (!b) continue;
  const gear = b.gear.map(([slot, r, up, , dmg, sig, graft]) =>
    `${slot}:${RARITIES[r]?.name[0] ?? '?'}+${up}${dmg ? ' ' + (DMG[dmg]?.icon ?? dmg) : ''}${sig ? ' ✦' + (SIGNATURES[sig]?.name ?? sig) : ''}${graft ? ' ' + (SEEDS[graft]?.icon ?? '🌱') : ''}`).join(' · ');
  console.log(`  ${ZONES[z].boss.name.padEnd(28)} ${fmtTime(b.play).padStart(9)} ${String(b.level).padStart(10)} ${String(b.tries).padStart(7)}   ${gear}`);
}

// ---- Stages: how long each one held (from the previous first clear) ----
const lvls = Object.keys(T.stages).map(Number).sort((a, b) => a - b);
const rows = lvls.map(l => {
  const [t, lv, d, e] = T.stages[l], prev = T.stages[l - 1];
  return { l, t, lv, d, e, held: prev ? t - prev[0] : null };
});
const fails = Object.entries(T.fails).map(([l, [d, e]]) => ({ l: +l, d, e })).filter(f => f.d + f.e > 0);
const worst = rows.filter(r => r.held != null).sort((a, b) => b.held - a.held).slice(0, 8);
if (worst.length) {
  console.log('\nLongest stages (time from the previous first clear)');
  for (const r of worst) console.log(`  ${stageName(r.l).padEnd(32)} ${fmtTime(r.held).padStart(9)}   LV ${r.lv} · ${r.d} deaths · ${r.e} escapes before it fell`);
}
if (flag('stages') && rows.length) {
  console.log('\nStage                              cleared at       held   LV  deaths  escapes');
  for (const r of rows) console.log(`  ${stageName(r.l).padEnd(32)} ${fmtTime(r.t).padStart(10)} ${(r.held == null ? '—' : fmtTime(r.held)).padStart(10)} ${String(r.lv).padStart(4)} ${String(r.d).padStart(7)} ${String(r.e).padStart(8)}`);
}
if (fails.length) {
  const top = fails.sort((a, b) => b.d + b.e - a.d - a.e).slice(0, 6);
  console.log(`\nMost failures: ${top.map(f => `${stageName(f.l)} ${f.d}💀${f.e ? ' ' + f.e + '⏱' : ''}`).join(' · ')}`);
}

// ---- Scrap ----
const line = (title, o) => {
  const all = Object.values(o).reduce((a, b) => a + b, 0);
  if (!all) return;
  const parts = Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, all)}`);
  console.log(`${title} ${fmt(all)}: ${parts.join(' · ')}`);
};
console.log('');
line('Scrap earned', T.income);
line('Scrap spent ', T.spend);
console.log(`Outpost W${s.outpost.workshop} R${s.outpost.recycler} D${s.outpost.depot} H${s.outpost.hydro} · ${s.workshop.retunes} retunes · ${s.workshop.reforges} re-forges · ${s.workshop.fused} fusions · ${s.hydro.harvests} harvests · ${s.hydro.hybrids} hybrids · ${s.rollers} rollers`);

if (opt('csv')) {
  writeFileSync(opt('csv'), 'hours,maxStage,level,scrapEarned\n' + T.curve.map(([t, m, l, sc]) => [(t / 3600).toFixed(2), m, l, sc].join(',')).join('\n') + '\n');
  console.log(`\nCurve: ${T.curve.length} points → ${opt('csv')}`);
}
