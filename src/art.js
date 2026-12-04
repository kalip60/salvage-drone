// Procedural art: the drone SVG and the parallax zone backgrounds. Pure string builders.

import { DMG, RARITIES, ZONES, SLOTS, SIGNATURES } from './data.js';
import { state } from './state.js';
import { mulberry32 } from './util.js';

// The drone is built from its equipped parts: every slot swaps in its own piece of hardware, picked
// by the part's noun (Lens, Lidar, …), arm damage type or boss signature, and tinted by rarity.
// viewBox 142×132. Body 22..102 × 18..90, visor 34..94 × 34..66, arm wrist ~(112,66), emitter ~(137,65.5).
const DK = '#14181d', M1 = '#a9b5c1', M2 = '#7d8896', M3 = '#5d6773', M4 = '#3a424c';
// Outline-then-fill stroke, the drone's chunky look.
const limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${DK}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

// ---- Chassis: the hull's shape and trim. `b` = body fill, `a` = rarity trim, `r` = rarity index.
const strip = a => `<rect x="40" y="72" width="44" height="12" rx="4" fill="${a}" stroke="${DK}" stroke-width="3"/>
    <path d="M47 72 l6 12 M57 72 l6 12 M67 72 l6 12 M77 72 l5 10" stroke="${DK}" stroke-opacity=".45" stroke-width="3"/>`;
const shine = `<path d="M32 38 Q62 25 92 38" stroke="#fff" stroke-opacity=".4" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const bolts = `<circle cx="31" cy="31" r="2.5" fill="${DK}" opacity=".55"/><circle cx="93" cy="31" r="2.5" fill="${DK}" opacity=".55"/>`;
const CHASSIS = {
  none: {
    body: b => `<rect x="22" y="18" width="80" height="72" rx="26" fill="${b}" stroke="${DK}" stroke-width="4"/>${shine}`,
    front: () => `<rect x="40" y="73" width="44" height="10" rx="4" fill="${M4}" stroke="${DK}" stroke-width="3"/>${bolts}`,
  },
  Plating: {
    body: (b, a) => `
    <path d="M24 40 H15 Q11 40 11 44 V70 Q11 76 17 77 L26 78 Z" fill="${a}" stroke="${DK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M100 40 H109 Q113 40 113 44 V57 L100 59 Z" fill="${a}" stroke="${DK}" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="22" y="18" width="80" height="72" rx="22" fill="${b}" stroke="${DK}" stroke-width="4"/>${shine}`,
    front: a => `${strip(a)}
    <rect x="30" y="22" width="64" height="8" rx="4" fill="${M3}" stroke="${DK}" stroke-width="3"/>
    <circle cx="38" cy="26" r="1.8" fill="${DK}"/><circle cx="62" cy="26" r="1.8" fill="${DK}"/><circle cx="86" cy="26" r="1.8" fill="${DK}"/>
    <circle cx="15.5" cy="47" r="1.8" fill="${DK}"/><circle cx="15.5" cy="70" r="1.8" fill="${DK}"/>`,
  },
  Frame: {
    body: b => `<rect x="22" y="18" width="80" height="72" rx="13" fill="${b}" stroke="${DK}" stroke-width="4"/>
    <path d="M27 36 V68 M97 36 V68" stroke="${DK}" stroke-opacity=".35" stroke-width="3"/>${shine}`,
    front: a => `${strip(a)}
    ${limb('M19 34 V21 H33 M91 21 H105 V34 M19 74 V87 H33 M91 87 H105 V74', 3.5, a)}
    <circle cx="27" cy="27" r="2.5" fill="${DK}"/><circle cx="97" cy="27" r="2.5" fill="${DK}"/>`,
  },
  Shell: {
    body: b => `<rect x="20" y="16" width="84" height="76" rx="38" fill="${b}" stroke="${DK}" stroke-width="4"/>
    <path d="M30 42 Q38 24 62 21" stroke="#fff" stroke-opacity=".6" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    front: a => `${limb('M24 70 Q62 90 100 70', 5, a)}<circle cx="62" cy="80" r="4" fill="${M1}" stroke="${DK}" stroke-width="2.5"/>`,
  },
  Hull: {
    body: (b, a) => `<path d="M30 86 L38 98 H86 L94 86 Z" fill="${a}" stroke="${DK}" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="21" y="18" width="82" height="70" rx="8" fill="${b}" stroke="${DK}" stroke-width="4"/>
    <path d="M25 24 H99" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/>`,
    front: a => `${strip(a)}
    <path d="M25.5 40 H31 M25.5 46 H31 M25.5 52 H31 M93 40 H98.5 M93 46 H98.5 M93 52 H98.5" stroke="${DK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M44 92 H80" stroke="${DK}" stroke-opacity=".45" stroke-width="2.5"/>`,
  },
  // Lawnmower Warlord: a gold hull riding on the mower deck.
  mowerDeck: {
    body: (b, a) => `<ellipse cx="62" cy="84" rx="52" ry="9" fill="#e0a21f" stroke="${DK}" stroke-width="3.5"/>
    <path d="M18 90 l3 6 l3 -5 M34 92 l3 6 l3 -5 M50 93 l3 6 l3 -5 M66 93 l3 6 l3 -5 M82 92 l3 6 l3 -5 M98 90 l3 6 l3 -5" fill="${a}" stroke="${DK}" stroke-width="1.5" stroke-linejoin="round"/>
    <rect x="22" y="14" width="80" height="72" rx="26" fill="${b}" stroke="${DK}" stroke-width="4"/>${shine}`,
    front: a => `<rect x="40" y="70" width="44" height="10" rx="4" fill="#3a2a08" stroke="${DK}" stroke-width="3"/>
    ${limb('M45 75 L79 75', 2.5, '#d9dee5')}<circle cx="62" cy="75" r="3" fill="${a}" stroke="${DK}" stroke-width="2"/>${bolts}`,
  },
  // Root Process: a hexagonal shell with a root prompt.
  rootShell: {
    body: b => `<path d="M62 12 L106 30 V78 L62 96 L18 78 V30 Z" fill="${b}" stroke="${DK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M26 33 L60 19" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`,
    front: a => `<rect x="44" y="72" width="36" height="14" rx="3" fill="#0a1013" stroke="${DK}" stroke-width="3"/>
    <path d="M49 75.5 L53 79 L49 82.5 M56 82.5 H63" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
};

// ---- Sensor: what sits on top of the head (wobbles as .d-ant) and the eye inside the visor.
const eyeDot = (uid, cx = 72, r = 15) => `<circle class="d-eye" cx="${cx}" cy="50" r="${r}" fill="url(#${uid}e)"/><circle cx="${cx}" cy="50" r="5" fill="#fff"/>`;
const SENSOR = {
  none: {
    top: () => `${limb('M62 22 V15', 2, M2)}<circle cx="62" cy="14" r="3.5" fill="${M4}" stroke="${DK}" stroke-width="2"/>`,
    eye: uid => `<circle class="d-eye" cx="72" cy="50" r="11" fill="url(#${uid}e)" opacity=".6"/><circle cx="72" cy="50" r="3.5" fill="#fff" opacity=".8"/>`,
  },
  Antenna: {
    top: a => `${limb('M62 22 V2', 2, M2)}<rect x="57" y="13" width="10" height="4" rx="2" fill="${a}" stroke="${DK}" stroke-width="1.8"/>
    <circle class="d-blink" cx="62" cy="1" r="5" fill="#ff4d4d" stroke="${DK}" stroke-width="2"/>`,
    eye: uid => eyeDot(uid),
  },
  Lens: {
    top: a => `${limb('M62 22 V13', 3, M2)}<path d="M53 13 A9 9 0 0 1 71 13 Z" fill="${a}" fill-opacity=".85" stroke="${DK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M57 10 A5 5 0 0 1 61 7.5" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    eye: (uid, a) => `${eyeDot(uid, 70, 17)}<circle cx="70" cy="50" r="13" fill="none" stroke="${DK}" stroke-width="6"/>
    <circle cx="70" cy="50" r="13" fill="none" stroke="${a}" stroke-width="2.8"/><circle cx="66" cy="45" r="2.4" fill="#fff" opacity=".75"/>`,
  },
  Lidar: {
    top: a => `<rect x="52" y="17" width="20" height="6" rx="2" fill="${M4}" stroke="${DK}" stroke-width="2.5"/>
    <path d="M50 18 A12 11 0 0 1 74 18 Z" fill="#0a1013" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <rect class="d-scan" x="52" y="12" width="5" height="5" rx="1.5" fill="${a}"/>
    <path d="M55 12 A8 7 0 0 1 61 9" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    eye: uid => `<rect class="d-eye" x="50" y="43" width="40" height="14" rx="7" fill="url(#${uid}e)"/><rect x="62" y="47.5" width="16" height="5" rx="2.5" fill="#fff"/>`,
  },
  Scanner: {
    top: a => `${limb('M56 22 L46 6 M68 22 L78 6', 2, M2)}<circle cx="46" cy="6" r="3.5" fill="${a}" stroke="${DK}" stroke-width="2"/><circle cx="78" cy="6" r="3.5" fill="${a}" stroke="${DK}" stroke-width="2"/>`,
    eye: (uid, a, e) => `<circle class="d-eye" cx="72" cy="50" r="15" fill="url(#${uid}e)" opacity=".7"/>
    <circle cx="72" cy="50" r="9" fill="none" stroke="${e}" stroke-width="2.5"/>
    <path d="M72 37 V44 M72 56 V63 M59 50 H66 M78 50 H85" stroke="${e}" stroke-width="2.5" stroke-linecap="round"/><circle cx="72" cy="50" r="2.5" fill="#fff"/>`,
  },
  // Tunnel Leviathan: an anglerfish lure dangling over a slit-pupil eye.
  abyssalLens: {
    top: (a, e) => `${limb('M62 20 C60 2 86 -6 100 8', 2.5, '#e0a21f')}${limb('M100 8 V14', 1.5, '#8a5a10')}
    <circle class="d-blink-soft" cx="100" cy="18" r="9" fill="${e}" opacity=".3"/><circle cx="100" cy="18" r="5" fill="${e}" stroke="${DK}" stroke-width="2"/>`,
    eye: (uid, a, e) => `<circle cx="72" cy="50" r="14" fill="#e0a21f" stroke="${DK}" stroke-width="2.5"/><circle class="d-eye" cx="72" cy="50" r="10.5" fill="${e}"/>
    <ellipse cx="72" cy="50" rx="2.8" ry="8" fill="#04121c"/><circle cx="68" cy="46" r="2.2" fill="#fff" opacity=".85"/>`,
  },
  // The Meltdown: a gold scope on the head, marked with lambda.
  halfLifeLens: {
    top: (a, e) => `${limb('M62 22 V15', 3, M2)}<rect x="48" y="4" width="34" height="12" rx="5" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    <path d="M52 7 H74" stroke="#ffe08a" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="82" cy="10" r="7" fill="#06160a" stroke="${DK}" stroke-width="2.5"/><circle class="d-eye" cx="82" cy="10" r="4" fill="${e}"/>`,
    eye: (uid, a, e) => `${eyeDot(uid)}<path d="M68 43 L77 57 M72.5 50 L67 57" fill="none" stroke="${DK}" stroke-width="2.6" stroke-linecap="round"/>`,
  },
};

// ---- Arm: the tool on the right, by damage type (or signature). `c` = damage colour.
const shoulder = limb('M96 62 L112 66', 6, '#8592a0');
const wrist = `<rect x="107" y="57" width="20" height="17" rx="4" fill="${M4}" stroke="${DK}" stroke-width="3"/>`;
const emit = (c, x = 137, r = 6) => `<circle class="d-emit" cx="${x}" cy="65.5" r="${r}" fill="${c}" opacity=".55"/>`;
const ARM = {
  none: () => `<circle cx="99" cy="62" r="6" fill="${M4}" stroke="${DK}" stroke-width="3"/><circle cx="99" cy="62" r="2" fill="${DK}"/>`,
  kinetic: c => `${shoulder}${wrist}<rect x="125" y="59.5" width="11" height="12" rx="2" fill="${c}" stroke="${DK}" stroke-width="2.5"/>
    <path d="M136 63.5 H142 L145 65.5 L142 67.5 H136 Z" fill="${M1}" stroke="${DK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M111 61 V70 M116 61 V70" stroke="${DK}" stroke-opacity=".5" stroke-width="2"/>${emit(c, 146, 5)}`,
  thermal: c => `${shoulder}<rect x="100" y="70" width="20" height="11" rx="5.5" fill="${c}" stroke="${DK}" stroke-width="3"/>
    <path d="M104 72.5 H116" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
    <path d="M108 58 L126 60.5 L133 62 V69 L126 70.5 L108 73 Z" fill="${M1}" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="131" y="60" width="5" height="11" rx="1.5" fill="${c}" stroke="${DK}" stroke-width="2"/>
    <path d="M136 65.5 C142 61 141 57 146 55 C145 59 149 62 145 67 C143 70 139 69 136 65.5 Z" class="d-emit" fill="${c}" opacity=".7"/>`,
  electric: c => `${shoulder}${wrist}
    ${limb('M126 61 L138 55 M126 70 L138 76', 2.5, M1)}
    <circle cx="138" cy="55" r="3.2" fill="${c}" stroke="${DK}" stroke-width="2"/><circle cx="138" cy="76" r="3.2" fill="${c}" stroke="${DK}" stroke-width="2"/>
    <path d="M137 59 L134 63 L139 66 L135 72" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M111 59 V72 M115 59 V72 M119 59 V72" stroke="${c}" stroke-opacity=".7" stroke-width="2"/>${emit(c, 137, 5)}`,
  corrosive: c => `${shoulder}${wrist}
    <rect x="108" y="42" width="13" height="16" rx="3" fill="#0a1013" fill-opacity=".6" stroke="${DK}" stroke-width="2.5"/>
    <rect x="110" y="49" width="9" height="7.5" rx="1.5" fill="${c}"/><rect x="110.5" y="38.5" width="8" height="4" rx="1" fill="${M2}" stroke="${DK}" stroke-width="2"/>
    ${limb('M127 65.5 H136', 3, M2)}<circle cx="137" cy="72" r="2.2" fill="${c}" stroke="${DK}" stroke-width="1.2"/>${emit(c, 138, 5)}`,
  signal: c => `${shoulder}<rect x="107" y="59" width="13" height="13" rx="3" fill="${M4}" stroke="${DK}" stroke-width="3"/>
    <ellipse cx="124" cy="65.5" rx="6" ry="17" fill="${M1}" stroke="${DK}" stroke-width="3"/>
    <ellipse cx="125.5" cy="65.5" rx="3" ry="12" fill="${M3}"/>
    ${limb('M125 65.5 H134', 1.6, M2)}<circle cx="135" cy="65.5" r="3" fill="${c}" stroke="${DK}" stroke-width="1.8"/>
    <path d="M140 58 A10 10 0 0 1 140 73" class="d-emit" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`,
  // Lawnmower Warlord: a mower blade forged into a sword.
  warlordBlade: c => `${shoulder}
    <path d="M118 60 L152 59 L162 65.5 L152 72 L118 71 Z" fill="#ffe08a" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M123 63 L130 66 L137 63 L144 66 L151 63" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="112" y="54" width="7" height="23" rx="2.5" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    <circle cx="109" cy="65.5" r="4" fill="${c}" stroke="${DK}" stroke-width="2"/>${emit(c, 158, 4)}`,
  // Santa-Tron 9000: a sleigh cannon, gold with red bands.
  sleighCannon: c => `${shoulder}
    <rect x="104" y="55" width="36" height="21" rx="7" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    <path d="M114 56 V75 M128 56 V75" stroke="#d23a3a" stroke-width="4"/>
    <path d="M108 59 H136" stroke="#ffe08a" stroke-width="2" stroke-linecap="round"/>
    <rect x="137" y="53" width="7" height="25" rx="3" fill="#ffe08a" stroke="${DK}" stroke-width="3"/>${emit(c, 147, 6)}`,
  // Root Process: a crystal spike etched with circuitry.
  kernelSpike: c => `${shoulder}${wrist}
    <path d="M124 57 L134 55 L158 65.5 L134 76 L124 74 Z" fill="#e0a21f" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M124 57 L134 55 L158 65.5 L126 66 Z" fill="#ffe08a"/>
    <path d="M128 70 L134 66 H142 M138 66 L142 61" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="142" cy="61" r="1.5" fill="${c}"/>${emit(c, 156, 4)}`,
  // The Archivist: a gold lance with a frozen ice tip.
  cryoLance: c => `${shoulder}${wrist}
    <path d="M122 60 H146 V71 H122 Z" fill="#e0a21f" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M125 62.5 H143" stroke="#ffe08a" stroke-width="2" stroke-linecap="round"/>
    <rect x="128" y="55" width="5" height="21" rx="2" fill="#bfe8ff" stroke="${DK}" stroke-width="2.5"/>
    <rect x="137" y="55" width="5" height="21" rx="2" fill="#bfe8ff" stroke="${DK}" stroke-width="2.5"/>
    <path d="M144 54 L170 65.5 L144 77 L148 65.5 Z" fill="#e8f8ff" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M148 65.5 L144 54 L170 65.5 Z" fill="#bfe8ff"/>
    <path d="M151 62 L163 65" stroke="${c}" stroke-width="2" stroke-linecap="round"/>
    <path d="M152 52 l-1.5 -5 M156 79 l1.5 5 M160 55 l2 -4" stroke="#bfe8ff" stroke-width="2" stroke-linecap="round"/>${emit('#bfe8ff', 168, 4)}`,
  // Mother Thorn: a thorny vine whip curling out of a gold grip.
  thornWhip: c => `${shoulder}${wrist}
    <rect x="123" y="58.5" width="10" height="14" rx="2.5" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    <path d="M125 61 H131" stroke="#ffe08a" stroke-width="1.6" stroke-linecap="round"/>
    ${limb('M133 65.5 C141 65 141 53 149 53 C157 53 156 67 165 63', 4, '#3f8a46')}
    <path d="M139 60 l-4 -3 l5 -1 M147 54 l0 -6 l4 4 M154 59 l5 -1 l-3 5 M160 65 l2 5 l2 -5" fill="#e0a21f" stroke="${DK}" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="165.5" cy="63" r="3.4" fill="${c}" stroke="${DK}" stroke-width="2"/>`,
  // The Broadcaster: a gold lightning rod crackling at the tip.
  lightningRod: c => `${shoulder}${wrist}
    ${limb('M125 65.5 H152', 4, '#e0a21f')}
    <path d="M127 64 H150" stroke="#ffe08a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M133 60 V71 M141 60 V71" stroke="${DK}" stroke-width="3"/><path d="M133 61 V70 M141 61 V70" stroke="#ffe08a" stroke-width="1.2"/>
    <circle cx="156" cy="65.5" r="5.5" fill="#ffe08a" stroke="${DK}" stroke-width="3"/>
    <circle cx="154.5" cy="64" r="1.6" fill="#fff"/>
    <path d="M160 53 l-4 6 h4.5 l-4 6 M162 72 l4 3.5 l-4 1.5 l4 4 M165 61 l5 -2 l-1 4 l5 -2" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>${emit(c, 157, 6)}`,
};

