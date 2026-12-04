// Scrap rollers (plan 3.5) — the DOM side. Every so often the zone's junk rolls in from the right toward
// the drone; tapping it before it arrives smashes it for scrap (sim.catchRoller). A missed one bounces
// off the drone, no loss. Runs on the page clock, so nothing happens offline or in a hidden tab.
// The first one a player meets stops once it's fully on screen while the 'rollers' coach tip
// (data.js TIPS) explains it, then rolls on after "Got it".
// Random events (happenings.js) put several on screen at once: lanes, speeds, payouts and a multi-tap
// Big One come in through spawnRoller's options, and `rollerCtl` pauses the normal schedule.
//
// Events: rollerSpawn(golden) · rollerSmash({ el, x, y, scrap, golden, combo }) · rollerHit({ x, y }) · rollerMiss()

import { ZONES, zoneOf, ROLLER_FIRST, ROLLER_EVERY, ROLLER_TIME, ROLLER_GOLD } from './data.js';
import { state } from './state.js';
import { rt, catchRoller, objectivesOn, coachStep } from './sim.js';
import { emit } from './events.js';
import { rollerSVG, rollerBox } from './art.js';
import { reducedMotion } from './motion.js';
import { $ } from './util.js';

const rand = (a, b) => a + Math.random() * (b - a);

// happenings.js: `auto` false holds the normal one-every-minute-or-two schedule (an event is announced
// or running); `hold` true freezes every roller in place (the event is paused).
export const rollerCtl = { auto: true, hold: false };

let wait = rand(...ROLLER_FIRST);   // seconds until the next roller
const live = [];                     // rollers on screen (smashed or missed ones leave the list)
export const rollerCount = () => live.length;

// Only while the player could plausibly be watching: past the tutorial, drone up, no modal or coach bubble open.
const canSpawn = () => rollerCtl.auto && objectivesOn() && rt.rebootT <= 0 && $('modal').hidden && !coachStep();
// A coach bubble that holds the game (an explanation or tip waiting for "Got it") holds the rollers too.
const held = () => { if (rollerCtl.hold) return true; const st = coachStep(); return !!st && !!(st.ack || st.pause); };

// Options (Roll Rush): lane (0 = the ground, 1–2 stacked above it), time (seconds to reach the drone),
// scale (size), taps (taps to break it), kills (payout override: a number or a function called at the
// smash), pay (× the payout), payGolden (pay, and drop a part, like a golden one without looking golden), quiet (no log
// line), onSmash(scrap) → extra fields for the rollerSmash event, onMiss().
export function spawnRoller(golden = Math.random() < ROLLER_GOLD, opt = {}) {
  const { lane = 0, time = ROLLER_TIME, scale = 1, taps = 1 } = opt;
  const z = ZONES[zoneOf(state.lvl)].roller, scene = $('scene');
  const [bw, bh] = rollerBox(z.kind);
  const h0 = Math.round(Math.min(58, Math.max(44, scene.clientHeight * 0.17)));
  const h = Math.round(Math.min(h0 * scale, scene.clientHeight * 0.36)), w = Math.round(h * bw / bh);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `roller r-${z.kind}${golden ? ' golden' : ''}${taps > 1 ? ' big' : ''}`;
  el.title = `${golden ? 'Golden ' : taps > 1 ? 'Big ' : ''}${z.name} — tap it for scrap!`;
  el.setAttribute('aria-label', el.title);
  el.style.width = w + 'px';
  el.style.height = h + 'px';
  el.innerHTML = rollerSVG(z.kind);
  // Roll from just past the right edge until it touches the front of the drone.
  const sr = scene.getBoundingClientRect(), pr = $('playerSprite').getBoundingClientRect();
  const x0 = scene.clientWidth + 8, x1 = pr.right - sr.left - w * 0.35;
  scene.appendChild(el);
  const c = {
    el, golden, x0, x1, t: 0, done: false, time, taps, opt,
    // Lanes stack upward, a roller's height plus a gap apart, so stacked tap targets don't overlap.
    dy: -lane * (h0 + 12),
    // Fully inside the scene (with a margin) from here on: what the coach tip waits for.
    xIn: Math.max(x1, scene.clientWidth - w - 24),
    spins: [...el.querySelectorAll('.r-spin')],
    // Radius of whatever turns, in px: the whole thing for round ones, the castors for the cart.
    radius: z.kind === 'cart' ? h * 6.5 / bh : h / 2,
    // Reduced motion still slides it in from the right (where it is *is* the timer), but without
    // the spin and the hop.
    still: reducedMotion(),
  };
  const smash = ev => { ev.preventDefault(); ev.stopPropagation(); tap(c); };
  el.addEventListener('pointerdown', smash);
  el.addEventListener('click', ev => { if (ev.detail === 0) smash(ev); });   // keyboard (Enter / Space)
  live.push(c);
  place(c, x0, 0, 0);
  emit('rollerSpawn', golden);
  return c;
}

