// Procedural enemy sprites: one hand-drawn SVG per enemy/boss, facing left (toward the drone).
// Moving parts carry m-* classes that style.css animates (legs, jaws, rotors, tails…).
// Normal enemies use a 120×110 box, bosses 160×140; the ground line sits near the bottom edge.

const K = '#14181d'; // outline ink, same as the drone

const lg = (id, ...c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${c.map((s, i) =>
  `<stop offset="${(i / (c.length - 1)).toFixed(2)}" stop-color="${s}"/>`).join('')}</linearGradient>`;
const rg = (id, ...c) => `<radialGradient id="${id}" cx=".4" cy=".35" r=".75">${c.map((s, i) =>
  `<stop offset="${(i / (c.length - 1)).toFixed(2)}" stop-color="${s}"/>`).join('')}</radialGradient>`;
const glowDef = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
// Pivot for a CSS-animated part, in SVG user units.
const O = (x, y) => `style="transform-origin:${x}px ${y}px"`;
// Glowing eye that blinks. `u` is the sprite's id prefix (its glow gradient is `${u}g`).
const eye = (u, x, y, r, c, cls = 'm-eye') => `<g class="${cls}" ${O(x, y)}><circle cx="${x}" cy="${y}" r="${r * 2.3}" fill="url(#${u}g)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${K}" stroke-width="1.5"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .35}" fill="#fff"/></g>`;
// A limb drawn as an outlined stroke: dark ink under a coloured core.
const limb = (d, w, c) => `<path d="${d}" stroke="${K}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${c}" stroke-width="${w - 4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const teeth = (x, y, n, w, h, dir = 1) => {
  let d = `M${x} ${y}`;
  for (let i = 0; i < n; i++) d += ` l${w / 2} ${h * dir} l${w / 2} ${-h * dir}`;
  return `<path d="${d}Z" fill="#f2efe6" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/>`;
};
const star = (cx, cy, r, c) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `;
  }
  return `<path d="${d}Z" fill="${c}" stroke="${K}" stroke-width="1.5"/>`;
};
const trefoil = (cx, cy, r) => {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffd400" stroke="${K}" stroke-width="2"/>`;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / 3, w = .5, R = r * .82, rr = r * .28;
    const p = (ang, rad) => `${(cx + Math.cos(ang) * rad).toFixed(1)} ${(cy + Math.sin(ang) * rad).toFixed(1)}`;
    s += `<path d="M${p(a - w, rr)} L${p(a - w, R)} A${R} ${R} 0 0 1 ${p(a + w, R)} L${p(a + w, rr)}Z" fill="${K}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * .16}" fill="${K}"/>`;
};

