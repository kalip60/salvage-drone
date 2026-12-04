// Hydroponics art (plan 5.1): the greenhouse seen from inside, side-on, in the Suburb dusk palette with
// the Outpost's drawing language (dark outlines, lit-top-left metal, white rim highlights, plum shadows,
// warm glows). Pure string builders; render.js swaps the parts that change (plots, shelf, Scrappy's spot).
// Scene viewBox 1000×560. Prototype: prototypes/greenhouse.html. Animation classes are prefixed `gh-`.

import { droneSVG } from './art.js';
import { SEEDS, BASE_SEEDS, plantStage, plantProgress, troughNB, crossOdds, gridOfCount, canCross, hybridOf, isHybrid, isVault, HYBRID_COLOR } from './data.js';

const OL = '#14181d';
const f = n => +(+n).toFixed(1);
const W = 1000, H = 560;
// background() paints a wide bleed around the 1000×560 set; ghViewBox() picks the camera within it.
const PX = 1000, PY = 220;
const FULL = `x="${-PX}" y="${-PY}" width="${W + 2 * PX}" height="${H + PY}"`;
// The camera for a w×h scene box: the set plus a margin (1400×660) cropped to the box's shape with the
// floor kept at the bottom, pulled back only as far as needed to keep SAFE in frame — every trough, its
// plant and Scrappy hovering over the back row (a short, wide box would otherwise crop them off the top),
// with headroom above it so the HUD buttons along the top don't cover it.
// The 3×3 greenhouse stands on tiered benches (narrower and taller than the floor layouts), so it has its
// own, tighter camera: a near-square scene box frames the troughs close instead of mostly roof.
const CAMS = { floor: [{ w: 1400, h: 660 }, { w: W + 60, top: 30 }], tier: [{ w: 900, h: 640 }, { w: 760, top: -75 }] };
export const ghTiered = n => gridOfCount(n).rows === 3;
export function ghViewBox(w, h, n = 4) {
  const [CAM, SAFE] = CAMS[ghTiered(n) ? 'tier' : 'floor'];
  const a = w > 0 && h > 0 ? w / h : CAM.w / CAM.h;
  let vw = Math.min(CAM.w, CAM.h * a), vh = vw / a;
  if (H - vh > SAFE.top) { vh = H - SAFE.top; vw = vh * a; }
  if (vw < SAFE.w) { vw = SAFE.w; vh = vw / a; }
  return [W / 2 - vw / 2, H - vh, vw, vh].map(f).join(' ');
}

// ---- Plant art: soil surface at y = 0, grows up ----
const leaf = (x, y, len, w, ang, fill, sw = 2) =>
  `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})" d="M0 0 Q${w} ${f(-len * .45)} 0 ${-len} Q${-w} ${f(-len * .45)} 0 0 Z" fill="${fill}" stroke="${OL}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const stem = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 3}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const shine = (d, o = .4) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="1.8" stroke-linecap="round"/>`;

