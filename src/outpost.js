// Outpost art (plan 4.x city view): the compound seen from a high top-down angle, in the Suburb Ruins
// dusk palette, with the same drawing language as art.js (dark outlines, lit-top-left gradients, white
// rim highlights, warm glows). Pure string builders; render.js decides what to show.
// Sprite coords: the front edge of a building's footprint is y = 0, centred on x = 0.
// Animation classes are prefixed `op-` and styled in style.css.

import { droneSVG } from './art.js';
import { mulberry32 } from './util.js';

const OL = '#14181d';
const f = n => +n.toFixed(1);
const at = (x, y, s) => `<g transform="translate(${x} ${y})">${s}</g>`;
const ostroke = (d, c, w) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rivets = pts => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${OL}" opacity=".55"/>`).join('');
const glow = (cx, cy, r, id, o = 1) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#op${id})" opacity="${o}"/>`;
const pool = (x, y, r, o = .3) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .75}" fill="url(#opGlowA)" opacity="${o}"/>`;
function gear(r, teeth, fill) {
  const p = [];
  for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, rr = (i % 4 < 2) ? r : r * .76; p.push(`${f(Math.cos(a) * rr)},${f(Math.sin(a) * rr)}`); }
  return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/><circle r="${f(r * .32)}" fill="${OL}"/>`;
}
const padlock = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-8 -6 V-13 A8 8 0 0 1 8 -13 V-6" fill="none" stroke="${OL}" stroke-width="7"/><path d="M-8 -6 V-13 A8 8 0 0 1 8 -13 V-6" fill="none" stroke="#a9b5c1" stroke-width="3"/>
  <rect x="-13" y="-7" width="26" height="21" rx="4" fill="url(#opAmber)" stroke="${OL}" stroke-width="3"/>
  <circle cx="0" cy="1.5" r="3" fill="${OL}"/><rect x="-1.3" y="2" width="2.6" height="6" fill="${OL}"/></g>`;

// ---- Materials: shaded like the drone, lit top-left ----
const C = {
  rustT: 'url(#opTRust)', rustF: 'url(#opFRust)', steelT: 'url(#opTSteel)', steelF: 'url(#opFSteel)', darkT: 'url(#opTDark)', darkF: 'url(#opFDark)',
  concT: 'url(#opTConc)', concF: 'url(#opFConc)', wood: 'url(#opTWood)', woodF: 'url(#opFWood)', amber: 'url(#opAmber)',
};
const lin = (id, stops, diag = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${diag ? .45 : 0}" y2="1">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const rad = (id, stops, attrs = '') => `<radialGradient id="${id}" ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const DEFS = `<defs>
  ${lin('opTRust', [[0, '#eaa06a'], [.4, '#bc6c3c'], [1, '#8a4524']])}${lin('opFRust', [[0, '#8a4524'], [1, '#4e220e']], false)}
  ${lin('opTSteel', [[0, '#f2f5f8'], [.35, '#a9b5c1'], [1, '#6b7684']])}${lin('opFSteel', [[0, '#6b7684'], [1, '#353d47']], false)}
  ${lin('opTDark', [[0, '#7d8896'], [.4, '#4d5661'], [1, '#2e353d']])}${lin('opFDark', [[0, '#2e353d'], [1, '#191d22']], false)}
  ${lin('opTConc', [[0, '#c9c4b8'], [.45, '#968f84'], [1, '#6a645c']])}${lin('opFConc', [[0, '#6a645c'], [1, '#3c3833']], false)}
  ${lin('opTWood', [[0, '#e0a868'], [1, '#90592e']])}${lin('opFWood', [[0, '#7a4a24'], [1, '#4a2a12']], false)}
  ${lin('opAmber', [[0, '#ffd27a'], [1, '#c47a00']], false)}
  <linearGradient id="opQuon" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e4650"/><stop offset=".3" stop-color="#d6dde4"/><stop offset=".55" stop-color="#9aa5b1"/><stop offset="1" stop-color="#353d47"/></linearGradient>
  ${lin('opWallTop', [[0, '#b08868'], [1, '#6e4c3a']], false)}
  ${rad('opFire', [[0, '#fff6c8'], [.35, '#ffb347'], [1, '#ff5a1f', 0]], 'cx=".5" cy=".6" r=".6"')}
  ${rad('opGlowA', [[0, '#ffd27a', .9], [.4, '#ffb020', .35], [1, '#ffb020', 0]])}
  ${rad('opGlowG', [[0, '#c8ffd8', .95], [.4, '#6bffa8', .35], [1, '#6bffa8', 0]])}
  ${rad('opWin', [[0, '#fff2c4', .95], [.35, '#ffd98a', .45], [1, '#ffd98a', 0]])}
  ${rad('opYard', [[0, '#7a5c3c'], [.55, '#5c4631'], [1, '#36261a']], 'cx=".55" cy=".4" r=".62"')}
  ${rad('opDusk', [[0, '#f6a95b', .38], [.45, '#f6a95b', .08], [1, '#6a3b4c', 0]], 'cx=".82" cy=".05" r=".9"')}
  ${rad('opHaze', [[.45, '#2a1622', 0], [1, '#2a1622', .85]], 'cx=".5" cy=".5" r=".75"')}
  <linearGradient id="opBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3c4" stop-opacity=".42"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient>
  ${rad('opCloud', [[0, '#1e0f19', .34], [.6, '#1e0f19', .16], [1, '#1e0f19', 0]])}
</defs>`;

// Welding flashes on a construction site: little star bursts that flicker at staggered times.
const welds = pts => pts.map(([x, y], i) => `<g class="op-weld" style="animation-delay:${(i * .7).toFixed(1)}s" transform="translate(${x} ${y})">
  <circle r="16" fill="url(#opWin)"/><path d="M-7 0 H7 M0 -7 V7 M-4 -4 L4 4 M4 -4 L-4 4" stroke="#fff6c8" stroke-width="2" stroke-linecap="round"/><circle r="2.5" fill="#fff"/></g>`).join('');

// A little scavenger rover, top-down and facing +x, hauling scrap around the yard.
const ROVER = `<g transform="scale(1.1)"><rect x="-13" y="-8" width="30" height="20" rx="5" fill="#1e0f19" opacity=".45"/>
  <rect x="-15" y="-12" width="7" height="5" rx="1.5" fill="#20252b" stroke="${OL}" stroke-width="1.5"/><rect x="7" y="-12" width="7" height="5" rx="1.5" fill="#20252b" stroke="${OL}" stroke-width="1.5"/>
  <rect x="-15" y="7" width="7" height="5" rx="1.5" fill="#20252b" stroke="${OL}" stroke-width="1.5"/><rect x="7" y="7" width="7" height="5" rx="1.5" fill="#20252b" stroke="${OL}" stroke-width="1.5"/>
  <rect x="-16" y="-9" width="32" height="18" rx="5" fill="url(#opTSteel)" stroke="${OL}" stroke-width="2.5"/>
  <rect x="-13" y="-6" width="15" height="12" rx="2" fill="#2a3038" stroke="${OL}" stroke-width="1.5"/>
  <rect x="-11" y="-5" width="6" height="5" rx="1" fill="#bc6c3c" stroke="${OL}" stroke-width="1"/><circle cx="-2" cy="2" r="2.6" fill="#a9b5c1" stroke="${OL}" stroke-width="1"/>
  <rect x="5" y="-6" width="8" height="12" rx="2" fill="#c99634" stroke="${OL}" stroke-width="1.5"/><circle cx="9" cy="0" r="1.8" fill="#5ee7ff"/>
  <path d="M16 -5 L52 -16 L52 16 L16 5 Z" fill="url(#opBeam)"/></g>`;

// box: front face (w × h) under a roof (w × d); white L-shaped rim light like the drone's highlight stroke.
const box = (x, w, h, d, top, front, r = 6) =>
  `<rect x="${x}" y="${-h}" width="${w}" height="${h}" rx="${Math.min(r, 4)}" fill="${front}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
  `<rect x="${x}" y="${-h - d}" width="${w}" height="${d}" rx="${r}" fill="${top}" stroke="${OL}" stroke-width="4"/>` +
  `<path d="M${x + 5} ${-h - 8} V${-h - d + r + 2} Q${x + 5} ${-h - d + 5} ${x + r + 3} ${-h - d + 5} H${x + w - 8}" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="2.6" stroke-linecap="round"/>`;
// shadows take the zone's plum, never plain black
const shadow = (x, w, h, d) => `<rect x="${x + 10}" y="${-h - d + 12}" width="${w}" height="${h + d}" rx="10" fill="#1e0f19" opacity=".5"/>`;
// scaffolding around a footprint while the building is upgraded
function scaffold(x0, y0, x1, y1) {
  const plank = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.wood}" stroke="${OL}" stroke-width="2.5"/>`;
  let s = plank(x0, y0, x1 - x0, 8) + plank(x0, y1, x1 - x0, 8) + plank(x0, y0, 8, y1 - y0 + 8) + plank(x1 - 8, y0, 8, y1 - y0 + 8);
  const xm = f((x0 + x1) / 2 - 4), ym = f((y0 + y1) / 2);
  [[x0, y0], [xm, y0], [x1 - 8, y0], [x0, y1], [xm, y1], [x1 - 8, y1], [x0, ym], [x1 - 8, ym]]
    .forEach(([x, y]) => { s += `<rect x="${x - 2}" y="${y - 2}" width="12" height="12" rx="2" fill="${C.woodF}" stroke="${OL}" stroke-width="2.5"/>`; });
  return s;
}

// ---- Buildings ----
const SPR = {};

// Quonset hut: a half-cylinder steel roof, an arched gable with a roll-up door and the forge inside.
SPR.workshop = building => {
  let s = shadow(-84, 168, 34, 96);
  s += `<rect x="-82" y="-130" width="164" height="98" rx="14" fill="url(#opQuon)" stroke="${OL}" stroke-width="4"/>`;
  for (let y = -118; y < -40; y += 13) s += `<line x1="-80" y1="${y}" x2="80" y2="${y}" stroke="${OL}" stroke-opacity=".3" stroke-width="2"/>`;
  s += `<path d="M-38 -126 V-40" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>`;
  s += `<rect x="28" y="-110" width="30" height="24" rx="2" fill="${C.rustT}" stroke="${OL}" stroke-width="2.5"/>` + rivets([[32, -106], [54, -106], [32, -90], [54, -90]]);
  s += `<rect x="-64" y="-116" width="24" height="18" rx="3" fill="#2a1a10" stroke="${OL}" stroke-width="2.5"/><rect x="-61" y="-113" width="18" height="12" rx="1.5" fill="#ffd98a" opacity=".45" class="op-flicker"/>`;
  s += `<circle cx="-10" cy="-66" r="8" fill="${C.darkT}" stroke="${OL}" stroke-width="3"/><circle cx="-10" cy="-66" r="3.5" fill="${OL}"/><g transform="translate(-10 -70)"><circle r="6" fill="#8a9098" class="op-smoke"/></g>`;
  s += `<path d="M-82 0 V-22 Q-82 -44 -58 -44 H58 Q82 -44 82 -22 V0 Z" fill="${C.steelF}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`;
  s += `<path d="M-76 -22 Q-76 -38 -58 -38 H40" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>`;
  s += `<rect x="-26" y="-30" width="52" height="30" rx="3" fill="#1a0e07" stroke="${OL}" stroke-width="3"/><ellipse cx="0" cy="-8" rx="20" ry="9" fill="url(#opFire)" opacity=".55" class="op-flicker"/>`;
  s += `<rect x="-30" y="-36" width="60" height="8" rx="3" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="40" y="-30" width="26" height="14" rx="2" fill="#ffd98a" opacity=".75" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="-70" y="-32" width="28" height="20" rx="3" fill="#241a10" stroke="${OL}" stroke-width="2.5"/>` + ostroke('M-63 -16 L-51 -27', '#e0a848', 2.2) + `<circle cx="-50" cy="-28" r="3" fill="none" stroke="#e0a848" stroke-width="2"/>`;
  s += pool(0, 12, 40, .28);
  s += at(-24, 16, `<path d="M-10 -6 H12 L8 0 H-6 Z" fill="${C.steelF}" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/><rect x="-12" y="-11" width="26" height="6" rx="2" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`);
  s += `<g class="op-sparks" stroke="#ffe14d" stroke-width="2" stroke-linecap="round"><path d="M-24 3 l-6 -8 M-20 3 l3 -9 M-16 5 l8 -4"/></g>`;
  s += at(116, 8, box(-16, 32, 8, 22, C.wood, C.woodF) + `<rect x="-8" y="-26" width="10" height="7" rx="1.5" fill="${C.steelT}" stroke="${OL}" stroke-width="2"/>`);
  s += at(-100, 14, box(-12, 24, 9, 16, C.wood, C.woodF));
  if (building) s += `<path d="M10 -128 H78 V-50 L24 -58 Z" fill="${C.darkT}" opacity=".85" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>` + scaffold(-94, -142, 94, 8) + welds([[-90, -96], [60, -138], [90, -20]]);
  return s;
};

SPR.recycler = building => {
  let s = shadow(-70, 140, 34, 104);
  s += `<rect x="-150" y="-100" width="84" height="20" rx="3" fill="${C.darkF}" stroke="${OL}" stroke-width="3"/>`;
  for (let x = -142; x < -70; x += 9) s += `<line x1="${x}" y1="-97" x2="${x}" y2="-83" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`;
  s += `<g class="op-belt"><rect x="-150" y="-97" width="12" height="13" rx="2" fill="${C.steelT}" stroke="${OL}" stroke-width="2"/></g><g class="op-belt op-b2"><rect x="-150" y="-97" width="13" height="13" rx="2" fill="${C.rustT}" stroke="${OL}" stroke-width="2"/></g>`;
  s += box(-70, 140, 34, 104, C.steelT, C.steelF);
  s += `<rect x="-52" y="-128" width="104" height="80" rx="4" fill="${C.darkT}" stroke="${OL}" stroke-width="3"/><rect x="-40" y="-118" width="80" height="60" rx="3" fill="#262c33" stroke="${OL}" stroke-width="2.5"/><rect x="-28" y="-108" width="56" height="40" rx="2" fill="${OL}"/>`;
  s += `<g transform="translate(-10 -88)" opacity=".9"><g class="op-spin">${gear(11, 7, C.steelF)}</g></g><rect x="6" y="-104" width="16" height="11" rx="2" fill="${C.rustF}" stroke="${OL}" stroke-width="2" transform="rotate(20 14 -98)"/>`;
  s += rivets([[-62, -132], [62, -132], [-62, -44], [62, -44]]);
  s += `<circle cx="-34" cy="-17" r="11" fill="#0a1013" stroke="${OL}" stroke-width="3"/><g transform="translate(-34 -17)"><g class="op-spin op-rev">${gear(6, 6, C.steelT)}</g></g>`;
  s += `<path d="M-12 -24 H24 M-12 -17 H24 M-12 -10 H24" stroke="${OL}" stroke-opacity=".35" stroke-width="2"/>`;
  s += `<circle cx="46" cy="-17" r="5" fill="#6bffa8" stroke="${OL}" stroke-width="2"/>${glow(46, -17, 16, 'GlowG', .7)}`;
  s += `<rect x="70" y="-66" width="24" height="18" fill="${C.darkF}" stroke="${OL}" stroke-width="3"/>`;
  s += at(108, -40, box(-11, 22, 9, 16, C.steelT, C.steelF)) + at(124, -10, box(-11, 22, 9, 16, C.rustT, C.rustF)) + at(98, -6, box(-11, 22, 9, 16, C.steelT, C.steelF));
  if (building) s += `<path d="M10 -138 H70 V-50 L20 -60 Z" fill="${C.darkT}" opacity=".85" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>` + scaffold(-84, -150, 84, 2) + welds([[-80, -110], [40, -146], [80, -30]]);
  return s;
};

// A tower crane next to whatever is being built; `flip` swings the jib the other way.
// Returned in two parts: the mast sits on the ground beside the site, the jib swings above the roof.
function crane(flip) {
  const mast = `<rect x="-16" y="-34" width="40" height="40" rx="4" fill="#1e0f19" opacity=".5"/>` + box(-20, 40, 10, 30, C.darkT, C.darkF);
  let s = `<g transform="translate(0 -25) scale(${flip ? -1 : 1} 1)"><g class="op-turn">`;
  s += `<rect x="-210" y="-7" width="250" height="14" rx="2" fill="${C.amber}" stroke="${OL}" stroke-width="3"/>`;
  let z = 'M-206 -5'; for (let x = -206; x < 34; x += 14) z += ` L${x + 7} 5 L${x + 14} -5`;
  s += `<path d="${z}" fill="none" stroke="${OL}" stroke-opacity=".5" stroke-width="1.6"/>`;
  s += `<rect x="30" y="-14" width="28" height="28" rx="3" fill="${C.darkT}" stroke="${OL}" stroke-width="3"/>`;
  s += `<rect x="-12" y="-12" width="24" height="24" rx="3" fill="${C.amber}" stroke="${OL}" stroke-width="3"/><rect x="-6" y="-8" width="12" height="8" fill="#cfe3ea" stroke="${OL}" stroke-width="1.5"/>`;
  s += `<rect x="-178" y="-9" width="14" height="18" fill="${C.darkF}" stroke="${OL}" stroke-width="2"/>`;
  s += `<rect x="-196" y="18" width="50" height="9" fill="#1e0f19" opacity=".4"/><rect x="-196" y="10" width="50" height="9" rx="1.5" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<circle cx="0" cy="0" r="3" fill="#ff4d4d" class="op-blink"/></g></g>`;
  return { mast, jib: s };
}

// Landing pad with Scrappy hovering over it, wearing its current parts.
SPR.dock = (_, look) => {
  let s = `<ellipse cx="10" cy="-52" rx="100" ry="74" fill="#1e0f19" opacity=".5"/>`;
  s += `<ellipse cx="0" cy="-52" rx="96" ry="72" fill="${C.darkF}" stroke="${OL}" stroke-width="3.5"/>`;
  s += `<ellipse cx="0" cy="-62" rx="96" ry="72" fill="${C.concT}" stroke="${OL}" stroke-width="3.5"/>`;
  s += `<path d="M-80 -92 A90 66 0 0 1 60 -122" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3" stroke-linecap="round"/>`;
  s += `<ellipse cx="0" cy="-62" rx="78" ry="58" fill="none" stroke="${OL}" stroke-width="10"/><ellipse cx="0" cy="-62" rx="78" ry="58" fill="none" stroke="#c99634" stroke-width="6" stroke-dasharray="18 10"/>`;
  s += `<g transform="translate(0 -62) scale(1 .78)" fill="#c99634" stroke="${OL}" stroke-width="3" opacity=".85"><path d="M-30 -36 h14 v28 h32 v-28 h14 v72 h-14 v-30 h-32 v30 h-14 z"/></g>`;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; s += `<circle cx="${f(Math.cos(a) * 88)}" cy="${f(-62 + Math.sin(a) * 66)}" r="3" fill="#f2f5f8" stroke="${OL}" stroke-width="1.5" class="op-chase" style="animation-delay:${(i * .18).toFixed(2)}s"/>`; }
  s += `<path d="M112 -38 C112 -20 96 -24 86 -36" fill="none" stroke="${OL}" stroke-width="5"/>` + at(112, -30, box(-10, 20, 22, 16, C.darkT, C.darkF) + `<rect x="-5" y="-17" width="10" height="7" fill="#7de8ff" opacity=".8"/>`);
  s += `<ellipse cx="0" cy="-60" rx="24" ry="10" fill="#1e0f19" opacity=".45"/>`;
  if (look) s += `<g class="op-hover"><svg x="-46" y="-178" width="92" height="86" viewBox="0 0 142 132" overflow="visible">${droneSVG(look, 'opdk').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')}</svg></g>`;
  return s;
};