function place(c, x, y, deg) {
  c.x = x;
  c.el.style.transform = `translate(${x.toFixed(1)}px, ${(y + c.dy).toFixed(1)}px)`;
  if (!c.still) for (const g of c.spins) g.style.transform = `rotate(${deg.toFixed(1)}deg)`;
}

const drop = c => { const i = live.indexOf(c); if (i >= 0) live.splice(i, 1); };
const center = el => {
  const r = el.getBoundingClientRect(), s = $('scene').getBoundingClientRect();
  return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 };
};

// The roller leaves the scene (smashed, or done bouncing off).
function clear(c) {
  c.el.remove();
  drop(c);
  rt.roller = live.some(o => !o.done && o.x <= o.xIn);
}

function tap(c) {
  if (c.done) return;
  if (--c.taps > 0) {   // a Big One: crack it a little more
    c.el.classList.remove('cracked');
    void c.el.offsetWidth;
    c.el.classList.add('cracked');
    emit('rollerHit', center(c.el));
    return;
  }
  c.done = true;
  const { x, y } = center(c.el), o = c.opt;
  const scrap = catchRoller(o.payGolden ?? c.golden, { kills: typeof o.kills === 'function' ? o.kills() : o.kills, pay: o.pay, quiet: o.quiet, rush: o.rush });
  const extra = o.onSmash ? o.onSmash(scrap) : null;
  emit('rollerSmash', { el: c.el, x, y, scrap, golden: c.golden, ...extra });
  clear(c);
}

// Reached the drone untouched: bounce back off it and fade (or just fade, with reduced motion).
function miss(c) {
  c.done = true;
  drop(c);
  rt.roller = live.some(o => !o.done && o.x <= o.xIn);
  c.el.classList.add('missed');
  emit('rollerMiss');
  if (c.opt.onMiss) c.opt.onMiss();
  const from = c.el.style.transform, dy = c.dy;
  const anim = c.still
    ? c.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-in' })
    : c.el.animate([
      { transform: from, opacity: 1 },
      { transform: `translate(${c.x1 + 46}px, ${dy - 34}px)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${c.x1 + 80}px, ${dy}px)`, opacity: 0.8, offset: 0.8 },
      { transform: `translate(${c.x1 + 92}px, ${dy - 6}px)`, opacity: 0 },
    ], { duration: 900, easing: 'ease-out' });
  anim.onfinish = () => c.el.remove();
}

function step(c, dt) {
  c.t += dt;
  const p = Math.min(1, c.t / c.time);
  const x = c.x0 + (c.x1 - c.x0) * p;
  // Rolling left turns it anticlockwise; a little hop (round ones) or rattle (the cart) sells the motion.
  const deg = -((c.x0 - x) / c.radius) * 180 / Math.PI;
  const y = c.still ? 0 : c.el.classList.contains('r-cart') ? Math.sin(c.t * 38) * 1.2 : -Math.abs(Math.sin(c.t * 4.2)) * 4;
  place(c, x, y, deg);
  if (x <= c.xIn) rt.roller = true;
  if (p >= 1) miss(c);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (live.length) { if (!held()) for (const c of [...live]) if (!c.done) step(c, dt); }
  else if (canSpawn() && (wait -= dt) <= 0) {
    spawnRoller();
    wait = rand(...ROLLER_EVERY);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Console helper for testing: spawnRoller() / spawnRoller(true) for a golden one.
window.spawnRoller = spawnRoller;