const MOBS = {
  // ---------------- Suburb Ruins ----------------
  'Rust Rat': {
    idle: 'hop', eye: '#ff4d4d',
    draw: u => `<defs>${lg(u + 'b', '#e08a52', '#b0532a', '#5a2614')}</defs>
      <g class="m-tail" ${O(96, 76)}>${limb('M96 76 C110 76 114 60 106 50 C102 44 106 38 113 40', 7, '#8a4a2a')}</g>
      <rect class="m-leg-b" ${O(52, 86)} x="48" y="84" width="8" height="18" rx="3" fill="#5a2614" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-a" ${O(86, 86)} x="82" y="84" width="8" height="18" rx="3" fill="#5a2614" stroke="${K}" stroke-width="3"/>
      <ellipse cx="68" cy="74" rx="32" ry="20" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M58 57 Q61 74 57 92 M76 55 Q79 74 75 93" stroke="${K}" stroke-opacity=".4" stroke-width="2.5" fill="none"/>
      <circle cx="66" cy="62" r="1.8" fill="${K}" opacity=".5"/><circle cx="84" cy="62" r="1.8" fill="${K}" opacity=".5"/>
      <path d="M60 64 Q72 58 88 63" stroke="#fff" stroke-opacity=".3" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect class="m-leg-a" ${O(44, 88)} x="40" y="86" width="8" height="17" rx="3" fill="#7a3419" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-b" ${O(78, 88)} x="74" y="86" width="8" height="17" rx="3" fill="#7a3419" stroke="${K}" stroke-width="3"/>
      <g class="m-ear" ${O(46, 56)}><circle cx="46" cy="50" r="10" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/><circle cx="46" cy="50" r="5" fill="#5a2614"/></g>
      <g class="m-jaw" ${O(36, 76)}><path d="M36 74 L12 77 L30 86Z" fill="#7a3419" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>${teeth(16, 77, 2, 8, -3)}</g>
      <circle cx="38" cy="66" r="15" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M30 56 L8 72 L30 78Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="9" cy="72" r="3.5" fill="#2a1a14"/>
      <path d="M18 72 L3 66 M18 75 L2 78" stroke="#e6e6e6" stroke-opacity=".55" stroke-width="1.2"/>
      ${eye(u, 31, 63, 4, '#ff4d4d')}`,
  },
  'Feral Roomba': {
    idle: 'rumble', eye: '#ff4d4d',
    draw: u => `<defs>${lg(u + 'b', '#5b6470', '#2b3038', '#15181c')}${lg(u + 't', '#8a949f', '#3a414a')}</defs>
      <g class="m-spin"><path d="M16 88 L16 108 M6 98 L26 98 M9 91 L23 105 M23 91 L9 105" stroke="#c9b27a" stroke-width="2.2" stroke-linecap="round"/></g>
      <path d="M12 78 L12 92 A48 12 0 0 0 108 92 L108 78Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <ellipse cx="60" cy="78" rx="48" ry="13" fill="url(#${u}t)" stroke="${K}" stroke-width="4"/>
      <ellipse cx="62" cy="77" rx="24" ry="6" fill="#2b3038" stroke="${K}" stroke-width="2"/>
      <path d="M90 74 Q100 76 104 80" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M13 81 Q10 92 22 99" stroke="#ffb020" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M16 92 l4 7 l4 -5 l4 7 l4 -5 l4 7 l4 -5" stroke="#f2efe6" stroke-width="2" fill="none" stroke-linejoin="round"/>
      <g class="m-eye" ${O(40, 76)}><ellipse cx="40" cy="76" rx="14" ry="5" fill="url(#${u}g)"/><path d="M31 73 L49 77 L31 79Z" fill="#ff4d4d" stroke="${K}" stroke-width="1.5"/></g>
      <circle class="m-glow" cx="76" cy="76" r="3" fill="#6bffa8" stroke="${K}" stroke-width="1.2"/>
      <g class="m-spin"><circle cx="88" cy="99" r="6" fill="#22262c" stroke="${K}" stroke-width="2"/><path d="M88 94 L88 104 M83 99 L93 99" stroke="#7d8896" stroke-width="1.5"/></g>`,
  },
  'Lawn Drone': {
    idle: 'hover', eye: '#ff4d4d', floaty: true,
    draw: u => `<defs>${lg(u + 'b', '#a8dc72', '#4f8a2e', '#25431a')}</defs>
      ${limb('M30 50 L60 60 L90 50', 7, '#5d6773')}
      <rect x="27" y="38" width="6" height="14" fill="#3a424c" stroke="${K}" stroke-width="2"/>
      <rect x="87" y="38" width="6" height="14" fill="#3a424c" stroke="${K}" stroke-width="2"/>
      <ellipse class="m-rotor" cx="30" cy="38" rx="22" ry="3.5" fill="#dfe6ee" fill-opacity=".6" stroke="${K}" stroke-width="1.5"/>
      <ellipse class="m-rotor" cx="90" cy="38" rx="22" ry="3.5" fill="#dfe6ee" fill-opacity=".6" stroke="${K}" stroke-width="1.5" style="animation-delay:-.04s"/>
      <circle cx="30" cy="38" r="3" fill="${K}"/><circle cx="90" cy="38" r="3" fill="${K}"/>
      <path d="M48 76 L42 86 M72 76 L78 86" stroke="${K}" stroke-width="4" stroke-linecap="round"/>
      <line x1="60" y1="74" x2="60" y2="86" stroke="${K}" stroke-width="4"/>
      <ellipse class="m-rotor" cx="60" cy="88" rx="18" ry="2" fill="#ffd400" stroke="${K}" stroke-width="1"/>
      <circle cx="60" cy="88" r="4" fill="#444" stroke="${K}" stroke-width="2"/>
      <rect x="38" y="50" width="44" height="26" rx="10" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M60 52 l-6 22 M70 52 l-6 22 M80 54 l-5 18" stroke="${K}" stroke-opacity=".35" stroke-width="3"/>
      <path d="M44 55 Q58 50 74 54" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="46" cy="64" r="8" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 45, 64, 4.5, '#ff4d4d')}`,
  },

  // ---------------- Flooded Metro ----------------
  'Sewer Eel': {
    idle: 'none', eye: '#ffe14d',
    draw: u => {
      const segs = [[110, 92, 5], [100, 90, 7], [89, 86, 9], [77, 82, 10], [65, 78, 11], [54, 73, 12]];
      const body = segs.map(([x, y, r], i) => `<g class="m-seg" style="--i:${segs.length - i}">
        <path d="M${x - 3} ${y - r + 1} L${x} ${y - r - 7} L${x + 3} ${y - r + 1}Z" fill="#ffe14d" stroke="${K}" stroke-width="1.5"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>
        <path d="M${x - r * .5} ${y - r * .55} Q${x} ${y - r * .8} ${x + r * .5} ${y - r * .55}" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" fill="none"/></g>`).join('');
      return `<defs>${lg(u + 'b', '#6fd0bd', '#2c6e63', '#163a34')}</defs>${body}
      <g class="m-seg" style="--i:0">
        <g class="m-jaw" ${O(46, 74)}><path d="M46 72 L18 76 L22 84 L48 80Z" fill="#2c6e63" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>${teeth(22, 76, 3, 7, -3)}</g>
        <path d="M52 58 Q38 50 22 58 L12 68 L48 74Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
        ${teeth(16, 69, 4, 7, 3)}
        <path d="M24 58 Q34 54 44 57" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/>
        ${eye(u, 32, 62, 4, '#ffe14d')}
      </g>`;
    },
  },
  'Barnacle Bot': {
    idle: 'scuttle', eye: '#8fe0ff',
    draw: u => {
      const leg = (cls, x, k) => `<g class="${cls}" ${O(x, 82)}>${limb(`M${x} 82 L${x + k * 14} 74 L${x + k * 20} 102`, 6, '#a5402a')}</g>`;
      const barn = (x, h) => `<path d="M${x - 7} 58 L${x - 4} ${58 - h} L${x + 4} ${58 - h} L${x + 7} 58Z" fill="#d8d2c0" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="${x}" cy="${58 - h}" rx="4" ry="1.6" fill="${K}"/>`;
      return `<defs>${lg(u + 'b', '#ef8058', '#a5402a', '#4e1c12')}</defs>
      ${leg('m-leg-a', 80, 1)}${leg('m-leg-b', 88, 1)}${leg('m-leg-b', 40, -1)}${leg('m-leg-a', 48, -1)}
      <g class="m-stalk" ${O(52, 56)}>${limb('M52 56 L47 36', 5, '#a5402a')}${eye(u, 47, 34, 4.5, '#8fe0ff')}</g>
      <g class="m-stalk" ${O(64, 54)} style="animation-delay:-.6s">${limb('M64 54 L64 33', 5, '#a5402a')}${eye(u, 64, 31, 4.5, '#8fe0ff')}</g>
      <path d="M22 84 Q24 52 60 50 Q96 52 98 84 Q60 94 22 84Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M34 66 Q60 56 86 66" stroke="#fff" stroke-opacity=".3" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${barn(40, 9)}${barn(78, 12)}${barn(88, 7)}
      <circle cx="50" cy="76" r="2" fill="${K}" opacity=".5"/><circle cx="72" cy="78" r="2" fill="${K}" opacity=".5"/>
      ${limb('M30 76 L16 70', 8, '#a5402a')}
      <path d="M16 72 Q2 84 4 74 Q8 70 14 70Z" fill="url(#${u}b)" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
      <path class="m-jaw-up" ${O(17, 69)} d="M17 69 Q8 50 2 58 Q4 64 12 70Z" fill="url(#${u}b)" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`;
    },
  },
  'Turnstile Mimic': {
    idle: 'hop', eye: '#ffb020',
    draw: u => `<defs>${lg(u + 'b', '#d6dde4', '#7e8994', '#3a424c')}</defs>
      <rect class="m-leg-a" ${O(50, 94)} x="46" y="92" width="10" height="14" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-b" ${O(84, 94)} x="80" y="92" width="10" height="14" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <rect x="40" y="36" width="56" height="60" rx="6" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <rect x="36" y="28" width="64" height="10" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <path d="M44 28 l-4 10 M54 28 l-4 10 M64 28 l-4 10 M74 28 l-4 10 M84 28 l-4 10 M94 28 l-4 10" stroke="#ffd400" stroke-width="3"/>
      <rect x="48" y="60" width="40" height="24" rx="4" fill="#1a0505" stroke="${K}" stroke-width="3"/>
      ${teeth(50, 61, 6, 6, 6)}
      <g class="m-chomp">${teeth(50, 83, 6, 6, -6)}</g>
      ${eye(u, 57, 47, 4, '#ffb020')}${eye(u, 80, 47, 4, '#ffb020')}
      <path d="M50 40 L64 44 M88 40 L74 44" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
      <g class="m-tri" ${O(36, 62)}>
        ${limb('M36 62 L8 62', 7, '#cfd6de')}${limb('M36 62 L50 38', 7, '#cfd6de')}${limb('M36 62 L50 86', 7, '#cfd6de')}
      </g>
      <circle cx="36" cy="62" r="7" fill="#5d6773" stroke="${K}" stroke-width="3"/>`,
  },

  // ---------------- Dead Mall ----------------
  'Mannequin': {
    idle: 'sway', eye: '#ff8fe0',
    draw: u => `<defs>${lg(u + 'b', '#f6efe8', '#cbbfb4', '#7f7268')}</defs>
      <g class="m-arm2" ${O(70, 38)}>${limb('M70 38 L78 56 L72 70', 8, '#b3a69a')}</g>
      <g class="m-leg-b" ${O(64, 64)}>${limb('M64 64 L68 103', 10, '#b3a69a')}</g>
      <g class="m-leg-a" ${O(56, 64)}>${limb('M56 64 L52 103', 10, '#e3d8cd')}</g>
      <path d="M46 32 Q60 26 74 32 L70 66 L50 66Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M50 52 L70 52" stroke="${K}" stroke-opacity=".35" stroke-width="2"/>
      <rect x="56" y="22" width="8" height="8" fill="#cbbfb4" stroke="${K}" stroke-width="3"/>
      <g class="m-head" ${O(60, 26)}>
        <ellipse cx="58" cy="13" rx="11" ry="13" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
        <g class="m-eye" ${O(52, 13)}><ellipse cx="52" cy="13" rx="10" ry="5" fill="url(#${u}g)"/><rect x="47" y="11.5" width="10" height="3" rx="1.5" fill="#ff8fe0"/></g>
      </g>
      <g class="m-arm" ${O(50, 36)}>${limb('M50 36 L38 52 L26 50', 8, '#e3d8cd')}<circle cx="24" cy="50" r="4.5" fill="#e3d8cd" stroke="${K}" stroke-width="2.5"/>
        <path d="M34 52 L34 64" stroke="${K}" stroke-width="1"/><g class="m-tag" ${O(34, 64)}><rect x="28" y="64" width="12" height="9" rx="1.5" fill="#ff8fe0" stroke="${K}" stroke-width="1.5"/><path d="M31 69 L37 69" stroke="${K}" stroke-width="1.2"/></g></g>`,
  },
  'Escalator Wurm': {
    idle: 'none', eye: '#ff8fe0',
    draw: u => {
      const segs = [[106, 96, -10], [96, 88, -25], [86, 79, -35], [76, 71, -38], [66, 64, -35], [56, 58, -28]];
      const body = segs.map(([x, y, a], i) => `<g class="m-seg" style="--i:${segs.length - i}"><g transform="translate(${x} ${y}) rotate(${a})">
        <rect x="-10" y="-9" width="20" height="18" rx="3" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>
        <path d="M-10 -8 L10 -8" stroke="#ffd400" stroke-width="3"/>
        <path d="M-6 -3 L-6 6 M-2 -3 L-2 6 M2 -3 L2 6 M6 -3 L6 6" stroke="${K}" stroke-opacity=".45" stroke-width="1.5"/></g></g>`).join('');
      let comb = '';
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5, x = 30 + Math.cos(a) * 10, y = 54 + Math.sin(a) * 10;
        comb += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${(30 + Math.cos(a) * 5).toFixed(1)} ${(54 + Math.sin(a) * 5).toFixed(1)}" stroke="#f2efe6" stroke-width="2.5" stroke-linecap="round"/>`;
      }
      return `<defs>${lg(u + 'b', '#8592a0', '#4a525c', '#22272d')}</defs>${body}
      <g class="m-seg" style="--i:0"><g class="m-head" ${O(44, 54)}>
        <circle cx="38" cy="50" r="19" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
        <circle cx="30" cy="54" r="11" fill="#1a0505" stroke="#ffd400" stroke-width="3"/>${comb}
        ${eye(u, 40, 36, 3.5, '#ff8fe0')}${eye(u, 50, 41, 3, '#ff8fe0')}
      </g></g>`;
    },
  },
  'Mall-Cop Bot': {
    idle: 'sway', eye: '#5ec8ff',
    draw: u => `<defs>${lg(u + 'b', '#5a71a0', '#2c3a5c', '#151d30')}</defs>
      <g class="m-arm2" ${O(80, 54)}>${limb('M80 54 L86 70', 7, '#2c3a5c')}</g>
      <rect x="56" y="76" width="8" height="14" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <g class="m-spin"><circle cx="60" cy="95" r="11" fill="#22262c" stroke="${K}" stroke-width="4"/><path d="M60 86 L60 104 M51 95 L69 95" stroke="#5d6773" stroke-width="2.5"/></g>
      <rect x="40" y="44" width="40" height="34" rx="8" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      ${star(68, 56, 6, '#ffd35e')}
      <path d="M46 48 Q56 45 66 47" stroke="#fff" stroke-opacity=".3" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <rect x="42" y="20" width="36" height="25" rx="8" fill="#cfd6de" stroke="${K}" stroke-width="4"/>
      <rect x="44" y="28" width="28" height="9" rx="4" fill="#0a1013" stroke="${K}" stroke-width="2"/>
      <g class="m-scan"><ellipse cx="50" cy="32.5" rx="6" ry="3" fill="url(#${u}g)"/><rect x="47" y="31" width="6" height="3" rx="1.5" fill="#5ec8ff"/></g>
      <path d="M38 22 Q60 6 82 20 L82 23 L38 23Z" fill="#1f2a44" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M30 23 L60 23" stroke="${K}" stroke-width="5" stroke-linecap="round"/>
      ${star(60, 15, 3.5, '#ffd35e')}
      <rect x="53" y="2" width="14" height="7" rx="2" fill="#2a3038" stroke="${K}" stroke-width="2.5"/>
      <rect class="m-siren-a" x="54" y="3" width="6" height="5" fill="#ff3b30"/><rect class="m-siren-b" x="60" y="3" width="6" height="5" fill="#3b7bff"/>
      <g class="m-arm" ${O(42, 54)}>${limb('M42 54 L28 66', 7, '#2c3a5c')}<path d="M28 66 L12 50" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M28 66 L13 51" stroke="#3a424c" stroke-width="3" stroke-linecap="round"/></g>`,
  },

  // ---------------- Server Farm ----------------
  'Daemon': {
    idle: 'glitch', eye: '#6bffa8', floaty: true,
    draw: u => {
      const rows = [
        '.X........X.', '.XX......XX.', '..XXXXXXXX..', '.XXXXXXXXXX.', '.XEEXXXXEEX.',
        'XXXXXXXXXXXX', 'XXMWMWMWMWXX', '.XXXXXXXXXX.',
      ];
      const legA = ['..X.X..X.X..', '.X........X.'], legB = ['.X..X..X..X.', 'X..........X'];
      const P = 7, ox = 18, oy = 20;
      const px = (grid, r0, pick) => {
        let ink = '', fill = '';
        grid.forEach((row, r) => [...row].forEach((ch, c) => {
          if (ch === '.') return;
          const x = ox + c * P, y = oy + (r0 + r) * P;
          ink += `<rect x="${x - 1.5}" y="${y - 1.5}" width="${P + 3}" height="${P + 3}" fill="${K}"/>`;
          fill += `<rect x="${x}" y="${y}" width="${P}" height="${P}" fill="${pick(ch, r0 + r)}"/>`;
        }));
        return ink + fill;
      };
      const col = (ch, r) => ch === 'E' ? '#6bffa8' : ch === 'M' ? '#1a0b22' : ch === 'W' ? '#f2efe6' : r < 3 ? '#c48bff' : r < 6 ? '#a25cff' : '#7a3bd1';
      return `<g class="m-ghost" shape-rendering="crispEdges">${px(rows, 0, () => '#5ee7ff')}</g>
      <g shape-rendering="crispEdges">${px(rows, 0, col)}
        <g class="m-pix-a">${px(legA, 8, () => '#7a3bd1')}</g><g class="m-pix-b">${px(legB, 8, () => '#7a3bd1')}</g></g>
      <circle class="m-glow" cx="${18 + 2.5 * 7}" cy="${20 + 4.5 * 7}" r="9" fill="url(#${u}g)" opacity=".7"/>
      <circle class="m-glow" cx="${18 + 8.5 * 7}" cy="${20 + 4.5 * 7}" r="9" fill="url(#${u}g)" opacity=".7"/>`;
    },
  },
  'Cable Spider': {
    idle: 'scuttle', eye: '#ff4d4d',
    draw: u => {
      // Legs fan out from the body: knee up and out, foot further out on the ground.
      const leg = (cls, x, dx, c, h) => `<g class="${cls}" ${O(x, 66)}>${limb(`M${x} 66 L${x + dx} ${66 - h} L${x + dx * 2.1} 102`, 6, c)}<rect x="${x + dx * 2.1 - 3}" y="100" width="6" height="6" rx="1" fill="#cfd6de" stroke="${K}" stroke-width="1.5"/></g>`;
      return `<defs>${lg(u + 'b', '#4a535e', '#262c33', '#111417')}</defs>
      ${leg('m-leg-b', 52, -10, '#b86a2a', 30)}${leg('m-leg-a', 56, -4, '#2a5ab8', 34)}${leg('m-leg-b', 64, 6, '#5ea03a', 34)}${leg('m-leg-a', 70, 14, '#b86a2a', 30)}
      <ellipse cx="74" cy="60" rx="25" ry="19" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M62 44 Q66 60 62 76 M74 41 Q79 60 74 79 M86 44 Q91 60 86 76" stroke="#ff9a3d" stroke-width="2.5" fill="none" opacity=".8"/>
      <path d="M58 50 Q70 44 84 47" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${leg('m-leg-a', 50, -14, '#3b7bff', 22)}${leg('m-leg-b', 56, -7, '#8be04e', 26)}${leg('m-leg-a', 66, 9, '#ff9a3d', 26)}${leg('m-leg-b', 72, 17, '#3b7bff', 22)}
      <g class="m-jaw-up" ${O(36, 76)}><rect x="27" y="74" width="8" height="10" rx="1.5" fill="#cfd6de" stroke="${K}" stroke-width="2"/></g>
      <g class="m-jaw" ${O(40, 76)}><rect x="35" y="76" width="8" height="10" rx="1.5" fill="#cfd6de" stroke="${K}" stroke-width="2"/></g>
      <circle cx="42" cy="66" r="14" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      ${eye(u, 35, 63, 3.2, '#ff4d4d')}${eye(u, 44, 60, 2.6, '#ff4d4d', 'm-glow')}${eye(u, 33, 71, 2, '#ff4d4d', 'm-glow')}${eye(u, 41, 69, 2, '#ff4d4d')}`;
    },
  },
  'Fan Swarm': {
    idle: 'none', eye: '#ff4d4d', floaty: true,
    draw: u => {
      const fan = (i, x, y, s) => {
        let blades = '';
        for (let k = 0; k < 6; k++) blades += `<path d="M0 0 Q7 -3 9 -11 Q3 -12 0 -4Z" transform="rotate(${k * 60})" fill="#8592a0" stroke="${K}" stroke-width=".8"/>`;
        return `<g class="m-swarm" style="--i:${i}"><g transform="translate(${x} ${y}) scale(${s})">
          <rect x="-18" y="-18" width="36" height="36" rx="6" fill="#2a3038" stroke="${K}" stroke-width="3"/>
          <circle cx="0" cy="0" r="15" fill="#0a1013"/><circle class="m-rgb" cx="0" cy="0" r="15" fill="none" stroke="#6bffa8" stroke-width="2.5"/>
          <g class="m-spin" style="animation-duration:${.18 + i * .05}s">${blades}</g>
          <circle cx="0" cy="0" r="4.5" fill="#3a424c" stroke="${K}" stroke-width="1.5"/>
          <circle cx="-13" cy="-13" r="1.6" fill="#7d8896"/><circle cx="13" cy="-13" r="1.6" fill="#7d8896"/><circle cx="-13" cy="13" r="1.6" fill="#7d8896"/><circle cx="13" cy="13" r="1.6" fill="#7d8896"/>
          <path d="M-16 -22 L-6 -18 M16 -22 L6 -18" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
          <circle class="m-eye" cx="-10" cy="-14.5" r="2.2" fill="#ff4d4d"/><circle class="m-eye" cx="10" cy="-14.5" r="2.2" fill="#ff4d4d"/>
        </g></g>`;
      };
      return fan(0, 82, 40, .8) + fan(2, 40, 48, 1) + fan(1, 66, 80, .9);
    },
  },

  // ---------------- Reactor Zone ----------------
  'Glow Slime': {
    idle: 'squish', eye: '#e4ff5c',
    draw: u => `<defs>${rg(u + 'b', '#e2ff9a', '#7fe03a', '#2a6b12')}${glowDef(u + 'c', '#fff27a')}</defs>
      <path d="M14 102 Q8 72 32 52 Q52 30 74 40 Q102 50 107 80 Q110 102 96 103 Q60 106 14 102Z" fill="url(#${u}b)" fill-opacity=".92" stroke="${K}" stroke-width="4"/>
      <circle class="m-glow" cx="66" cy="78" r="16" fill="url(#${u}c)"/>
      <rect x="74" y="86" width="12" height="6" rx="1" transform="rotate(-25 80 89)" fill="#5d6773" stroke="${K}" stroke-width="1.5" opacity=".8"/>
      <circle class="m-bubble" cx="40" cy="88" r="3" fill="#f4ffd0" opacity=".7" style="--i:0"/>
      <circle class="m-bubble" cx="84" cy="74" r="2.5" fill="#f4ffd0" opacity=".7" style="--i:1"/>
      <circle class="m-bubble" cx="56" cy="94" r="2" fill="#f4ffd0" opacity=".7" style="--i:2"/>
      <path d="M36 50 Q48 40 62 40" stroke="#fff" stroke-opacity=".55" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${eye(u, 42, 62, 6.5, '#f4ffd0')}${eye(u, 64, 58, 5.5, '#f4ffd0')}
      <circle cx="40" cy="63" r="2.5" fill="${K}"/><circle cx="62" cy="59" r="2.2" fill="${K}"/>
      <path class="m-mouth" ${O(50, 76)} d="M38 76 Q44 82 50 76 Q56 82 62 76" stroke="${K}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path class="m-drip" d="M28 100 Q30 108 32 100Z" fill="#7fe03a" stroke="${K}" stroke-width="1.5"/>`,
  },
  'Hazmat Husk': {
    idle: 'shamble', eye: '#e4ff5c',
    draw: u => `<defs>${lg(u + 'b', '#ffe066', '#d4a017', '#6b5108')}</defs>
      <g class="m-arm2" ${O(68, 46)}>${limb('M68 46 L50 58 L32 58', 9, '#a77d0e')}<circle cx="30" cy="58" r="5" fill="#2a3038" stroke="${K}" stroke-width="2"/></g>
      <g class="m-leg-b" ${O(66, 76)}>${limb('M66 76 L70 100', 12, '#a77d0e')}<rect x="63" y="98" width="16" height="8" rx="3" fill="#2a3038" stroke="${K}" stroke-width="2.5"/></g>
      <g class="m-leg-a" ${O(56, 76)}>${limb('M56 76 L52 100', 12, '#d4a017')}<rect x="44" y="98" width="16" height="8" rx="3" fill="#2a3038" stroke="${K}" stroke-width="2.5"/></g>
      <path d="M44 40 Q58 32 74 40 L76 80 L44 80Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M60 40 L60 78" stroke="${K}" stroke-opacity=".4" stroke-width="2" stroke-dasharray="3 2"/>
      ${trefoil(68, 58, 6)}
      <path d="M48 66 l8 8 M56 66 l-8 8" stroke="#9aa3ad" stroke-width="4" stroke-linecap="round"/>
      <circle cx="58" cy="28" r="15" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <ellipse cx="49" cy="30" rx="10" ry="11" fill="#2a3038" stroke="${K}" stroke-width="3"/>
      ${eye(u, 46, 27, 3.5, '#e4ff5c')}${eye(u, 53, 26, 3, '#e4ff5c')}
      <circle cx="44" cy="41" r="5.5" fill="#5d6773" stroke="${K}" stroke-width="2.5"/><path d="M41 41 L47 41" stroke="${K}" stroke-width="1.5"/>
      <g class="m-arm" ${O(52, 46)}>${limb('M52 46 L36 54 L20 52', 10, '#ffd84a')}<circle cx="18" cy="52" r="5.5" fill="#2a3038" stroke="${K}" stroke-width="2.5"/></g>`,
  },
  'Geiger Hound': {
    idle: 'hop', eye: '#e4ff5c',
    draw: u => {
      const leg = (cls, x, c) => `<g class="${cls}" ${O(x + 4, 74)}><rect x="${x}" y="72" width="8" height="28" rx="3" fill="${c}" stroke="${K}" stroke-width="3"/><rect x="${x - 3}" y="98" width="13" height="6" rx="2" fill="#2a3038" stroke="${K}" stroke-width="2"/></g>`;
      return `<defs>${lg(u + 'b', '#b8c3cf', '#5d6773', '#2a3038')}</defs>
      <g class="m-tail" ${O(96, 60)}>${limb('M96 60 L112 40', 5, '#7d8896')}<circle class="m-glow" cx="112" cy="40" r="3.5" fill="#e4ff5c" stroke="${K}" stroke-width="1.5"/></g>
      ${leg('m-leg-b', 52, '#3a424c')}${leg('m-leg-a', 82, '#3a424c')}
      <path d="M40 54 L96 54 Q102 66 96 78 L40 78 Q34 66 40 54Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M46 58 L90 58" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>
      ${trefoil(70, 66, 8)}
      <rect x="80" y="46" width="14" height="9" rx="2" fill="#2a3038" stroke="${K}" stroke-width="2"/>
      <path class="m-needle" ${O(87, 54)} d="M87 54 L87 48" stroke="#e4ff5c" stroke-width="1.5"/>
      ${leg('m-leg-a', 44, '#5d6773')}${leg('m-leg-b', 88, '#5d6773')}
      <g class="m-head" ${O(42, 58)}>
        <path d="M34 38 L40 22 L46 40Z" fill="#5d6773" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
        <g class="m-jaw" ${O(38, 58)}><path d="M38 56 L12 56 L14 64 L36 64Z" fill="#3a424c" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>${teeth(16, 57, 2, 7, 3)}</g>
        <path d="M46 60 L38 36 L20 38 L8 50 L12 57 L38 58Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
        ${teeth(14, 56, 2, 7, 3)}
        ${eye(u, 27, 45, 4, '#e4ff5c')}
      </g>`;
    },
  },

  // ---------------- Bosses ----------------
  'Lawnmower Warlord': {
    boss: true, idle: 'rumble', eye: '#ff4d4d',
    draw: u => `<defs>${lg(u + 'b', '#f0685a', '#a8261c', '#4e100b')}${lg(u + 'm', '#d6dde4', '#7e8994', '#3a424c')}</defs>
      <rect x="84" y="46" width="7" height="26" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <circle class="m-puff" cx="87.5" cy="42" r="5" fill="#5d6773" style="--i:0"/><circle class="m-puff" cx="87.5" cy="42" r="5" fill="#5d6773" style="--i:1"/><circle class="m-puff" cx="87.5" cy="42" r="5" fill="#5d6773" style="--i:2"/>
      <path d="M96 94 L96 70 Q100 60 112 64 L114 94Z" fill="#2a3038" stroke="${K}" stroke-width="4"/>
      <rect x="94" y="44" width="26" height="30" rx="6" fill="url(#${u}m)" stroke="${K}" stroke-width="4"/>
      <rect x="95" y="20" width="24" height="22" rx="5" fill="url(#${u}m)" stroke="${K}" stroke-width="4"/>
      <rect x="97" y="27" width="16" height="8" rx="3" fill="#0a1013"/>
      ${eye(u, 102, 31, 3.5, '#ff4d4d')}${eye(u, 110, 31, 3, '#ff4d4d')}
      <path d="M94 21 L97 9 L101 21 L105 6 L109 21 L113 9 L117 21Z" fill="#ffd35e" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M20 114 L20 100 Q24 92 40 92 L132 92 L138 112 L26 116Z" fill="url(#${u}b)" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M22 92 Q24 70 46 68 L80 68 L82 92Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M30 76 Q46 70 70 72" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="26" y="80" width="26" height="12" rx="2" fill="#1a0505" stroke="${K}" stroke-width="2.5"/>
      ${teeth(27, 81, 4, 6, 5)}${teeth(27, 91, 4, 6, -4)}
      ${eye(u, 30, 74, 3.5, '#ffd35e', 'm-glow')}
      <ellipse class="m-rotor" cx="56" cy="118" rx="34" ry="3" fill="#dfe6ee" stroke="${K}" stroke-width="1.5"/>
      <g class="m-spin"><circle cx="38" cy="122" r="12" fill="#22262c" stroke="${K}" stroke-width="4"/><circle cx="38" cy="122" r="4" fill="#7d8896"/><path d="M38 112 L38 132 M28 122 L48 122" stroke="#4a525c" stroke-width="2.5"/></g>
      <g class="m-spin" style="animation-duration:.8s"><circle cx="120" cy="114" r="20" fill="#22262c" stroke="${K}" stroke-width="5"/><circle cx="120" cy="114" r="8" fill="#7d8896" stroke="${K}" stroke-width="2"/><path d="M120 96 L120 132 M102 114 L138 114 M107 101 L133 127 M133 101 L107 127" stroke="#4a525c" stroke-width="3"/></g>
      <g class="m-arm" ${O(98, 52)}>${limb('M98 52 L78 62', 8, '#7e8994')}
        <path d="M80 62 L54 32" stroke="${K}" stroke-width="10" stroke-linecap="round"/><path d="M80 62 L54 32" stroke="#cfd6de" stroke-width="6" stroke-linecap="round" stroke-dasharray="3 2"/>
        <rect x="74" y="56" width="12" height="10" rx="2" fill="#ffb020" stroke="${K}" stroke-width="2.5"/></g>`,
  },
  'Tunnel Leviathan': {
    boss: true, idle: 'surface', eye: '#8fe0ff',
    draw: u => {
      let wave = 'M-60 120';
      for (let i = 0; i < 14; i++) wave += ' q10 -6 20 0 q10 6 20 0';
      return `<defs>${lg(u + 'b', '#6fb3c4', '#2c5866', '#102a33')}
        <linearGradient id="${u}wf" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff"/><stop offset=".82" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="${u}w" maskUnits="userSpaceOnUse" x="-10" y="90" width="180" height="60"><rect x="-10" y="90" width="180" height="60" fill="url(#${u}wf)"/></mask></defs>
      <path d="M164 132 C156 72 128 48 94 52" stroke="${K}" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M164 132 C156 72 128 48 94 52" stroke="url(#${u}b)" stroke-width="27" fill="none" stroke-linecap="round"/>
      <path d="M150 120 l-14 4 M146 98 l-14 -1 M134 74 l-12 -6 M118 58 l-8 -10" stroke="${K}" stroke-opacity=".55" stroke-width="3"/>
      <path d="M128 60 l6 -12 l6 12 M146 80 l10 -8 l3 12" fill="#8fe0ff" fill-opacity=".5" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <g class="m-jaw" ${O(92, 76)}><path d="M94 72 L22 78 Q20 96 42 100 L96 88Z" fill="url(#${u}b)" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>${teeth(26, 79, 7, 9, -7)}</g>
      <path d="M104 38 Q64 22 26 50 Q12 62 18 76 L98 74 Q110 66 108 50Z" fill="url(#${u}b)" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      ${teeth(22, 75, 8, 9, 7)}
      <path d="M34 46 Q60 30 92 38" stroke="#fff" stroke-opacity=".3" stroke-width="4" fill="none" stroke-linecap="round"/>
      <rect x="54" y="30" width="30" height="8" rx="2" fill="#1a1a10" stroke="${K}" stroke-width="2.5"/>
      <rect class="m-glow" x="57" y="32" width="24" height="4" rx="1" fill="#ffb020"/>
      <circle cx="88" cy="56" r="2.5" fill="${K}" opacity=".5"/><circle cx="76" cy="62" r="2.5" fill="${K}" opacity=".5"/><circle cx="96" cy="46" r="2.5" fill="${K}" opacity=".5"/>
      ${eye(u, 38, 56, 6.5, '#8fe0ff')}${eye(u, 58, 50, 5, '#8fe0ff')}
      <g mask="url(#${u}w)"><g class="m-wave"><path d="${wave} L520 146 L-60 146Z" fill="#1f4b5b" fill-opacity=".9" stroke="#8fe0ff" stroke-opacity=".55" stroke-width="2"/></g></g>`;
    },
  },
  'Santa-Tron 9000': {
    boss: true, idle: 'hop', eye: '#ff8fe0',
    draw: u => `<defs>${lg(u + 'b', '#ff7468', '#c0261c', '#5e0d08')}${lg(u + 'm', '#e6ebf0', '#9aa5b1', '#4a525c')}</defs>
      <path d="M108 62 Q152 40 148 92 Q142 116 112 104Z" fill="#8a6a3a" stroke="${K}" stroke-width="4"/>
      <path d="M118 58 Q126 50 132 54" stroke="${K}" stroke-width="3" fill="none"/>
      <path d="M124 70 Q138 66 140 84" stroke="#fff" stroke-opacity=".2" stroke-width="3" fill="none"/>
      <g class="m-leg-b" ${O(96, 116)}><rect x="88" y="112" width="16" height="18" rx="3" fill="#2a3038" stroke="${K}" stroke-width="3"/><rect x="84" y="126" width="22" height="9" rx="3" fill="#14181d"/></g>
      <g class="m-leg-a" ${O(64, 116)}><rect x="56" y="112" width="16" height="18" rx="3" fill="#2a3038" stroke="${K}" stroke-width="3"/><rect x="50" y="126" width="22" height="9" rx="3" fill="#14181d"/></g>
      <ellipse cx="80" cy="90" rx="42" ry="32" fill="url(#${u}b)" stroke="${K}" stroke-width="5"/>
      <rect x="74" y="60" width="12" height="58" fill="#f2f2f2" stroke="${K}" stroke-width="3"/>
      <rect x="39" y="94" width="82" height="10" fill="${K}"/>
      <rect x="71" y="91" width="18" height="16" rx="2" fill="none" stroke="#ffd35e" stroke-width="3"/>
      <rect class="m-glow" x="76" y="96" width="8" height="6" fill="#ff8fe0"/>
      <g class="m-head" ${O(80, 58)}>
        <rect x="58" y="24" width="44" height="34" rx="10" fill="url(#${u}m)" stroke="${K}" stroke-width="4"/>
        ${eye(u, 70, 37, 4.5, '#ff8fe0')}${eye(u, 90, 37, 4.5, '#ff8fe0')}
        <path d="M54 46 L106 46 L102 62 L95 55 L88 68 L80 58 L72 68 L65 55 L58 62Z" fill="#f2f2f2" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
        <path class="m-chomp" d="M70 50 L90 50" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
        <g class="m-hat" ${O(80, 26)}>
          <path d="M58 26 Q66 -2 96 2 L124 18 L104 26Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
          <rect x="54" y="20" width="52" height="9" rx="4.5" fill="#f2f2f2" stroke="${K}" stroke-width="3"/>
          <circle class="m-glow" cx="125" cy="19" r="6.5" fill="#f2f2f2" stroke="${K}" stroke-width="3"/>
        </g>
      </g>
      <g class="m-arm" ${O(46, 76)}>${limb('M46 76 L26 90', 12, '#c0261c')}<circle cx="24" cy="92" r="7" fill="#2a3038" stroke="${K}" stroke-width="3"/>
        <rect x="6" y="76" width="18" height="16" rx="2" fill="#5ee7ff" stroke="${K}" stroke-width="2.5"/><path d="M15 76 L15 92 M6 84 L24 84" stroke="#ffd35e" stroke-width="3"/></g>`,
  },
  'Root Process': {
    boss: true, idle: 'hover', eye: '#6bffa8', floaty: true,
    draw: u => `<defs>${lg(u + 'm', '#5d6773', '#2a3038', '#111417')}${lg(u + 'p', '#ffa8db', '#d0508f', '#6b1f45')}</defs>
      <path d="M50 128 Q40 134 24 138 M110 128 Q122 134 138 138 M66 130 Q64 136 58 140 M96 130 Q98 136 104 140" stroke="${K}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M50 128 Q40 134 24 138 M110 128 Q122 134 138 138" stroke="#3b7bff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M66 130 Q64 136 58 140 M96 130 Q98 136 104 140" stroke="#ff9a3d" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M36 120 L36 62 Q36 18 80 18 Q124 18 124 62 L124 120Z" fill="#06140d" fill-opacity=".55" stroke="${K}" stroke-width="7"/>
      <path d="M38 86 L122 86 L122 120 L38 120Z" fill="#6bffa8" fill-opacity=".16"/>
      <circle class="m-bubble" cx="52" cy="112" r="3" fill="#b8ffd6" opacity=".6" style="--i:0"/>
      <circle class="m-bubble" cx="108" cy="114" r="2.5" fill="#b8ffd6" opacity=".6" style="--i:1"/>
      <circle class="m-bubble" cx="96" cy="116" r="2" fill="#b8ffd6" opacity=".6" style="--i:2"/>
      <g class="m-brain" ${O(80, 72)}>
        <path d="M50 76 Q44 52 64 46 Q72 34 88 40 Q108 38 110 58 Q118 74 104 84 Q96 96 80 90 Q64 98 56 88 Q46 88 50 76Z" fill="url(#${u}p)" stroke="${K}" stroke-width="4"/>
        <path d="M60 56 Q66 50 72 56 Q78 62 84 54 M90 48 Q98 50 100 58 M58 78 Q64 72 70 80 M88 74 Q96 70 102 76 M80 46 L80 60" stroke="#7a2a55" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <circle cx="74" cy="66" r="10" fill="#0a1013" stroke="${K}" stroke-width="3"/>
        ${eye(u, 74, 66, 6, '#6bffa8')}
      </g>
      <path class="m-arc" d="M46 50 l8 6 l-4 4 l9 6" stroke="#6bffa8" stroke-width="2" fill="none"/>
      <path class="m-arc" d="M114 46 l-7 8 l5 3 l-8 8" stroke="#6bffa8" stroke-width="2" fill="none" style="animation-delay:-.35s"/>
      <path d="M46 40 Q56 26 72 24" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M36 120 L36 62 Q36 18 80 18 Q124 18 124 62 L124 120" fill="none" stroke="#cfeee0" stroke-opacity=".55" stroke-width="2.5"/>
      <rect x="28" y="114" width="104" height="18" rx="4" fill="url(#${u}m)" stroke="${K}" stroke-width="4"/>
      <rect class="m-blinky" x="40" y="121" width="8" height="4" fill="#6bffa8" style="--i:0"/>
      <rect class="m-blinky" x="54" y="121" width="8" height="4" fill="#ffb020" style="--i:1"/>
      <rect class="m-blinky" x="68" y="121" width="8" height="4" fill="#6bffa8" style="--i:2"/>
      <rect class="m-blinky" x="82" y="121" width="8" height="4" fill="#ff4d4d" style="--i:3"/>
      <rect class="m-blinky" x="96" y="121" width="8" height="4" fill="#6bffa8" style="--i:4"/>`,
  },
  'The Meltdown': {
    boss: true, idle: 'throb', eye: '#e4ff5c', floaty: true,
    draw: u => {
      let rays = '', plates = '';
      for (let i = 0; i < 8; i++) rays += `<path d="M80 74 L${(80 + Math.cos(i * Math.PI / 4 - .12) * 74).toFixed(1)} ${(74 + Math.sin(i * Math.PI / 4 - .12) * 74).toFixed(1)} L${(80 + Math.cos(i * Math.PI / 4 + .12) * 74).toFixed(1)} ${(74 + Math.sin(i * Math.PI / 4 + .12) * 74).toFixed(1)}Z" fill="#e4ff5c"/>`;
      for (let i = 0; i < 4; i++) {
        const a0 = i * Math.PI / 2 + .25, a1 = a0 + Math.PI / 2 - .5, R = 48, r = 38;
        const p = (a, rad) => `${(80 + Math.cos(a) * rad).toFixed(1)} ${(74 + Math.sin(a) * rad).toFixed(1)}`;
        plates += `<path d="M${p(a0, r)} L${p(a0, R)} A${R} ${R} 0 0 1 ${p(a1, R)} L${p(a1, r)} A${r} ${r} 0 0 0 ${p(a0, r)}Z" fill="url(#${u}m)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="${p((a0 + a1) / 2, 43).split(' ')[0]}" cy="${p((a0 + a1) / 2, 43).split(' ')[1]}" r="2" fill="${K}" opacity=".6"/>`;
      }
      return `<defs>${rg(u + 'c', '#fffbe0', '#ffe14d', '#ff7a1a', '#a8200b')}${lg(u + 'm', '#9aa5b1', '#5d6773', '#2a3038')}</defs>
      <g class="m-rays" opacity=".22">${rays}</g>
      <circle class="m-core" cx="80" cy="74" r="40" fill="url(#${u}c)" stroke="${K}" stroke-width="5"/>
      <g class="m-orbit" ${O(80, 74)}>${plates}</g>
      <path d="M58 62 L76 70 L60 74Z" fill="${K}"/><path d="M102 62 L84 70 L100 74Z" fill="${K}"/>
      ${eye(u, 65, 69, 2.8, '#fff8c0', 'm-glow')}${eye(u, 95, 69, 2.8, '#fff8c0', 'm-glow')}
      <path class="m-chomp" d="M64 86 L70 82 L75 88 L80 82 L85 88 L90 82 L96 86 L92 94 L68 94Z" fill="${K}"/>
      <path d="M58 52 Q68 44 80 44" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle class="m-drip" cx="72" cy="114" r="4" fill="#ff7a1a" style="--i:0"/>
      <circle class="m-drip" cx="90" cy="112" r="3" fill="#ffd400" style="--i:1"/>`;
    },
  },

  // ================= Chapter 2: The Signal (plan C2.0) =================
  // ---------------- Highway Graveyard ----------------
  'Crash Dummy': {
    idle: 'sway', eye: '#ffb020',
    draw: u => {
      const target = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#ffd400" stroke="${K}" stroke-width="1.5"/><path d="M${x - 6} ${y} A6 6 0 0 0 ${x} ${y + 6} L${x} ${y}Z M${x + 6} ${y} A6 6 0 0 0 ${x} ${y - 6} L${x} ${y}Z" fill="${K}"/>`;
      return `<defs>${lg(u + 'b', '#ffe27a', '#e0a21f', '#8a5a10')}</defs>
      <rect class="m-leg-b" ${O(70, 82)} x="64" y="80" width="12" height="24" rx="4" fill="#c58a18" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-a" ${O(52, 82)} x="46" y="80" width="12" height="24" rx="4" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>
      <g class="m-arm" ${O(78, 50)}>${limb('M78 50 L94 72', 10, '#c58a18')}</g>
      <rect x="42" y="42" width="40" height="42" rx="10" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      ${target(62, 62)}
      <path d="M44 58 H80" stroke="${K}" stroke-opacity=".35" stroke-width="2"/>
      <g class="m-arm" ${O(46, 50)}>${limb('M46 50 L26 66', 10, '#e0a21f')}</g>
      <g class="m-head" ${O(60, 40)}><circle cx="58" cy="26" r="16" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
        <path d="M42 26 H74 M58 10 V42" stroke="${K}" stroke-opacity=".5" stroke-width="2"/>
        ${eye(u, 50, 24, 4, '#ffb020')}</g>
      <path d="M48 46 Q58 42 72 46" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    },
  },
  'Tollbooth Turret': {
    idle: 'none', eye: '#ff4d4d',
    draw: u => `<defs>${lg(u + 'b', '#d8dee6', '#8a96a4', '#3a424c')}</defs>
      <g class="m-arm" ${O(40, 66)}><rect x="2" y="62" width="40" height="8" rx="3" fill="#f2f2f2" stroke="${K}" stroke-width="3"/>
        <path d="M8 62 v8 M18 62 v8 M28 62 v8" stroke="#e0322a" stroke-width="5"/></g>
      <rect x="40" y="38" width="56" height="66" rx="4" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M36 38 L68 22 L100 38Z" fill="#e0322a" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="48" y="46" width="40" height="22" rx="3" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 60, 57, 4.5, '#ff4d4d')}
      <rect class="m-glow" x="72" y="54" width="12" height="6" rx="1" fill="#ffd35e"/>
      <rect x="50" y="76" width="18" height="4" rx="1" fill="${K}"/>
      <path class="m-tag" d="M54 80 h10 v10 h-10Z" fill="#f3e6c4" stroke="${K}" stroke-width="1.5"/>
      <g ${O(68, 30)}><rect x="20" y="24" width="30" height="8" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/><circle cx="20" cy="28" r="3" fill="${K}"/></g>
      <path d="M46 42 Q68 36 90 42" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none"/>`,
  },
  'Tire Hydra': {
    idle: 'sway', eye: '#ff8fe0',
    draw: u => {
      const tire = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#22262c" stroke="${K}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r * .45}" fill="#7d8896" stroke="${K}" stroke-width="2"/>`;
      const head = (i, x, y) => `<g class="m-seg" style="--i:${i}">${limb(`M70 86 Q${(70 + x) / 2} ${y + 20} ${x} ${y}`, 8, '#3a424c')}${tire(x, y, 12)}${eye(u, x - 3, y - 1, 3, '#ff8fe0')}</g>`;
      return `${head(2, 90, 34)}${head(1, 64, 26)}${head(0, 34, 40)}
      ${tire(56, 94, 14)}${tire(84, 94, 14)}${tire(70, 80, 14)}
      <path d="M30 40 l-8 4 l8 2" fill="#f2efe6" stroke="${K}" stroke-width="1.5"/>`;
    },
  },
  // ---------------- Frozen Data Vault ----------------
  'Frost Mite': {
    idle: 'scuttle', eye: '#5ec8ff',
    draw: u => {
      const leg = (cls, x, k) => `<g class="${cls}" ${O(x, 82)}>${limb(`M${x} 82 L${x + k * 10} 92 L${x + k * 14} 104`, 5, '#8fb6d0')}</g>`;
      return `<defs>${lg(u + 'b', '#e8f8ff', '#8fc4e0', '#3a6a8a')}</defs>
      ${leg('m-leg-a', 44, -1)}${leg('m-leg-b', 62, -1)}${leg('m-leg-a', 80, 1)}
      <ellipse cx="66" cy="74" rx="34" ry="20" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M66 54 V94" stroke="${K}" stroke-opacity=".4" stroke-width="2.5"/>
      <path d="M50 58 l4 -10 l4 10 M70 56 l4 -12 l4 12 M86 62 l4 -9 l3 9" fill="#e8f8ff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
      ${leg('m-leg-b', 50, -1)}${leg('m-leg-a', 70, 1)}
      <circle cx="32" cy="76" r="12" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <g class="m-jaw" ${O(22, 82)}><path d="M24 80 L10 86 L20 90Z" fill="#3a6a8a" stroke="${K}" stroke-width="2"/></g>
      ${eye(u, 28, 72, 3.5, '#5ec8ff')}
      <path d="M48 62 Q62 56 80 60" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none"/>`;
    },
  },
  'Tape Golem': {
    idle: 'shamble', eye: '#ffb020',
    draw: u => {
      const tape = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/><circle cx="${x + w * .3}" cy="${y + h / 2}" r="${h * .22}" fill="#2e1d14" stroke="${K}" stroke-width="1.5"/><circle cx="${x + w * .7}" cy="${y + h / 2}" r="${h * .22}" fill="#2e1d14" stroke="${K}" stroke-width="1.5"/>`;
      return `<defs>${lg(u + 'b', '#5d6773', '#3a424c', '#1c2026')}</defs>
      <g class="m-leg-b" ${O(76, 84)}>${tape(68, 84, 20, 20)}</g>
      <g class="m-leg-a" ${O(48, 84)}>${tape(40, 84, 20, 20)}</g>
      ${tape(34, 46, 58, 40)}
      <path d="M40 46 Q46 38 52 46 M70 46 Q76 36 84 46" stroke="#6b4228" stroke-width="2" fill="none"/>
      <g class="m-arm" ${O(88, 54)}>${tape(86, 50, 22, 18)}</g>
      <g class="m-arm" ${O(38, 54)}>${tape(14, 52, 24, 18)}</g>
      ${tape(42, 18, 40, 28)}
      ${eye(u, 54, 32, 4, '#ffb020')}${eye(u, 70, 32, 4, '#ffb020')}
      <path d="M36 44 l6 -6 M88 44 l-4 -6 M56 18 l2 -6" stroke="#d6ecfa" stroke-width="3" stroke-linecap="round"/>`;
    },
  },
  'Cryo Wisp': {
    idle: 'hover', eye: '#e8f8ff', floaty: true,
    draw: u => {
      let flake = '';
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, x = 60 + Math.cos(a) * 30, y = 54 + Math.sin(a) * 30;
        const xm = 60 + Math.cos(a) * 18, ym = 54 + Math.sin(a) * 18;
        flake += `<path d="M60 54 L${x.toFixed(1)} ${y.toFixed(1)} M${xm.toFixed(1)} ${ym.toFixed(1)} L${(xm + Math.cos(a + .8) * 9).toFixed(1)} ${(ym + Math.sin(a + .8) * 9).toFixed(1)} M${xm.toFixed(1)} ${ym.toFixed(1)} L${(xm + Math.cos(a - .8) * 9).toFixed(1)} ${(ym + Math.sin(a - .8) * 9).toFixed(1)}" stroke="${K}" stroke-width="6" stroke-linecap="round"/>`
          + `<path d="M60 54 L${x.toFixed(1)} ${y.toFixed(1)}" stroke="#bfe8ff" stroke-width="2.5" stroke-linecap="round"/>`;
      }
      return `<defs>${rg(u + 'c', '#ffffff', '#bfe8ff', '#4a8ab0')}</defs>
      <circle cx="60" cy="54" r="40" fill="#bfe8ff" opacity=".12"/>
      <g class="m-orbit" ${O(60, 54)}>${flake}</g>
      <circle cx="60" cy="54" r="14" fill="url(#${u}c)" stroke="${K}" stroke-width="4"/>
      ${eye(u, 56, 52, 4, '#e8f8ff')}
      <circle class="m-drip" cx="52" cy="92" r="2" fill="#e8f8ff" style="--i:0"/><circle class="m-drip" cx="68" cy="94" r="1.6" fill="#e8f8ff" style="--i:1"/>`;
    },
  },
  // ---------------- Overgrown Citadel ----------------
  'Vine Strangler': {
    idle: 'sway', eye: '#ff4d4d',
    draw: u => `<defs>${lg(u + 'b', '#8fe06a', '#3e9e4e', '#1e4a2b')}${lg(u + 'p', '#c88a5a', '#8a5a30')}</defs>
      <path d="M44 88 L48 106 L84 106 L88 88Z" fill="url(#${u}p)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="40" y="82" width="52" height="9" rx="3" fill="#a5683a" stroke="${K}" stroke-width="3"/>
      <g class="m-tail" ${O(80, 84)}>${limb('M80 84 C96 70 104 54 96 40', 7, '#3e9e4e')}<ellipse cx="98" cy="54" rx="7" ry="4" fill="#5fe07a" stroke="${K}" stroke-width="2"/></g>
      ${limb('M62 84 C58 66 66 52 54 40', 9, '#3e9e4e')}
      <ellipse cx="64" cy="64" rx="8" ry="4" fill="#5fe07a" stroke="${K}" stroke-width="2" transform="rotate(-30 64 64)"/>
      <g class="m-jaw" ${O(50, 44)}><path d="M54 44 Q34 56 18 46 Q30 40 54 44Z" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>${teeth(24, 47, 3, 8, -4)}</g>
      <path d="M54 40 Q34 24 16 38 Q34 42 54 40Z" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>
      ${teeth(22, 39, 3, 8, 4)}
      <circle cx="44" cy="22" r="1" fill="none"/>
      ${eye(u, 44, 33, 3.5, '#ff4d4d')}`,
  },
  'Pollen Drone': {
    idle: 'hover', eye: '#ffd400', floaty: true,
    draw: u => `<defs>${lg(u + 'b', '#ffe27a', '#e0a21f', '#7a4a08')}</defs>
      <ellipse class="m-rotor" cx="64" cy="30" rx="24" ry="6" fill="#dfe6ee" fill-opacity=".55" stroke="${K}" stroke-width="1.5"/>
      <ellipse class="m-rotor" cx="82" cy="34" rx="18" ry="5" fill="#dfe6ee" fill-opacity=".45" stroke="${K}" stroke-width="1.5" style="animation-delay:-.05s"/>
      <ellipse cx="70" cy="58" rx="30" ry="20" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M62 39 Q58 58 62 77 M78 39 Q74 58 78 77" stroke="${K}" stroke-width="6" fill="none"/>
      <path d="M98 58 L112 62 L98 66Z" fill="#3a424c" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="40" cy="54" r="15" fill="#3a424c" stroke="${K}" stroke-width="4"/>
      ${eye(u, 34, 52, 5, '#ffd400')}
      <path d="M36 40 L30 28 M44 40 L46 27" stroke="${K}" stroke-width="2.5"/><circle cx="30" cy="27" r="2.5" fill="#ffd400"/><circle cx="46" cy="26" r="2.5" fill="#ffd400"/>
      <circle class="m-bubble" cx="60" cy="88" r="2.5" fill="#ffe27a" style="--i:0"/><circle class="m-bubble" cx="76" cy="90" r="2" fill="#ffe27a" style="--i:1"/>`,
  },
  'Shroom Sentry': {
    idle: 'squish', eye: '#e4ff5c',
    draw: u => `<defs>${lg(u + 'c', '#ff8a7a', '#c0261c', '#5e0d08')}${lg(u + 's', '#f3e6c4', '#b8a888')}</defs>
      <rect class="m-leg-a" ${O(50, 90)} x="44" y="88" width="10" height="16" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-b" ${O(74, 90)} x="68" y="88" width="10" height="16" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <rect x="44" y="54" width="34" height="38" rx="10" fill="url(#${u}s)" stroke="${K}" stroke-width="4"/>
      <rect x="50" y="62" width="22" height="12" rx="3" fill="#0a1013" stroke="${K}" stroke-width="2"/>
      ${eye(u, 58, 68, 3.5, '#e4ff5c')}
      <path d="M34 66 L46 68" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M34 66 L46 68" stroke="#7d8896" stroke-width="3" stroke-linecap="round"/>
      <path d="M18 56 Q22 18 62 16 Q102 18 106 56 Q62 64 18 56Z" fill="url(#${u}c)" stroke="${K}" stroke-width="4"/>
      <circle cx="44" cy="34" r="6" fill="#f2f2f2" stroke="${K}" stroke-width="2"/><circle cx="72" cy="28" r="5" fill="#f2f2f2" stroke="${K}" stroke-width="2"/><circle cx="90" cy="44" r="4" fill="#f2f2f2" stroke="${K}" stroke-width="2"/>
      <circle class="m-puff" cx="30" cy="22" r="4" fill="#d8ff5e" opacity=".6" style="--i:0"/><circle class="m-puff" cx="90" cy="16" r="4" fill="#d8ff5e" opacity=".6" style="--i:1"/>`,
  },
  // ---------------- Storm Array ----------------
  'Arc Jelly': {
    idle: 'hover', eye: '#c8d0ff', floaty: true,
    draw: u => `<defs>${rg(u + 'b', '#f0e8ff', '#a98aff', '#4a2a90')}</defs>
      <path d="M38 64 q-4 14 2 26 M50 66 q4 16 -2 30 M62 66 q-4 14 2 32 M74 66 q4 14 -2 28 M86 64 q-2 12 4 24" stroke="${K}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M38 64 q-4 14 2 26 M50 66 q4 16 -2 30 M62 66 q-4 14 2 32 M74 66 q4 14 -2 28 M86 64 q-2 12 4 24" stroke="#c8b0ff" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path class="m-arc" d="M44 96 l6 -6 l-2 8 l8 -4" stroke="#fff6a0" stroke-width="2" fill="none"/>
      <path class="m-arc" d="M72 98 l6 -8 l0 8 l8 -6" stroke="#fff6a0" stroke-width="2" fill="none" style="animation-delay:-.3s"/>
      <path d="M28 66 Q28 24 62 22 Q96 24 96 66 Q80 72 62 68 Q44 72 28 66Z" fill="url(#${u}b)" fill-opacity=".85" stroke="${K}" stroke-width="4"/>
      <path class="m-glow" d="M48 50 Q62 40 76 50" stroke="#fff6a0" stroke-width="3" fill="none"/>
      ${eye(u, 48, 52, 4, '#c8d0ff')}${eye(u, 64, 50, 3.5, '#c8d0ff')}
      <path d="M38 36 Q50 26 64 26" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  },
  'Relay Totem': {
    idle: 'none', eye: '#6bffa8',
    draw: u => `<defs>${lg(u + 'b', '#7d8896', '#3a424c', '#1c2026')}</defs>
      <path d="M60 4 V28" stroke="${K}" stroke-width="4"/><circle class="m-glow" cx="60" cy="4" r="4" fill="#ff4d4d" stroke="${K}" stroke-width="1.5"/>
      <path d="M48 16 Q60 8 72 16 M44 10 Q60 0 76 10" stroke="#c8d0ff" stroke-opacity=".6" stroke-width="2" fill="none"/>
      <rect x="40" y="76" width="40" height="28" rx="3" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <rect x="44" y="52" width="32" height="26" rx="3" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <rect x="48" y="28" width="24" height="26" rx="3" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      ${eye(u, 56, 40, 3.5, '#6bffa8')}${eye(u, 66, 40, 3, '#6bffa8')}
      ${[0, 1, 2, 3].map(i => `<rect class="m-blinky" x="${48 + i * 7}" y="62" width="5" height="4" fill="${i % 2 ? '#ffb020' : '#6bffa8'}" style="--i:${i}"/>`).join('')}
      ${[0, 1, 2, 3, 4].map(i => `<rect class="m-blinky" x="${44 + i * 7}" y="86" width="5" height="4" fill="${i === 3 ? '#ff4d4d' : '#6bffa8'}" style="--i:${i + 2}"/>`).join('')}
      <g class="m-arm" ${O(42, 60)}>${limb('M44 60 L24 52', 6, '#5d6773')}<path d="M24 46 A8 8 0 0 0 24 58" fill="#a9b2d8" stroke="${K}" stroke-width="2"/></g>`,
  },
  'Static Kite': {
    idle: 'sway', eye: '#ffd400', floaty: true,
    draw: u => `<defs>${lg(u + 'b', '#ff9cc8', '#d77bff', '#5a2a90')}</defs>
      <g class="m-tail" ${O(66, 84)}>${limb('M66 84 Q80 92 74 102 Q68 110 84 112', 4, '#c8d0ff')}
        <path d="M74 96 l6 -3 l-2 6Z M78 108 l6 -2 l-3 5Z" fill="#ffd400" stroke="${K}" stroke-width="1.2"/></g>
      <path d="M66 10 L96 46 L66 84 L36 46Z" fill="url(#${u}b)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M66 10 V84 M36 46 H96" stroke="${K}" stroke-opacity=".5" stroke-width="2.5"/>
      <path class="m-arc" d="M22 30 l8 6 l-4 4 l8 6" stroke="#fff6a0" stroke-width="2" fill="none"/>
      <path class="m-arc" d="M108 34 l-6 8 l5 3 l-7 8" stroke="#fff6a0" stroke-width="2" fill="none" style="animation-delay:-.4s"/>
      <circle cx="58" cy="44" r="9" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 57, 44, 4.5, '#ffd400')}
      <path d="M48 26 L62 16" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`,
  },
  // ---------------- Orbital Elevator ----------------
  'Cable Crawler': {
    idle: 'none', eye: '#ff4d4d',
    draw: u => {
      const segs = [[104, 90, 8], [92, 86, 10], [79, 82, 11], [66, 80, 12], [53, 80, 13]];
      const body = segs.map(([x, y, r], i) => `<g class="m-seg" style="--i:${segs.length - i}">
        <path d="M${x - 4} ${y + r - 2} L${x - 6} ${y + r + 8} M${x + 4} ${y + r - 2} L${x + 6} ${y + r + 8}" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${u}b)" stroke="${K}" stroke-width="3"/>
        <path d="M${x - r * .7} ${y} H${x + r * .7}" stroke="${K}" stroke-opacity=".4" stroke-width="2"/></g>`).join('');
      return `<defs>${lg(u + 'b', '#d6dde4', '#7e8994', '#3a424c')}</defs>
      <path d="M0 102 H120" stroke="${K}" stroke-width="6"/><path d="M0 102 H120" stroke="#ffd35e" stroke-width="2" stroke-dasharray="6 4"/>
      ${body}
      <g class="m-seg" style="--i:0"><circle cx="36" cy="78" r="15" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
        <g class="m-jaw" ${O(24, 84)}><path d="M26 82 L12 88 L24 92Z" fill="#3a424c" stroke="${K}" stroke-width="2"/></g>
        <path d="M30 64 L26 54 M40 64 L44 54" stroke="${K}" stroke-width="2.5"/><circle class="m-glow" cx="26" cy="53" r="2.5" fill="#5ec8ff"/><circle class="m-glow" cx="44" cy="53" r="2.5" fill="#5ec8ff"/>
        ${eye(u, 30, 76, 4.5, '#ff4d4d')}</g>`;
    },
  },
  'Vacuum Moth': {
    idle: 'hover', eye: '#5ec8ff', floaty: true,
    draw: u => {
      const panel = (d) => `<path d="${d}" fill="#1d3a7a" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`;
      return `<defs>${lg(u + 'b', '#d6dde4', '#7e8994', '#3a424c')}</defs>
      <g class="m-arm" ${O(64, 50)}>${panel('M64 50 L100 14 L114 40 Z')}<path d="M80 34 L104 22 M86 42 L110 32" stroke="#5ec8ff" stroke-opacity=".5" stroke-width="1.5"/></g>
      <g class="m-arm" ${O(64, 58)} style="animation-delay:-.2s">${panel('M64 58 L104 76 L90 96 Z')}<path d="M80 70 L98 80" stroke="#5ec8ff" stroke-opacity=".5" stroke-width="1.5"/></g>
      <ellipse cx="58" cy="56" rx="24" ry="11" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M50 46 V66 M62 46 V66" stroke="${K}" stroke-opacity=".35" stroke-width="2"/>
      <circle cx="32" cy="54" r="11" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      ${eye(u, 28, 53, 4.5, '#5ec8ff')}
      <path d="M28 44 Q22 30 12 30 M36 44 Q38 30 46 26" stroke="${K}" stroke-width="2.5" fill="none"/>
      <path d="M44 62 L20 74" stroke="${K}" stroke-width="2" opacity=".5"/>`;
    },
  },
  'Docking Drone': {
    idle: 'hover', eye: '#ffb020', floaty: true,
    draw: u => `<defs>${rg(u + 'b', '#f4f7fa', '#a9b5c1', '#3a424c')}</defs>
      <g class="m-arm" ${O(40, 66)}>${limb('M44 64 L24 80', 6, '#5d6773')}<path d="M24 80 L14 74 M24 80 L16 90" stroke="${K}" stroke-width="4" stroke-linecap="round"/></g>
      <g class="m-arm" ${O(84, 66)} style="animation-delay:-.3s">${limb('M80 66 L96 84', 6, '#5d6773')}<path d="M96 84 L108 80 M96 84 L102 96" stroke="${K}" stroke-width="4" stroke-linecap="round"/></g>
      <circle cx="62" cy="54" r="28" fill="url(#${u}b)" stroke="${K}" stroke-width="4"/>
      <path d="M36 54 H88" stroke="${K}" stroke-opacity=".45" stroke-width="2.5"/>
      <circle cx="52" cy="50" r="12" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 52, 50, 6, '#ffb020')}
      <path d="M62 26 V14" stroke="${K}" stroke-width="3"/><circle class="m-glow" cx="62" cy="12" r="3.5" fill="#ff4d4d" stroke="${K}" stroke-width="1.5"/>
      <path class="m-puff" d="M70 86 l-4 10 l8 0Z" fill="#5ec8ff" opacity=".6" style="--i:0"/>
      <path d="M42 36 Q54 28 68 30" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  },

  // ---------------- Chapter 2 bosses ----------------
  'Jackknife': {
    boss: true, idle: 'rumble', eye: '#ffd35e',
    draw: u => `<defs>${lg(u + 'b', '#5ea8ff', '#2a5ea8', '#0e2448')}${lg(u + 't', '#d6dde4', '#8a96a4', '#3a424c')}</defs>
      <g transform="rotate(-14 110 96)"><rect x="96" y="54" width="72" height="50" rx="4" fill="url(#${u}t)" stroke="${K}" stroke-width="5"/>
        <path d="M104 64 H160 M104 76 H160 M104 88 H160" stroke="${K}" stroke-opacity=".25" stroke-width="2"/>
        <text x="132" y="84" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="12" fill="#e0322a" opacity=".85">FREIGHT</text></g>
      <rect x="84" y="26" width="7" height="40" fill="#3a424c" stroke="${K}" stroke-width="3"/>
      <circle class="m-puff" cx="87.5" cy="22" r="6" fill="#5d6773" style="--i:0"/><circle class="m-puff" cx="87.5" cy="22" r="6" fill="#5d6773" style="--i:1"/><circle class="m-puff" cx="87.5" cy="22" r="6" fill="#5d6773" style="--i:2"/>
      <path d="M18 120 L18 76 Q20 62 34 58 L60 52 L96 52 L96 120Z" fill="url(#${u}b)" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M36 62 L58 58 L60 80 L32 82Z" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 44, 70, 5, '#ffd35e')}
      <rect x="12" y="88" width="34" height="26" rx="3" fill="#cfd6de" stroke="${K}" stroke-width="4"/>
      <path d="M16 94 H42 M16 101 H42 M16 108 H42" stroke="${K}" stroke-width="2.5"/>
      <rect class="m-glow" x="10" y="80" width="10" height="7" rx="2" fill="#ffd35e" stroke="${K}" stroke-width="2"/>
      <path d="M40 58 Q62 52 90 56" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g class="m-spin"><circle cx="38" cy="122" r="13" fill="#22262c" stroke="${K}" stroke-width="4"/><circle cx="38" cy="122" r="5" fill="#a9b5c1"/><path d="M38 111 V133 M27 122 H49" stroke="#4a525c" stroke-width="2.5"/></g>
      <g class="m-spin"><circle cx="80" cy="122" r="13" fill="#22262c" stroke="${K}" stroke-width="4"/><circle cx="80" cy="122" r="5" fill="#a9b5c1"/><path d="M80 111 V133 M69 122 H91" stroke="#4a525c" stroke-width="2.5"/></g>
      <g class="m-spin"><circle cx="140" cy="124" r="12" fill="#22262c" stroke="${K}" stroke-width="4"/><circle cx="140" cy="124" r="4.5" fill="#a9b5c1"/></g>`,
  },
  'The Archivist': {
    boss: true, idle: 'shamble', eye: '#5ec8ff',
    draw: u => `<defs>${lg(u + 'b', '#c8dcea', '#7e98ac', '#2e4256')}</defs>
      <rect class="m-leg-a" ${O(62, 124)} x="54" y="120" width="18" height="16" rx="3" fill="#2e4256" stroke="${K}" stroke-width="3"/>
      <rect class="m-leg-b" ${O(102, 124)} x="94" y="120" width="18" height="16" rx="3" fill="#2e4256" stroke="${K}" stroke-width="3"/>
      <rect x="46" y="20" width="74" height="104" rx="5" fill="url(#${u}b)" stroke="${K}" stroke-width="5"/>
      ${[0, 1, 2].map(i => `<rect x="54" y="${58 + i * 22}" width="58" height="18" rx="2" fill="#a9bccb" stroke="${K}" stroke-width="3"/><rect x="74" y="${64 + i * 22}" width="18" height="5" rx="2" fill="#3a424c"/><rect class="m-blinky" x="102" y="${63 + i * 22}" width="5" height="5" fill="#5ec8ff" style="--i:${i}"/>`).join('')}
      <rect x="54" y="28" width="58" height="24" rx="3" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      ${eye(u, 70, 40, 7, '#5ec8ff')}
      <rect class="m-scan" x="56" y="38" width="54" height="2" fill="#5ec8ff" opacity=".5"/>
      <path d="M46 22 l6 14 l4 -14 l6 10 l4 -10 l8 16 l6 -16 l6 12 l4 -12 l8 10 l6 -10 l6 14" fill="#e8f8ff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
      <g class="m-arm" ${O(50, 64)}>${limb('M50 64 L26 80', 10, '#7e98ac')}
        <rect x="6" y="72" width="26" height="18" rx="3" fill="#3a424c" stroke="${K}" stroke-width="3"/><circle cx="14" cy="81" r="4" fill="#2e1d14"/><circle cx="24" cy="81" r="4" fill="#2e1d14"/></g>
      <path d="M52 26 Q80 18 112 26" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none"/>`,
  },
  'Mother Thorn': {
    boss: true, idle: 'sway', eye: '#ff4d4d',
    draw: u => {
      let petals = '';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + i * 2 * Math.PI / 7, x = 70 + Math.cos(a) * 26, y = 50 + Math.sin(a) * 26;
        petals += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="16" ry="11" transform="rotate(${(a * 180 / Math.PI).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#${u}p)" stroke="${K}" stroke-width="3.5"/>`;
      }
      const thorn = (x, y, d) => `<path d="M${x} ${y} l${d * 8} -4 l${-d * 2} 8Z" fill="#c8e07a" stroke="${K}" stroke-width="1.5"/>`;
      return `<defs>${lg(u + 'p', '#ff7aa0', '#c0264a', '#5e0d22')}${lg(u + 's', '#7fbf3a', '#3e6a1c')}</defs>
      <g class="m-tail" ${O(110, 120)}>${limb('M100 130 C130 120 150 96 140 70', 9, '#3e6a1c')}${thorn(146, 96, 1)}${thorn(136, 116, 1)}</g>
      ${limb('M74 136 C70 110 84 92 72 72', 16, '#4f8a2e')}
      ${thorn(80, 116, 1)}${thorn(68, 100, -1)}${thorn(80, 90, 1)}
      <path d="M40 136 Q50 116 74 120 Q98 116 108 136Z" fill="#3e6a1c" stroke="${K}" stroke-width="4"/>
      <ellipse cx="94" cy="98" rx="14" ry="6" fill="#5fe07a" stroke="${K}" stroke-width="2" transform="rotate(-24 94 98)"/>
      <g class="m-arm" ${O(66, 96)}>${limb('M66 96 C46 96 30 110 16 104', 8, '#4f8a2e')}${thorn(34, 104, -1)}<circle cx="14" cy="104" r="5" fill="#ff7aa0" stroke="${K}" stroke-width="2"/></g>
      <g class="m-head" ${O(70, 72)}>${petals}
        <circle cx="70" cy="50" r="17" fill="#2a0a12" stroke="${K}" stroke-width="4"/>
        <g class="m-jaw" ${O(70, 58)}>${teeth(56, 56, 5, 5.6, 5)}</g>
        ${eye(u, 64, 46, 4.5, '#ff4d4d')}${eye(u, 77, 46, 4.5, '#ff4d4d')}</g>
      <circle class="m-puff" cx="40" cy="30" r="3" fill="#d8ff5e" opacity=".7" style="--i:0"/><circle class="m-puff" cx="104" cy="22" r="3" fill="#d8ff5e" opacity=".7" style="--i:1"/>`;
    },
  },
  'The Broadcaster': {
    boss: true, idle: 'throb', eye: '#c8d0ff',
    draw: u => `<defs>${rg(u + 'd', '#eef2ff', '#a9b2d8', '#4a5080')}${lg(u + 'm', '#7d8896', '#3a424c')}</defs>
      <path d="M80 92 L52 136 M80 92 L108 136 M80 92 V136" stroke="${K}" stroke-width="9" stroke-linecap="round"/>
      <path d="M80 92 L52 136 M80 92 L108 136 M80 92 V136" stroke="#7d8896" stroke-width="4" stroke-linecap="round"/>
      <rect x="66" y="82" width="28" height="16" rx="3" fill="url(#${u}m)" stroke="${K}" stroke-width="4"/>
      <g transform="rotate(-18 80 60)">
        <path d="M24 50 Q80 120 136 50 Q80 78 24 50Z" fill="#4a5080" stroke="${K}" stroke-width="4"/>
        <ellipse cx="80" cy="50" rx="56" ry="26" fill="url(#${u}d)" stroke="${K}" stroke-width="5"/>
        <ellipse cx="80" cy="50" rx="38" ry="17" fill="none" stroke="${K}" stroke-opacity=".3" stroke-width="2.5"/>
        <path d="M80 50 L80 18 M58 40 L80 18 L102 40" stroke="${K}" stroke-width="4" fill="none"/>
        <circle cx="80" cy="16" r="9" fill="#0a1013" stroke="${K}" stroke-width="3"/>
      </g>
      ${eye(u, 70, 21, 5.5, '#c8d0ff')}
      <path class="m-wave" d="M44 12 Q36 22 44 32 M34 6 Q22 22 34 38" stroke="#c8d0ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
      <path class="m-arc" d="M122 14 l-8 8 l6 2 l-8 10" stroke="#fff6a0" stroke-width="2.5" fill="none"/>
      <path class="m-arc" d="M20 70 l8 6 l-5 3 l7 7" stroke="#fff6a0" stroke-width="2.5" fill="none" style="animation-delay:-.4s"/>
      ${[0, 1, 2].map(i => `<rect class="m-blinky" x="${70 + i * 7}" y="88" width="5" height="4" fill="${i === 1 ? '#ff4d4d' : '#6bffa8'}" style="--i:${i}"/>`).join('')}`,
  },
  'Skyhook Sentinel': {
    boss: true, idle: 'hover', eye: '#ffffff', floaty: true,
    draw: u => {
      const panel = (x, k) => `<rect x="${x}" y="52" width="38" height="30" rx="2" fill="#1d3a7a" stroke="${K}" stroke-width="3.5"/>`
        + `<path d="M${x + 13} 52 V82 M${x + 25} 52 V82 M${x} 67 H${x + 38}" stroke="#5ec8ff" stroke-opacity=".5" stroke-width="1.5"/>`
        + `<path d="M${k ? x : x + 38} 67 H${k ? x - 10 : x + 48}" stroke="${K}" stroke-width="4"/>`;
      return `<defs>${rg(u + 'b', '#ffffff', '#c9d3dd', '#4a525c')}</defs>
      <g class="m-arm" ${O(46, 67)}>${panel(0, 0)}</g>
      <g class="m-arm" ${O(114, 67)} style="animation-delay:-.4s">${panel(122, 1)}</g>
      <g class="m-orbit" ${O(80, 67)}><ellipse cx="80" cy="67" rx="44" ry="12" fill="none" stroke="#ffd35e" stroke-opacity=".7" stroke-width="2.5" stroke-dasharray="10 6"/></g>
      <circle cx="80" cy="67" r="32" fill="url(#${u}b)" stroke="${K}" stroke-width="5"/>
      <path d="M50 58 H110 M50 76 H110" stroke="${K}" stroke-opacity=".3" stroke-width="2.5"/>
      <circle cx="80" cy="67" r="16" fill="#0a1013" stroke="${K}" stroke-width="4"/>
      ${eye(u, 76, 66, 8, '#ff4d4d')}
      <path d="M80 35 V14" stroke="${K}" stroke-width="4"/><circle class="m-glow" cx="80" cy="12" r="5" fill="#ffd35e" stroke="${K}" stroke-width="2"/>
      <path d="M80 99 V116 M70 116 H90" stroke="${K}" stroke-width="4"/>
      <path class="m-puff" d="M72 120 l8 14 l8 -14Z" fill="#5ec8ff" opacity=".6" style="--i:0"/>
      <path d="M58 46 Q70 38 86 38" stroke="#fff" stroke-opacity=".7" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    },
  },
};

let n = 0;
// Returns { svg, idle, floaty } for an enemy, or null if it has no custom art (caller falls back to its emoji).
// Elites borrow a zone enemy's art (`e.art`).
export function mobArt(e) {
  const m = MOBS[e.art || e.name];
  if (!m) return null;
  const u = 'mob' + (n++) + '_';
  const [w, h] = m.boss ? [160, 140] : [120, 110];
  const svg = `<svg class="mob-svg i-${m.idle}" viewBox="0 0 ${w} ${h}" width="100%" height="100%" overflow="visible" aria-hidden="true">
    <defs>${glowDef(u + 'g', m.eye)}</defs>${m.draw(u)}</svg>`;
  return { svg, floaty: !!m.floaty };
}
export const MOB_NAMES = Object.keys(MOBS);
