// Scrap rollers (plan 3.5) — the DOM side. Every so often the zone's junk rolls in from the right toward
// the drone; tapping it before it arrives smashes it for scrap (sim.catchRoller). A missed one bounces
// off the drone, no loss. Runs on the page clock, so nothing happens offline or in a hidden tab.
// The first one a player meets stops once it's fully on screen while the 'rollers' coach tip
// (data.js TIPS) explains it, then rolls on after "Got it".
//
// Events: rollerSpawn(golden) · rollerSmash({ el, x, y, scrap, golden }) · rollerMiss()

import { ZONES, zoneOf, ROLLER_FIRST, ROLLER_EVERY, ROLLER_TIME, ROLLER_GOLD } from './data.js';
import { state } from './state.js';
import { rt, catchRoller, objectivesOn, coachStep } from './sim.js';
import { emit } from './events.js';
import { rollerSVG, rollerBox } from './art.js';
import { reducedMotion } from './motion.js';
import { $ } from './util.js';

const rand = (a, b) => a + Math.random() * (b - a);

let wait = rand(...ROLLER_FIRST);   // seconds until the next roller
let cur = null;                      // the roller on screen, if any

// Only while the player could plausibly be watching: past the tutorial, drone up, no modal or coach bubble open.
const canSpawn = () => objectivesOn() && rt.rebootT <= 0 && $('modal').hidden && !coachStep();
// A coach bubble that holds the game (an explanation or tip waiting for "Got it") holds the roller too.
const held = () => { const st = coachStep(); return !!st && !!(st.ack || st.pause); };

export function spawnRoller(golden = Math.random() < ROLLER_GOLD) {
  if (cur) clear();
  const z = ZONES[zoneOf(state.lvl)].roller, scene = $('scene');
  const [bw, bh] = rollerBox(z.kind);
  const h = Math.round(Math.min(58, Math.max(44, scene.clientHeight * 0.17))), w = Math.round(h * bw / bh);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `roller r-${z.kind}${golden ? ' golden' : ''}`;
  el.title = `${golden ? 'Golden ' : ''}${z.name} — tap it for scrap!`;
  el.setAttribute('aria-label', el.title);
  el.style.width = w + 'px';
  el.style.height = h + 'px';
  el.innerHTML = rollerSVG(z.kind);
  // Roll from just past the right edge until it touches the front of the drone.
  const sr = scene.getBoundingClientRect(), pr = $('playerSprite').getBoundingClientRect();
  const x0 = scene.clientWidth + 8, x1 = pr.right - sr.left - w * 0.35;
  scene.appendChild(el);
  const smash = ev => { ev.preventDefault(); ev.stopPropagation(); smashRoller(); };
  el.addEventListener('pointerdown', smash);
  el.addEventListener('click', ev => { if (ev.detail === 0) smash(ev); });   // keyboard (Enter / Space)
  cur = {
    el, golden, x0, x1, t: 0, done: false,
    // Fully inside the scene (with a margin) from here on: what the coach tip waits for.
    xIn: Math.max(x1, scene.clientWidth - w - 24),
    spins: [...el.querySelectorAll('.r-spin')],
    // Radius of whatever turns, in px: the whole thing for round ones, the castors for the cart.
    radius: z.kind === 'cart' ? h * 6.5 / bh : h / 2,
    // Reduced motion still slides it in from the right (where it is *is* the timer), but without
    // the spin and the hop.
    still: reducedMotion(),
  };
  place(x0, 0, 0);
  emit('rollerSpawn', golden);
}

function place(x, y, deg) {
  cur.x = x;
  cur.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  if (!cur.still) for (const g of cur.spins) g.style.transform = `rotate(${deg.toFixed(1)}deg)`;
}

// The roller leaves the scene (smashed, or done bouncing off).
function clear() {
  cur.el.remove();
  cur = null;
  rt.roller = false;
}

function smashRoller() {
  if (!cur || cur.done) return;
  const { el, golden } = cur;
  cur.done = true;
  const r = el.getBoundingClientRect(), s = $('scene').getBoundingClientRect();
  const scrap = catchRoller(golden);
  emit('rollerSmash', { el, x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, scrap, golden });
  clear();
}

// Reached the drone untouched: bounce back off it and fade (or just fade, with reduced motion).
function miss() {
  const c = cur;
  c.done = true;
  rt.roller = false;
  c.el.classList.add('missed');
  emit('rollerMiss');
  const from = c.el.style.transform;
  const anim = c.still
    ? c.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-in' })
    : c.el.animate([
      { transform: from, opacity: 1 },
      { transform: `translate(${c.x1 + 46}px, -34px)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${c.x1 + 80}px, 0px)`, opacity: 0.8, offset: 0.8 },
      { transform: `translate(${c.x1 + 92}px, -6px)`, opacity: 0 },
    ], { duration: 900, easing: 'ease-out' });
  anim.onfinish = () => { c.el.remove(); if (cur === c) cur = null; };
}

function step(dt) {
  const c = cur;
  if (held()) return;   // frozen in place while a coach bubble (e.g. the roller tip) is open
  c.t += dt;
  const p = Math.min(1, c.t / ROLLER_TIME);
  const x = c.x0 + (c.x1 - c.x0) * p;
  // Rolling left turns it anticlockwise; a little hop (round ones) or rattle (the cart) sells the motion.
  const deg = -((c.x0 - x) / c.radius) * 180 / Math.PI;
  const y = c.still ? 0 : c.el.classList.contains('r-cart') ? Math.sin(c.t * 38) * 1.2 : -Math.abs(Math.sin(c.t * 4.2)) * 4;
  place(x, y, deg);
  if (x <= c.xIn) rt.roller = true;
  if (p >= 1) miss();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (cur) { if (!cur.done) step(dt); }
  else if (canSpawn() && (wait -= dt) <= 0) {
    spawnRoller();
    wait = rand(...ROLLER_EVERY);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Console helper for testing: spawnRoller() / spawnRoller(true) for a golden one.
window.spawnRoller = spawnRoller;