// ---- Utility: hardware on the left (drawn behind the hull). `a` = rarity colour.
const stub = limb('M32 62 L18 72', 5, M3);
const UTILITY = {
  none: () => `${stub}<circle cx="18" cy="72" r="3.5" fill="${M4}" stroke="${DK}" stroke-width="2"/>`,
  Magnet: a => `${stub}${limb('M8 74 V84 A8 8 0 0 0 24 84 V74', 5, a)}
    <path d="M5.5 72 H10.5 M21.5 72 H26.5" stroke="${DK}" stroke-width="7" stroke-linecap="butt"/><path d="M6 72 H10 M22 72 H26" stroke="${M1}" stroke-width="4"/>
    <path d="M2 66 Q0 62 3 59 M30 66 Q32 62 29 59" fill="none" stroke="${a}" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>`,
  Toolkit: a => `${limb('M22 50 L10 41', 2, M2)}<circle cx="9" cy="40" r="3" fill="none" stroke="${DK}" stroke-width="2.5"/>
    <path d="M7 47 V43 H19 V47" fill="none" stroke="${DK}" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="2" y="47" width="24" height="20" rx="3" fill="${a}" stroke="${DK}" stroke-width="3"/>
    <path d="M2 54 H26" stroke="${DK}" stroke-width="2.5"/><rect x="11" y="52" width="6" height="5" rx="1" fill="#d9dee5" stroke="${DK}" stroke-width="1.6"/>
    <path d="M5 50 H23" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" stroke-linecap="round"/>`,
  'Cargo Pod': a => `${limb('M30 70 L22 76', 3, M3)}
    <rect x="0" y="72" width="30" height="16" rx="8" fill="${a}" stroke="${DK}" stroke-width="3"/>
    <path d="M9 72 V88 M19 72 V88" stroke="${DK}" stroke-opacity=".5" stroke-width="2.5"/>
    <path d="M4 76 H26" stroke="#fff" stroke-opacity=".4" stroke-width="1.8" stroke-linecap="round"/>`,
  Gyro: a => `${stub}<g class="d-gyro"><ellipse cx="14" cy="72" rx="12" ry="4.5" fill="none" stroke="${DK}" stroke-width="4.5"/>
    <ellipse cx="14" cy="72" rx="12" ry="4.5" fill="none" stroke="${a}" stroke-width="2"/></g>
    <circle cx="14" cy="72" r="6" fill="${M1}" stroke="${DK}" stroke-width="2.5"/><circle cx="14" cy="72" r="2" fill="${a}"/>`,
  // Santa-Tron 9000: the list, unrolled from the off hand.
  naughtyList: a => `${stub}<rect x="4" y="73" width="20" height="26" fill="#f3e6c4" stroke="${DK}" stroke-width="2.5"/>
    <path d="M8 79 H19 M8 83 H17 M8 87 H19 M8 91 H14" stroke="#6b5a3a" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="1" y="69" width="26" height="5" rx="2.5" fill="#e0a21f" stroke="${DK}" stroke-width="2"/>
    <rect x="1" y="97" width="26" height="5" rx="2.5" fill="#e0a21f" stroke="${DK}" stroke-width="2"/>
    ${limb('M15 84 L21 90 M21 84 L15 90', 1.6, a)}`,
};

// ---- Core: the thruster under the hull and its flame. `a` = rarity colour, `uid` for the flame gradient.
const flame = (uid, cx = 62, rx = 15, ry = 24) => `<ellipse cx="${cx}" cy="${82 + ry}" rx="${rx}" ry="${ry}" fill="url(#${uid}f)"/>`;
const CORE = {
  none: {
    flame: uid => flame(uid, 62, 9, 15),
    body: () => `<rect x="54" y="86" width="16" height="8" rx="3" fill="${M4}" stroke="${DK}" stroke-width="3"/>`,
  },
  Battery: {
    flame: uid => flame(uid),
    body: a => `<rect x="50" y="86" width="24" height="12" rx="3" fill="#2a3038" stroke="${DK}" stroke-width="3"/>
    <rect x="50" y="89" width="24" height="4" fill="${a}"/><path d="M56 91 H60 M58 89 V93" stroke="${DK}" stroke-width="1.5"/>`,
  },
  Capacitor: {
    flame: uid => flame(uid, 50, 8, 20) + flame(uid, 74, 8, 20),
    body: a => `<rect x="43" y="85" width="14" height="13" rx="3" fill="#2a3038" stroke="${DK}" stroke-width="3"/>
    <rect x="67" y="85" width="14" height="13" rx="3" fill="#2a3038" stroke="${DK}" stroke-width="3"/>
    <path d="M45 89 H55 M45 93 H55 M69 89 H79 M69 93 H79" stroke="${a}" stroke-width="2"/>`,
  },
  'Fusion Cell': {
    flame: uid => flame(uid, 62, 19, 30),
    body: a => `<path d="M50 85 H74 L82 100 H42 Z" fill="#2a3038" stroke="${DK}" stroke-width="3" stroke-linejoin="round"/>
    <ellipse class="d-glow" cx="62" cy="99" rx="18" ry="3.5" fill="none" stroke="${a}" stroke-width="3"/>
    <circle cx="62" cy="91" r="3" fill="${a}"/>`,
  },
  Dynamo: {
    flame: uid => flame(uid, 62, 14, 22),
    body: a => `<path d="M48 88 L40 96 M76 88 L84 96" stroke="${DK}" stroke-width="5" stroke-linecap="round"/>
    <rect x="46" y="84" width="32" height="15" rx="7.5" fill="#2a3038" stroke="${DK}" stroke-width="3"/>
    <path class="d-fan" d="M53 87 V96 M58 87 V96 M62 87 V96 M66 87 V96 M71 87 V96" stroke="${a}" stroke-width="2"/>`,
  },
  // Tunnel Leviathan: a canister with the eel coiled round it.
  leviathanCoil: {
    flame: uid => flame(uid, 62, 15, 26),
    body: a => `<rect x="49" y="84" width="26" height="15" rx="4" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    ${limb('M45 88 C53 84 70 92 79 88 M45 95 C53 91 70 99 79 95', 2, a)}
    <path d="M78 87 L85 84 L83 90 Z" fill="${a}" stroke="${DK}" stroke-width="1.5" stroke-linejoin="round"/>`,
  },
  // The Meltdown: a canister with a radiation mark, running hot.
  meltdownCore: {
    flame: uid => `<ellipse cx="62" cy="112" rx="26" ry="30" fill="url(#${uid}f)" opacity=".45"/>${flame(uid, 62, 17, 28)}`,
    body: a => `<rect x="48" y="84" width="28" height="15" rx="4" fill="#e0a21f" stroke="${DK}" stroke-width="3"/>
    <circle class="d-glow" cx="62" cy="91.5" r="5.5" fill="${a}"/><circle cx="62" cy="91.5" r="1.6" fill="${DK}"/>
    <path d="M62 91.5 L59 86.5 M62 91.5 L68 91.5 M62 91.5 L59 96.5" stroke="${DK}" stroke-width="1.4"/>`,
  },
};

const pickPart = (table, k) => table[k] || table.none;

// ---- Grafts (plan 5.2): a grafted part grows a little of its plant. Sprigs are drawn around (0,0),
// growing up; GRAFT_AT places one per slot as [x, y, rotation, scale].
const gLeaf = (x, y, len, w, ang, fill) =>
  `<path transform="translate(${x} ${y}) rotate(${ang})" d="M0 0 Q${w} ${-len * .45} 0 ${-len} Q${-w} ${-len * .45} 0 0 Z" fill="${fill}" stroke="${DK}" stroke-width="1.4" stroke-linejoin="round"/>`;
