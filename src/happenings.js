// Random events (plan EV.1) — the scheduler, the banner and one handler per event. (`events.js` is the
// event bus, hence the name.) Every 8–15 min of play an event is announced with a countdown banner
// ("📡 Roll Rush incoming · 10 s"), then runs on its own: no opt-in, and it runs while farming a boss
// too. Page clock only, like rollers: never offline or in a hidden tab, and the countdown and the event
// pause while a modal, a "Got it" coach tip or the Outpost covers the scene.
//
// A new event is a row in data.js EVENTS plus a handler here: start(ev) → its state, tick(h, dt, left),
// done(h, left) → true once it's over (`left` goes below 0 for a finale), result(h) → { score, text, good }.
//
// Events: eventWarn(ev) · eventStart(ev) · eventEnd(ev, result)

import { EVENTS, eventOf, EVENT_FIRST, EVENT_EVERY, EVENT_WARN, EVENT_SUMMARY, RUSH, ROLLER_GOLD } from './data.js';
import { state } from './state.js';
import { rt, objectivesOn, coachStep } from './sim.js';
import { emit } from './events.js';
import { spawnRoller, rollerCtl, rollerCount } from './rollers.js';
import { $, fmt } from './util.js';

const rand = (a, b) => a + Math.random() * (b - a);
const log = (html, cls = '') => emit('log', html, cls);

let wait = rand(...EVENT_FIRST);   // seconds of play until the next event is announced
let cur = null;                     // { ev, phase: 'warn' | 'run', t, h }
let summaryT = 0;                   // seconds the last result stays in the banner

// Something covers the fight scene: a modal or the Outpost view.
const covered = () => !$('modal').hidden || !$('outpostView').hidden;
// A coach bubble that holds the game ("Got it" steps and tips, this event's own tip included).
const held = () => { const st = coachStep(); return !!st && !!(st.ack || st.pause); };
// Announce only while the player could be watching, and not on top of a normal roller.
const canStart = () => objectivesOn() && rt.rebootT <= 0 && !covered() && !coachStep() && !rollerCount();

// ---- Handlers ------------------------------------------------------------------------------------

const HANDLERS = {
  // Roll Rush (plan EV.2): waves of rollers on three lanes for `dur` seconds, then a Big One.
  rollRush: {
    start: () => ({ next: 0.4, total: 0, smashed: 0, streak: 0, scrap: 0, live: 0, big: false, arrive: [0, 0, 0], el: 0 }),
    tick(h, dt, left) {
      h.el += dt;
      if (left > 0) {
        if ((h.next -= dt) > 0) return;
        h.next = rand(...RUSH.gap);
        const n = Math.random() < RUSH.multi ? 2 + (Math.random() < 0.4) : 1;
        // Ground lane most often; a wave of several takes different lanes. A short scene (phones,
        // small windows) only has room for two under the banner.
        const lanes = ($('scene').clientHeight >= RUSH.tallScene ? [0, 1, 2] : [0, 1]).sort(() => Math.random() - 0.5);
        if (n === 1 && Math.random() < 0.5) lanes.unshift(0);
        for (const lane of [...new Set(lanes)].slice(0, n)) rushRoller(h, lane, rand(...RUSH.time));
      } else if (!h.big) {
        h.big = true;
        rushRoller(h, 0, RUSH.bigTime, true);
      }
    },
    done: (h, left) => left <= 0 && h.big && h.live === 0,
    result: h => ({
      score: h.smashed,
      text: `${h.smashed} / ${h.total} smashed · +${fmt(h.scrap)} 🔩`,
      good: h.total > 0 && h.smashed >= h.total * 0.8,
    }),
    status: (h, left) => left > 0
      ? `${h.smashed} smashed${h.streak >= RUSH.combo ? ` · 🔥 combo ${h.streak}` : ''}`
      : '💥 BIG ONE! Tap it 3×',
  },
};

