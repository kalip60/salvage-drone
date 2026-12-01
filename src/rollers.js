// Scrap rollers (plan 3.5) — the DOM side. Every so often the zone's junk rolls in from the right toward
// the drone; tapping it before it arrives smashes it for scrap (sim.catchRoller). A missed one bounces
// off the drone, no loss. Runs on the page clock, so nothing happens offline or in a hidden tab.
//
// Events: rollerSpawn(golden) · rollerSmash({ el, x, y, scrap, golden }) · rollerMiss()

import { ZONES, zoneOf, ROLLER_FIRST, ROLLER_EVERY, ROLLER_TIME, ROLLER_GOLD } from './data.js';
import { state } from './state.js';
import { rt, catchRoller, objectivesOn } from './sim.js';
import { emit } from './events.js';
import { rollerSVG, rollerBox } from './art.js';
import { reducedMotion } from './motion.js';
import { $ } from './util.js';

const rand = (a, b) => a + Math.random() * (b - a);

let wait = rand(...ROLLER_FIRST);   // seconds until the next roller
let cur = null;                      // the roller on screen, if any
let hinted = false;                  // first-ever roller gets a log hint (once per session until one is smashed)

// Only while the player could plausibly be watching: past the tutorial, drone up, no modal open.
const canSpawn = () => objectivesOn() && rt.rebootT <= 0 && $('modal').hidden;

export function spawnRoller(golden = Math.random() < ROLLER_GOLD) {
  if (cur) cur.el.remove();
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
    spins: [...el.querySelectorAll('.r-spin')],
    // Radius of whatever turns, in px: the whole thing for round ones, the castors for the cart.
    radius: z.kind === 'cart' ? h * 6.5 / bh : h / 2,
    still: reducedMotion(),
  };
  // Reduced motion: no rolling — it fades in partway across, waits, and fades out if not tapped.
  if (cur.still) {
    place(x0 + (x1 - x0) * 0.55, 0, 0);
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  } else place(x0, 0, 0);
  emit('rollerSpawn', golden);
  if (!state.rollers && !hinted) {
    hinted = true;
    emit('log', `🔩 A ${z.name.toLowerCase()} is rolling toward Scrappy — <b>tap it</b> before it arrives for bonus scrap!`, 'big');
  }
}

function place(x, y, deg) {
  cur.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  for (const g of cur.spins) g.style.transform = `rotate(${deg.toFixed(1)}deg)`;
}

function smashRoller() {
  if (!cur || cur.done) return;
  const { el, golden } = cur;
  cur.done = true;
  const r = el.getBoundingClientRect(), s = $('scene').getBoundingClientRect();
  const scrap = catchRoller(golden);
  emit('rollerSmash', { el, x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, scrap, golden });
  el.remove();
  cur = null;
}

// Reached the drone untouched: bounce back off it and fade (or just fade, with reduced motion).
function miss() {
  const c = cur;
  c.done = true;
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
  c.t += dt;
  if (c.still) { if (c.t >= ROLLER_TIME) miss(); return; }
  const p = Math.min(1, c.t / ROLLER_TIME);
  const x = c.x0 + (c.x1 - c.x0) * p;
  // Rolling left turns it anticlockwise; a little hop (round ones) or rattle (the cart) sells the motion.
  const deg = -((c.x0 - x) / c.radius) * 180 / Math.PI;
  const y = c.el.classList.contains('r-cart') ? Math.sin(c.t * 38) * 1.2 : -Math.abs(Math.sin(c.t * 4.2)) * 4;
  place(x, y, deg);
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