const gStem = (d, c) => `<path d="${d}" fill="none" stroke="${DK}" stroke-width="3.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
const SPRIG = {
  moss: () => [[-6, -1, 4.5], [0, -3, 5.5], [6, -1, 4.5], [2, 1, 3.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 1.4}" fill="${DK}"/>`).join('')
    + [[-6, -1, 4.5], [0, -3, 5.5], [6, -1, 4.5], [2, 1, 3.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8a9a40"/>`).join('')
    + `<circle cx="1" cy="-2" r="2" fill="#b4622a"/><circle cx="-5" cy="-3" r="1.4" fill="#d4dc7a"/>${gStem('M4 -6 q1 -4 0 -7', '#c98a3a')}<circle cx="4" cy="-14" r="1.8" fill="#ffb347" stroke="${DK}" stroke-width="1"/>`,
  lotus: () => `<ellipse cx="0" cy="0" rx="9" ry="2.6" fill="#3f8a52" stroke="${DK}" stroke-width="1.4"/>`
    + [-60, -30, 0, 30, 60].map(a => gLeaf(0, -1, 9, 3.5, a, '#ff86bd')).join('') + `<circle cx="0" cy="-4" r="2" fill="#ffd27a" stroke="${DK}" stroke-width="1"/>`,
  fern: () => [[-35, 13], [0, 16], [35, 13]].map(([a, l]) => `<g transform="rotate(${a})">${gStem(`M0 0 Q2 ${-l * .6} 4 ${-l}`, '#2f7a3a')}`
    + [.35, .6, .85].map(t => gLeaf(2 * t * 2, -l * t, 5 - t * 3, 1.8, -60, '#4fb35c') + gLeaf(2 * t * 2, -l * t, 5 - t * 3, 1.8, 60, '#4fb35c')).join('') + '</g>').join(''),
  ivy: () => gStem('M-8 2 C-4 -6 4 -2 2 -10 C0 -16 8 -16 6 -20', '#2f7a5e')
    + gLeaf(-4, -3, 7, 3.6, -60, '#2f9a78') + gLeaf(3, -9, 7, 3.6, 55, '#45c495') + gLeaf(4, -17, 6, 3, -30, '#2f9a78')
    + `<circle class="d-glow" cx="-1" cy="-12" r="1.5" fill="#5ee7ff"/>`,
  bloom: () => `<circle cx="0" cy="-12" r="9" fill="#d8ff5e" opacity=".3"/>${gStem('M0 0 Q-2 -6 0 -11', '#7fae4a')}`
    + [0, 72, 144, 216, 288].map(a => gLeaf(0, -12, 6, 2.6, a, '#d8ff5e')).join('') + `<circle class="d-glow" cx="0" cy="-12" r="2" fill="#fff6c8" stroke="${DK}" stroke-width="1"/>`,
  // Vault G (plan 5.4)
  ironbark: () => `${gStem('M0 1 V-7', '#6b4a2a')}` + [[-4, -10, 4.5], [4, -11, 4.5], [0, -15, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 1.4}" fill="${DK}"/>`).join('')
    + [[-4, -10, 4.5], [4, -11, 4.5], [0, -15, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2f5e32"/>`).join('') + `<circle class="d-glow" cx="1" cy="-13" r="1.4" fill="#ffd27a"/>`,
  sunvine: () => `${gStem('M0 1 Q-2 -6 0 -11', '#5f8a2e')}` + gLeaf(-1, -4, 6, 2.6, -60, '#6fae3e')
    + Array.from({ length: 8 }, (_, i) => gLeaf(0, -13, 6, 2.2, i * 45, '#ffcf3a')).join('') + `<circle cx="0" cy="-13" r="2.6" fill="#6b3a14" stroke="${DK}" stroke-width="1"/>`,
  rose: () => `${gStem('M0 1 Q-1 -6 0 -10', '#2f6a32')}` + gLeaf(-1, -4, 6, 3, -60, '#3f8a46') + gLeaf(1, -6, 6, 3, 60, '#3f8a46')
    + `<circle cx="0" cy="-13" r="4.6" fill="#d8283e" stroke="${DK}" stroke-width="1.4"/><path d="M-2.5 -13 Q0 -16.5 2.5 -13" fill="none" stroke="#8a0f22" stroke-width="1.2"/>`,
};
const GRAFT_AT = { chassis: [38, 19, -8, 1.3], sensor: [84, 18, 10, 1.15], utility: [15, 45, -10, 1.05], core: [74, 94, 180, 1], arm: [108, 58, 0, 1.05] };
// A hybrid (key 'a+b', plan 5.3) grows a little of both parents.
const sprig = (slot, sp) => {
  const parts = sp ? sp.split('+').filter(p => SPRIG[p]) : [];
  if (!parts.length) return '';
  const [x, y, r, k] = GRAFT_AT[slot];
  const inner = parts.length === 1 ? SPRIG[parts[0]]()
    : `<g transform="translate(-6 1) scale(.78)">${SPRIG[parts[0]]()}</g><g transform="translate(7 0) scale(.78)">${SPRIG[parts[1]]()}</g>`;
  return `<g class="d-graft" transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${inner}</g>`;
};

export function droneSVG(o, uid) {
  const accent = o.accent || '#ffb020', eye = o.eye || '#5ee7ff', arm = o.arm || DMG.kinetic.color, flm = o.flame || '#ffb347';
  const ch = pickPart(CHASSIS, o.chassis), se = pickPart(SENSOR, o.sensor), co = pickPart(CORE, o.core);
  const sig = k => o[k] && SIGNATURES[o[k]];
  const body = sig('chassis') ? `url(#${uid}g)` : `url(#${uid}b)`;
  const armArt = (ARM[o.armKind] || ARM[o.armKind === undefined ? 'kinetic' : 'none'])(arm);
  // Prototype and Precursor hulls get a glowing seam.
  const seam = o.chassisR >= 4 ? `<path class="d-glow" d="M28 44 V66 M96 44 V66" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 142 132" width="100%" height="100%" overflow="visible" aria-hidden="true">
  <defs>
    <linearGradient id="${uid}b" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f2f5f8"/><stop offset=".3" stop-color="#a9b5c1"/><stop offset="1" stop-color="#46505c"/></linearGradient>
    <linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff1c2"/><stop offset=".3" stop-color="#e8b543"/><stop offset="1" stop-color="#7a4f0e"/></linearGradient>
    <radialGradient id="${uid}e"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${eye}"/><stop offset="1" stop-color="${eye}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}f" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="${flm}"/><stop offset="1" stop-color="${flm}" stop-opacity="0"/></radialGradient>
  </defs>
  <g class="d-trail"><circle cx="58" cy="116" r="6" fill="${flm}" style="--i:0"/><circle cx="58" cy="116" r="5" fill="${flm}" style="--i:1"/><circle cx="58" cy="116" r="4" fill="${flm}" style="--i:2"/></g>
  <g class="d-flame">${co.flame(uid)}</g>
  ${co.body(o.coreC || flm)}
  ${pickPart(UTILITY, o.utility)(o.utilC || '#ffb020')}
  <g class="d-ant">${se.top(o.sensorC || eye, eye)}</g>
  ${ch.body(body, accent)}
  <rect x="34" y="34" width="60" height="32" rx="16" fill="#0a1013" stroke="${DK}" stroke-width="4"/>
  <g class="d-look">${se.eye(uid, o.sensorC || eye, eye)}</g>
  <rect class="d-alarm" x="36" y="36" width="56" height="28" rx="14" fill="#ff3b30"/>
  <rect class="d-lid" x="34" y="34" width="60" height="32" rx="16" fill="#5d6773" stroke="${DK}" stroke-width="3"/>
  ${ch.front(accent)}${seam}
  ${['chassis', 'sensor', 'utility', 'core'].map(k => sprig(k, o.grafts && o.grafts[k])).join('')}
  <g class="d-arm">${armArt}${sprig('arm', o.grafts && o.grafts.arm)}</g>
  <g class="d-sparks" stroke="#ffe14d" stroke-width="2" stroke-linecap="round">
    <path d="M26 40 l-8 -5 M24 46 l-9 2"/><path d="M94 80 l7 6 M98 76 l9 1"/><path d="M48 20 l-4 -8"/>
  </g>
</svg>`;
}

// Which piece of hardware a part shows: its signature, else the noun in its name (Lens, Hull, …),
// else (odd names like tutorial junk) one picked steadily from its id.
function partKind(it) {
  if (!it) return null;
  if (it.sig) return it.sig;
  const nouns = SLOTS[it.slot].nouns;
  return nouns.find(n => it.name && (it.name === n || it.name.endsWith(' ' + n))) || nouns[(it.id || 0) % nouns.length];
}
export function droneLook() {
  const e = state.equipped;
  const col = it => it ? (it.sig && SIG_ACCENT[it.sig]) || RARITIES[it.r].color : null;
  return {
    accent: e.chassis ? RARITIES[e.chassis.r].color : '#ffb020',
    eye: col(e.sensor) || '#5ee7ff',
    arm: DMG[e.arm ? e.arm.dmg : 'kinetic'].color,
    flame: col(e.core) || '#ffb347',
    chassis: partKind(e.chassis), chassisR: e.chassis ? e.chassis.r : -1,
    sensor: partKind(e.sensor), sensorC: e.sensor ? RARITIES[e.sensor.r].color : null,
    armKind: e.arm ? (e.arm.sig || e.arm.dmg) : null,
    utility: partKind(e.utility), utilC: col(e.utility),
    core: partKind(e.core),
    grafts: Object.fromEntries(Object.keys(e).filter(k => e[k] && e[k].graft).map(k => [k, e[k].graft])),
  };
}

const svgUrl = inner =>
  `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300" viewBox="0 0 800 300">${inner}</svg>`)}")`;

function artFar(a, rnd) {
  let s = '', x = 0;
  if (a.kind === 'elevator') return s;   // up in orbit: no skyline, just the Earth and stars (artMid)
  if (a.kind === 'highway' || a.kind === 'citadel' || a.kind === 'storm') {
    // Out of the city: hills instead of towers.
    let d = 'M0 235';
    for (let hx = 0; hx <= 800; hx += 40) d += ` L${hx} ${(150 + Math.sin(hx / 90 + rnd()) * 30 + rnd() * 20).toFixed(0)}`;
    return `<path d="${d} L800 235Z" fill="${a.far}"/>`;
  }
  while (x < 790) {
    const w = Math.min(40 + rnd() * 70, 800 - x);
    if (w < 18) break;
    const h = 60 + rnd() * 140, top = 235 - h;
    s += `<path d="M${x} 235 L${x} ${top + rnd() * 14} L${x + w * .3} ${top} L${x + w * .55} ${top + rnd() * 22} L${x + w * .8} ${top + rnd() * 8} L${x + w} ${top + 10 + rnd() * 10} L${x + w} 235Z" fill="${a.far}"/>`;
    for (let wy = top + 22; wy < 225; wy += 15)
      for (let wx = x + 6; wx < x + w - 8; wx += 11)
        if (rnd() < 0.1) s += `<rect x="${wx}" y="${wy}" width="5" height="7" fill="${a.sun}" opacity="${(.15 + rnd() * .35).toFixed(2)}"/>`;
    x += w + rnd() * 14;
  }
  return s;
}

function artMid(a, rnd) {
  const c = a.mid;
  const rpick = arr => arr[Math.floor(rnd() * arr.length)];
  let s = '';
  if (a.kind === 'suburb') {
    let x = 10;
    while (x < 700) {
      const w = 80 + rnd() * 45, h = 55 + rnd() * 30, top = 232 - h;
      s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${c}"/>`;
      s += rnd() < .7
        ? `<path d="M${x - 8} ${top + 1} L${x + w / 2} ${top - 36} L${x + w + 8} ${top + 1}Z" fill="${c}"/>`
        : `<path d="M${x - 6} ${top + 1} L${x + w * .3} ${top - 28} L${x + w * .45} ${top - 8} L${x + w * .6} ${top - 20} L${x + w + 6} ${top + 1}Z" fill="${c}"/>`;
      s += `<rect x="${x + 12}" y="${top + 14}" width="17" height="14" fill="${a.sun}" opacity="${rnd() < .4 ? .55 : .08}"/>`;
      s += `<rect x="${x + w - 30}" y="${top + 14}" width="17" height="14" fill="${a.sun}" opacity="${rnd() < .3 ? .55 : .08}"/>`;
      s += `<rect x="${x + w / 2 - 8}" y="${232 - 30}" width="16" height="30" fill="#000" opacity=".35"/>`;
      x += w + 25 + rnd() * 30;
      if (rnd() < .7 && x < 760) {
        s += `<path d="M${x} 232 L${x} 160 M${x} 192 L${x - 16} 174 M${x} 180 L${x + 14} 160 M${x} 168 L${x - 9} 150 M${x + 8} 170 L${x + 20} 166" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
        x += 34;
      }
    }
    for (let fx = 0; fx < 800; fx += 22) s += `<rect x="${fx}" y="214" width="4" height="18" fill="${c}"/>`;
    s += `<rect x="0" y="218" width="800" height="3" fill="${c}"/>`;
  } else if (a.kind === 'metro') {
    s += `<rect x="0" y="0" width="800" height="28" fill="${c}"/>`;
    for (let x = 0; x < 800; x += 200) {
      s += `<rect x="${x + 10}" y="28" width="26" height="204" fill="${c}"/>`;
      s += `<path d="M${x + 36} 28 Q${x + 110} 80 ${x + 210} 28" stroke="${c}" stroke-width="12" fill="none"/>`;
      s += `<line x1="${x + 110}" y1="28" x2="${x + 110}" y2="66" stroke="${c}" stroke-width="2"/>`;
      s += `<circle cx="${x + 110}" cy="70" r="6" fill="${a.sun}" opacity="${rnd() < .6 ? .8 : .15}"/>`;
      s += `<circle cx="${x + 110}" cy="70" r="20" fill="${a.sun}" opacity=".08"/>`;
    }
    s += `<rect x="300" y="150" width="240" height="80" rx="14" fill="${c}"/>`;
    for (let wx = 318; wx < 520; wx += 38) s += `<rect x="${wx}" y="166" width="26" height="22" rx="3" fill="${a.sun}" opacity="${rnd() < .3 ? .35 : .07}"/>`;
  } else if (a.kind === 'mall') {
    const neon = ['#ff5ec4', '#5ee7ff', '#ffd35e'];
    for (let x = 0; x < 800; x += 200) {
      const top = 110 + rnd() * 20;
      s += `<rect x="${x + 14}" y="${top}" width="170" height="${232 - top}" fill="${c}"/>`;
      s += `<rect x="${x + 28}" y="${top + 34}" width="142" height="${232 - top - 34}" fill="#000" opacity=".3"/>`;
      const n = rpick(neon);
      s += `<rect x="${x + 50}" y="${top + 10}" width="100" height="14" rx="3" fill="${n}" opacity="${rnd() < .6 ? .75 : .2}"/>`;
      s += `<rect x="${x + 40}" y="${top + 2}" width="120" height="30" rx="6" fill="${n}" opacity=".08"/>`;
      s += `<path d="M${x + 196} 232 L${x + 196} 186 M${x + 196} 188 q-14 -10 -22 2 M${x + 196} 188 q14 -12 22 0 M${x + 196} 188 q-4 -16 -14 -18 M${x + 196} 188 q4 -16 16 -16" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
  } else if (a.kind === 'server') {
    const leds = ['#6bffa8', '#6bffa8', '#6bffa8', '#ffb020', '#ff4d4d'];
    s += `<rect x="0" y="0" width="800" height="18" fill="${c}"/>`;
    let x = 8;
    while (x < 760) {
      for (let k = 0; k < 4 && x < 760; k++) {
        s += `<rect x="${x}" y="72" width="44" height="160" fill="${c}" stroke="#000" stroke-opacity=".3"/>`;
        for (let ly = 82; ly < 226; ly += 11) {
          s += `<rect x="${x + 5}" y="${ly}" width="34" height="7" fill="#000" opacity=".25"/>`;
          s += `<circle cx="${x + 10}" cy="${ly + 3.5}" r="1.8" fill="${rpick(leds)}" opacity="${(.3 + rnd() * .7).toFixed(2)}"/>`;
          if (rnd() < .5) s += `<circle cx="${x + 16}" cy="${ly + 3.5}" r="1.8" fill="${rpick(leds)}" opacity="${(.3 + rnd() * .7).toFixed(2)}"/>`;
        }
        s += `<path d="M${x + 22} 18 Q${x + 30} 50 ${x + 22} 72" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none"/>`;
        x += 48;
      }
      x += 40 + rnd() * 30;
    }
  } else if (a.kind === 'reactor') {
    for (const tx of [40, 430]) {
      s += `<path d="M${tx} 232 C${tx + 14} 170 ${tx + 10} 130 ${tx + 22} 70 L${tx + 118} 70 C${tx + 130} 130 ${tx + 126} 170 ${tx + 140} 232Z" fill="${c}"/>`;
      s += `<rect x="${tx + 22}" y="66" width="96" height="8" fill="#000" opacity=".25"/>`;
      for (let i = 0; i < 5; i++) s += `<circle cx="${tx + 50 + rnd() * 40}" cy="${50 - i * 14 - rnd() * 8}" r="${18 + i * 6}" fill="#fff" opacity="${(.05 + rnd() * .05).toFixed(2)}"/>`;
    }
    s += `<rect x="0" y="196" width="800" height="9" fill="${c}"/>`;
    for (let px = 0; px < 800; px += 90) s += `<rect x="${px}" y="190" width="14" height="21" fill="${c}"/>`;
    for (const hx of [250, 650]) {
      s += `<rect x="${hx + 13}" y="160" width="4" height="72" fill="${c}"/>`;
      s += `<path d="M${hx} 180 L${hx + 15} 154 L${hx + 30} 180Z" fill="#ffd400" opacity=".85" stroke="#000" stroke-width="2"/>`;
      s += `<rect x="${hx + 14}" y="163" width="2.5" height="9" fill="#000"/><rect x="${hx + 14}" y="174" width="2.5" height="2.5" fill="#000"/>`;
    }
  } else if (a.kind === 'highway') {
    // An elevated road with sign gantries, and wrecks piled along the shoulder.
    s += `<rect x="0" y="150" width="800" height="14" fill="${c}"/><rect x="0" y="146" width="800" height="4" fill="#000" opacity=".25"/>`;
    for (let x = 60; x < 800; x += 230) s += `<path d="M${x} 232 L${x + 8} 164 L${x + 34} 164 L${x + 42} 232Z" fill="${c}"/>`;
    for (const gx of [140, 520]) {
      s += `<rect x="${gx}" y="96" width="6" height="54" fill="${c}"/><rect x="${gx + 150}" y="96" width="6" height="54" fill="${c}"/>`;
      s += `<rect x="${gx - 4}" y="92" width="164" height="6" fill="${c}"/>`;
      s += `<rect x="${gx + 18}" y="100" width="54" height="26" rx="3" fill="#2f7a4a" opacity=".75"/><rect x="${gx + 82}" y="100" width="54" height="26" rx="3" fill="#2f7a4a" opacity="${rnd() < .5 ? .75 : .35}"/>`;
      s += `<path d="M${gx + 28} 113 h32 m-8 -6 l8 6 l-8 6 M${gx + 92} 113 h32" stroke="#e9f2ea" stroke-opacity=".6" stroke-width="2.5" fill="none"/>`;
    }
    let x = 0;
    while (x < 800) {
      const w = 46 + rnd() * 40, h = 16 + rnd() * 14, tilt = (rnd() - .5) * 10;
      s += `<g transform="rotate(${tilt.toFixed(1)} ${x + w / 2} 232)"><rect x="${x}" y="${232 - h}" width="${w}" height="${h}" rx="5" fill="${c}"/>`
        + `<path d="M${x + w * .2} ${232 - h} L${x + w * .32} ${232 - h - 11} L${x + w * .7} ${232 - h - 11} L${x + w * .82} ${232 - h}Z" fill="${c}"/>`
        + `<rect x="${x + w * .38}" y="${232 - h - 8}" width="${w * .2}" height="6" fill="${a.sun}" opacity=".12"/></g>`;
      x += w + 6 + rnd() * 50;
    }
  } else if (a.kind === 'vault') {
    // Cold-storage stacks under icicles, with frost drifting off them.
    s += `<rect x="0" y="0" width="800" height="22" fill="${c}"/>`;
    for (let x = 0; x < 800; x += 13 + rnd() * 18) s += `<path d="M${x} 22 L${x + 4} ${34 + rnd() * 26} L${x + 8} 22Z" fill="#d8ecf8" opacity=".55"/>`;
    for (let x = 20; x < 790; x += 120) {
      const top = 70 + rnd() * 30;
      s += `<rect x="${x}" y="${top}" width="96" height="${232 - top}" fill="${c}" stroke="#000" stroke-opacity=".3"/>`;
      for (let ly = top + 10; ly < 222; ly += 16) {
        s += `<rect x="${x + 7}" y="${ly}" width="82" height="10" rx="2" fill="#000" opacity=".25"/>`;
        s += `<rect x="${x + 10}" y="${ly + 3}" width="${10 + rnd() * 50}" height="4" fill="${a.sun}" opacity="${(.08 + rnd() * .3).toFixed(2)}"/>`;
      }
      s += `<path d="M${x} ${top} q12 -8 24 0 q12 -6 24 0 q12 -8 24 0 q12 -6 24 0" fill="#e8f6ff" opacity=".7"/>`;
    }
  } else if (a.kind === 'citadel') {
    // Castle walls and towers swallowed by vines.
    for (const [tx, tw, th] of [[30, 70, 150], [300, 90, 175], [610, 80, 140]]) {
      s += `<rect x="${tx}" y="${232 - th}" width="${tw}" height="${th}" fill="${c}"/>`;
      for (let k = 0; k < tw; k += 18) s += `<rect x="${tx + k}" y="${232 - th - 12}" width="11" height="12" fill="${c}"/>`;
      s += `<path d="M${tx + tw / 2 - 8} ${232 - th + 40} q8 -14 16 0 v22 h-16Z" fill="#000" opacity=".4"/>`;
    }
    s += `<rect x="0" y="160" width="800" height="72" fill="${c}"/>`;
    for (let k = 0; k < 800; k += 22) s += `<rect x="${k}" y="150" width="13" height="10" fill="${c}"/>`;
    for (let i = 0; i < 9; i++) {
      const vx = rnd() * 780, vy = 110 + rnd() * 50;
      s += `<path d="M${vx} ${vy} q${-10 + rnd() * 20} 30 ${-4 + rnd() * 8} 60 q${-8 + rnd() * 16} 30 ${rnd() * 6} 62" stroke="#4f8a3a" stroke-width="4" fill="none" opacity=".8"/>`;
      for (let l = 0; l < 4; l++) s += `<ellipse cx="${(vx + (rnd() - .5) * 14).toFixed(1)}" cy="${(vy + 20 + l * 26).toFixed(1)}" rx="6" ry="3" fill="#6fbf4a" opacity=".7"/>`;
    }
  } else if (a.kind === 'storm') {
    // A field of radio dishes and masts under a lightning sky.
    for (const [dx, r] of [[90, 46], [330, 60], [600, 50]]) {
      s += `<rect x="${dx - 5}" y="${200 - r * .5}" width="10" height="${32 + r * .5}" fill="${c}"/>`;
      s += `<path d="M${dx - r} ${190 - r} A${r} ${r * .55} 20 0 0 ${dx + r} ${170 - r}Z" fill="${c}"/>`;
      s += `<line x1="${dx}" y1="${180 - r}" x2="${dx + r * .35}" y2="${150 - r * 1.3}" stroke="${c}" stroke-width="3"/>`;
      s += `<circle cx="${dx + r * .35}" cy="${150 - r * 1.3}" r="3" fill="${a.sun}" opacity="${rnd() < .6 ? .9 : .3}"/>`;
    }
    for (const mx of [210, 470, 740]) {
      s += `<path d="M${mx - 14} 232 L${mx} 60 L${mx + 14} 232" stroke="${c}" stroke-width="4" fill="none"/>`;
      for (let y = 80; y < 232; y += 22) s += `<line x1="${mx - 14 * (y - 60) / 172}" y1="${y}" x2="${mx + 14 * (y - 60) / 172}" y2="${y + 18}" stroke="${c}" stroke-width="2"/>`;
      s += `<circle cx="${mx}" cy="58" r="4" fill="#ff4d4d" opacity=".9"/>`;
    }
    const bx = 120 + rnd() * 560;
    s += `<path d="M${bx} 0 l-14 40 l12 4 l-18 46 l10 3 l-16 40" stroke="${a.sun}" stroke-width="3" fill="none" opacity=".55"/>`;
  } else if (a.kind === 'elevator') {
    // The elevator's tether going up into space, with a climber car and the curve of the Earth below.
    for (let i = 0; i < 60; i++) s += `<circle cx="${(rnd() * 800).toFixed(0)}" cy="${(rnd() * 140).toFixed(0)}" r="${(rnd() * 1.4 + .3).toFixed(1)}" fill="#fff" opacity="${(.3 + rnd() * .6).toFixed(2)}"/>`;
    s += `<path d="M-40 240 Q400 120 840 240Z" fill="#3a7ac8" opacity=".35"/><path d="M-40 240 Q400 132 840 240" stroke="#9fd4ff" stroke-opacity=".5" stroke-width="3" fill="none"/>`;
    s += `<rect x="519" y="0" width="14" height="232" fill="#4a5280" stroke="#000" stroke-opacity=".4"/><rect x="524" y="0" width="4" height="232" fill="${a.sun}" opacity=".35"/>`;
    s += `<rect x="496" y="70" width="60" height="44" rx="6" fill="#3a4170" stroke="#000" stroke-opacity=".5"/>`;
    for (let k = 0; k < 3; k++) s += `<rect x="${503 + k * 17}" y="80" width="12" height="9" rx="2" fill="#ffd98a" opacity="${rnd() < .6 ? .7 : .2}"/>`;
    s += `<rect x="0" y="196" width="800" height="36" fill="${c}"/>`;
    for (let x = 0; x < 800; x += 40) s += `<path d="M${x} 196 L${x + 20} 176 L${x + 40} 196" stroke="${c}" stroke-width="4" fill="none"/>`;
  }
  return s;
}

function artGround(a, rnd) {
  let s = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.ground[0]}"/><stop offset="1" stop-color="${a.ground[1]}"/></linearGradient></defs>`;
  s += `<rect x="0" y="228" width="800" height="72" fill="url(#g)"/><rect x="0" y="228" width="800" height="3" fill="#fff" opacity=".14"/>`;
  if (a.kind === 'suburb') {
    for (let x = 0; x < 800; x += 80) s += `<rect x="${x + 12}" y="266" width="44" height="4" rx="2" fill="#f2dfa0" opacity=".3"/>`;
    for (let i = 0; i < 5; i++) { const x = rnd() * 760; s += `<path d="M${x} 240 l12 8 l-4 10 l14 6" stroke="#000" stroke-opacity=".35" stroke-width="2" fill="none"/>`; }
  } else if (a.kind === 'metro') {
    s += `<rect x="0" y="252" width="800" height="48" fill="${a.sun}" opacity=".07"/>`;
    for (let i = 0; i < 18; i++) { const x = rnd() * 770, y = 258 + rnd() * 36; s += `<path d="M${x} ${y} q8 -4 16 0 q8 4 16 0" stroke="${a.sun}" stroke-opacity=".3" stroke-width="1.5" fill="none"/>`; }
    s += `<rect x="0" y="238" width="800" height="3" fill="#000" opacity=".5"/><rect x="0" y="246" width="800" height="3" fill="#000" opacity=".5"/>`;
  } else if (a.kind === 'mall' || a.kind === 'server') {
    const col = a.kind === 'server' ? a.sun : '#fff';
    for (let x = 0; x <= 800; x += 50) s += `<line x1="${x}" y1="231" x2="${x - 30}" y2="300" stroke="${col}" stroke-opacity=".09"/>`;
    for (const y of [248, 272]) s += `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="${col}" stroke-opacity=".08"/>`;
  } else if (a.kind === 'reactor') {
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 190 + rnd() * 60, y = 262 + rnd() * 22;
      s += `<ellipse cx="${x}" cy="${y}" rx="40" ry="8" fill="${a.sun}" opacity=".15"/><ellipse cx="${x}" cy="${y}" rx="24" ry="4.5" fill="${a.sun}" opacity=".5"/>`;
    }
  } else if (a.kind === 'highway') {
    for (let x = 0; x < 800; x += 70) s += `<rect x="${x + 10}" y="262" width="40" height="5" fill="#ffd35e" opacity=".45"/>`;
    s += `<rect x="0" y="240" width="800" height="3" fill="#fff" opacity=".25"/>`;
    for (let i = 0; i < 6; i++) { const x = rnd() * 760; s += `<path d="M${x} 248 l14 6 l-6 9 l16 7" stroke="#000" stroke-opacity=".4" stroke-width="2" fill="none"/>`; }
  } else if (a.kind === 'vault') {
    for (let i = 0; i < 10; i++) { const x = rnd() * 780, y = 240 + rnd() * 50; s += `<ellipse cx="${x}" cy="${y}" rx="${20 + rnd() * 30}" ry="4" fill="#fff" opacity=".35"/>`; }
    for (let x = 0; x <= 800; x += 60) s += `<line x1="${x}" y1="231" x2="${x - 24}" y2="300" stroke="#fff" stroke-opacity=".18"/>`;
  } else if (a.kind === 'citadel') {
    for (let i = 0; i < 26; i++) { const x = rnd() * 790, y = 236 + rnd() * 58; s += `<path d="M${x} ${y} l3 -9 l3 9 l3 -7 l3 7" stroke="#6fbf4a" stroke-opacity=".55" stroke-width="2" fill="none"/>`; }
    for (let x = 0; x < 800; x += 64) s += `<rect x="${x + 4}" y="${250 + (x / 64 % 2) * 22}" width="56" height="18" rx="3" fill="#000" opacity=".12"/>`;
  } else if (a.kind === 'storm') {
    for (let i = 0; i < 8; i++) { const x = rnd() * 780, y = 244 + rnd() * 46; s += `<ellipse cx="${x}" cy="${y}" rx="${18 + rnd() * 24}" ry="3" fill="${a.sun}" opacity=".18"/>`; }
    for (let x = 0; x < 800; x += 100) s += `<path d="M${x + 20} 256 h30 v14 h30" stroke="${a.sun}" stroke-opacity=".2" stroke-width="2" fill="none"/>`;
  } else if (a.kind === 'elevator') {
    for (let x = 0; x < 800; x += 40) s += `<rect x="${x + 2}" y="234" width="36" height="62" fill="#fff" opacity=".05"/><circle cx="${x + 6}" cy="238" r="1.6" fill="#000" opacity=".5"/>`;
    s += `<rect x="0" y="250" width="800" height="2" fill="#ffd35e" opacity=".5"/>`;
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 780 + 10, y = 238 + rnd() * 56, r = 2 + rnd() * 6;
    s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * 1.6).toFixed(1)}" ry="${r.toFixed(1)}" fill="#000" opacity="${(.15 + rnd() * .2).toFixed(2)}"/>`;
  }
  return s;
}