const ART = {};
const MOSS = [[-78, -8, 15], [-56, -16, 21], [-30, -22, 24], [-4, -18, 22], [22, -24, 25], [48, -16, 21], [72, -8, 15], [-44, -4, 15], [10, -6, 17], [60, -2, 13]];
ART.moss = r => {
  let s = MOSS.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q + 3}" fill="${OL}"/>`).join('');
  s += MOSS.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="url(#ghMoss)"/>`).join('');
  s += MOSS.map(([x, y, q], i) => i % 3 === 0 ? `<circle cx="${f(x + q * .3)}" cy="${f(y + q * .25)}" r="${f(q * .42)}" fill="#b4622a" opacity=".85"/>` : '').join('');
  s += MOSS.map(([x, y, q]) => shine(`M${f(x - q * .6)} ${f(y - q * .2)} Q${f(x - q * .4)} ${f(y - q * .75)} ${f(x + q * .1)} ${f(y - q * .8)}`, .35)).join('');
  [[-52, -34], [-24, -42], [6, -38], [30, -46], [56, -32]].forEach(([x, y], i) => {
    const d = i % 2 ? 1 : -1;
    s += stem(`M${x} ${y + 8} q${4 * d} -12 ${2 * d} -22`, '#c98a3a', 1.6);
    s += `<circle cx="${x + 2 * d}" cy="${y - 14}" r="3.8" fill="#ffb347" stroke="${OL}" stroke-width="1.6"${r ? ' class="gh-pulse"' : ''}/>`;
  });
  return s;
};
ART.lotus = r => {
  let s = '';
  [[-62, 2, 36], [56, 3, 32], [-8, 6, 26]].forEach(([x, y, q]) => {
    s += `<ellipse cx="${x}" cy="${y}" rx="${q}" ry="${f(q * .3)}" fill="#3f8a52" stroke="${OL}" stroke-width="2.5"/>`;
    s += `<path d="M${x} ${y} L${f(x + q * .95)} ${f(y - q * .1)} L${f(x + q * .9)} ${f(y + q * .16)} Z" fill="#163a44"/>`;
    s += shine(`M${f(x - q * .65)} ${f(y - q * .1)} Q${x} ${f(y - q * .3)} ${f(x + q * .5)} ${f(y - q * .16)}`, .35);
  });
  s += stem('M0 3 Q-5 -14 0 -26', '#3f8a52', 3);
  if (r) s += `<circle cx="0" cy="-40" r="44" fill="url(#ghGlowP)" class="gh-ready"/>`;
  s += [-72, -38, 0, 38, 72].map(a => leaf(0, -26, 40, 13, a, '#ff86bd')).join('');
  s += [-50, -17, 17, 50].map(a => leaf(0, -25, 32, 11, a, '#ffd9ea')).join('');
  return s + `<circle cx="0" cy="-34" r="6.5" fill="#ffd27a" stroke="${OL}" stroke-width="2"/>` + shine('M-14 -50 Q-10 -58 -4 -58', .55);
};
function frond(len, ang, col, plastic) {
  const L = len, P1 = [10, -.6 * L], P2 = [.35 * L, -L];
  const B = t => [2 * (1 - t) * t * P1[0] + t * t * P2[0], 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
  const D = t => [2 * (1 - t) * P1[0] + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * P1[1] + 2 * t * (P2[1] - P1[1])];
  let s = stem(`M0 0 Q${P1[0]} ${f(P1[1])} ${f(P2[0])} ${f(P2[1])}`, plastic ? '#4fd88a' : '#2f7a3a', 2.4);
  for (let t = .18; t < .97; t += .1) {
    const [x, y] = B(t), [dx, dy] = D(t), a = Math.atan2(dx, -dy) * 180 / Math.PI, l = 22 * (1 - t) + 7;
    s += leaf(x, y, l, 5.5, a - 68, col, 1.6) + leaf(x, y, l, 5.5, a + 68, col, 1.6);
  }
  if (plastic) {   // the Mall Fern's joke: one frond is the shop's plastic one, price tag and all
    s += shine(`M4 ${f(-.3 * L)} Q12 ${f(-.65 * L)} ${f(.3 * L)} ${f(-.95 * L)}`, .7);
    const [x, y] = B(.62);
    s += `<path d="M${f(x)} ${f(y)} l10 14" stroke="${OL}" stroke-width="1.5"/><g transform="translate(${f(x + 10)} ${f(y + 14)}) rotate(12)"><rect x="-2" y="0" width="26" height="13" rx="2" fill="#fff3c4" stroke="${OL}" stroke-width="1.5"/><circle cx="2.5" cy="6.5" r="1.6" fill="${OL}"/><text x="14" y="10" font-size="8" font-family="Russo One, sans-serif" text-anchor="middle" fill="#c4521f">SALE</text></g>`;
  }
  return `<g transform="rotate(${ang})${ang < 0 ? ' scale(-1 1)' : ''}">${s}</g>`;
}
ART.fern = () => [[-64, 78], [-36, 100], [-10, 112], [14, 108], [40, 96], [66, 76]]
  .map(([a, l], i) => frond(l, a, i === 4 ? '#7dffb0' : i % 2 ? '#3e9e4e' : '#4fb35c', i === 4)).join('');
ART.ivy = r => {
  let s = '';
  for (const x of [-36, 36]) s += stem(`M${x} 4 V-124`, '#7d8896', 3);
  for (const y of [-40, -82, -120]) s += stem(`M-36 ${y} H36`, '#5d6773', 2.4);
  s += stem('M0 2 C-34 -18 30 -40 0 -60 C-32 -80 28 -96 4 -120', '#2f7a5e', 3);
  [[-12, -12, -62, 0], [14, -30, 52, 1], [-16, -50, -58, 0], [16, -70, 60, 1], [-14, -88, -52, 0], [12, -104, 46, 1], [2, -120, 4, 0]]
    .forEach(([x, y, a, k], i) => {
      s += leaf(x, y, 24, 12, a, k ? '#45c495' : '#2f9a78');
      if (i % 2 === 0) s += `<circle cx="${f(x + Math.sin(a * Math.PI / 180) * 14)}" cy="${f(y - Math.cos(a * Math.PI / 180) * 14)}" r="2.6" fill="#5ee7ff" stroke="${OL}" stroke-width="1"${r ? ` class="gh-led" style="animation-delay:${(i * .3).toFixed(1)}s"` : ''}/>`;
    });
  return s;
};
ART.bloom = r => {
  let s = stem('M0 2 C-8 -40 10 -70 0 -110', '#7fae4a', 3.2);
  s += leaf(-2, -28, 36, 13, -62, '#6f9e3e') + leaf(2, -52, 32, 12, 58, '#86b84a');
  s += `<circle cx="0" cy="-116" r="54" fill="url(#ghGlowY)"${r ? ' class="gh-ready"' : ' opacity=".55"'}/>`;
  s += [0, 60, 120, 180, 240, 300].map(a => leaf(0, -116, 30, 14, a, '#d8ff5e')).join('');
  s += [30, 90, 150, 210, 270, 330].map(a => leaf(0, -116, 18, 9, a, '#f4ffc0', 1.5)).join('');
  return s + `<circle cx="0" cy="-116" r="7" fill="#fff6c8" stroke="${OL}" stroke-width="2"/>`;
};
// ---- Vault G plants (plan 5.4): Precursor seeds from under the reactor ----
// Ironbark: a stubby tree whose bark is riveted plate, with a dark crown flecked with gold.
ART.ironbark = r => {
  let s = `<path d="M-14 2 Q-10 -30 -16 -58 L16 -58 Q10 -30 14 2 Z" fill="url(#ghIronbark)" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += [[-6, -14], [6, -30], [-5, -46]].map(([x, y]) => `<rect x="${x - 6}" y="${y - 5}" width="12" height="9" rx="2" fill="#a9b5c1" stroke="${OL}" stroke-width="1.6"/><circle cx="${x}" cy="${y - 1}" r="1.3" fill="${OL}"/>`).join('');
  s += stem('M-10 -50 Q-30 -62 -38 -80', '#6b4a2a', 3) + stem('M10 -52 Q30 -60 40 -78', '#6b4a2a', 3);
  if (r) s += `<circle cx="0" cy="-96" r="70" fill="url(#ghGlowGold)" class="gh-ready"/>`;
  const CROWN = [[-44, -84, 24], [-18, -104, 30], [16, -106, 30], [44, -86, 24], [0, -80, 26], [-28, -72, 18], [28, -72, 18]];
  s += CROWN.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q + 3}" fill="${OL}"/>`).join('');
  s += CROWN.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="url(#ghCrown)"/>`).join('');
  s += [[-30, -96], [8, -118], [34, -92], [-6, -88], [20, -76]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="#ffd27a" stroke="${OL}" stroke-width="1.2"${r ? ` class="gh-pulse" style="animation-delay:${(i * .4).toFixed(1)}s"` : ''}/>`).join('');
  return s + shine('M-36 -98 Q-26 -124 4 -128', .4);
};
// Sunvine: a tall sunflower turned toward the grow-light.
ART.sunvine = r => {
  let s = stem('M0 2 C-10 -40 12 -80 4 -120', '#5f8a2e', 3.4);
  s += leaf(-2, -30, 38, 15, -70, '#5f9a34') + leaf(2, -58, 34, 14, 66, '#6fae3e') + leaf(0, -86, 26, 11, -58, '#5f9a34');
  s += `<circle cx="4" cy="-128" r="60" fill="url(#ghGlowY)"${r ? ' class="gh-ready"' : ' opacity=".4"'}/>`;
  s += Array.from({ length: 12 }, (_, i) => leaf(4, -128, 34, 9, i * 30, i % 2 ? '#ffcf3a' : '#ffb020', 1.6)).join('');
  s += `<circle cx="4" cy="-128" r="15" fill="#6b3a14" stroke="${OL}" stroke-width="2.5"/>`;
  s += [[-4, -132], [6, -136], [12, -126], [0, -122], [8, -120]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#3a1e0a"/>`).join('');
  return s + shine('M-6 -138 Q0 -144 8 -142', .5);
};
// Vault Rose: a thorny bush with three deep-red blooms.
const ROSE = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q + 2.5}" fill="${OL}"/><circle cx="${x}" cy="${y}" r="${q}" fill="#d8283e"/>`
  + `<path d="M${f(x - q * .7)} ${y} Q${x} ${f(y - q * 1.1)} ${f(x + q * .7)} ${y}" fill="none" stroke="#8a0f22" stroke-width="2"/><path d="M${f(x - q * .4)} ${f(y + q * .1)} Q${x} ${f(y - q * .6)} ${f(x + q * .4)} ${f(y + q * .1)}" fill="none" stroke="#ff8a9a" stroke-width="1.6"/>`
  + `<circle cx="${x}" cy="${f(y - q * .15)}" r="${f(q * .3)}" fill="#a0142c"/>`;