// One Roll Rush roller. A lane's next roller never arrives before (or right on top of) the one ahead.
function rushRoller(h, lane, time, big = false) {
  time = Math.max(time, h.arrive[lane] - h.el + 0.6);
  h.arrive[lane] = h.el + time;
  h.total++;
  h.live++;
  const golden = !big && Math.random() < ROLLER_GOLD;
  spawnRoller(golden, {
    lane, time, quiet: true, rush: true, pay: RUSH.pay,
    ...(big ? { scale: 2, taps: RUSH.bigTaps, payGolden: true } : {}),
    // Golden ones and the Big One pay like a golden roller; the rest 2 kills' worth plus the combo.
    // All of it × RUSH.pay.
    kills: golden || big ? undefined : () => RUSH.kills + Math.floor(h.streak / RUSH.combo),
    onSmash: scrap => { h.live--; h.smashed++; h.streak++; h.scrap += scrap; return { combo: h.streak }; },
    onMiss: () => { h.live--; h.streak = 0; },
  });
}

// ---- Scheduler -----------------------------------------------------------------------------------

function pick() {
  const ok = EVENTS.filter(e => HANDLERS[e.id] && e.ready(state));
  let r = Math.random() * ok.reduce((n, e) => n + e.weight, 0);
  return ok.find(e => (r -= e.weight) < 0) || null;
}

// Announce an event (a random ready one without `id`). Console: startEvent('rollRush'), or
// startEvent('rollRush', 0) to skip the countdown.
export function startEvent(id, warn = EVENT_WARN) {
  const ev = id ? eventOf(id) : pick();
  if (!ev || !HANDLERS[ev.id] || cur) return false;
  cur = { ev, phase: 'warn', t: warn, h: null };
  rt.event = ev.id;
  rollerCtl.auto = false;
  summaryT = 0;
  emit('eventWarn', ev);
  render();
  return true;
}

function begin() {
  const { ev } = cur;
  cur.phase = 'run';
  cur.t = ev.dur;
  cur.h = HANDLERS[ev.id].start(ev);
  const hp = state.happenings;
  hp.seen[ev.id] = (hp.seen[ev.id] || 0) + 1;
  emit('eventStart', ev);
}

function finish() {
  const { ev, h } = cur, res = HANDLERS[ev.id].result(h);
  const best = state.happenings.best, first = !(ev.id in best), record = !first && res.score > best[ev.id];
  if (first || record) best[ev.id] = res.score;
  log(`${ev.icon} <b>${ev.name}</b>: ${res.text}${record ? ' · 🏆 new best!' : ''}`, 'big');
  emit('eventEnd', ev, res);
  cur = null;
  rt.event = null;
  rollerCtl.auto = true;
  rollerCtl.hold = false;
  wait = rand(...EVENT_EVERY);
  summaryT = EVENT_SUMMARY;
  render(`${ev.icon} ${ev.name}: ${res.text}`);
}

// ---- Banner (top of the scene, above the boss timer) ---------------------------------------------

function render(summary) {
  const b = $('eventBanner');
  if (!cur && !summary) { b.hidden = true; return; }
  b.hidden = false;
  const title = $('eventTitle'), sub = $('eventSub'), fill = $('eventFill');
  if (summary) {
    b.className = 'ev-banner done';
    title.textContent = summary;
    sub.textContent = '';
    fill.style.width = '0%';
    return;
  }
  const { ev, phase, t, h } = cur, s = Math.max(0, Math.ceil(t));
  b.className = `ev-banner ${phase}`;
  if (phase === 'warn') {
    title.textContent = `📡 ${ev.name} incoming · ${s} s`;
    sub.textContent = 'Get ready to tap!';
    fill.style.width = `${Math.max(0, t / EVENT_WARN) * 100}%`;
  } else {
    title.textContent = `${ev.icon} ${ev.name.toUpperCase()}!${t > 0 ? ` · ${s} s` : ''}`;
    sub.textContent = HANDLERS[ev.id].status(h, t);
    fill.style.width = `${Math.max(0, t / ev.dur) * 100}%`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!cur) {
    if (summaryT > 0 && (summaryT -= dt) <= 0) render();
    if (canStart() && (wait -= dt) <= 0) startEvent();
  } else {
    rollerCtl.hold = covered();
    if (!covered() && !held()) {
      cur.t -= dt;
      if (cur.phase === 'warn') { if (cur.t <= 0) begin(); }
      else {
        const H = HANDLERS[cur.ev.id];
        H.tick(cur.h, dt, cur.t);
        if (H.done(cur.h, cur.t)) { finish(); requestAnimationFrame(frame); return; }
      }
    }
    render();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.startEvent = startEvent;