const artCache = {};
export function zoneArt(z) {
  if (artCache[z]) return artCache[z];
  const a = ZONES[z].art;
  const rnd = mulberry32(1234 + z * 77);
  return (artCache[z] = {
    sky: `radial-gradient(circle at 76% 28%, ${a.sun} 0, ${a.sun} 3.2%, ${a.sun}66 4.6%, transparent 22%), linear-gradient(${a.sky[0]}, ${a.sky[1]})`,
    far: svgUrl(artFar(a, rnd)),
    mid: svgUrl(artMid(a, rnd)),
    ground: svgUrl(artGround(a, rnd)),
    fog: a.sky[1],
  });
}

// ===== Part icons (cargo tiles, paper doll, tooltips) =====
// Same chunky look as the drone: dark outline, flat metal fills, one accent colour.
const OL = '#14181d';
// Arm tool heads, one per damage type, so arms read apart at a glance (not just by tint).
// All start at the wrist (22,10); the wrist joint is drawn over them.
const ARM_TIPS = {
  kinetic: a => `
    <path d="M22 10 L27 4 L30 6 M22 10 L29 14 L28 17" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 10 L27 4 L30 6 M22 10 L29 14 L28 17" fill="none" stroke="${a}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  thermal: a => `
    <path d="M22 10 L27 6" stroke="${OL}" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M22 10 L27 6" stroke="#7d8896" stroke-width="4" stroke-linecap="round"/>
    <path d="M26.5 6.8 C26.5 3.5 28.5 2.6 31 0.8 C30.6 3 31.8 4.6 30.6 7 C29.6 9 27.4 8.8 26.5 6.8 Z" fill="${a}" stroke="${OL}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M28.2 6.6 C28.2 5.4 29 4.6 29.8 3.8 C29.8 5 30.2 5.8 29.5 6.8 Z" fill="#ffe08a"/>`,
  electric: a => `
    <path d="M22 10 L28 4.5 M22 10 L29.5 11" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 10 L28 4.5 M22 10 L29.5 11" fill="none" stroke="#a9b5c1" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M28.5 5.5 L30.8 7.2 L28.6 8.2 L30.4 10" fill="none" stroke="${OL}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28.5 5.5 L30.8 7.2 L28.6 8.2 L30.4 10" fill="none" stroke="${a}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="28" cy="4.5" r="1.7" fill="${a}" stroke="${OL}" stroke-width="1.2"/>
    <circle cx="29.5" cy="11" r="1.7" fill="${a}" stroke="${OL}" stroke-width="1.2"/>`,
  corrosive: a => `
    <path d="M22 10 L27.5 6.5" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 10 L27.5 6.5" stroke="#5d6773" stroke-width="3" stroke-linecap="round"/>
    <rect x="25.5" y="3.5" width="4" height="5" rx="1" transform="rotate(-33 27.5 6)" fill="${a}" stroke="${OL}" stroke-width="1.4"/>
    <path d="M30.5 0.8 C31.6 2.4 32 3.2 31.2 4 C30.5 4.6 29.6 4 29.7 3.2 C29.8 2.4 30.2 1.8 30.5 0.8 Z" fill="${a}" stroke="${OL}" stroke-width="1"/>
    <circle cx="30.6" cy="9.4" r="1.3" fill="${a}" stroke="${OL}" stroke-width="1"/>`,
  signal: a => `
    <path d="M22 10 L25.5 6.5" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 10 L25.5 6.5" stroke="#7d8896" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M23 1.5 A8.5 8.5 0 0 0 31 10 Z" fill="#a9b5c1" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M27 5.8 L29.6 3.2" stroke="${OL}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="29.8" cy="3" r="1.6" fill="${a}" stroke="${OL}" stroke-width="1.1"/>`,
};
const PART_ICONS = {
  sensor: a => `
    <path d="M12 21 L10 27" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
    <path d="M12 21 L10 27" stroke="#7d8896" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="5" y="26" width="13" height="4" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <path d="M4 8 A12 12 0 0 0 22 23 Z" fill="#a9b5c1" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M7 12 A9 9 0 0 0 15 20.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M13 15.5 L20 9" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="21" cy="8" r="2.6" fill="${a}" stroke="${OL}" stroke-width="1.8"/>
    <path d="M24.5 3.5 A6 6 0 0 1 28.5 7.5 M24 0.5 A9.5 9.5 0 0 1 31.5 8" fill="none" stroke="${a}" stroke-width="1.8" stroke-linecap="round"/>`,
  arm: (a, dmg) => `
    <rect x="3" y="25" width="10" height="5" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <path d="M8 25 L12 14 L22 10" fill="none" stroke="${OL}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M8 25 L12 14 L22 10" fill="none" stroke="#a9b5c1" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="12" cy="14" r="3.4" fill="#5d6773" stroke="${OL}" stroke-width="2"/>
    ${(ARM_TIPS[dmg] || ARM_TIPS.kinetic)(a)}
    <circle cx="22" cy="10" r="3" fill="#3a424c" stroke="${OL}" stroke-width="2"/>`,
  utility: a => `
    <path d="M11 11 V6.5 H21 V11" fill="none" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M11 11 V6.5 H21 V11" fill="none" stroke="#a9b5c1" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="3" y="11" width="26" height="17" rx="2.5" fill="${a}" stroke="${OL}" stroke-width="2"/>
    <path d="M3 17 H29" stroke="${OL}" stroke-width="2"/>
    <path d="M6 14 H26" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="13.5" y="14.5" width="5" height="6" rx="1" fill="#d9dee5" stroke="${OL}" stroke-width="1.8"/>
    <path d="M6 24 H10 M22 24 H26" stroke="${OL}" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>`,
  core: a => `
    <rect x="12.5" y="2.5" width="7" height="4.5" rx="1" fill="#7d8896" stroke="${OL}" stroke-width="2"/>
    <rect x="8" y="6" width="16" height="24" rx="3.5" fill="#5d6773" stroke="${OL}" stroke-width="2"/>
    <path d="M11 9 V26" stroke="#fff" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="12" y="10" width="9" height="16" rx="2" fill="#0a1013" stroke="${OL}" stroke-width="1.6"/>
    <path d="M17.5 11 L13.5 18.5 H16.5 L15.5 25 L20 16.5 H17 Z" fill="${a}" stroke="${OL}" stroke-width="1" stroke-linejoin="round"/>`,
  chassis: a => `
    <path d="M16 2.5 L28 7 V15 C28 22 23 27 16 30 C9 27 4 22 4 15 V7 Z" fill="#a9b5c1" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M16 6.5 L24.5 9.6 V15 C24.5 20 21 23.7 16 26 C11 23.7 7.5 20 7.5 15 V9.6 Z" fill="#6f7a86"/>
    <path d="M7.5 14 H24.5 V17.5 H7.8 Z" fill="${a}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M9 9.5 L16 7" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="10.5" cy="11.5" r="1.1" fill="${OL}"/><circle cx="21.5" cy="11.5" r="1.1" fill="${OL}"/>
    <circle cx="11.5" cy="21" r="1.1" fill="${OL}"/><circle cx="20.5" cy="21" r="1.1" fill="${OL}"/>`,
};
const PART_ACCENT = { sensor: '#5ee7ff', arm: '#ffb020', utility: '#ffb020', core: '#7dffb0', chassis: '#ffb020' };