ART.rose = r => {
  let s = '';
  for (const [d, k] of [['M0 2 C-6 -30 -30 -50 -34 -84', 0], ['M0 2 C4 -40 2 -80 4 -110', 1], ['M0 2 C10 -26 34 -46 38 -78', 2]]) {
    s += stem(d, '#2f6a32', 2.6);
  }
  s += [[-14, -34, -60], [16, -36, 60], [-24, -62, -40], [22, -60, 40], [-4, -78, -30], [8, -92, 30]].map(([x, y, a]) => leaf(x, y, 20, 9, a, '#3f8a46', 1.8)).join('');
  s += [[-20, -50], [24, -44], [2, -64], [-30, -72], [30, -66]].map(([x, y]) => `<path d="M${x} ${y} l-4 -3 l4 -2 Z" fill="#c9d2dc" stroke="${OL}" stroke-width="1"/>`).join('');
  if (r) s += `<circle cx="0" cy="-96" r="62" fill="url(#ghGlowR)" class="gh-ready"/>`;
  return s + ROSE(-34, -88, 13) + ROSE(38, -82, 12) + ROSE(4, -116, 15) + shine('M-6 -126 Q2 -132 10 -128', .5);
};
const SPROUT_C = { moss: '#9aa84a', lotus: '#3f8a52', fern: '#4fb35c', ivy: '#2f9a78', bloom: '#86b84a', ironbark: '#6b4a2a', sunvine: '#6fae3e', rose: '#3f8a46' };
function sprout(k) {
  const c = SPROUT_C[k];
  // The trough's rim covers everything below y≈-3 here, so the young pad stands up on a stalk and the
  // bud rises above it (a pad floating on the water would be hidden).
  if (k === 'lotus') return stem('M-8 2 Q-11 -7 -9 -13', c, 2.2)
    + `<ellipse cx="-12" cy="-15" rx="12" ry="4" transform="rotate(-14 -12 -15)" fill="${c}" stroke="${OL}" stroke-width="2"/>`
    + `<path d="M-12 -15 L-1 -18 L-2 -14 Z" fill="#163a44"/>`
    + stem('M6 2 Q4 -9 7 -18', c, 2.2)
    + leaf(7, -16, 10, 4, -28, '#ffd9ea', 1.4) + leaf(7, -16, 10, 4, 28, '#ffd9ea', 1.4) + leaf(7, -16, 13, 5, 0, '#ff86bd', 1.6);
  if (k === 'fern') return stem('M0 2 Q2 -16 9 -20 Q15 -21 13 -15 Q11 -11 7 -14', c, 2.4);
  return stem('M0 2 V-14', c, 2.4) + leaf(0, -12, 15, 6, -55, c) + leaf(0, -12, 15, 6, 55, c);
}
// One plant at a growth stage (1 sprout … 4 ripe), swaying gently. A hybrid (plan 5.3) grows both its
// parents side by side under a violet glow.
const hybridArt = (sp, r) => {
  const [a, b] = SEEDS[sp].parents;
  return `<ellipse cx="0" cy="-40" rx="96" ry="64" fill="url(#ghGlowV)" opacity="${r ? .9 : .45}"${r ? ' class="gh-ready"' : ''}/>`
    + `<g transform="translate(-44 0) scale(.74)">${ART[a](r)}</g><g transform="translate(44 0) scale(.74)">${ART[b](r)}</g>`;
};
export function plantSVG(sp, stage, i = 0) {
  if (stage <= 1) return sprout(isHybrid(sp) ? SEEDS[sp].parents[0] : sp);
  const sc = stage === 2 ? .55 : stage === 3 ? .82 : 1, r = stage >= 4;
  return `<g class="gh-sway" style="animation-delay:${i * -1.3}s"><g transform="scale(${sc})">${isHybrid(sp) ? hybridArt(sp, r) : ART[sp](r)}</g></g>`;
}
const hasWater = sp => sp === 'lotus' || (isHybrid(sp) && SEEDS[sp].parents.includes('lotus'));
// A ripe plant for the seed book: on a strip of soil (water for the lotus), in its own small SVG.
export function bookPlantSVG(sp) {
  return `<svg viewBox="-130 -150 260 165" aria-hidden="true"><rect x="-130" y="-6" width="260" height="20" fill="url(#${hasWater(sp) ? 'ghWater' : 'ghSoil'})"/>${plantSVG(sp, 4).replace('gh-sway', '')}</svg>`;
}

// ---- Scene ----
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const rad = (id, stops, attrs = '') => `<radialGradient id="${id}" ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
export const GH_DEFS = `<defs>
  ${lin('ghSky', [[0, '#b8683f'], [.5, '#73384a'], [1, '#3a2232']])}
  ${lin('ghRoofSky', [[0, '#3a2232'], [1, '#8a4c50']])}
  ${lin('ghSteelT', [[0, '#f2f5f8'], [.35, '#a9b5c1'], [1, '#6b7684']], .45)}${lin('ghSteelF', [[0, '#6b7684'], [1, '#353d47']])}
  ${lin('ghRustT', [[0, '#eaa06a'], [.4, '#bc6c3c'], [1, '#8a4524']], .45)}${lin('ghRustF', [[0, '#a4572e'], [1, '#4e220e']])}
  ${lin('ghDarkF', [[0, '#3a424c'], [1, '#191d22']])}
  ${lin('ghKnee', [[0, '#5d6773'], [1, '#2a3038']])}
  ${lin('ghFloor', [[0, '#5a5249'], [1, '#2c2622']])}
  ${lin('ghSoil', [[0, '#5c4631'], [1, '#2a1c14']])}
  ${lin('ghWater', [[0, '#3f8a96'], [1, '#163a44']])}
  ${lin('ghDrum', [[0, '#4e220e'], [.25, '#bc6c3c'], [.45, '#eaa06a'], [1, '#4e220e']], 1, 0)}
  ${lin('ghCone', [[0, '#ffe2bc', .22], [1, '#ff9ce6', 0]])}
  ${lin('ghShaft', [[0, '#ffd9a0', .16], [1, '#ffd98a', 0]])}
  ${rad('ghMoss', [[0, '#b7c25a'], [.6, '#7a8a3a'], [1, '#4c5a24']], 'cx=".35" cy=".3" r=".8"')}
  ${rad('ghGlowP', [[0, '#ffd9ea', .9], [.45, '#ff86bd', .35], [1, '#ff86bd', 0]])}
  ${rad('ghGlowY', [[0, '#f4ffc0', .95], [.4, '#d8ff5e', .4], [1, '#d8ff5e', 0]])}
  ${rad('ghGlowV', [[0, '#e6d4ff', .5], [.5, '#a07ae0', .2], [1, '#a07ae0', 0]])}
  ${rad('ghGlowGold', [[0, '#fff0c0', .7], [.45, '#ffcf3a', .25], [1, '#ffcf3a', 0]])}
  ${rad('ghGlowR', [[0, '#ffd0d6', .75], [.45, '#ff5a6e', .3], [1, '#ff5a6e', 0]])}
  ${rad('ghCrown', [[0, '#5f9a4a'], [.6, '#2f5e32'], [1, '#1c3a22']], 'cx=".35" cy=".3" r=".8"')}
  ${lin('ghIronbark', [[0, '#8a6a44'], [.4, '#5e4228'], [1, '#3a2614']], 1, 0)}
  ${rad('ghReadyG', [[0, '#c8ffd8', .7], [.5, '#6bffa8', .22], [1, '#6bffa8', 0]])}
  ${rad('ghLampPool', [[0, '#ffe2bc', .36], [.5, '#ffb3e6', .12], [1, '#ffb3e6', 0]])}
  ${rad('ghCloud', [[0, '#1e0f19', .5], [.6, '#1e0f19', .22], [1, '#1e0f19', 0]])}
  ${rad('ghSun', [[0, '#ffe2a8', .85], [.12, '#f0a860', .7], [.3, '#d9844a', .25], [1, '#d9844a', 0]])}
  ${rad('ghHaze', [[.4, '#1e0f19', 0], [1, '#1e0f19', .9]], 'cx=".5" cy=".45" r=".75"')}