// Greenhouse: a glass dome over planting rows. Locked, it's dark with one sprout and a padlock; open
// (plan 5.1), the grow-lights are on, the rows are green and the broken panel is patched.
const SPROUT = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 q-3 -7 -9 -8 q5 -1 9 4 q2 -8 9 -8 q-2 6 -9 8" fill="#5fe07a" stroke="${OL}" stroke-width="1.8"/>`;
SPR.hydro = (building, look, lv, p = {}) => {
  const open = !p.locked;
  let s = shadow(-92, 184, 10, 140) + box(-92, 184, 10, 140, C.concT, C.concF);
  s += [-120, -90, -60].map(y => `<rect x="-66" y="${y}" width="132" height="14" rx="2" fill="#4a3d2e"/>`).join('');
  if (open) {
    s += glow(0, -90, 90, 'GlowA', .35);
    for (const y of [-112, -82, -52]) for (let x = -52; x <= 52; x += 26) s += SPROUT(x + (y % 2 ? 6 : 0), y - 2, .85);
    s += glow(-20, -84, 30, 'GlowG', .5) + glow(30, -60, 26, 'GlowG', .45);
  } else s += `${SPROUT(-30, -66)}${glow(-30, -68, 18, 'GlowG', .55)}`;
  s += `<ellipse cx="0" cy="-80" rx="84" ry="62" fill="#a9c8d6" fill-opacity=".22" stroke="${OL}" stroke-width="3.5"/>`;
  let ribs = '';
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ribs += `M0 -80 L${f(Math.cos(a) * 84)} ${f(-80 + Math.sin(a) * 62)} `; }
  s += `<path d="${ribs}" stroke="${OL}" stroke-width="2.5"/><ellipse cx="0" cy="-80" rx="44" ry="32" fill="none" stroke="${OL}" stroke-width="2.5"/><circle cx="0" cy="-80" r="8" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<path d="M-58 -112 A70 50 0 0 1 -10 -136" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/><path d="M30 -60 l8 -6 l-2 -8 l9 -4" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/>`;
  if (!open) return s + `<path d="M10 -140 Q60 -136 80 -100 L62 -86 L50 -100 L34 -94 Q24 -120 10 -140 Z" fill="${C.darkT}" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>` + padlock(0, -10, .9);
  // open: the hole is patched with a riveted rust sheet, and a lamp glows by the door
  s += `<path d="M24 -128 L58 -122 L66 -98 L36 -100 Z" fill="${C.rustT}" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>` + rivets([[30, -122], [56, -117], [40, -104], [60, -102]]);
  return s + `<rect x="-14" y="-24" width="28" height="22" rx="3" fill="#1a2a18" stroke="${OL}" stroke-width="2.5"/><rect x="-10" y="-20" width="20" height="14" rx="2" fill="#8ff0a2" opacity=".55" class="op-flicker"/>` + pool(0, 6, 34, .3);
};