// Boss signature parts: one bespoke icon each, in boss gold instead of grey metal, so they never
// read as an ordinary drop. `a` is the part's damage colour (arms) or its own accent.
const G1 = '#ffe08a', G2 = '#e0a21f', G3 = '#8a5a10';
const SIG_ICONS = {
  // Lawnmower Warlord: a mower blade forged into a sword.
  warlordBlade: a => `
    <path d="M8 21 L25 4 L29.5 2.5 L28 7 L11 24 Z" fill="${G1}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12.5 19.5 L14.5 21 M15.5 16.5 L17.5 18 M18.5 13.5 L20.5 15 M21.5 10.5 L23.5 12" stroke="${OL}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M11 18 L15 15.5 L14.4 13.6 L19.5 10.5 L19 8.6 L24 5.6" fill="none" stroke="${a}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5.5 19.5 L12.5 26.5" stroke="${OL}" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M5.5 19.5 L12.5 26.5" stroke="${G2}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M4.5 27.5 L9 23" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
    <path d="M4.5 27.5 L9 23" stroke="${G3}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="3.6" cy="28.4" r="2.3" fill="${a}" stroke="${OL}" stroke-width="1.6"/>`,
  // Lawnmower Warlord: the mower deck itself, blade and all.
  mowerDeck: a => `
    <rect x="1.5" y="12" width="4" height="8" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="1.8"/>
    <rect x="26.5" y="12" width="4" height="8" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="1.8"/>
    <circle cx="16" cy="16" r="12" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M7.5 10 A10 10 0 0 1 16 5.5" fill="none" stroke="${G1}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="8" fill="#241a08" stroke="${OL}" stroke-width="1.6"/>
    <path d="M9.5 19 L22.5 13" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>
    <path d="M9.5 19 L22.5 13" stroke="#d9dee5" stroke-width="2" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="2.4" fill="${G1}" stroke="${OL}" stroke-width="1.4"/>
    <path d="M9 30.5 L10.5 26.5 L12 30.5 M14.5 30.5 L16 25.5 L17.5 30.5 M20 30.5 L21.5 26.5 L23 30.5" fill="${a}" stroke="${OL}" stroke-width="1" stroke-linejoin="round"/>`,
  // Tunnel Leviathan: a reactor canister with the eel coiled round it.
  leviathanCoil: a => `
    <rect x="12.5" y="1.5" width="7" height="4" rx="1" fill="${G3}" stroke="${OL}" stroke-width="2"/>
    <rect x="8" y="5" width="16" height="25" rx="3.5" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <rect x="11.5" y="8" width="9" height="19" rx="2" fill="#061a24" stroke="${OL}" stroke-width="1.6"/>
    <rect x="13" y="9.5" width="6" height="16" rx="1.5" fill="${a}" fill-opacity=".35"/>
    <path d="M4 11 C10 7 22 14 28 10 M4 18 C10 14 22 21 28 17 M4 25 C10 21 22 28 28 24" fill="none" stroke="${OL}" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M4 11 C10 7 22 14 28 10 M4 18 C10 14 22 21 28 17 M4 25 C10 21 22 28 28 24" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round"/>
    <path d="M26.5 10.5 L31 7 L30 11.5 Z" fill="${a}" stroke="${OL}" stroke-width="1.3" stroke-linejoin="round"/>`,
  // Tunnel Leviathan: an abyssal eye with an anglerfish lure.
  abyssalLens: a => `
    <path d="M15 7 C15 2.5 21 0.5 25 4" fill="none" stroke="${OL}" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M15 7 C15 2.5 21 0.5 25 4" fill="none" stroke="${G2}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="26" cy="5.5" r="2.8" fill="${a}" stroke="${OL}" stroke-width="1.6"/>
    <path d="M15 5.5 L17 8 H13 Z M26.5 18 L24 20 V16 Z M15 30.5 L13 28 H17 Z M3.5 18 L6 16 V20 Z" fill="${G3}" stroke="${OL}" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="15" cy="18" r="10.5" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <circle cx="15" cy="18" r="7.2" fill="#04121c" stroke="${OL}" stroke-width="1.6"/>
    <circle cx="15" cy="18" r="4.4" fill="${a}"/>
    <ellipse cx="15" cy="18" rx="1.3" ry="3.4" fill="#04121c"/>
    <circle cx="12.6" cy="15.4" r="1.4" fill="#fff" fill-opacity=".85"/>`,
  // Santa-Tron 9000: a cannon bolted to a sleigh.
  sleighCannon: a => `
    <path d="M3 28 H23 C28 28 29.5 24 26.5 21.5" fill="none" stroke="${OL}" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M3 28 H23 C28 28 29.5 24 26.5 21.5" fill="none" stroke="${G1}" stroke-width="2" stroke-linecap="round"/>
    <path d="M8.5 28 V23 M18.5 28 V23" stroke="${OL}" stroke-width="2.4"/>
    <path d="M3.5 15.5 H20 L22.5 23.5 H5.5 Z" fill="#d23a3a" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M5.5 18.5 H20.5" stroke="${G1}" stroke-width="1.4"/>
    <path d="M10 17 L24.5 7.5" stroke="${OL}" stroke-width="8" stroke-linecap="round"/>
    <path d="M10 17 L24.5 7.5" stroke="${G2}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M15 12.2 L16.8 15" stroke="${a}" stroke-width="1.8"/>
    <circle cx="25.5" cy="6.8" r="3.5" fill="${G1}" stroke="${OL}" stroke-width="2"/>
    <circle cx="25.9" cy="6.5" r="1.4" fill="${OL}"/>
    <path d="M28.5 1 A6 6 0 0 1 31.5 4.5" fill="none" stroke="${a}" stroke-width="1.8" stroke-linecap="round"/>`,
  // Santa-Tron 9000: the list, crossed off.
  naughtyList: a => `
    <path d="M7 6 H25 V27 H7 Z" fill="#f3e6c4" stroke="${OL}" stroke-width="2"/>
    <path d="M10 11 H21 M10 14.5 H19 M10 18 H21 M10 21.5 H15.5" stroke="#6b5a3a" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="4" y="2.5" width="24" height="5" rx="2.5" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <rect x="4" y="25" width="24" height="5" rx="2.5" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M6 4 H26" stroke="${G1}" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M19 15.5 L25.5 22 M25.5 15.5 L19 22" stroke="${OL}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M19 15.5 L25.5 22 M25.5 15.5 L19 22" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/>`,
  // Root Process: a crystalline spike etched with circuitry.
  kernelSpike: a => `
    <rect x="2.5" y="25" width="10" height="5" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <path d="M7.5 25.5 L11.5 15 L29 2.5 L17.5 21 Z" fill="${G2}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M11.5 15 L29 2.5 L14.5 18.5 Z" fill="${G1}"/>
    <path d="M12 20.5 L15.5 17.5 V14.5 M15.5 17.5 L19.5 15.5 M19 13 L22.5 10" fill="none" stroke="${a}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="15.5" cy="14.2" r="1.2" fill="${a}"/><circle cx="19.8" cy="15.4" r="1.2" fill="${a}"/><circle cx="22.8" cy="9.8" r="1.2" fill="${a}"/>`,
  // Root Process: a hex shell with a root prompt.
  rootShell: a => `
    <path d="M16 2 L28.5 9 V23 L16 30 L3.5 23 V9 Z" fill="${G2}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M6 10 L16 4.5" stroke="${G1}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M16 6.5 L24.5 11.2 V20.8 L16 25.5 L7.5 20.8 V11.2 Z" fill="#0a1013" stroke="${OL}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10.5 13 L14 16 L10.5 19" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M15.5 19.5 H21" stroke="${a}" stroke-width="2" stroke-linecap="round"/>`,
  // The Meltdown: a reactor canister with a radiation mark.
  meltdownCore: a => `
    <rect x="12.5" y="1.5" width="7" height="4.5" rx="1" fill="${G3}" stroke="${OL}" stroke-width="2"/>
    <rect x="7" y="5.5" width="18" height="24.5" rx="4" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M10 9 V26" stroke="${G1}" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="16" cy="17" r="7" fill="#1a0a04" stroke="${OL}" stroke-width="1.6"/>
    <circle cx="16" cy="17" r="6" fill="${a}" fill-opacity=".25"/>
    <path d="M15.1 15.44 L13.3 12.32 A5.4 5.4 0 0 1 18.7 12.32 L16.9 15.44 Z M17.8 17 L21.4 17 A5.4 5.4 0 0 1 18.7 21.68 L16.9 18.56 Z M15.1 18.56 L13.3 21.68 A5.4 5.4 0 0 1 10.6 17 L14.2 17 Z" fill="${a}"/>
    <circle cx="16" cy="17" r="1.1" fill="${a}"/>`,
  // The Meltdown: a scope lens marked with lambda.
  halfLifeLens: a => `
    <path d="M16 23 V28" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
    <path d="M16 23 V28" stroke="#7d8896" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="9" y="27" width="14" height="3.5" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <circle cx="16" cy="13.5" r="11" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M8 7 A10 10 0 0 1 16 3.5" fill="none" stroke="${G1}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="16" cy="13.5" r="7.5" fill="#06160a" stroke="${OL}" stroke-width="1.6"/>
    <circle cx="16" cy="13.5" r="6.5" fill="${a}" fill-opacity=".18"/>
    <path d="M12.8 8.8 L19.6 18.4 M16.2 13.6 L12.4 18.4" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/>`,
};
const SIG_ACCENT = {
  mowerDeck: '#7dff6b', leviathanCoil: '#5ec8ff', abyssalLens: '#3dfcff', naughtyList: '#ff4d4d',
  rootShell: '#7dffb0', meltdownCore: '#ff7a1a', halfLifeLens: '#7dff4a',
  airHorn: '#ff4d4d', bigRigPlating: '#5ea8ff', indexLens: '#5ec8ff', heartwoodCore: '#7dff6b',
  staticShell: '#c8d0ff', skyhookCore: '#ffd35e', orbitLens: '#ff4d4d',
};
// Chapter 2 signature parts (plan C2.0), in the same gold-and-ink style.
Object.assign(SIG_ICONS, {
  // Jackknife: a twin chrome air horn.
  airHorn: a => `
    <rect x="3" y="20" width="14" height="8" rx="2" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <path d="M8 20 L8 15 L28 9 L28 19 Z" fill="${G2}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M10 15.5 L27 10.5" stroke="${G1}" stroke-width="1.4" stroke-linecap="round"/>
    <ellipse cx="28" cy="14" rx="2.5" ry="5.5" fill="#241a08" stroke="${OL}" stroke-width="1.6"/>
    <path d="M5 26 L22 23 L22 29 L5 28 Z" fill="${G2}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M30 6 q2 2 1 4 M30 22 q2 -2 1 -4" fill="none" stroke="${a}" stroke-width="1.8" stroke-linecap="round"/>`,
  // Jackknife: a riveted bumper plate with headlights.
  bigRigPlating: a => `
    <path d="M3 9 H29 L27 25 H5 Z" fill="${G2}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M7 13 H25 M7 17 H25 M8 21 H24" stroke="${OL}" stroke-width="1.6"/>
    <path d="M5 11 H27" stroke="${G1}" stroke-width="1.2"/>
    <circle cx="5.5" cy="28" r="2.6" fill="${a}" stroke="${OL}" stroke-width="1.4"/><circle cx="26.5" cy="28" r="2.6" fill="${a}" stroke="${OL}" stroke-width="1.4"/>
    <circle cx="6" cy="11" r="1" fill="${OL}"/><circle cx="26" cy="11" r="1" fill="${OL}"/>`,
  // The Archivist: a frozen lance with an ice tip.
  cryoLance: a => `
    <path d="M4.5 27.5 L9 23" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M4.5 27.5 L9 23" stroke="${G3}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M7 25 L21 11" stroke="${OL}" stroke-width="6" stroke-linecap="round"/><path d="M7 25 L21 11" stroke="${G2}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M18 9 L30 2 L23 14 Z" fill="#e8f8ff" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M21 10 L27 5" stroke="${a}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M12 16 l-3 -3 M15 19 l3 3" stroke="#bfe8ff" stroke-width="1.6" stroke-linecap="round"/>`,
  // The Archivist: a card-catalogue lens.
  indexLens: a => `
    <rect x="4" y="18" width="24" height="12" rx="2" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <rect x="12" y="22" width="8" height="3" rx="1" fill="${OL}"/>
    <circle cx="16" cy="11" r="9" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <circle cx="16" cy="11" r="6" fill="#04121c" stroke="${OL}" stroke-width="1.4"/>
    <circle cx="16" cy="11" r="3.4" fill="${a}"/><circle cx="14.4" cy="9.4" r="1.2" fill="#fff" fill-opacity=".85"/>`,
  // Mother Thorn: a thorny vine whip.
  thornWhip: a => `
    <rect x="2.5" y="24" width="8" height="6" rx="1.5" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M8 25 C14 18 10 10 18 7 C24 5 28 9 29 4" fill="none" stroke="${OL}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M8 25 C14 18 10 10 18 7 C24 5 28 9 29 4" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M12.5 17 l-3 -1 l2 -2 M14 10 l1 -3 l2 2 M22 6 l1 -3 l2 2" fill="${G1}" stroke="${OL}" stroke-width="1" stroke-linejoin="round"/>`,
  // Mother Thorn: a heart of polished wood.
  heartwoodCore: a => `
    <rect x="12.5" y="1.5" width="7" height="4" rx="1" fill="${G3}" stroke="${OL}" stroke-width="2"/>
    <path d="M16 29 C4 21 3 13 8 9 C11 6.5 14.5 8 16 11 C17.5 8 21 6.5 24 9 C29 13 28 21 16 29 Z" fill="#8a5a30" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M10 13 C12 17 14 19 16 21 M22 13 C20 17 18 19 16 21" fill="none" stroke="${G1}" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="16" cy="17" r="3" fill="${a}" stroke="${OL}" stroke-width="1.2"/>`,
  // The Broadcaster: a lightning rod.
  lightningRod: a => `
    <rect x="2.5" y="25" width="10" height="5" rx="1.5" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
    <path d="M7.5 25 L24 6" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M7.5 25 L24 6" stroke="${G2}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="25" cy="5" r="3" fill="${G1}" stroke="${OL}" stroke-width="1.6"/>
    <path d="M20 2 l-3 5 l3 0 l-3 5" fill="none" stroke="${a}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 8 l-3 3 l2 1 l-3 3" fill="none" stroke="${a}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  // The Broadcaster: a static-charged shell.
  staticShell: a => `
    <path d="M16 2 C24 2 29 7 29 15 C29 23 23 30 16 30 C9 30 3 23 3 15 C3 7 8 2 16 2 Z" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <path d="M7 9 C9 5.5 12 4 16 4" stroke="${G1}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M17 6 l-6 10 h6 l-4 10 l10 -13 h-6 l4 -7 Z" fill="${a}" stroke="${OL}" stroke-width="1.4" stroke-linejoin="round"/>`,
  // Skyhook Sentinel: a core with solar wings.
  skyhookCore: a => `
    <rect x="1.5" y="11" width="7" height="10" fill="#1d3a7a" stroke="${OL}" stroke-width="1.6"/><rect x="23.5" y="11" width="7" height="10" fill="#1d3a7a" stroke="${OL}" stroke-width="1.6"/>
    <rect x="9" y="4" width="14" height="24" rx="4" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <circle cx="16" cy="16" r="4.5" fill="#1a0a04" stroke="${OL}" stroke-width="1.4"/><circle cx="16" cy="16" r="2.4" fill="${a}"/>
    <path d="M12 7 V25" stroke="${G1}" stroke-width="1.2" stroke-linecap="round"/>`,
  // Skyhook Sentinel: the station's red eye.
  orbitLens: a => `
    <ellipse cx="16" cy="16" rx="14" ry="5" fill="none" stroke="${OL}" stroke-width="3.6"/>
    <ellipse cx="16" cy="16" rx="14" ry="5" fill="none" stroke="${G1}" stroke-width="1.6" stroke-dasharray="4 2"/>
    <circle cx="16" cy="16" r="9" fill="${G2}" stroke="${OL}" stroke-width="2"/>
    <circle cx="16" cy="16" r="5.6" fill="#0a1013" stroke="${OL}" stroke-width="1.4"/>
    <circle cx="16" cy="16" r="3" fill="${a}"/><circle cx="14.6" cy="14.6" r="1" fill="#fff"/>`,
});

// `accent` lets an arm tip pick up its damage-type colour; `dmg` picks the arm's tool head.
// Sized in em so it follows font-size.
export function partSVG(slot, accent, dmg) {
  return `<svg class="part-svg" viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true">${PART_ICONS[slot](accent || PART_ACCENT[slot], dmg)}</svg>`;
}
export function itemSVG(it) {
  const color = it.dmg ? DMG[it.dmg].color : undefined;
  if (it.sig && SIG_ICONS[it.sig])
    return `<svg class="part-svg sig-svg" viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true">${SIG_ICONS[it.sig](color || SIG_ACCENT[it.sig] || '#ffd36b')}</svg>`;
  return partSVG(it.slot, color, it.dmg);
}

const DMG_ICONS = {
  kinetic: c => `<circle cx="8" cy="8" r="5.3" fill="none" stroke="${c}" stroke-width="2.8" stroke-dasharray="2.08 2.08"/>
    <circle cx="8" cy="8" r="4.3" fill="${c}"/><circle cx="8" cy="8" r="1.7" fill="#111"/>`,
  thermal: c => `<path d="M8 1 C10.5 4 13 6 13 10 A5 5 0 0 1 3 10 C3 7.5 4.5 6 5.8 4 C6.5 6 7 7 8 8 C9 6 9.2 4 8 1 Z" fill="${c}"/>
    <path d="M8 9 C9.5 10.5 10.3 11.5 10.3 12.5 A2.3 2.3 0 0 1 5.7 12.5 C5.7 11.3 6.8 10.4 8 9 Z" fill="#ffe08a"/>`,
  electric: c => `<path d="M9.5 1 L3.5 9 H7.3 L6.3 15 L12.5 6.5 H8.8 Z" fill="${c}" stroke-linejoin="round"/>`,
  corrosive: c => `<path d="M8 1.5 C10 5 13 7.3 13 10.3 A5 5 0 0 1 3 10.3 C3 7.3 6 5 8 1.5 Z" fill="${c}"/>
    <circle cx="6.3" cy="10.5" r="1.3" fill="#fff" fill-opacity=".6"/>`,
  signal: c => `<circle cx="4" cy="12" r="1.9" fill="${c}"/>
    <path d="M4 7.5 A4.5 4.5 0 0 1 8.5 12 M4 3.5 A8.5 8.5 0 0 1 12.5 12" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
};
export function dmgSVG(dmg) {
  return `<svg class="dmg-svg" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true">${DMG_ICONS[dmg](DMG[dmg].color)}</svg>`;
}

// ===== Achievement medallions (Achievements page + unlock toast) =====
// A 48×48 gear-rimmed badge: the rim is bronze / silver / gold by tier, the disc is tinted by category
// and each achievement has its own glyph drawn on top (roughly inside 11..37). No gradients or ids, so
// many copies on one page never clash. Locked ones are greyed out in CSS; ??? ones get a question mark.
const AW = '#f4f7fa';
const ln = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 2.2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const sh = (d, c, w = 1.6) => `<path d="${d}" fill="${c}" stroke="${OL}" stroke-width="${w}" stroke-linejoin="round"/>`;
const dot = (x, y, r, c, w = 1.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${w ? ` stroke="${OL}" stroke-width="${w}"` : ''}/>`;
const P = (cx, cy, a, r) => `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
function gearD(cx, cy, ro, ri, n) {
  const st = 2 * Math.PI / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = i * st - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${P(cx, cy, a - st * .3, ri)} L${P(cx, cy, a - st * .18, ro)} L${P(cx, cy, a + st * .18, ro)} L${P(cx, cy, a + st * .3, ri)} `;
  }
  return d + 'Z';
}
function starD(cx, cy, ro, ri, n = 5) {
  let d = '';
  for (let i = 0; i < n * 2; i++) d += `${i ? 'L' : 'M'}${P(cx, cy, -Math.PI / 2 + i * Math.PI / n, i % 2 ? ri : ro)} `;
  return d + 'Z';
}
const gear = (cx, cy, ro, n, c) => sh(gearD(cx, cy, ro, ro * .78, n), c, 1.4) + dot(cx, cy, ro * .32, '#2a2f35', 1.2);
const hexD = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => `${i ? 'L' : 'M'}${P(cx, cy, i * Math.PI / 3, r)}`).join(' ') + 'Z';
const tyre = (cx, cy, r) => dot(cx, cy, r, '#2a2f35', 2) + dot(cx, cy, r * .52, '#c9d3dd', 1.4) + spokes(5, r * .14, r * .45, 1.3, '#5d6773', cx, cy) + dot(cx, cy, r * .14, '#5d6773', 0);
const RIM = { bronze: '#d08a52', silver: '#dfe6ee', gold: '#ffc93d' };
const ACH_DISC = { boss: '#5b2323', combat: '#5a3016', progress: '#173d5e', loot: '#3b2759', scrap: '#433d1c', outpost: '#2f3a45', hydro: '#1e4a2b',
  exped: '#4a3a1c', fw: '#16404a', hidden: '#2c2b3d' };
const ACH_TIER = { kills1: 'bronze', kills2: 'silver', lv10: 'bronze', lv25: 'silver', rollers1: 'bronze', mil: 'silver',
  lv75: 'silver', crawler1: 'bronze', crawler2: 'silver', trades: 'silver', patch1: 'bronze' };
// The Crawler from the side (tracked hauler, cab on the right), moved down by `dy`.
const crawler = (dy = 0) => `<g transform="translate(0 ${dy})">${sh('M12 17 H29 L34 23 V27 H12 Z', '#ffb020')}${sh('M28.5 18.8 L32 23 H28.5 Z', '#8fd3ff', 1)}
  ${sh('M10.5 27 H35.5 Q38.5 27 38.5 30.5 Q38.5 34 35.5 34 H10.5 Q7.5 34 7.5 30.5 Q7.5 27 10.5 27 Z', '#2a2f35')}
  ${[11.5, 17.5, 23.5, 29.5, 34.5].map(x => dot(x, 30.5, 1.7, '#9aa3ad', 1)).join('')}${ln('M15 20.5 H25', '#c47a12', 1.2)}</g>`;
const achText = (t, y, size = 9, c = AW) => `<text x="24" y="${y}" text-anchor="middle" font-family="Russo One, sans-serif" font-size="${size}" fill="${c}" stroke="${OL}" stroke-width=".6">${t}</text>`;
const crate = (x, y, s, c) => `${sh(`M${x} ${y} h${s} v${s} h${-s} Z`, c, 1.4)}<path d="M${x} ${y} L${x + s} ${y + s} M${x + s} ${y} L${x} ${y + s}" stroke="${OL}" stroke-width="1" opacity=".55"/>`;
const ACH_GLYPH = {
  // Chapter 2: Expeditions — the Crawler, its hauls, modules, contacts and trades.
  crawler1: () => `<path d="M9 15 Q16 9 24 13" fill="none" stroke="#ffd34d" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.4 2.2"/>${crawler(2)}`,
  crawler2: () => achText('25', 17) + crawler(3),
  crawler3: () => achText('100', 17) + crawler(3),
  mats: () => crate(11.5, 24, 12, '#a8774a') + crate(24.5, 24, 12, '#8fd3ff') + crate(18, 12, 12, '#5fd068'),
  module: () => `${ln('M14 34 L27 21', '#9aa3ad', 3)}${dot(30, 18, 6, '#c9d3dd', 1.6)}${dot(33, 15, 2.6, ACH_DISC.exped, 0)}
    ${[0, 1, 2, 3, 4].map(i => dot(13 + i * 2.2, 15 - (i % 2) * .6, .9, '#ffd34d', 0)).join('')}${dot(14, 34, 1.4, '#5d6773', 1)}`,
  contacts: () => `${ln('M18 36 L24 17 L30 36 M20.5 29 H27.5', '#9aa3ad', 1.6)}${dot(24, 15, 2.6, '#ff5a4e', 1.2)}
    <path d="M18 11 Q15 15 18 19 M30 11 Q33 15 30 19 M14.5 8.5 Q9.5 15 14.5 21.5 M33.5 8.5 Q38.5 15 33.5 21.5" fill="none" stroke="#8fd3ff" stroke-width="1.4" stroke-linecap="round"/>`,
  trades: () => `${ln('M12 19 H31', '#5fd068', 2.2)}${sh('M30 14.5 L36.5 19 L30 23.5 Z', '#5fd068', 1.2)}
    ${ln('M36 30 H17', '#ffb020', 2.2)}${sh('M18 25.5 L11.5 30 L18 34.5 Z', '#ffb020', 1.2)}`,
  // Chapter 2: Firmware — disks, tracks, keys, seals and rings.
  patch1: () => `${sh('M13 11.5 H31 L35 15.5 V36 H13 Z', '#3f7fd8')}${sh('M17 11.5 H29 V19 H17 Z', '#c9d3dd', 1.2)}${sh('M25 13 H27.5 V17.5 H25 Z', '#3f7fd8', .8)}
    ${sh('M16.5 24 H31.5 V36 H16.5 Z', AW, 1.2)}<path d="M19 28 H29 M19 31.5 H27" stroke="#8b97a4" stroke-width="1.1" stroke-linecap="round"/>`,
  track10: () => [0, 1, 2, 3, 4].map(i => sh(`M${12 + i * 5} 36 V${30 - i * 3.6} H${15.6 + i * 5} V36 Z`, i === 4 ? '#ffd34d' : '#5fe07a', 1.1)).join('')
    + achText('MAX', 16, 7.5, '#ffd34d'),
  keys: () => `${dot(18, 19, 6.5, '#ffc93d', 1.6)}${dot(18, 19, 2.3, ACH_DISC.fw, 1)}${ln('M22.5 23.5 L34.5 35.5', '#ffc93d', 2.6)}
    ${ln('M29.5 30.5 L27 33 M32.5 33.5 L30.5 35.5', '#ffc93d', 2)}`,
  hazards: () => `${sh('M24 10.5 L35 15 V23 C35 29.5 30.5 33.5 24 37 C17.5 33.5 13 29.5 13 23 V15 Z', '#5d6773', 1.8)}
    ${dot(19.5, 20, 2.6, '#5fd068', 1.1)}${dot(28.5, 20, 2.6, '#ffd34d', 1.1)}${dot(24, 28, 2.6, '#8fd3ff', 1.1)}`,
  ring: () => [[13, '#ffc93d'], [10, '#8fd3ff'], [7, '#5fe07a'], [4, '#ff8c2a']].map(([r, c]) =>
    `<circle cx="24" cy="24" r="${r}" fill="none" stroke="${OL}" stroke-width="3.6"/><circle cx="24" cy="24" r="${r}" fill="none" stroke="${c}" stroke-width="1.6"/>`).join('') + dot(24, 24, 1.6, AW, 0),
  // Chapter 2: combat and progress.
  elites2: () => `${sh(starD(24, 23, 11, 4.7), '#8fd3ff', 1.8)}<text x="24" y="27.5" text-anchor="middle" font-family="Russo One, sans-serif" font-size="8.5" fill="${OL}">II</text>`,
  kills4: () => `${sh('M11 36 V23 L17 27 V23 L23 27 V23 L28 26.5 V13 H34 V36 Z', '#8b95a1', 1.7)}
    ${dot(31, 9.5, 2, '#c9d3dd', 1)}${dot(35, 7.5, 1.4, '#c9d3dd', 1)}${sh('M14 30 h3 v3 h-3 Z M20 30 h3 v3 h-3 Z', '#ffd34d', .8)}${gear(30.5, 31, 3.6, 7, '#5fd068')}`,
  lv75: () => `${ln('M13.5 31 A11.5 11.5 0 1 1 34.5 31', '#c9d3dd', 2.4)}${ln('M31 20 A11.5 11.5 0 0 1 34.5 31', '#ff3b3b', 2.4)}
    ${ln('M24 28 L31.5 21', AW, 1.8)}${dot(24, 28, 2.2, '#5d6773', 1.2)}`,
  lv100: () => `${ln('M19 13 V16 M24 13 V16 M29 13 V16 M19 32 V35 M24 32 V35 M29 32 V35 M13 19 H16 M13 24 H16 M13 29 H16 M32 19 H35 M32 24 H35 M32 29 H35', '#ffd34d', 1.2)}
    ${sh('M16 16 H32 V32 H16 Z', '#3a4550', 1.8)}${achText('100', 27.5, 7.5, '#5fe07a')}`,
  lifer: () => `${sh('M12 33 C11 26 16 20 22 19 C29 18 36 22 36 29 C36 34 31 36 24 36 C17 36 12.5 35.5 12 33 Z', '#8b95a1', 1.7)}
    <path d="M17 26 q2 -2 4 0 M26 24 l2.5 -1" stroke="${OL}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".5"/>
    ${sh('M24 16 C22 12 17 13 19 16.5 L24 21 L29 16.5 C31 13 26 12 24 16 Z', '#ff5a7a', 1.2)}`,
  // Bosses: one trophy per boss, drawn after it.
  // Chapter 2 (plan C2.0): Jackknife's cab, the Archivist's drawers, Mother Thorn's rose, the dish, the station.
  boss5: () => `${sh('M11 33 V21 Q12 17 16 17 H25 V33 Z', '#3f7fd8')}${sh('M25 21 H37 V33 H25 Z', '#c9d3dd')}
    ${sh('M14 20 H21 V26 H13.5 Z', '#0a1013', 1.2)}${dot(16, 34, 3.2, '#2a2f35')}${dot(31, 34, 3.2, '#2a2f35')}${ln('M20 17 V11', '#6b7680', 1.6)}`,
  boss6: () => `${sh('M15 11 H33 V37 H15 Z', '#a9bccb')}${sh('M17.5 14 H30.5 V21 H17.5 Z', '#7e98ac', 1.2)}${sh('M17.5 23 H30.5 V30 H17.5 Z', '#7e98ac', 1.2)}
    ${ln('M22 17.5 H26 M22 26.5 H26', '#2e4256', 1.6)}<path d="M15 11 l2 4 l2 -4 l2 3 l2 -3 l2 4 l2 -4 l2 3 l2 -3 l2 4 l1 -4" fill="#e8f8ff" stroke="${OL}" stroke-width="1" stroke-linejoin="round"/>`,
  boss7: () => `${ln('M24 26 C23 30 25 33 24 37', '#4f8a2e', 2)}${sh('M24 30 q5 -4 8 -1 q-4 3 -8 1 Z', '#5fe07a', 1.1)}
    ${sh('M24 10 C30 10 33 15 31 20 C29 25 19 25 17 20 C15 15 18 10 24 10 Z', '#d9325a')}
    <path d="M20 15 C22 12 26 12 28 15 M19.5 19 C22 22 26 22 28.5 19" fill="none" stroke="${OL}" stroke-width="1.1" stroke-linecap="round"/>`,
  boss8: () => `${ln('M24 25 L18 37 M24 25 L30 37', '#7d8896', 1.8)}
    ${sh('M11 20 Q24 32 37 14 Q24 22 11 20 Z', '#a9b2d8')}${ln('M24 21 L28 12', '#c9d3dd', 1.4)}${dot(28.5, 11.5, 2, '#ffd35e')}
    <path d="M33 26 q3 -3 2 -7 M36 28 q5 -5 3 -11" fill="none" stroke="#c8d0ff" stroke-width="1.4" stroke-linecap="round"/>`,
  boss9: () => `${sh('M8 19 H17 V29 H8 Z', '#1d3a7a', 1.2)}${sh('M31 19 H40 V29 H31 Z', '#1d3a7a', 1.2)}${ln('M17 24 H31', '#6b7680', 1.4)}
    ${dot(24, 24, 7.5, '#dfe6ee')}${dot(24, 24, 3.4, '#ff4d4d', 1.2)}${ln('M24 16.5 V11', '#6b7680', 1.4)}${dot(24, 10.5, 1.6, '#ffd35e', 0)}`,
  boss0: () => `<path d="M12 36 L13.5 32 L15 36 L16.5 31.5 L18 36 M30 36 L31.5 32 L33 36 L34.5 31 L36 36" fill="none" stroke="#5fd068" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    ${ln('M28 24 L34 13 M32 13 H37', '#9aa3ad', 1.8)}${sh('M17 19 H26 V24 H17 Z', '#6b7680')}${sh('M13 24 H32 L34 30 H11 Z', '#d94a3a')}
    ${dot(15.5, 31, 3.2, '#2a2f35')}${dot(29.5, 31, 3.2, '#2a2f35')}${dot(15.5, 31, 1.1, '#c9d3dd', 0)}${dot(29.5, 31, 1.1, '#c9d3dd', 0)}`,
  boss1: () => `${sh('M24 31 V23 C20 23 15.5 20 13 14 C17 16.5 21 16.8 24 19 C27 16.8 31 16.5 35 14 C32.5 20 28 23 24 23', '#4b8fb8')}
    <path d="M11 32 q3.25 -3 6.5 0 t6.5 0 t6.5 0 t6.5 0" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>
    <path d="M11 32 q3.25 -3 6.5 0 t6.5 0 t6.5 0 t6.5 0" fill="none" stroke="#8fd3ff" stroke-width="2" stroke-linecap="round"/>
    <path d="M15 36 q3 -2.4 6 0 t6 0 t6 0" fill="none" stroke="#8fd3ff" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>`,
  boss2: () => `${sh('M24 19 C20 11 13.5 14.5 19.5 19 Z', '#ffd34d')}${sh('M24 19 C28 11 34.5 14.5 28.5 19 Z', '#ffd34d')}
    ${sh('M15 23 H33 V36 H15 Z', '#c8322e')}${sh('M13 18.5 H35 V23.5 H13 Z', '#e0443d')}
    <path d="M22 18.5 H26 V36 H22 Z" fill="#ffd34d" stroke="${OL}" stroke-width="1.2"/>`,
  boss3: () => `${ln('M20 26 C20 30 17 32 14.5 35.5 M24 26 V37 M28 26 C28 30 31 32 33.5 35.5 M24 31 L20.5 34.5 M24 31 L27.5 34.5', '#a8774a', 1.8)}
    ${ln('M14 15.5 H16 M14 19.5 H16 M14 23.5 H16 M32 15.5 H34 M32 19.5 H34 M32 23.5 H34', '#c9d3dd', 1.2)}
    ${sh('M16 11.5 H32 V27 H16 Z', '#3a4550')}${sh('M19.5 15 H28.5 V23.5 H19.5 Z', '#ff7ad9', 1.2)}
    <path d="M22 17.5 C23 16.5 25 16.5 26 17.5 M22 21 C23 20 25 20 26 21" fill="none" stroke="${OL}" stroke-width="1" stroke-linecap="round"/>`,
  boss4: () => {
    let d = '';
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3 + Math.PI / 2;
      d += `M${P(24, 24, a, 12)} L${P(24, 24, a + Math.PI, 12)} `;
      for (const k of [1, -1]) {
        const tip = (24 + Math.cos(a) * k * 7.5), tipY = (24 + Math.sin(a) * k * 7.5), b = k > 0 ? a : a + Math.PI;
        d += `M${P(tip, tipY, b + 2.4, 3.6)} L${tip.toFixed(2)} ${tipY.toFixed(2)} L${P(tip, tipY, b - 2.4, 3.6)} `;
      }
    }
    return ln(d, '#bfe9ff', 2) + dot(24, 24, 2.4, AW, 1.2);
  },
  mastery: () => `${sh('M15.5 10.5 H21 L25 22 H19.5 Z', '#4aa8ff', 1.4)}${sh('M27 10.5 H32.5 L28.5 22 H23 Z', '#ff5a4e', 1.4)}
    ${dot(24, 28.5, 8, '#ffc93d', 1.8)}${dot(24, 28.5, 5.6, 'none', 0)}<circle cx="24" cy="28.5" r="5.8" fill="none" stroke="#b8860b" stroke-width="1"/>
    <text x="24" y="31.4" text-anchor="middle" font-family="Russo One, sans-serif" font-size="8" fill="${OL}">IV</text>`,
  // Combat
  kills1: () => `${sh(hexD(24, 24, 11), '#9aa3ad', 1.8)}${dot(24, 24, 4.6, '#2a2f35', 1.4)}
    <path d="M15.5 17 L20 20.5 L17.5 23 L21.5 26.5" fill="none" stroke="${OL}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 31 L28 28" stroke="${OL}" stroke-width="1.4" stroke-linecap="round"/>`,
  kills2: () => gear(29, 19, 7.5, 8, '#c9d3dd') + gear(18.5, 28, 8.5, 9, '#9aa3ad') + sh('M28 31 L33 28 L35.5 32.5 L30.5 35.5 Z', '#7d8896', 1.3),
  kills3: () => `${ln('M14 10.5 L17 14 M17 14 L20 15 M20 15 L22.5 18 M22.5 18 L25.5 19', '#9aa3ad', 1.6)}
    ${dot(28.5, 26, 9.5, '#3a4048', 2)}<path d="M23.5 21.5 A6.5 6.5 0 0 1 30 19.8" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    ${ln('M12 25 L16 26.5 M11.5 31 L16 30.5 M14 36 L17.5 33.5', '#ffd34d', 1.4)}`,
  crits: () => `<circle cx="24" cy="24" r="10" fill="none" stroke="${OL}" stroke-width="4.6"/><circle cx="24" cy="24" r="10" fill="none" stroke="#ff5a4e" stroke-width="2.4"/>
    ${ln('M24 10 V15 M24 33 V38 M10 24 H15 M33 24 H38', '#ff5a4e', 2)}${sh(starD(24, 24, 6.5, 2.2, 4), '#ffd34d', 1.2)}`,
  elites: () => `<circle cx="24" cy="24" r="12.5" fill="none" stroke="#ff8c2a" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="3 2.4"/>
    ${sh(starD(24, 24.8, 11, 4.7), '#ffc93d', 1.8)}<path d="M20.5 21.5 L23 20" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>`,
  // Progress
  lv10: () => ln('M18 16.8 A9.5 9.5 0 1 0 30 16.8', '#5fe07a', 2.6) + ln('M24 11.5 V23', '#5fe07a', 2.6),
  lv25: () => `${sh('M12.5 16.5 H33 V31.5 H12.5 Z', '#1b2228', 1.8)}${sh('M33 20.5 H36.5 V27.5 H33 Z', '#9aa3ad', 1.4)}
    <rect x="15" y="19" width="4.4" height="10" fill="#5fe07a"/><rect x="20.6" y="19" width="4.4" height="10" fill="#5fe07a"/><rect x="26.2" y="19" width="4.4" height="10" fill="#5fe07a"/>
    ${sh('M24.5 12 L19.5 25 H23.5 L21.5 36 L28.5 22 H24.5 L27 12 Z', '#ffd34d', 1.3)}`,
  lv50: () => `${ln('M19 13 V16 M24 13 V16 M29 13 V16 M19 32 V35 M24 32 V35 M29 32 V35 M13 19 H16 M13 24 H16 M13 29 H16 M32 19 H35 M32 24 H35 M32 29 H35', '#c9d3dd', 1.2)}
    ${sh('M16 16 H32 V32 H16 Z', '#3a4550', 1.8)}<g transform="translate(17.6 16.2) scale(.8)">${DMG_ICONS.thermal('#ff8c2a')}</g>`,
  // Loot: rarity-coloured finds, then the signature collection.
  mil: () => `${sh('M13 17 H35 V34 H13 Z', '#2f5f8f', 1.8)}${sh('M12 14 H36 V18.5 H12 Z', '#3d74aa', 1.6)}
    <path d="M13 22.5 H35 M13 29 H35" stroke="${OL}" stroke-width="1.1" opacity=".7"/>${sh(starD(24, 26, 6, 2.5), AW, 1)}`,
  proto: () => `${sh('M21 11.5 H27 V19 L34 32 Q35 36 31.5 36 H16.5 Q13 36 14 32 L21 19 Z', '#26303a', 1.8)}
    <path d="M17.2 27 H30.8 L33.2 31.8 Q34 34.6 31.3 34.6 H16.7 Q14 34.6 14.8 31.8 Z" fill="#ff8c2a"/>
    ${dot(21, 30.5, 1.4, '#ffd8a8', 0)}${dot(26.5, 24.5, 1.1, '#ff8c2a', 0)}${dot(24.5, 20.5, .8, '#ff8c2a', 0)}${ln('M19.5 11.5 H28.5', '#9aa3ad', 1.4)}`,
  precursor: () => `${sh('M24 10.5 L36.5 35 H11.5 Z', '#3a1618', 1.8)}<path d="M24 14 L33.5 33 H14.5 Z" fill="none" stroke="#ff3b3b" stroke-opacity=".45" stroke-width="1"/>
    ${sh('M16.5 26.5 Q24 19 31.5 26.5 Q24 34 16.5 26.5 Z', '#f2dccc', 1.3)}${dot(24, 26.5, 3, '#ff3b3b', 1)}${dot(24, 26.5, 1, OL, 0)}`,
  sigs: () => [0, 1, 2, 3, 4].map(i => {
    const [x, y] = P(24, 24.5, -Math.PI / 2 + i * 2 * Math.PI / 5, 9.5).split(' ').map(Number);
    return sh(`M${x} ${y - 4} L${x + 3} ${y} L${x} ${y + 4} L${x - 3} ${y} Z`, ['#5fd068', '#4ea8ff', '#ff8c2a', '#ff3b3b', '#c47bff'][i], 1.2);
  }).join('') + sh(starD(24, 24.5, 4, 1.4, 4), '#ffd34d', 1),
  // Rollers & salvage
  rollers1: () => `${tyre(24, 24, 11)}<path d="M15 15 L19 20 L17.5 22 L21 25" fill="none" stroke="#ffd34d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  rollers2: () => `${sh('M24 14 H34 V24.5 H24 Z', '#ffb020', 1.6)}${sh('M26 16 H32 V21 H26 Z', '#8fd3ff', 1.1)}${sh('M17 24 H36 V30 H17 Z', '#e09a1a', 1.6)}
    ${sh('M10.5 22 H24.5 V36 H10.5 Z', '#8b95a1', 1.8)}<path d="M13.5 24 V34 M17.5 24 V34 M21.5 24 V34" stroke="${OL}" stroke-width="1" opacity=".55"/>${dot(32, 32, 4, '#2a2f35', 1.6)}${dot(32, 32, 1.3, '#c9d3dd', 0)}`,
  rush: () => `${ln('M10.5 19 H17 M9.5 24 H15.5 M10.5 29 H17', '#ff8c2a', 1.8)}${tyre(27, 24, 10)}
    <path d="M18.5 15.5 A12 12 0 0 0 18.5 32.5" fill="none" stroke="#ffd34d" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.5 2.2"/>`,
  salvage: () => `${ln('M14.5 22 A10 10 0 0 1 31 16.5', '#5fd068', 2.4)}${sh('M33.5 12.5 L33.5 20.5 L26.5 18.5 Z', '#5fd068', 1.3)}
    ${ln('M33.5 26 A10 10 0 0 1 17 31.5', '#5fd068', 2.4)}${sh('M14.5 35.5 L14.5 27.5 L21.5 29.5 Z', '#5fd068', 1.3)}
    ${sh(hexD(24, 24, 4.6), '#c9d3dd', 1.3)}${dot(24, 24, 1.6, '#2a2f35', 0)}`,
  // Outpost
  retune: () => {
    let t = '';
    for (let i = 0; i <= 8; i++) { const a = Math.PI * .75 + i * Math.PI * 1.5 / 8; t += `M${P(24, 25, a, 11)} L${P(24, 25, a, 13.2)} `; }
    return `<path d="${t}" stroke="#ffd34d" stroke-width="1.6" stroke-linecap="round"/>${sh(gearD(24, 25, 9, 8.1, 14), '#5d6773', 1.6)}${dot(24, 25, 6.8, '#3a4550', 1.2)}
      ${ln(`M24 25 L${P(24, 25, -Math.PI * .2, 6)}`, '#ffd34d', 1.8)}${dot(24, 25, 1.4, '#ffd34d', 0)}`;
  },
  reforge: () => `${sh('M12.5 23 H34 C34 26 31 27 28.5 27 V30 H31.5 V34.5 H16 V30 H19.5 V27 C15.5 27 12.5 26 12.5 23 Z', '#5d6773', 1.8)}
    ${ln('M30.5 10 L23 18.5', '#a8774a', 2.2)}${sh('M25.5 9.5 L31.5 14.5 L34.5 11 L28.5 6 Z', '#9aa3ad', 1.5)}
    ${ln('M17 19.5 L15 16.5 M20.5 18.5 L20 15 M14 21.5 L11.5 20', '#ffd34d', 1.2)}`,
  fuse: () => [0, 60, 120].map(r => `<ellipse cx="24" cy="24" rx="12" ry="4.6" transform="rotate(${r} 24 24)" fill="none" stroke="${OL}" stroke-width="3.6"/>`).join('')
    + [0, 60, 120].map(r => `<ellipse cx="24" cy="24" rx="12" ry="4.6" transform="rotate(${r} 24 24)" fill="none" stroke="#ffb020" stroke-width="1.6"/>`).join('')
    + dot(24, 24, 3.6, '#ff5a4e', 1.4) + dot(35.5, 24, 1.6, '#8fd3ff', 1),
  builder: () => `${ln('M30.5 36 V11.5 M19.5 12 H37 M34.5 12 V19', '#ffb020', 1.6)}${sh('M32.5 18.5 H36.5 V21.5 H32.5 Z', '#9aa3ad', 1.1)}
    ${sh('M12 21.5 H27 V36 H12 Z', '#8b95a1', 1.8)}
    <path d="M15 24.5 h3 v3 h-3 Z M21 24.5 h3 v3 h-3 Z M15 30 h3 v3 h-3 Z" fill="#ffd34d" stroke="${OL}" stroke-width=".8"/>${sh('M21 30 h3 V36 h-3 Z', '#5d6773', .8)}`,
  // Hydroponics
  harvest: () => `${ln('M24 28 V19', '#4caf50', 2)}${sh('M24 21 C19 21 15.5 18 15 13 C20 13 23.5 15.5 24 21 Z', '#5fd068', 1.4)}
    ${sh('M24 19 C28.5 18.5 32.5 15.5 33 11 C28 11 24.5 14 24 19 Z', '#5fd068', 1.4)}${sh('M15.5 27 H32.5 L30.5 36 H17.5 Z', '#c4521f', 1.6)}${sh('M14.5 26 H33.5 V29 H14.5 Z', '#d9692e', 1.4)}`,
  hybrid: () => `${ln('M18 12 C31 18 17 30 30 36', '#5fd068', 2)}${ln('M30 12 C17 18 31 30 18 36', '#ff7ad9', 2)}
    <path d="M20.5 15.6 H27.5 M22.5 19.8 H25.5 M22.5 28.2 H25.5 M20.5 32.4 H27.5" stroke="#e8ebef" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>`,
  grafts: () => `${ln('M13 35 L23.5 24.5', '#8a5a34', 2.6)}${ln('M24.5 23.5 L34 13', '#6fae3f', 2.4)}
    <g transform="rotate(-45 24 24)">${sh('M20.5 21 H27.5 V27 H20.5 Z', '#ffb020', 1.3)}<path d="M22.8 21 V27 M25.2 21 V27" stroke="${OL}" stroke-width=".8" opacity=".6"/></g>
    ${sh('M30 16.5 C31 12 35 10 37 11 C36.5 14.5 33.5 17 30 16.5 Z', '#5fd068', 1.2)}`,
  book: () => `${sh('M14 11.5 H32 Q34 11.5 34 13.5 V36 H16 Q14 36 14 34 Z', '#2f7a3e', 1.8)}${sh('M16.5 32 H34 V36 H16.5 Q14.5 36 14.5 34 Q14.5 32 16.5 32 Z', '#efe6cf', 1.2)}
    ${ln('M17.5 11.5 V32', '#1f5a2c', 1)}${sh('M25 28.5 C20 27 19.5 20 25 15.5 C30.5 20 30 27 25 28.5 Z', '#8fe39a', 1.2)}<path d="M25 18 V28" stroke="#1f5a2c" stroke-width="1"/>`,
  // Hidden
  flawless: () => `${sh('M24 10.5 L35 15 V23 C35 29.5 30.5 33.5 24 37 C17.5 33.5 13 29.5 13 23 V15 Z', '#4aa8ff', 1.8)}
    <path d="M24 13.5 L32 16.8 V23 C32 27.8 28.8 31 24 33.8 Z" fill="#fff" fill-opacity=".14"/>${sh(starD(24, 23.5, 6.5, 2.3, 4), AW, 1.1)}`,
  stubborn: () => `${ln('M30.5 15 A10.5 10.5 0 1 0 34.5 24', '#ff8c2a', 2.6)}${sh('M27 10.5 L35.5 12.5 L30 19.5 Z', '#ff8c2a', 1.3)}
    <text x="24" y="28" text-anchor="middle" font-family="Russo One, sans-serif" font-size="10" fill="${AW}" stroke="${OL}" stroke-width=".6">25</text>`,
  veteran: () => `${sh('M14.5 10.5 H33.5 V13.5 H14.5 Z', '#a8774a', 1.4)}${sh('M14.5 34.5 H33.5 V37.5 H14.5 Z', '#a8774a', 1.4)}
    ${sh('M17 13.5 H31 C31 19.5 25.5 21.5 25.5 24 C25.5 26.5 31 28.5 31 34.5 H17 C17 28.5 22.5 26.5 22.5 24 C22.5 21.5 17 19.5 17 13.5 Z', '#cfe8f5', 1.4)}
    <path d="M19.5 17 H28.5 C27.5 19.5 24.5 20.5 24 23 C23.5 20.5 20.5 19.5 19.5 17 Z M18.5 34.5 C19 31 22 30 24 28.5 C26 30 29 31 29.5 34.5 Z" fill="#ffc93d"/>`,
};
const ACH_SECRET = () => `<text x="24" y="31.5" text-anchor="middle" font-family="Russo One, sans-serif" font-size="21" fill="#8b97a4" stroke="${OL}" stroke-width="1.2">?</text>`;
// `secret` draws the ??? badge instead of the glyph (a hidden achievement not earned yet).
export function achSVG(a, secret = false) {
  const rim = RIM[ACH_TIER[a.id] || 'gold'];
  return `<svg class="ach-svg" viewBox="0 0 48 48" aria-hidden="true">
    <path d="${gearD(24, 24, 23, 20.2, 16)}" fill="${secret ? '#4a525c' : rim}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="17.8" fill="${secret ? '#1b2026' : ACH_DISC[a.cat]}" stroke="${OL}" stroke-width="1.6"/>
    <path d="M10.5 20 A14.3 14.3 0 0 1 37.5 20" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="3" stroke-linecap="round"/>
    ${secret ? ACH_SECRET() : (ACH_GLYPH[a.id] || ACH_SECRET)()}</svg>`;
}

// ===== Scrap rollers (plan 3.5) =====
// Junk that rolls across the scene toward the drone, one kind per zone. Round rollers spin as a whole
// (`.r-spin`); the cart stays level and spins its castors. rollers.js rotates every `.r-spin`.
// Round ones sit in a 64×64 box (centre 32,32), the cart in 76×64; the ground is the bottom edge.
const ray = (cx, cy, a, r) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
const spokes = (n, r0, r1, w, c, cx = 32, cy = 32) => Array.from({ length: n }, (_, i) => {
  const a = -Math.PI / 2 + i * 2 * Math.PI / n;
  return `<path d="M${ray(cx, cy, a, r0)} L${ray(cx, cy, a, r1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
}).join('');
function trefoil(cx, cy, r) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffd400" stroke="${OL}" stroke-width="2"/>`;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / 3, w = .5, R = r * .82, rr = r * .28;
    s += `<path d="M${ray(cx, cy, a - w, rr)} L${ray(cx, cy, a - w, R)} A${R} ${R} 0 0 1 ${ray(cx, cy, a + w, R)} L${ray(cx, cy, a + w, rr)}Z" fill="${OL}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * .16}" fill="${OL}"/>`;
}
const ROLLERS = {
  // Suburb Ruins: a bald tyre with a dented chrome hubcap.
  tire: u => `<defs><radialGradient id="${u}h" cx=".38" cy=".35" r=".8"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".55" stop-color="#a9b5c1"/><stop offset="1" stop-color="#5d6773"/></radialGradient></defs>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="#2a2f35" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="26.5" fill="none" stroke="#4a525c" stroke-width="4" stroke-dasharray="4 3.2"/>
      <circle cx="32" cy="32" r="19" fill="#1b1f24" stroke="${OL}" stroke-width="2"/>
      <circle cx="32" cy="32" r="16.5" fill="url(#${u}h)" stroke="${OL}" stroke-width="2.2"/>
      ${spokes(5, 6, 14, 4.5, OL)}${spokes(5, 6, 14, 2, '#e3e8ef')}
      <circle cx="32" cy="32" r="6" fill="#7d8896" stroke="${OL}" stroke-width="2"/>
      <circle cx="32" cy="32" r="2.2" fill="${OL}"/>
      <path d="M21 26 A12 12 0 0 1 28 20" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/>
      <path d="M44 41 l-4 -1 l1.5 4 Z" fill="#b0532a" opacity=".85"/>
      <path d="M12 20 A23 23 0 0 1 22 10" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="2.5" stroke-linecap="round"/>
    </g>`,
  // Flooded Metro: a loose manhole cover rolling on its edge, wet and rusty.
  manhole: u => `<defs><radialGradient id="${u}m" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#6f8a90"/><stop offset=".6" stop-color="#3d5056"/><stop offset="1" stop-color="#22302f"/></radialGradient></defs>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="url(#${u}m)" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="24" fill="none" stroke="${OL}" stroke-opacity=".55" stroke-width="2"/>
      <circle cx="31.3" cy="31.3" r="24" fill="none" stroke="#9fc4c8" stroke-opacity=".3" stroke-width="1"/>
      <circle cx="32" cy="32" r="15" fill="none" stroke="${OL}" stroke-opacity=".55" stroke-width="2"/>
      <path d="M32 8 V56 M8 32 H56" stroke="${OL}" stroke-opacity=".55" stroke-width="2"/>
      ${[[24, 20], [40, 20], [20, 40], [44, 40], [32, 47], [32, 17]].map(([x, y]) =>
        `<rect x="${x - 2}" y="${y - 2}" width="4" height="4" rx="1" fill="#22302f" stroke="#86a6aa" stroke-opacity=".4" stroke-width=".8"/>`).join('')}
      <rect x="26" y="29" width="12" height="6" rx="1.5" fill="#1c2626" stroke="${OL}" stroke-width="1.5"/>
      <ellipse cx="18" cy="16" rx="2.6" ry="1.7" fill="${OL}" transform="rotate(-40 18 16)"/>
      <ellipse cx="46" cy="48" rx="2.6" ry="1.7" fill="${OL}" transform="rotate(-40 46 48)"/>
      <path d="M44 14 q4 3 3 8 q-3 -2 -5 -1 Z" fill="#b0532a" opacity=".75"/>
      <path d="M13 44 q2 4 6 5" fill="none" stroke="#b0532a" stroke-opacity=".7" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M11 22 A22 22 0 0 1 22 10" fill="none" stroke="#d6f6ff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>
    </g>
    <path d="M62 44 q-3 4 0 6 q3 -2 0 -6 Z M68 52 q-2 3 0 4.5 q2 -1.5 0 -4.5 Z" fill="#8fe0ff" fill-opacity=".75" stroke="${OL}" stroke-width=".8"/>`,
  // Dead Mall: a runaway shopping cart. The basket stays level; its castors spin.
  cart: u => `<defs><linearGradient id="${u}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e8ef"/><stop offset="1" stop-color="#7d8896"/></linearGradient></defs>
    <path d="M70 10 L63 10 L56 42" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M70 10 L63 10 L56 42" fill="none" stroke="#a9b5c1" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="66" y="6" width="9" height="7" rx="3" fill="#ff5c9a" stroke="${OL}" stroke-width="2"/>
    <path d="M14 18 l6 -9 l8 3 l-3 6 Z" fill="#ff8fe0" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M31 17 l3 -10 l9 2 l-2 8 Z" fill="#8fd0ff" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M3 14 H61 L55 42 H12 Z" fill="#14181d66" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M12 14 L17 42 M21 14 L24.5 42 M30 14 L32 42 M39 14 L39.5 42 M48 14 L47 42 M57 14 L54 42 M6 21 H59.5 M8.5 28 H58 M10.5 35 H56.5" stroke="#a9b5c1" stroke-opacity=".75" stroke-width="1.3"/>
    <path d="M3 14 H61 L55 42 H12 Z" fill="none" stroke="url(#${u}c)" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M12 42 L14 49 H54 L55 42" fill="none" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M12 42 L14 49 H54 L55 42" fill="none" stroke="#a9b5c1" stroke-width="2.2" stroke-linejoin="round"/>
    ${[19, 49].map(x => `<path d="M${x} 49 V52" stroke="${OL}" stroke-width="3"/>
    <g class="r-spin"><circle cx="${x}" cy="57" r="6.5" fill="#2a2f35" stroke="${OL}" stroke-width="2.2"/><path d="M${x - 4.5} 57 H${x + 4.5}" stroke="#a9b5c1" stroke-width="1.6"/><circle cx="${x}" cy="57" r="2.2" fill="#a9b5c1" stroke="${OL}" stroke-width="1"/></g>`).join('')}`,
  // Server Farm: a magnetic data-tape reel, unspooling behind it as it goes.
  reel: u => `<defs><radialGradient id="${u}t"><stop offset=".5" stop-color="#2e1d14"/><stop offset="1" stop-color="#6b4228"/></radialGradient></defs>
    <path d="M40 61 C50 64 56 59 64 62 S78 63 86 61" fill="none" stroke="#6b4228" stroke-width="2.2" stroke-linecap="round"/>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="#173326" fill-opacity=".92" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="22" fill="url(#${u}t)" stroke="${OL}" stroke-width="1.5"/>
      ${[0, 1, 2].map(i => { const a0 = i * 2.094 - 1.25, a1 = a0 + 1.05;
        return `<path d="M${ray(32, 32, a0, 12)} L${ray(32, 32, a0, 25)} A25 25 0 0 1 ${ray(32, 32, a1, 25)} L${ray(32, 32, a1, 12)} A12 12 0 0 0 ${ray(32, 32, a0, 12)} Z" fill="#6bffa8" fill-opacity=".14" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>`; }).join('')}
      <circle cx="32" cy="32" r="27" fill="none" stroke="#6bffa8" stroke-opacity=".45" stroke-width="1.2"/>
      <circle cx="32" cy="32" r="9" fill="#a9b5c1" stroke="${OL}" stroke-width="2"/>
      ${spokes(3, 3.5, 7.5, 2.4, OL)}
      <circle cx="32" cy="32" r="2.6" fill="${OL}"/>
      <circle cx="52" cy="19" r="2" fill="#6bffa8" stroke="${OL}" stroke-width="1"/>
      <path d="M12 20 A22 22 0 0 1 22 10" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    </g>`,
  // Reactor Zone: a waste drum on its side — its end cap and trefoil roll past, oozing.
  drum: u => `<defs><radialGradient id="${u}d" cx=".38" cy=".34" r=".8"><stop offset="0" stop-color="#fff07a"/><stop offset=".6" stop-color="#e2c21c"/><stop offset="1" stop-color="#8a7410"/></radialGradient>
      <radialGradient id="${u}g"><stop offset=".55" stop-color="#e4ff5c" stop-opacity=".5"/><stop offset="1" stop-color="#e4ff5c" stop-opacity="0"/></radialGradient></defs>
    <circle cx="32" cy="32" r="38" fill="url(#${u}g)"/>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="url(#${u}d)" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="25" fill="none" stroke="${OL}" stroke-opacity=".6" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="21.5" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/>
      ${trefoil(32, 32, 14)}
      <circle cx="48" cy="16" r="3" fill="#7d8896" stroke="${OL}" stroke-width="1.8"/>
      <path d="M11 41 q-1 6 3 9 q2 -5 -3 -9 Z M19 50 q1 5 5 6 q0 -4 -5 -6 Z" fill="#9dff3c" stroke="${OL}" stroke-width="1.2"/>
      <path d="M40 8.5 l4 1 l-1 3 Z M13 22 l-2 3 l3 1 Z" fill="#8a4a1a" opacity=".8"/>
      <path d="M12 21 A22 22 0 0 1 22 10" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,
  // Highway Graveyard: a chrome hubcap off a big rig, rolling on its rim.
  hubcap: u => `<defs><radialGradient id="${u}h" cx=".36" cy=".32" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c9d3dd"/><stop offset="1" stop-color="#5d6773"/></radialGradient></defs>
    <g class="r-spin">
      <circle cx="32" cy="32" r="28" fill="url(#${u}h)" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="22" fill="none" stroke="${OL}" stroke-opacity=".45" stroke-width="2"/>
      ${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<circle cx="${ray(32, 32, a, 25).split(' ')[0]}" cy="${ray(32, 32, a, 25).split(' ')[1]}" r="1.6" fill="${OL}" opacity=".6"/>`; }).join('')}
      ${spokes(8, 9, 20, 3, '#7d8896')}
      <circle cx="32" cy="32" r="9" fill="#e3e8ef" stroke="${OL}" stroke-width="2"/>
      <path d="M28 30 h8 M28 34 h8" stroke="${OL}" stroke-width="1.6"/>
      <path d="M44 18 l3 5 l-5 -1 Z" fill="#b0532a" opacity=".8"/>
      <path d="M12 22 A22 22 0 0 1 22 10" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,
  // Frozen Data Vault: a snowball with a tape reel and wires frozen inside.
  snowball: u => `<defs><radialGradient id="${u}s" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#d6ecfa"/><stop offset="1" stop-color="#8fb6d0"/></radialGradient></defs>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="url(#${u}s)" stroke="${OL}" stroke-width="3"/>
      <circle cx="27" cy="36" r="10" fill="#6b4228" fill-opacity=".45" stroke="${OL}" stroke-opacity=".5" stroke-width="1.6"/>
      <circle cx="27" cy="36" r="3.5" fill="#a9b5c1" fill-opacity=".7"/>
      <path d="M36 20 q8 4 6 12 q-2 6 4 10" stroke="#5ec8ff" stroke-opacity=".7" stroke-width="2" fill="none"/>
      <path d="M14 46 l4 -2 M44 48 l3 3 M48 22 l3 -2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <path d="M12 22 A22 22 0 0 1 22 10" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    </g>`,
  // Overgrown Citadel: a spiky seed pod with a sprout.
  seedpod: u => `<defs><radialGradient id="${u}p" cx=".38" cy=".34" r=".8"><stop offset="0" stop-color="#d8ff8a"/><stop offset=".6" stop-color="#7fbf3a"/><stop offset="1" stop-color="#3e6a1c"/></radialGradient></defs>
    <g class="r-spin">
      ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${ray(32, 32, a - .18, 25)} L${ray(32, 32, a, 32)} L${ray(32, 32, a + .18, 25)}Z" fill="#c8e07a" stroke="${OL}" stroke-width="1.4" stroke-linejoin="round"/>`; }).join('')}
      <circle cx="32" cy="32" r="26" fill="url(#${u}p)" stroke="${OL}" stroke-width="3"/>
      <path d="M32 8 Q26 32 32 56 M14 20 Q32 30 50 20 M14 44 Q32 34 50 44" stroke="${OL}" stroke-opacity=".35" stroke-width="2" fill="none"/>
      <path d="M32 6 q-2 -6 -8 -6 q2 6 8 6 q2 -7 9 -6 q-3 6 -9 6" fill="#5fe07a" stroke="${OL}" stroke-width="1.2"/>
      <path d="M14 22 A20 20 0 0 1 24 12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,
  // Storm Array: a small satellite dish rolling on its rim, crackling.
  dish: u => `<defs><radialGradient id="${u}d" cx=".4" cy=".36" r=".8"><stop offset="0" stop-color="#eef2ff"/><stop offset=".6" stop-color="#a9b2d8"/><stop offset="1" stop-color="#5a6090"/></radialGradient></defs>
    <g class="r-spin">
      <circle cx="32" cy="32" r="29" fill="url(#${u}d)" stroke="${OL}" stroke-width="3"/>
      <circle cx="32" cy="32" r="20" fill="none" stroke="${OL}" stroke-opacity=".35" stroke-width="2"/>
      <circle cx="32" cy="32" r="11" fill="none" stroke="${OL}" stroke-opacity=".35" stroke-width="2"/>
      ${spokes(3, 4, 18, 2.4, OL)}
      <circle cx="32" cy="32" r="4" fill="#ffd35e" stroke="${OL}" stroke-width="1.6"/>
      <path d="M12 22 A22 22 0 0 1 22 10" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <path d="M58 14 l4 6 l-4 1 l5 7" stroke="#c8d0ff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  // Orbital Elevator: an oxygen canister tumbling end over end.
  canister: u => `<defs><linearGradient id="${u}c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d8896"/><stop offset=".4" stop-color="#f4f7fa"/><stop offset="1" stop-color="#5d6773"/></linearGradient></defs>
    <g class="r-spin">
      <rect x="18" y="8" width="28" height="48" rx="12" fill="url(#${u}c)" stroke="${OL}" stroke-width="3"/>
      <rect x="18" y="26" width="28" height="10" fill="#4ea8ff" stroke="${OL}" stroke-width="2"/>
      <text x="32" y="34.5" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="8" fill="#fff">O₂</text>
      <rect x="27" y="2" width="10" height="8" rx="2" fill="#3a424c" stroke="${OL}" stroke-width="2"/>
      <path d="M24 14 V22" stroke="#fff" stroke-opacity=".8" stroke-width="2.4" stroke-linecap="round"/>
    </g>`,
};
const ROLLER_BOX = { cart: [76, 64] };
let rollerUid = 0;
export const rollerBox = kind => ROLLER_BOX[kind] || [64, 64];
export function rollerSVG(kind) {
  const [w, h] = rollerBox(kind), u = 'rl' + (++rollerUid);
  return `<svg class="roller-svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%" overflow="visible" aria-hidden="true">${ROLLERS[kind](u)}</svg>`;
}