</defs>`;
const rivets = pts => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${OL}" opacity=".55"/>`).join('');
const frame = (d, w = 5, c = '#6b7684') => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 4}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;

// Back glass wall from x 70..930, y 70..300; kneewall 300..360; floor below. The roof slopes up to the viewer.
const BX0 = 70, BX1 = 930, BY0 = 70, BY1 = 300, KY = 360, COLS = 8, pane = (BX1 - BX0) / COLS;
function background() {
  // The side walls, roof and floor run on out into the camera margin along their own perspective lines.
  // L(yWall, yEdge): y at the left margin on the line from (BX0, yWall) to (0, yEdge); R mirrors it.
  const wl = -PX, wr = W + PX, ek = (BX0 + PX) / BX0;
  const L = (a, b) => f(a + (b - a) * ek), R = (b, a = BY0) => L(a, b);
  const RT = -PY - 80, rib = (bx, fx) => f(bx + (fx - bx) * (BY0 - RT) / (BY0 + 70));
  const roof = `M${BX0} ${BY0} L${BX1} ${BY0} L${rib(BX1, W + 140)} ${RT} L${rib(BX0, -140)} ${RT} Z`;

  let s = `<rect ${FULL} fill="url(#ghSky)"/><circle cx="760" cy="190" r="120" fill="url(#ghSun)"/>`;
  s += [[110, 150, 70, 0], [40, 110, 95, -50], [190, 90, 60, -25]].map(([y, r, d, o]) =>
    `<g class="gh-cloud" style="animation-duration:${d}s;animation-delay:${o}s"><ellipse cx="0" cy="${y}" rx="${r * 1.6}" ry="${r * .45}" fill="url(#ghCloud)"/></g>`).join('');
  // the Suburb through the glass: far skyline, roofs, dead trees, a few lit windows
  let x = 40, k = 0;
  while (x < 980) {
    const w = 50 + (k * 37 % 60), h = 60 + (k * 53 % 90);
    s += `<rect x="${x}" y="${300 - h}" width="${w}" height="${h}" fill="#5a3d4b"/>`;
    if (k % 3 === 1) s += `<rect x="${x + 12}" y="${300 - h + 16}" width="6" height="8" fill="#ffd98a" opacity=".5"/>`;
    x += w + 8 + (k * 13 % 20); k++;
  }
  for (let i = 0, rx = 60; rx < 960; i++) {
    const w = 90 + (i * 29 % 40), top = 262 - (i * 17 % 26);
    s += `<rect x="${rx}" y="${top}" width="${w}" height="${300 - top}" fill="#33232f"/><path d="M${rx - 8} ${top + 1} L${rx + w / 2} ${top - 30} L${rx + w + 8} ${top + 1} Z" fill="#33232f"/>`;
    s += `<rect x="${rx + 14}" y="${top + 10}" width="14" height="11" fill="#ffd98a" opacity="${i % 2 ? .5 : .08}"/>`;
    rx += w + 40 + (i * 23 % 30);
    if (i % 2 === 0) s += `<path d="M${rx - 18} 300 V248 M${rx - 18} 270 l-12 -12 M${rx - 18} 262 l10 -14" stroke="#33232f" stroke-width="4" stroke-linecap="round"/>`;
  }
  s += `<path d="${roof}" fill="url(#ghRoofSky)"/>`;
  s += `<rect x="${BX0}" y="${BY0}" width="${BX1 - BX0}" height="${BY1 - BY0}" fill="#a9c8d6" opacity=".1"/>`;
  s += `<path d="${roof}" fill="#a9c8d6" opacity=".12"/>`;
  for (let i = 0; i < COLS; i += 2) { const px = BX0 + i * pane; s += `<path d="M${f(px + 12)} ${BY1 - 8} L${f(px + 52)} ${BY0 + 120}" stroke="#fff" stroke-opacity=".09" stroke-width="10"/>`; }
  s += `<path d="M${wl} ${L(0, -20)} L${BX0} ${BY0} L${BX0} ${KY} L${wl} ${L(0, 450)} Z" fill="#6a3b4c" opacity=".55"/><path d="M${wr} ${R(-20)} L${BX1} ${BY0} L${BX1} ${KY} L${wr} ${R(450, KY)} Z" fill="#6a3b4c" opacity=".55"/>`;
  // kneewall: corrugated steel
  s += `<rect x="${BX0}" y="${BY1}" width="${BX1 - BX0}" height="${KY - BY1}" fill="url(#ghKnee)" stroke="${OL}" stroke-width="4"/>`;
  for (let kx = BX0 + 8; kx < BX1; kx += 12) s += `<line x1="${kx}" y1="${BY1 + 3}" x2="${kx}" y2="${KY - 3}" stroke="${OL}" stroke-opacity=".28" stroke-width="2"/>`;
  s += `<path d="M${BX0 + 6} ${BY1 + 6} H${BX1 - 6}" stroke="#fff" stroke-opacity=".3" stroke-width="2.5" stroke-linecap="round"/>`;
  s += `<path d="M${BX0} ${KY - 14} L${wl} ${L(KY - 14, 474)} M${BX1} ${KY - 14} L${wr} ${R(474, KY - 14)}" stroke="${OL}" stroke-width="4"/>`;
  // floor: concrete with perspective joints and a puddle
  s += `<path d="M${BX0} ${KY} L${BX1} ${KY} L${wr} ${R(440, KY)} L${wr} ${H} L${wl} ${H} L${wl} ${L(KY, 440)} Z" fill="url(#ghFloor)"/>`;
  for (let i = 0; i <= 8; i++) { const bx = BX0 + i * (BX1 - BX0) / 8, fx = -260 + i * (W + 520) / 8; s += `<path d="M${f(bx)} ${KY} L${f(fx)} ${H}" stroke="${OL}" stroke-opacity=".25" stroke-width="2"/>`; }
  for (const y of [392, 440, 505]) s += `<path d="M${wl} ${y} H${wr}" stroke="${OL}" stroke-opacity=".2" stroke-width="2"/>`;
  s += `<ellipse cx="520" cy="470" rx="80" ry="12" fill="#f6a95b" opacity=".14"/><ellipse cx="530" cy="468" rx="40" ry="4" fill="#ffd98a" opacity=".22"/>`;
  // glass frame: mullions, transom, roof ribs, side posts
  let m = `M${BX0} ${BY0} H${BX1} V${BY1} H${BX0} Z M${BX0} 185 H${BX1}`;
  for (let i = 1; i < COLS; i++) m += ` M${f(BX0 + i * pane)} ${BY0} V${BY1}`;
  for (let i = 0; i <= COLS; i++) m += ` M${f(BX0 + i * pane)} ${BY0} L${rib(BX0 + i * pane, -140 + i * (W + 280) / COLS)} ${RT}`;
  s += frame(m + ` M-40 20 H${W + 40}`, 5);
  s += frame(`M${BX0} ${BY0} L${wl} ${L(BY0, -20)} M${BX1} ${BY0} L${wr} ${R(-20)} M${wl} ${L(185, 200)} L${BX0} 185 M${wr} ${R(200, 185)} L${BX1} 185`, 6);
  s += `<path d="M${BX0 + 4} ${BY1 - 4} V${BY0 + 4} H${BX1 - 30}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.4" stroke-linecap="round"/>`;
  // a patched pane (riveted rust sheet), cracked panes, a missing roof pane letting the dusk in
  const p = i => BX0 + i * pane;
  s += `<rect x="${f(p(1) + 3)}" y="${BY0 + 3}" width="${f(pane - 6)}" height="109" fill="url(#ghRustT)" stroke="${OL}" stroke-width="2.5"/>` + rivets([[p(1) + 12, BY0 + 12], [p(2) - 12, BY0 + 12], [p(1) + 12, 176], [p(2) - 12, 176]]);
  s += `<path d="M${f(p(1) + 20)} ${BY0 + 40} H${f(p(2) - 30)}" stroke="${OL}" stroke-opacity=".3" stroke-width="2"/>`;
  s += `<path d="M${f(p(5) + 30)} 230 l18 -16 l-4 -20 l22 -10 M${f(p(5) + 48)} 214 l20 14 l14 -6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>`;
  s += `<path d="M${f(p(6) + 30)} 194 l10 10 l-6 14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/>`;
  s += `<path d="M${f(p(3) + 4)} 60 L${f(p(4) - 4)} 60 L${f(p(4) + 12)} 26 L${f(p(3) - 8)} 26 Z" fill="#2a1622" opacity=".35"/>`;
  s += `<path d="M${f(p(3) + 10)} 60 L${f(p(3) + 36)} 26 L${f(p(3) + 50)} 46 Z" fill="#a9c8d6" opacity=".35" stroke="${OL}" stroke-width="1.5"/>`;
  // a vent fan in the kneewall, turning slowly
  s += `<circle cx="500" cy="330" r="24" fill="#0a0d10" stroke="${OL}" stroke-width="4"/><circle cx="500" cy="330" r="27" fill="none" stroke="#7d8896" stroke-width="3"/>`;
  s += `<g transform="translate(500 330)"><g class="gh-spin">${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0 0 C6 -6 16 -10 18 -2 C12 2 6 2 0 0 Z" fill="#5d6773" stroke="${OL}" stroke-width="1.5"/>`).join('')}<circle r="4" fill="#a9b5c1" stroke="${OL}" stroke-width="1.5"/></g></g>`;
  s += `<path d="M478 330 H522 M500 308 V352" stroke="${OL}" stroke-opacity=".5" stroke-width="2"/>`;
  // drip line along the kneewall, fed by a rusty water drum with a wobbling gauge; a hose coil on the floor
  s += frame('M150 282 H880 V300', 5, '#5d6773');
  s += `<ellipse cx="130" cy="384" rx="52" ry="10" fill="#1e0f19" opacity=".5"/>`;
  s += `<rect x="88" y="270" width="80" height="112" rx="8" fill="url(#ghDrum)" stroke="${OL}" stroke-width="4"/>`;
  s += `<ellipse cx="128" cy="270" rx="40" ry="9" fill="#bc6c3c" stroke="${OL}" stroke-width="3.5"/><ellipse cx="128" cy="270" rx="28" ry="5" fill="#163a44"/>`;
  for (const y of [300, 350]) s += `<path d="M90 ${y} Q128 ${y + 8} 166 ${y}" fill="none" stroke="${OL}" stroke-width="5"/><path d="M90 ${y} Q128 ${y + 8} 166 ${y}" fill="none" stroke="#8a4524" stroke-width="2.5"/>`;
  s += `<circle cx="128" cy="326" r="11" fill="#e8ebef" stroke="${OL}" stroke-width="3"/><path class="gh-needle" d="M128 326 l6 -6" stroke="#c4521f" stroke-width="2.4" stroke-linecap="round"/><circle cx="128" cy="326" r="2" fill="${OL}"/>`;
  s += `<text x="128" y="372" text-anchor="middle" font-family="Russo One, sans-serif" font-size="11" fill="#2a1a10" opacity=".55">H₂O</text>`;
  s += `<path d="M106 254 Q100 282 116 268" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2.5"/>`;
  s += [0, 1, 2].map(i => `<ellipse cx="${60 + i * 6}" cy="${514 - i * 7}" rx="${46 - i * 6}" ry="${13 - i * 2}" fill="none" stroke="${OL}" stroke-width="8"/><ellipse cx="${60 + i * 6}" cy="${514 - i * 7}" rx="${46 - i * 6}" ry="${13 - i * 2}" fill="none" stroke="#3a8a4a" stroke-width="4"/>`).join('');
  // the nutrient sack
  s += `<path d="M880 548 Q872 488 892 470 L948 470 Q968 488 960 548 Z" fill="#c9b48a" stroke="${OL}" stroke-width="3.5"/><path d="M892 470 Q920 458 948 470" fill="none" stroke="${OL}" stroke-width="3"/>`;
  s += `<text x="920" y="516" text-anchor="middle" font-family="Russo One, sans-serif" font-size="11" fill="#5c4631" opacity=".8">NUTRI</text><text x="920" y="530" text-anchor="middle" font-family="Russo One, sans-serif" font-size="9" fill="#5c4631" opacity=".7">MIX·50</text>`;
  return s;
}
// Trough positions for a greenhouse of n troughs (plan 5.4: 2×2, 2×3, 3×3), rows back to front. Two rows
// stand on the floor, the back row smaller (perspective), three across a little smaller still. Three rows
// stand on tiered benches stepping up the back wall, nearly the same size, so the back row is as easy to
// read as the front. Each spot: x, y (the trough's foot), scale s, row r, column c, `hit` (how far up its
// tap area reaches before the row behind), `lamp` (a hanging grow-light's height; none: a clamp-on one)
// and `leg` (a bench's legs down to the floor).
const ROWS = { 2: [[382, .78, 146], [536, 1.04, 40]], 3: [[188, .66, -2, 192], [368, .7, null, 87], [548, .74, null, 0]] };
const LAYOUTS = {};
export function troughPos(n) {
  if (LAYOUTS[n]) return LAYOUTS[n];
  const { rows, cols } = gridOfCount(n), out = [];
  for (let r = 0; r < rows; r++) {
    const [y, s0, lamp, leg = 0] = ROWS[rows][r], s = s0 * (cols === 3 && rows === 2 ? .84 : 1), gap = (rows === 3 ? 312 : 395) * s;
    const hit = r ? (y - ROWS[rows][r - 1][0]) / s : 290;
    for (let c = 0; c < cols; c++) out.push({ x: f(500 + (c - (cols - 1) / 2) * gap), y, s, r, c, cols, hit, lamp, leg });
  }
  return (LAYOUTS[n] = out);
}
// Drips from the drip line into the back troughs, a light shaft, and motes in the grow-light.
function ambience(n) {
  const back = ghTiered(n) ? [] : troughPos(n).filter(p => p.r === 0);   // the benches stand above the drip line
  let s = back.flatMap(p => [p.x - 50 * p.s, p.x + 62 * p.s]).map((x, i) =>
    `<g transform="translate(${f(x)} 0)">${frame('M0 282 V290', 2.5, '#5d6773')}<circle cx="0" cy="294" r="2.6" fill="#8fe0ff" class="gh-drip" style="--fall:30px;animation-delay:${(i * .55).toFixed(2)}s"/></g>`).join('');
  s += `<path class="gh-breathe" d="M450 -10 L560 -10 L640 560 L470 560 Z" fill="url(#ghShaft)" opacity=".5" pointer-events="none"/>`;
  for (let i = 0; i < 22; i++) {
    const x = 120 + (i * 137) % 780, y = 180 + (i * 89) % 320;
    s += `<circle class="op-mote" cx="${x}" cy="${y}" r="${1.4 + (i % 3) * .6}" fill="${i % 3 ? '#ffd98a' : '#c8ffd8'}" style="--dx:${(i % 5) * 8 - 16}px;animation-delay:${-(i * .7) % 8}s;animation-duration:${6 + i % 4}s"/>`;
  }
  return s;
}
// Sap jars, one per zone species, one violet jar for hybrids and one gold jar for Vault G sap, filled by
// what's been harvested: on a shelf at the back right, or (3×3, whose tighter camera doesn't reach the
// back right) stacked on a wall rack at the left. jarAt: a jar's centre x and top y.
const JARS = [...BASE_SEEDS, 'vault', 'hybrid'];
const JAR_C = { vault: '#ffcf3a', hybrid: HYBRID_COLOR };
export const jarOf = k => (isVault(k) ? 'vault' : isHybrid(k) ? 'hybrid' : k);
const jarAt = (k, n) => { const j = JARS.indexOf(jarOf(k)); return ghTiered(n) ? [160, 40 + j * 38] : [782 + j * 24, 206]; };
export function shelfSVG(sap, n = 4) {
  let s = ghTiered(n)
    ? `<rect x="150" y="30" width="20" height="${JARS.length * 38 + 14}" rx="3" fill="url(#ghKnee)" stroke="${OL}" stroke-width="3"/>`
      + JARS.map((_, j) => `<rect x="138" y="${70 + j * 38}" width="44" height="6" rx="2" fill="url(#ghRustT)" stroke="${OL}" stroke-width="2.5"/>`).join('')
    : `<rect x="768" y="236" width="170" height="9" rx="2" fill="url(#ghRustT)" stroke="${OL}" stroke-width="3"/><path d="M778 245 l10 16 M928 245 l-10 16" stroke="${OL}" stroke-width="4"/>`;
  const inJar = j => Object.keys(sap).filter(k => jarOf(k) === j).reduce((t, k) => t + sap[k], 0);
  for (const k of JARS) {
    const v = inJar(k), [x, y] = jarAt(k, n), lv = Math.min(1, v / 10), c = JAR_C[k] || SEEDS[k].color;
    s += `<g class="gh-jar" data-jar="${k}"><rect x="${x - 10}" y="${y}" width="20" height="30" rx="5" fill="#a9c8d6" fill-opacity=".18" stroke="${OL}" stroke-width="2.5"/>`;
    if (v) s += `<rect x="${x - 8}" y="${f(y + 28 - 24 * lv)}" width="16" height="${f(24 * lv)}" rx="3" fill="${c}" opacity=".85"/><circle cx="${x}" cy="${y + 16}" r="16" fill="${c}" opacity=".18"/>`;
    s += `<rect x="${x - 7}" y="${y - 5}" width="14" height="6" rx="1.5" fill="url(#ghSteelT)" stroke="${OL}" stroke-width="2"/><path d="M${x - 6} ${y + 24} V${y + 6}" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/></g>`;
  }
  return s;
}