// The Crawler (plan C2.1): a big, slow, tracked salvage hauler, seen from the side and facing +x. The
// front edge of its treads is y = 0. `beacon`: the amber light on the cab spins (it's on a run).
export function crawlerSprite(beacon = false) {
  let s = `<ellipse cx="0" cy="2" rx="62" ry="7" fill="#1e0f19" opacity=".45"/>`;
  // cargo bed: crates and a scrap pile behind the cab
  s += `<rect x="-50" y="-58" width="60" height="26" rx="3" fill="${C.rustT}" stroke="${OL}" stroke-width="3"/>`;
  s += at(-36, -58, box(-10, 20, 10, 10, C.wood, C.woodF, 3)) + at(-14, -58, box(-9, 18, 14, 8, C.steelT, C.steelF, 3));
  s += `<path d="M-6 -58 l6 -10 l6 4 l4 -6 l4 12 Z" fill="#5d544b" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>`;
  s += rivets([[-45, -50], [5, -50], [-45, -38], [5, -38]]);
  // cab with a lit window, an antenna and a beacon
  s += `<path d="M10 -32 V-62 Q10 -68 16 -68 H38 Q46 -68 50 -58 L56 -40 V-32 Z" fill="${C.steelT}" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`;
  s += `<path d="M18 -62 H37 Q42 -62 44 -56 L48 -46 H18 Z" fill="#1b3a44" stroke="${OL}" stroke-width="2.5"/><path d="M21 -59 H34 L37 -50 H21 Z" fill="#7de8ff" opacity=".55"/>`;
  s += `<path d="M14 -66 L8 -88" stroke="${OL}" stroke-width="2.5"/><circle cx="8" cy="-89" r="2.5" fill="#ff4d4d"/>`;
  s += `<rect x="24" y="-74" width="10" height="7" rx="2" fill="${C.amber}" stroke="${OL}" stroke-width="2"/>`;
  if (beacon) s += `<g transform="translate(29 -71)"><g class="op-spin"><path d="M0 0 L22 -6 L22 6 Z" fill="#ffd27a" opacity=".55"/></g></g>`;
  s += `<rect x="52" y="-44" width="9" height="6" rx="2" fill="#fff3c4" stroke="${OL}" stroke-width="2"/>`;
  // treads: a long rounded belt with road wheels
  s += `<rect x="-58" y="-34" width="120" height="34" rx="16" fill="#20252b" stroke="${OL}" stroke-width="3.5"/>`;
  s += `<rect x="-54" y="-30" width="112" height="26" rx="12" fill="none" stroke="#3a424c" stroke-width="2" stroke-dasharray="5 4"/>`;
  for (const x of [-42, -18, 6, 30, 46]) s += `<circle cx="${x}" cy="-17" r="${x === 46 || x === -42 ? 10 : 8}" fill="${C.darkT}" stroke="${OL}" stroke-width="2.5"/><circle cx="${x}" cy="-17" r="3" fill="${OL}"/>`;
  s += `<path d="M-50 -31 H52" stroke="#fff" stroke-opacity=".25" stroke-width="2" stroke-linecap="round"/>`;
  return s;
}
// The Crawler on its own, for the Bay's route strip.
export const crawlerSVG = beacon => `<svg viewBox="-66 -96 132 102" aria-hidden="true">${DEFS}${crawlerSprite(beacon)}</svg>`;

