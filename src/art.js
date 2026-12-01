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
};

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
};
const ROLLER_BOX = { cart: [76, 64] };
let rollerUid = 0;
export const rollerBox = kind => ROLLER_BOX[kind] || [64, 64];
export function rollerSVG(kind) {
  const [w, h] = rollerBox(kind), u = 'rl' + (++rollerUid);
  return `<svg class="roller-svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%" overflow="visible" aria-hidden="true">${ROLLERS[kind](u)}</svg>`;
}