// One trough: salvaged steel or rust sheet, soil (water for the lotus), its plant, a name plate with
// a growth bar (#ghBar<i>, set by render.js) and a READY pill when ripe. Tapping it selects it.
function trough(i, t, sel, grew, P) {
  const st = plantStage(t), water = t && hasWater(t.sp), rust = (P.r + P.c) % 2 === 1, I = t && SEEDS[t.sp];
  let s = `<g class="gh-trough" data-action="ghSel" data-i="${i}" tabindex="0" role="button" aria-label="Trough ${i + 1}: ${t ? I.name : 'empty'}" transform="translate(${P.x} ${P.y}) scale(${f(P.s)})"><g class="gh-lift">`;
  // a front trough's hit area stops short of the row behind it
  s += `<rect x="-150" y="${f(-P.hit)}" width="300" height="${f(P.hit + 10)}" fill="transparent"/>`;
  if (P.leg) s += bench(P.leg / P.s);
  else s += `<ellipse cx="16" cy="4" rx="156" ry="16" fill="#1e0f19" opacity=".55"/>`;
  if (t) s += `<ellipse cx="0" cy="-66" rx="150" ry="40" fill="url(#ghLampPool)"/>`;
  if (st >= 4) s += `<ellipse cx="0" cy="-90" rx="150" ry="110" fill="url(#ghReadyG)" class="gh-ready"/>`;
  s += `<rect x="-138" y="-80" width="276" height="26" rx="6" fill="url(#ghDarkF)" stroke="${OL}" stroke-width="4"/>`;
  s += `<rect x="-130" y="-72" width="260" height="16" rx="4" fill="url(#${water ? 'ghWater' : 'ghSoil'})"/>`;
  s += water ? [-90, -20, 60].map((x, k) => `<path class="gh-ripple" style="animation-delay:${-k}s" d="M${x} -64 q8 -3 16 0 q8 3 16 0" stroke="#8fe0ff" stroke-opacity=".45" stroke-width="1.5" fill="none"/>`).join('')
    : [-100, -60, -14, 30, 84, 112].map((x, k) => `<ellipse cx="${x}" cy="${-64 + (k % 2) * 3}" rx="5" ry="2" fill="#1e0f19" opacity=".5"/>`).join('');
  if (t) s += `<g transform="translate(0 -62) scale(1.35)"${P.r ? ' pointer-events="none"' : ''}><g class="${grew ? 'gh-grow' : ''}">${plantSVG(t.sp, st, i)}</g></g>`;
  else s += `<g transform="translate(0 -64)">${frame('M-6 0 V-34', 3, '#90592e')}<rect x="-22" y="-52" width="44" height="20" rx="3" fill="#e0a868" stroke="${OL}" stroke-width="2.5"/><text x="0" y="-38" text-anchor="middle" font-family="Russo One, sans-serif" font-size="12" fill="#4a2a12">+ SEED</text></g>`;
  s += `<rect x="-142" y="-60" width="284" height="60" rx="5" fill="url(#${rust ? 'ghRustF' : 'ghSteelF'})" stroke="${OL}" stroke-width="4"/>`;
  for (let x = -126; x < 140; x += 16) s += `<line x1="${x}" y1="-52" x2="${x}" y2="-6" stroke="${OL}" stroke-opacity=".18" stroke-width="2"/>`;
  s += `<rect x="-146" y="-66" width="292" height="10" rx="3" fill="url(#ghSteelT)" stroke="${OL}" stroke-width="3"/>`;
  s += `<path d="M-136 -8 V-50 H120" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" stroke-linecap="round"/>`;
  s += rivets([[-134, -46], [134, -46], [-134, -10], [134, -10]]);
  s += `<text x="112" y="-14" text-anchor="end" font-family="Russo One, sans-serif" font-size="15" letter-spacing="2" fill="#e8ebef" opacity=".2">0${i + 1}</text>`;
  s += `<rect x="-118" y="-48" width="${t ? 150 : 110}" height="22" rx="5" fill="#1b2127" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<text x="-109" y="-32" font-family="Russo One, sans-serif" font-size="13" fill="${t ? '#e8ebef' : '#8b97a4'}">${t ? `${I.icon} ${I.name}` : 'EMPTY'}</text>`;
  if (t) {
    s += `<rect x="-118" y="-20" width="150" height="9" rx="4.5" fill="#0b0e11" stroke="${OL}" stroke-width="2"/>`;
    s += `<rect id="ghBar${i}" x="-116" y="-18" width="${f(146 * Math.min(1, plantProgress(t)))}" height="5" rx="2.5" fill="${st >= 4 ? '#5fe07a' : '#3fbf5e'}"/>`;
    if (st >= 4) {
      s += `<g class="gh-readytxt"><rect x="40" y="-24" width="62" height="17" rx="8.5" fill="#143a22" stroke="${OL}" stroke-width="2"/><text x="71" y="-11.5" text-anchor="middle" font-family="Russo One, sans-serif" font-size="11" letter-spacing="1" fill="#8ff0a2">READY</text></g>`;
      s += [[-60, -120], [-10, -170], [44, -140], [80, -100], [-90, -90]].map(([x, y], k) =>
        `<circle class="op-mote" cx="${x}" cy="${y}" r="${2.4 + k % 2}" fill="${I.color}" style="--dx:${k * 6 - 12}px;animation-delay:${-k * .9}s;animation-duration:${3.5 + k % 3}s"/>`).join('');
    }
    // Nutrient packs used on this planting (plan 5.4): little sachets clipped to the rim.
    [t.fed && ['#7fd8ff', '🧪'], t.pollen && ['#ffe27a', '🌼']].filter(Boolean).forEach(([c, ic], k) => {
      s += `<g transform="translate(${56 + k * 34} -42)"><rect x="-15" y="-15" width="30" height="28" rx="7" fill="#1b2127" stroke="${c}" stroke-width="3"/><text x="0" y="6" text-anchor="middle" font-size="18">${ic}</text></g>`;
    });
  }
  if (sel) s += `<rect x="-154" y="-92" width="308" height="104" rx="12" fill="none" stroke="#ffb020" stroke-width="3.5" stroke-dasharray="12 8" class="gh-selring"/>`;
  return s + '</g></g>';
}
// A raised row's steel bench (trough coordinates, foot at y 0): a steel top, legs `leg` down to the
// floor with a cross brace, and their shadows.
function bench(leg) {
  let s = `<ellipse cx="10" cy="${f(leg + 4)}" rx="150" ry="14" fill="#1e0f19" opacity=".5"/>`;
  s += [-122, 112].map(x => `<rect x="${x}" y="2" width="10" height="${f(leg)}" fill="url(#ghSteelF)" stroke="${OL}" stroke-width="3"/>`).join('');
  if (leg > 60) s += frame(`M-114 ${f(leg * .35)} L116 ${f(leg * .8)} M-114 ${f(leg * .8)} L116 ${f(leg * .35)}`, 3, '#5d6773');
  s += `<rect x="-152" y="-4" width="304" height="12" rx="3" fill="url(#ghKnee)" stroke="${OL}" stroke-width="3"/>`;
  return `<g pointer-events="none">${s}</g>`;
}
// A grow-light over each trough; it's on while something grows there. The fourth one flickers. Hanging
// ones come down from the roof; on the tiered benches the front rows' clamp onto the trough's right end
// and lean over the plant, so nothing hangs in front of the row behind.
function lamp(i, on, P) {
  const flick = i === 3, anim = `class="${flick ? 'gh-flickerslow' : 'gh-breathe'}" style="animation-delay:${-i * 1.1}s"`;
  if (P.lamp == null) {
    const k = P.s, at = (x, y) => `${f(P.x + x * k)} ${f(P.y + y * k)}`;
    let s = frame(`M${at(134, -60)} L${at(134, -214)} L${at(104, -228)}`, 3, '#7d8896');
    if (on) s += `<path d="M${at(80, -214)} L${at(110, -200)} L${at(40, -70)} L${at(-120, -70)} Z" fill="url(#ghCone)" ${anim} pointer-events="none"/>`;
    s += `<g transform="translate(${at(96, -218)}) rotate(26) scale(${f(k)})"><rect x="-26" y="-9" width="52" height="15" rx="5" fill="url(#ghSteelT)" stroke="${OL}" stroke-width="3"/>`
      + `<rect x="-21" y="3" width="42" height="6" rx="3" fill="${on ? '#ffe9f6' : '#3a424c'}" stroke="${OL}" stroke-width="2"${on && flick ? ' class="gh-flickerslow"' : ''}/></g>`;
    return s;
  }
  const y = P.lamp, w = 110 * P.s, top = P.y - 72 * P.s;
  let s = frame(`M${P.x} -300 V${y - 8}`, 2, '#7d8896');
  if (on) s += `<path d="M${f(P.x - w * .5)} ${y + 6} L${f(P.x + w * .5)} ${y + 6} L${f(P.x + w * 1.35)} ${f(top)} L${f(P.x - w * 1.35)} ${f(top)} Z" fill="url(#ghCone)" ${anim} pointer-events="none"/>`;
  s += `<rect x="${f(P.x - w * .55)}" y="${y - 10}" width="${f(w * 1.1)}" height="16" rx="5" fill="url(#ghSteelT)" stroke="${OL}" stroke-width="3"/>`;
  s += `<rect x="${f(P.x - w * .48)}" y="${y + 2}" width="${f(w * .96)}" height="6" rx="3" fill="${on ? '#ffe9f6' : '#3a424c'}" stroke="${OL}" stroke-width="2"${on && flick ? ' class="gh-flickerslow"' : ''}/>`;
  return s;
}
// Pollination links (plan 5.3): a dotted arc between neighbours that can cross, with the odds on a
// chip (the better of the two plants' odds: a pollen pack raises one side). `found` lists species in the
// seed book: an unknown hybrid's chip glows brighter. Only the links whose front end is in a row in `rows`.
// On the tiered benches the chips sit where nothing is written: a link along a row dips from plant to plant
// to its chip on the rims where the two troughs meet; a link between rows drops from under the upper bench
// to the trough below, its chip just under the bench.
function links(troughs, found, odds, POS, rows) {
  let s = '';
  const tier = ghTiered(troughs.length);
  for (const [a, b] of troughNB(troughs.length)) {
    const A = troughs[a], B = troughs[b], PA = POS[a], PB = POS[b];
    if (!A || !B || !canCross(A.sp, B.sp) || !rows.includes(PB.r)) continue;
    const horiz = PA.r === PB.r;
    let pa, pb, m, chip;
    if (tier) {
      [pa, pb, chip] = horiz
        ? [[PA.x + 60 * PA.s, PA.y - 120 * PA.s], [PB.x - 60 * PB.s, PB.y - 120 * PB.s], [(PA.x + PB.x) / 2, PA.y - 70 * PA.s]]
        : [[PA.x - 40 * PA.s, PA.y + 8], [PB.x - 40 * PB.s, PB.y - 70 * PB.s], [PA.x - 40 * PA.s, PA.y + 38]];
      m = [0, 1].map(k => 2 * chip[k] - (pa[k] + pb[k]) / 2);   // the curve passes through the chip
    } else {
      const side = PA.c < (PA.cols - 1) / 2 ? -1 : PA.c > (PA.cols - 1) / 2 ? 1 : 0;
      pa = [PA.x, PA.y - 150 * PA.s]; pb = [PB.x, PB.y - 150 * PB.s];
      m = [horiz ? (pa[0] + pb[0]) / 2 : side < 0 ? Math.min(pa[0], pb[0]) - 70 : side > 0 ? Math.max(pa[0], pb[0]) + 70 : pa[0] + 90 * PA.s,
        horiz ? Math.min(pa[1], pb[1]) - 46 : (pa[1] + pb[1]) / 2];
      chip = [0, 1].map(k => (pa[k] + 2 * m[k] + pb[k]) / 4);
    }
    const known = found.includes(hybridOf(A.sp, B.sp)), pct = Math.round(Math.max(crossOdds(A, odds), crossOdds(B, odds)) * 100);
    s += `<path d="M${f(pa[0])} ${f(pa[1])} Q${f(m[0])} ${f(m[1])} ${f(pb[0])} ${f(pb[1])}" fill="none" stroke="#e6d4ff" stroke-opacity=".7" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round" class="gh-pollen" pointer-events="none"/>`;
    s += `<g transform="translate(${f(chip[0])} ${f(chip[1])})" pointer-events="none"><rect x="-30" y="-12" width="60" height="24" rx="12" fill="#241d33" stroke="${OL}" stroke-width="2.5"/><rect x="-27" y="-9" width="54" height="18" rx="9" fill="none" stroke="#8a6ad0" stroke-width="1.5"/>
      <text x="0" y="5" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="12" fill="${known ? '#c9d2dc' : '#e6d4ff'}">🧬 ${pct}%</text></g>`;
  }
  return s;
}
// The troughs and lamps row by row, back to front. The pollen links reaching a row are drawn just before
// it, so the troughs in front cover their ends; on the tiered benches they're all drawn last, over the
// plants, since their chips sit among them. `grew[i]`: that plant just reached a new stage (pops up once).
// `level`: the Hydroponics level (cross odds).
export function plotsSVG(troughs, sel, grew = [], found = [], level = 0) {
  const POS = troughPos(troughs.length), rows = POS[POS.length - 1].r + 1, tier = ghTiered(troughs.length);
  let s = '';
  for (let r = 0; r < rows; r++) {
    const idx = POS.map((p, i) => (p.r === r ? i : -1)).filter(i => i >= 0);
    s += idx.map(i => trough(i, troughs[i], sel === i, grew[i], POS[i])).join('') + idx.map(i => lamp(i, !!troughs[i], POS[i])).join('');
    if (r + 1 < rows && !tier) s += links(troughs, found, level, POS, r ? [r + 1] : [0, 1]);
  }
  return tier ? s + links(troughs, found, level, POS, [...Array(rows).keys()]) : s;
}
// Where Scrappy hovers for a selected trough: beside it, a little above the plant.
export function scrappyAt(i, n = 4) {
  const P = troughPos(n)[i] || troughPos(n)[0], x = P.x + (P.c > (P.cols - 1) / 2 ? -190 : 120) * P.s, y = P.y - (ghTiered(n) ? 250 : 300) * P.s;
  return `translate(${f(x)}px, ${f(y)}px)`;
}
// The whole greenhouse for n troughs; render.js fills #ghShelf and #ghPlots and moves #ghScrappy.
export function greenhouseSVG(look, sel, n = 4) {
  return `<svg class="gh-svg" viewBox="${ghViewBox(0, 0, n)}" preserveAspectRatio="xMidYMax slice" aria-label="Greenhouse">${GH_DEFS}
    <g>${background()}</g><rect ${FULL} fill="#1e0f19" opacity=".3" pointer-events="none"/>
    <g id="ghShelf"></g><g>${ambience(n)}</g>
    <g id="ghPlots"></g>
    <g class="gh-scrappy" id="ghScrappy" style="transform:${scrappyAt(sel, n)}" pointer-events="none"><g class="op-hover">
      <svg width="96" height="90" viewBox="0 0 142 132" overflow="visible">${droneSVG(look, 'ghd').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')}</svg>
      <g class="gh-mist" id="ghMist">${[0, 1, 2, 3].map(k => `<circle cx="${24 + k * 14}" cy="94" r="2.4" fill="#8fe0ff" style="animation-delay:${k * .27}s"/>`).join('')}</g></g></g>
    <g id="ghFx" pointer-events="none"></g>
    <rect id="ghVignette" ${FULL} fill="url(#ghHaze)"${ghTiered(n) ? ' opacity=".55"' : ''} pointer-events="none"/></svg>`;
}
// Harvest: a ring bursts from the trough and `n` sap droplets arc up to the species' jar. The SMIL
// animations start with begin="indefinite"; render.js calls beginElement() once they're in the page.
export function harvestFxSVG(i, sp, n, count = 4) {
  const P = troughPos(count)[i], x0 = P.x, y0 = P.y - 120 * P.s, [x1, jy] = jarAt(sp, count), y1 = jy + 8, c = SEEDS[sp].color;   // hybrids → the violet jar
  let s = `<g class="gh-burst" transform="translate(${x0} ${f(P.y - 110 * P.s)})"><circle r="${f(70 * P.s)}" fill="none" stroke="#c8ffd8" stroke-width="6"/></g>`;
  for (let d = 0; d < n; d++) s += `<circle r="${f(5 - d * .4)}" fill="${c}" stroke="${OL}" stroke-width="1.5" opacity="0" data-delay="${d * 110}">
    <animateMotion begin="indefinite" dur=".9s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .6 1" path="M${f(x0 + d * 8 - 16)} ${f(y0)} Q${f((x0 + x1) / 2)} ${f(Math.min(y0, y1) - 140 - d * 12)} ${x1} ${y1}"/>
    <animate begin="indefinite" attributeName="opacity" dur=".9s" values="0;1;1;0" keyTimes="0;.1;.85;1" fill="freeze"/></circle>`;
  return s;
}