// Expedition Bay: locked, a dark hangar with a padlock. Open (plan C2.1), its door is up, the bay is lit,
// and the Crawler is parked in front, or tyre tracks lead off while it's out on a run.
SPR.bay = (building, look, lv, p = {}) => {
  let s = shadow(-100, 200, 30, 110) + box(-100, 200, 30, 110, C.concT, C.concF);
  s += at(-56, -94, box(-14, 28, 8, 20, C.steelT, C.steelF)) + at(-12, -94, box(-14, 28, 8, 20, C.steelT, C.steelF));
  s += `<rect x="36" y="-122" width="40" height="30" rx="2" fill="${C.darkT}" stroke="${OL}" stroke-width="2.5"/><path d="M36 -107 H76" stroke="${OL}" stroke-opacity=".5" stroke-width="2"/>`;
  s += `<text x="0" y="-52" text-anchor="middle" font-family="Russo One, sans-serif" font-size="15" letter-spacing="2" fill="#e8ebef" opacity="${p.locked ? .25 : .55}">BAY 01</text>`;
  if (p.locked) {
    s += `<rect x="-62" y="-28" width="124" height="28" fill="#0a0d10" stroke="${OL}" stroke-width="2.5"/><rect x="-62" y="-28" width="124" height="16" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
    s += `<path d="M-60 -23 H60 M-60 -17 H60" stroke="${OL}" stroke-opacity=".35" stroke-width="1.5"/><circle cx="-34" cy="-4" r="6" fill="#20252b" stroke="${OL}" stroke-width="2"/><circle cx="34" cy="-4" r="6" fill="#20252b" stroke="${OL}" stroke-width="2"/>`;
    return s + padlock(0, -10, .9);
  }
  // the comms dish on the roof is live again
  s += at(56, -96, `<ellipse cx="0" cy="-10" rx="14" ry="10" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/><circle cx="0" cy="-10" r="3" fill="${OL}"/><circle cx="0" cy="-26" r="3" fill="#5fe07a" class="op-blink"/><path d="M0 -10 V-24" stroke="${OL}" stroke-width="2"/>`);
  // door rolled up: a lit hangar inside, the door's bottom edge under the lintel
  s += `<rect x="-62" y="-28" width="124" height="28" fill="#2a2016" stroke="${OL}" stroke-width="2.5"/><rect x="-62" y="-30" width="124" height="6" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="-58" y="-23" width="116" height="22" fill="url(#opWin)" opacity=".5" class="op-flicker"/>`;
  s += `<path d="M-50 -4 H50" stroke="#c99634" stroke-width="3" stroke-dasharray="10 8" opacity=".8"/>` + pool(0, 14, 50, .32);
  if (p.away) {
    s += `<path d="M-30 4 C-34 40 -10 70 -40 110 M22 4 C18 40 42 70 12 110" fill="none" stroke="#1e0f19" stroke-opacity=".45" stroke-width="10" stroke-dasharray="4 5"/>`;
  } else s += `<g transform="translate(4 40) scale(.82)">${crawlerSprite()}</g>`;
  return s;
};

// Cargo Depot: a corrugated storage shed with a roll-up door. Crates pile up beside it as it levels.
const CRATES = [[86, -44], [-86, -44], [106, -16], [-106, -16], [80, -12], [-80, -12],
  [86, -69], [-86, -69], [106, -41], [-80, -37], [80, -37]];
const crate = (x, y) => at(x, y, box(-11, 22, 9, 16, C.wood, C.woodF) + `<path d="M-8 -22 L8 -12 M8 -22 L-8 -12" stroke="${OL}" stroke-opacity=".45" stroke-width="1.8"/>`);
SPR.depot = (building, _, lv = 0) => {
  let s = shadow(-64, 128, 36, 84);
  s += box(-64, 128, 36, 84, C.rustT, C.rustF);
  for (let x = -52; x < 60; x += 12) s += `<line x1="${x}" y1="-114" x2="${x}" y2="-42" stroke="${OL}" stroke-opacity=".26" stroke-width="2"/>`;
  s += `<rect x="-64" y="-82" width="128" height="8" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="-46" y="-110" width="28" height="18" rx="2" fill="#2a1a10" stroke="${OL}" stroke-width="2.5"/><rect x="-43" y="-107" width="22" height="12" rx="1.5" fill="#ffd98a" opacity=".5" class="op-flicker"/>`;
  s += `<text x="20" y="-52" text-anchor="middle" font-family="Russo One, sans-serif" font-size="13" letter-spacing="2" fill="#2a1a10" opacity=".45">DEPOT</text>`;
  s += rivets([[-58, -114], [58, -114], [-58, -46], [58, -46]]);
  s += `<rect x="-34" y="-32" width="68" height="32" fill="#0a0d10" stroke="${OL}" stroke-width="2.5"/><rect x="-34" y="-32" width="68" height="20" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<path d="M-32 -27 H32 M-32 -22 H32 M-32 -17 H32" stroke="${OL}" stroke-opacity=".35" stroke-width="1.5"/>`;
  s += `<rect x="-7" y="-38" width="14" height="5" rx="2" fill="${C.darkT}" stroke="${OL}" stroke-width="2"/>` + pool(0, 10, 34, .3);
  s += at(0, 2, `<rect x="-26" y="-5" width="52" height="7" rx="2" fill="${C.darkF}" stroke="${OL}" stroke-width="2"/>` + box(-12, 24, 6, 12, C.wood, C.woodF));
  CRATES.slice(0, 1 + lv * 2).forEach(([x, y]) => { s += crate(x, y); });
  if (building) s += `<path d="M8 -116 H60 V-50 L16 -58 Z" fill="${C.darkT}" opacity=".85" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>` + scaffold(-76, -128, 76, 4) + welds([[-72, -90], [50, -124], [72, -20]]);
  return s;
};

const DEC = {
  tires: () => [[0, 0], [24, 6], [10, 22]].map(([x, y]) => `<circle cx="${x + 4}" cy="${y + 4}" r="14" fill="#1e0f19" opacity=".4"/><circle cx="${x}" cy="${y}" r="14" fill="#2a2f35" stroke="${OL}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="6" fill="${OL}"/>`).join(''),
  drums: () => [[0, 0, C.rustT], [20, 4, C.steelT], [8, 20, C.rustT]].map(([x, y, c]) => `<circle cx="${x + 4}" cy="${y + 4}" r="10" fill="#1e0f19" opacity=".4"/><circle cx="${x}" cy="${y}" r="10" fill="${c}" stroke="${OL}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="5" fill="none" stroke="${OL}" stroke-opacity=".4" stroke-width="2"/>`).join(''),
  scrap: () => `<path d="M-34 6 Q-30 -18 -6 -20 Q20 -26 34 0 Q10 14 -34 6 Z" fill="#1e0f19" opacity=".4" transform="translate(5 5)"/><path d="M-34 6 Q-30 -18 -6 -20 Q20 -26 34 0 Q10 14 -34 6 Z" fill="#5d544b" stroke="${OL}" stroke-width="3"/>` +
    ostroke('M-20 -6 L-4 -14', '#a9b5c1', 3) + `<rect x="4" y="-14" width="14" height="10" rx="2" fill="${C.rustT}" stroke="${OL}" stroke-width="2" transform="rotate(-14 11 -9)"/>`,
  flood: () => pool(0, 0, 70, .22) + `<rect x="-5" y="-5" width="10" height="10" rx="2" fill="${C.darkT}" stroke="${OL}" stroke-width="2.5"/><circle cx="0" cy="0" r="2.5" fill="#fff3c4"/>`,
  mast: () => `<rect x="-14" y="-10" width="36" height="36" fill="#1e0f19" opacity=".4"/>` + box(-16, 32, 10, 26, C.darkT, C.darkF) + `<path d="M-12 -34 L12 -14 M12 -34 L-12 -14" stroke="${OL}" stroke-opacity=".5" stroke-width="2"/>` +
    `<ellipse cx="22" cy="-30" rx="12" ry="9" fill="${C.steelT}" stroke="${OL}" stroke-width="2.5"/><circle cx="22" cy="-30" r="2.5" fill="${OL}"/><circle cx="0" cy="-24" r="3" fill="#ff4d4d" class="op-blink"/>`,
  generator: () => shadow(-24, 48, 12, 28) + box(-24, 48, 12, 28, C.steelT, C.steelF) + `<path d="M-16 -34 H8 M-16 -28 H8" stroke="${OL}" stroke-opacity=".35" stroke-width="2"/><circle cx="16" cy="-30" r="4" fill="${OL}"/>` +
    `<g transform="translate(16 -32)"><circle r="6" fill="#8a9098" class="op-smoke"/></g><circle cx="16" cy="-6" r="2.5" fill="#6bffa8"/>`,
  // `aim`: degrees towards the yard; the searchlight sweeps ±35° around it.
  tower: (aim, delay) => pool(0, 6, 44, .25) + `<rect x="-12" y="-36" width="34" height="36" rx="3" fill="#1e0f19" opacity=".4"/>` + box(-16, 32, 12, 26, C.darkT, C.darkF) +
    `<rect x="-8" y="-32" width="16" height="12" rx="2" fill="${C.wood}" stroke="${OL}" stroke-width="2"/>` +
    `<g transform="translate(0 -26) rotate(${aim})"><g class="op-sweep" style="animation-delay:${delay}s"><path d="M4 -4 L150 -34 Q162 0 150 34 L4 4 Z" fill="url(#opBeam)"/></g></g>` +
    `<circle cx="0" cy="-26" r="3" fill="#fff3c4" stroke="${OL}" stroke-width="1.5"/>`,
};

// ---- Map ----
export const MAP_W = 1200, MAP_H = 760;
const CX = 600, CY = 380, RX = 470, RY = 350;
// Plots: buildings that exist (open), the drone pad, and placeholders for later phases.
export const PLOTS = [
  { id: 'workshop', x: 335, y: 290, badge: [82, -130], hit: [-110, -136, 254, 156], crane: [190, 232, true] },
  { id: 'recycler', x: 850, y: 300, badge: [92, -150], hit: [-152, -158, 290, 172], crane: [985, 236, false] },
  { id: 'dock', x: 600, y: 470, hit: [-100, -180, 225, 185] },
  { id: 'depot', x: 600, y: 170, badge: [74, -124], hit: [-118, -132, 236, 146], crane: [760, 132, false] },
  { id: 'hydro', x: 355, y: 612, badge: [86, -128], hit: [-94, -152, 188, 160], crane: [225, 560, true] },
  { id: 'bay', x: 850, y: 614, hit: [-102, -144, 205, 200], alertAt: [86, -128] },
];

let ground = null;   // the static backdrop (city, yard, wall) never changes, so build it once
function backdrop() {
  if (ground) return ground;
  const rnd = mulberry32(11);
  // The Suburb Ruins at dusk from above, in the zone's colours: plum rooftops, a few lit windows, dead trees.
  let s = `<rect x="-700" y="-500" width="${MAP_W + 1400}" height="${MAP_H + 1000}" fill="#2a1c25"/>`;
  s += `<path d="M-700 ${CY} H${MAP_W + 700}" stroke="#3a2a30" stroke-width="70"/><path d="M${CX} ${CY} V${MAP_H + 500}" stroke="#3a2a30" stroke-width="70"/>`;
  s += `<path d="M-700 ${CY} H${MAP_W + 700} M${CX} ${CY + 60} V${MAP_H + 500}" stroke="#f2dfa0" stroke-opacity=".22" stroke-width="4" stroke-dasharray="34 46"/>`;
  const outside = (x, y, m) => ((x - CX) / (RX + m)) ** 2 + ((y - CY) / (RY + m)) ** 2 > 1;
  for (let i = 0; i < 1400 && s.length < 140000; i++) {
    const w = 56 + rnd() * 90, h = 46 + rnd() * 66, x = rnd() * (MAP_W + 1400) - 700, y = rnd() * (MAP_H + 1000) - 500;
    if (!outside(x + w / 2, y + h / 2, 80) || Math.abs(y + h / 2 - CY) < 72 || (Math.abs(x + w / 2 - CX) < 72 && y > CY)) continue;
    if (rnd() < .18) { s += `<path d="M${f(x + w / 2)} ${f(y + h / 2)} l-18 -10 m18 10 l14 -16 m-14 16 l6 20 m-6 -20 l-20 12 m10 -26 l-8 -8" stroke="#3d2a37" stroke-width="5" stroke-linecap="round" fill="none"/>`; continue; }
    s += `<rect x="${f(x + 8)}" y="${f(y + 10)}" width="${f(w)}" height="${f(h)}" rx="3" fill="#1a1016" opacity=".6"/>`;
    s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="3" fill="${rnd() < .5 ? '#4a3240' : '#3d2a37'}" stroke="#1c1118" stroke-width="3"/>`;
    s += `<path d="M${f(x + 4)} ${f(y + h * .5)} H${f(x + w - 4)}" stroke="#1c1118" stroke-opacity=".5" stroke-width="2"/>`;
    s += `<path d="M${f(x + 5)} ${f(y + h - 6)} V${f(y + 5)} H${f(x + w - 6)}" fill="none" stroke="#f6a95b" stroke-opacity=".16" stroke-width="2"/>`;
    if (rnd() < .45) { const wx = x + 10 + rnd() * (w - 30), wy = y + 8 + rnd() * (h - 24); s += `<rect x="${f(wx)}" y="${f(wy)}" width="12" height="9" fill="#ffd98a" opacity="${f(.35 + rnd() * .5)}"${rnd() < .35 ? ` class="op-twinkle" style="animation-delay:${f(rnd() * -9)}s"` : ''}/><circle cx="${f(wx + 6)}" cy="${f(wy + 4)}" r="18" fill="url(#opWin)" opacity=".35"/>`; }
    if (rnd() < .3) s += `<path d="M${f(x + w * .55)} ${f(y)} l${f(w * .2)} ${f(h * .32)} l${f(w * .25)} ${f(-h * .08)} V${f(y)} Z" fill="#2a1c25" stroke="#1c1118" stroke-width="2"/>`;
  }
  // yard: packed dirt lit warm in the middle, tyre-track lanes from the pad to every plot
  s += `<ellipse cx="${CX + 10}" cy="${CY + 16}" rx="${RX + 34}" ry="${RY + 34}" fill="#160b12" opacity=".55"/>`;
  s += `<ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="url(#opYard)"/>`;
  for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * .9, rr = 3 + rnd() * 7; s += `<ellipse cx="${f(CX + Math.cos(a) * RX * r)}" cy="${f(CY + Math.sin(a) * RY * r)}" rx="${f(rr * 1.6)}" ry="${f(rr)}" fill="#1e0f19" opacity="${f(.12 + rnd() * .18)}"/>`; }
  for (let i = 0; i < 8; i++) { const a = rnd() * Math.PI * 2, r = .3 + rnd() * .55; s += `<path d="M${f(CX + Math.cos(a) * RX * r)} ${f(CY + Math.sin(a) * RY * r)} l12 8 l-4 10 l14 6" stroke="#1e0f19" stroke-opacity=".4" stroke-width="2" fill="none"/>`; }
  const lanes = PLOTS.filter(p => p.id !== 'dock').map(p => `M${CX} 408 L${p.x} ${p.y + 6}`).join(' ') + ` M${CX} 408 L${CX} 740`;
  s += `<path d="${lanes}" stroke="#8a6a48" stroke-opacity=".38" stroke-width="38" stroke-linecap="round"/><path d="${lanes}" stroke="#3a2618" stroke-opacity=".35" stroke-width="16" stroke-linecap="round" stroke-dasharray="2 8"/>`;
  s += `<ellipse cx="455" cy="455" rx="34" ry="10" fill="#f6a95b" opacity=".2"/><ellipse cx="458" cy="453" rx="18" ry="3" fill="#ffd98a" opacity=".35"/>`;
  // scrap wall from above: plum inner face, shaded corrugated top with posts, a gap for the gate
  const g = .1, p = a => `${f(CX + Math.cos(a) * RX)} ${f(CY + Math.sin(a) * RY)}`;
  const arc = `M${p(Math.PI / 2 + g)} A${RX} ${RY} 0 1 1 ${p(Math.PI / 2 - g)}`;
  s += `<path d="${arc}" transform="translate(0 14)" fill="none" stroke="${OL}" stroke-width="30"/><path d="${arc}" transform="translate(0 14)" fill="none" stroke="#3d2a37" stroke-width="25"/>`;
  s += `<path d="${arc}" fill="none" stroke="${OL}" stroke-width="27"/><path d="${arc}" fill="none" stroke="url(#opWallTop)" stroke-width="21"/>`;
  s += `<path d="${arc}" fill="none" stroke="${OL}" stroke-opacity=".28" stroke-width="21" stroke-dasharray="2 7"/>`;
  s += `<path d="${arc}" fill="none" stroke="${OL}" stroke-width="27" stroke-dasharray="7 74"/><path d="${arc}" fill="none" stroke="#5d6773" stroke-width="21" stroke-dasharray="3 78" stroke-dashoffset="-2"/>`;
  s += `<path d="${arc}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.5" transform="translate(0 -7)"/>`;
  return (ground = s);
}

// Level badge: green ring = can upgrade now, amber dashes = under construction, grey = waiting.
function badge(x, y, p) {
  if (p.empty) return `<g class="op-lvb"><circle cx="${x}" cy="${y}" r="13" fill="#1b2127" stroke="#8b97a4" stroke-width="2" stroke-dasharray="4 3"/><text x="${x}" y="${y}" fill="#8b97a4">+</text></g>`;
  const ring = p.building ? '#ffb020' : p.canUp ? '#5fe07a' : '#8b97a4';
  let s = p.canUp && !p.building ? `<circle class="op-halo" cx="${x}" cy="${y}" r="15" fill="none" stroke="#5fe07a" stroke-width="3"/>` : '';
  s += `<g class="op-lvb"><circle cx="${x}" cy="${y}" r="15" fill="#1b2127" stroke="${OL}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="12" fill="none" stroke="${ring}" stroke-width="2.5"${p.building ? ' stroke-dasharray="5 3"' : ''}/><text x="${x}" y="${y}">${p.lv}</text></g>`;
  if (p.alert) s += `<g class="op-alert"><circle cx="${x - 26}" cy="${y}" r="11" fill="#c4521f" stroke="${OL}" stroke-width="2.5"/><text x="${x - 26}" y="${y}">${p.alert}</text></g>`;
  return s;
}

// The rover's errand: in through the gate, up the lane to the Workshop, wait, drive back, wait.
const ROVER_PATH = 'M600 738 L600 548 L472 474 L418 338 L472 474 L600 548 L600 738';
function rover(calm) {
  if (calm) return `<g transform="translate(600 600) rotate(-90)">${ROVER}</g>`;   // reduced motion: parked
  return `<g pointer-events="none">${ROVER}<animateMotion dur="34s" repeatCount="indefinite" rotate="auto" path="${ROVER_PATH}"
    calcMode="linear" keyPoints="0;0.5;0.5;1;1" keyTimes="0;0.38;0.5;0.88;1"/></g>`;
}
// Ambient life over the yard: cloud shadows drifting past and warm dust motes rising.
let air = null;
function ambience() {
  if (air) return air;
  const rnd = mulberry32(5);
  let s = [[320, 170, 70, 0], [560, 230, 95, -40], [140, 150, 82, -62]].map(([y, r, d, o]) =>
    `<g class="op-cloud" style="animation-duration:${d}s;animation-delay:${o}s"><ellipse cx="0" cy="${y}" rx="${r * 1.5}" ry="${r}" fill="url(#opCloud)"/></g>`).join('');
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * .85;
    s += `<circle class="op-mote" cx="${f(CX + Math.cos(a) * RX * r)}" cy="${f(CY + Math.sin(a) * RY * r)}" r="${f(1.4 + rnd() * 1.4)}" fill="#ffd98a"
      style="--dx:${f(rnd() * 40 - 20)}px;animation-delay:${f(rnd() * -8)}s;animation-duration:${f(6 + rnd() * 4)}s"/>`;
  }
  return (air = s);
}

// `info[id]`: { name, lv, building, canUp, alert, burst, locked, empty } for each plot; `look`: droneLook().
// `calm`: reduced motion (CSS stops the rest; the rover's SMIL path has to be left out here).
export function outpostMapSVG(info, look, calm) {
  let s = `<svg class="op-svg" viewBox="110 0 980 ${MAP_H}" preserveAspectRatio="xMidYMid meet" aria-label="Outpost">${DEFS}${backdrop()}${rover(calm)}`;
  let pop = 0;
  const items = PLOTS.map(pl => ({ y: pl.y, pl }));
  const deco = [[DEC.mast(), 462, 150], [DEC.flood(), 482, 500], [DEC.flood(), 718, 500], [DEC.generator(), 200, 300],
    [DEC.tires(), 182, 420], [DEC.drums(), 712, 316], [DEC.scrap(), 1030, 450], [DEC.scrap(), 205, 500]];
  deco.forEach(([str, x, y]) => items.push({ y, str: at(x, y, str) }));
  // One crane per building under construction; the jib is up in the air: draw it just after its building, not behind it
  PLOTS.filter(pl => info[pl.id] && info[pl.id].building && pl.crane).forEach(site => {
    const [x, y, flip] = site.crane, { mast, jib } = crane(flip);
    items.push({ y, str: at(x, y, mast) }, { y: Math.max(y, site.y) + .5, str: at(x, y, jib) });
  });
  [Math.PI * 1.25, Math.PI * 1.75, Math.PI * .22, Math.PI * .78].forEach((a, i) => {
    const x = CX + Math.cos(a) * RX, y = CY + Math.sin(a) * RY, aim = f(Math.atan2(CY - y, CX - x) * 180 / Math.PI);
    items.push({ y, str: at(f(x), f(y + 8), DEC.tower(aim, -i * 2.3)) });
  });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (!it.pl) { s += it.str; continue; }
    const pl = it.pl, p = info[pl.id], h = pl.hit;
    const action = p.locked || p.empty ? 'opPeekMenu' : pl.id === 'dock' ? 'openExplore' : 'opOpen';
    s += `<g class="op-plot${p.locked ? ' locked' : ''}" data-action="${action}" data-b="${pl.id}" tabindex="0" role="button" aria-label="${p.name}"><g transform="translate(${pl.x} ${pl.y})">`;
    s += `<g class="op-pop" style="--i:${pop++}"><g class="op-lift">${SPR[pl.id](p.building, look, p.lv, p)}</g></g><rect x="${h[0]}" y="${h[1]}" width="${h[2]}" height="${h[3]}" fill="transparent"/>`;
    if (pl.badge && !p.locked) s += badge(pl.badge[0], pl.badge[1], p);
    else if (pl.alertAt && p.alert) s += `<g class="op-alert"><circle cx="${pl.alertAt[0]}" cy="${pl.alertAt[1]}" r="12" fill="#2f9a5a" stroke="${OL}" stroke-width="2.5"/><text x="${pl.alertAt[0]}" y="${pl.alertAt[1]}">${p.alert}</text></g>`;
    // a finished upgrade: a ring bursts out of the building and its new level floats up
    if (p.burst) s += `<g class="op-burst" pointer-events="none"><circle cx="0" cy="-70" r="60" fill="none" stroke="#ffd27a" stroke-width="6"/>
      <text x="0" y="-150">LEVEL ${p.lv}!</text></g>`;
    const tw = p.name.length * 7.6 + 24;
    s += `<g class="op-tag"><rect x="${f(-tw / 2)}" y="16" width="${f(tw)}" height="22" rx="7"/><text x="0" y="27">${p.locked ? '🔒 ' : ''}${p.name}</text></g></g></g>`;
  }
  s += at(556, 742, box(-12, 24, 14, 18, C.darkT, C.darkF) + pool(0, 0, 30, .3)) + at(644, 742, box(-12, 24, 14, 18, C.darkT, C.darkF) + pool(0, 0, 30, .3));
  s += `<rect x="570" y="720" width="60" height="8" rx="2" fill="${C.amber}" stroke="${OL}" stroke-width="2.5"/><path d="M582 721 v6 M596 721 v6 M610 721 v6" stroke="${OL}" stroke-width="5"/>`;
  // atmosphere, like the Explore scene: low dusk sun from the top-right, plum haze at the edges
  s += `<g pointer-events="none">${ambience()}<rect x="-700" y="-500" width="${MAP_W + 1400}" height="${MAP_H + 1000}" fill="url(#opDusk)"/><rect x="-200" y="-200" width="${MAP_W + 400}" height="${MAP_H + 400}" fill="url(#opHaze)"/></g>`;
  return s + '</svg>';
}

// One building on its own, for the top of its screen.
const VIEW = { workshop: '-130 -160 290 200', recycler: '-170 -180 320 210', depot: '-135 -150 280 190', bay: '-125 -150 250 220' };
export function buildingSVG(id, building, lv, p) {
  return `<svg class="op-svg" viewBox="${VIEW[id]}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${DEFS}${SPR[id](building, null, lv, p)}</svg>`;
}
