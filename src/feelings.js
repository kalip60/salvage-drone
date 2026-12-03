// Scrappy's feelings: an emote (a CSS class on the drone's face parts — eyelid, eye, alarm light,
// antenna, sparks) plus a short speech bubble when something happens in the fight scene.
// Subscribes to simulation events like fx.js; never changes game state. Moods live in data.js
// (FEELINGS), so a new moment is a mood there plus one `on(...)` here.
//
// Rules (plan E.2): one bubble per FEEL_COOLDOWN s unless the mood is `big`; bulk actions react once,
// to the best result; line pools skip the last 3 lines; Settings picks Off / Emotes only / Emotes + chat;
// combat effects off = no emotes; reduced motion keeps the face poses but drops hops and spins (style.css).

import {
  FEELINGS, FEEL_SIG_LINES, FEEL_SLOT_LINES, FEEL_STORY, FEEL_SMALL, FEEL_BIG, FEEL_COOLDOWN, FEEL_IDLE,
  RARITIES, itemScore, zoneOf, HAZARDS, hazardOf, hazardPatched, FIRMWARE,
} from './data.js';
import { state } from './state.js';
import { on, emit } from './events.js';
import { $ } from './util.js';
import { reducedMotion } from './motion.js';

const mode = () => state.feelings || 'chat';
const unit = () => $('playerUnit');
// Fight scene only: nothing while the Outpost covers the scene or the tab is hidden.
const inScene = () => !document.hidden && $('outpostView').hidden;
const isDown = () => unit().classList.contains('down');

let lastBubble = -Infinity;    // performance.now() of the last bubble
const recent = [];             // the last lines said, so pools don't repeat them
let bubbleEl = null, bubbleTimer = 0;
let emoteCls = null, emoteTimer = 0;
let asleep = false, lastInput = performance.now();

const escapeText = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function pickLine(pool) {
  const fresh = pool.filter(l => !recent.includes(l));
  const from = fresh.length ? fresh : pool;
  const line = from[Math.floor(Math.random() * from.length)];
  recent.push(line);
  if (recent.length > 3) recent.shift();
  return line;
}

// ---- Emote: `f-<name>` on #playerUnit for `ms` (0 = until cleared) --------------------------
function emote(name, ms, color) {
  const u = unit();
  clearTimeout(emoteTimer);
  if (emoteCls) u.classList.remove(emoteCls);
  emoteCls = null;
  if (!name || !state.fx) return;
  if (color) u.style.setProperty('--fc', color); else u.style.removeProperty('--fc');
  void u.offsetWidth;   // restart the animation when the same emote plays twice
  emoteCls = 'f-' + name;
  u.classList.add(emoteCls);
  if (ms) emoteTimer = setTimeout(() => { u.classList.remove(emoteCls); emoteCls = null; }, ms);
}

// ---- Bubble: over Scrappy in #fx, like damage numbers ---------------------------------------
function dropBubble() {
  clearTimeout(bubbleTimer);
  if (bubbleEl) bubbleEl.remove();
  bubbleEl = null;
}
function bubble(text, hold, cls) {
  dropBubble();
  const scene = $('scene').getBoundingClientRect();
  const r = $('playerSprite').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'feel-bubble ' + cls;
  el.innerHTML = escapeText(text).replace(/\*(.+?)\*/g, '<em>$1</em>');
  $('fx').appendChild(el);
  // Beside the drone's head (the HP plate sits above it), kept inside the scene; the tail points back
  // at Scrappy.
  const x = r.right - scene.left - r.width * 0.14, w = el.offsetWidth;
  const left = Math.max(6, Math.min(scene.width - w - 6, x));
  el.style.left = left + 'px';
  el.style.top = Math.max(el.offsetHeight + 4, r.top - scene.top + r.height * 0.3) + 'px';
  el.style.setProperty('--tail', Math.max(10, Math.min(w - 14, x - left + 10)) + 'px');
  bubbleEl = el;
  const base = 'translate(0, -100%)';
  const pop = reducedMotion()
    ? [{ opacity: 0, transform: base }, { opacity: 1, transform: base }]
    : [{ opacity: 0, transform: base + ' scale(.4)' }, { opacity: 1, transform: base + ' scale(1.08)', offset: .7 }, { opacity: 1, transform: base + ' scale(1)' }];
  el.animate(pop, { duration: 200, easing: 'ease-out' });
  if (hold === Infinity) return;
  bubbleTimer = setTimeout(() => {
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-in' }).onfinish = () => {
      el.remove();
      if (bubbleEl === el) bubbleEl = null;
    };
  }, hold);
}

// ---- React --------------------------------------------------------------------------------
// Play mood `id`. opt: { line, pool, vars, color, delay } — a fixed line, a different line pool,
// {placeholders}, the emote's flash colour, ms to wait before speaking. Returns true if it reacted.
export function feel(id, opt = {}) {
  const m = FEELINGS[id];
  if (!m || mode() === 'off' || !inScene()) return false;
  if (asleep && id !== 'awake' && id !== 'sleepy') return false;   // dozing: the drone fights on, Scrappy doesn't notice
  if (isDown() && id !== 'reboot') return false;
  emote(m.emote, m.ms, opt.color);
  const now = performance.now();
  if (mode() !== 'chat' || !(m.big || now - lastBubble >= FEEL_COOLDOWN * 1000)) return true;
  lastBubble = now;
  let line = opt.line || pickLine(opt.pool || m.lines);
  for (const k in opt.vars || {}) line = line.replaceAll('{' + k + '}', opt.vars[k]);
  const say = () => {
    if (!inScene()) return;
    bubble(line, m.ms === 0 ? Infinity : m.hold || 2000, 'fb-' + id);
    emit('feel', { mood: id, line, voice: m.voice });
  };
  if (opt.delay) setTimeout(say, opt.delay); else say();
  return true;
}
// Stop whatever Scrappy is doing (setting turned off, or waking up).
export function calm() {
  emote(null);
  dropBubble();
  asleep = false;
}

// ---- E.1 Equip reactions --------------------------------------------------------------------
const swaps = {};   // slot → the last swap { from, to, t, n }: n back-and-forth swaps in a row
function judge(it, old) {
  const now = performance.now(), slot = it.slot;
  if (old) {
    const sw = swaps[slot];
    const back = sw && now - sw.t < 15000 && sw.from === it.id && sw.to === old.id;
    swaps[slot] = { from: old.id, to: it.id, t: now, n: back ? sw.n + 1 : 0 };
    if (swaps[slot].n >= 2) return { mood: 'dizzy' };
  }
  if (it.sig && !(old && old.sig === it.sig)) return { mood: 'signature', line: FEEL_SIG_LINES[it.sig], color: '#ffd24a' };
  const flavour = [...FEEL_SLOT_LINES[slot] || []];
  if (!old) return { mood: 'happy', pool: [...FEELINGS.happy.lines, ...flavour, ...flavour] };
  const a = itemScore(it), b = itemScore(old), pct = b > 0 ? a / b - 1 : 1;
  if (pct > -FEEL_SMALL && it.r > old.r) return { mood: 'tier', vars: { rarity: RARITIES[it.r].name }, color: RARITIES[it.r].color };
  if (pct >= FEEL_BIG) return { mood: 'ecstatic', pool: [...FEELINGS.ecstatic.lines, ...flavour] };
  if (pct >= FEEL_SMALL) return { mood: 'happy', pool: [...FEELINGS.happy.lines, ...flavour, ...flavour] };
  if (pct > -FEEL_SMALL) return { mood: 'meh' };
  return { mood: 'sad' };
}
// Equips within one action (a loadout swap) arrive together: react once, to the best one. A loadout
// swap is deliberate, so it never sulks — only better parts get a reaction.
let batch = null;
on('equip', (it, old) => {
  if (!batch) {
    batch = { list: [], loadout: false };
    queueMicrotask(() => {
      const b = batch; batch = null;
      const best = b.list.sort((x, y) => FEELINGS[y.mood].rank - FEELINGS[x.mood].rank)[0];
      if (best && !(b.loadout && FEELINGS[best.mood].rank < FEELINGS.happy.rank)) feel(best.mood, best);
    });
  }
  batch.list.push(judge(it, old));
});
on('loadout', () => { if (batch) batch.loadout = true; });

// ---- E.3 More moments -------------------------------------------------------------------------
// Farming a beaten boss repeats every few seconds, so only frontier fights get the boss moments.
const farming = e => state.farm === e.lvl;
on('spawn', e => { if (e.boss && !state.mastery[zoneOf(e.lvl)]) feel('alarm'); });
// Only the first kill of each boss gets the cheer; mastery has already counted this kill.
on('kill', e => { if (e.boss && state.mastery[zoneOf(e.lvl)] === 1) feel('proud'); });
on('escape', e => { if (!farming(e)) feel('grumble'); });
on('death', () => { if (asleep) calm(); });
on('revive', () => feel('reboot', { delay: 700 }));
on('rollerSmash', ({ golden }) => { if (golden) feel('jackpot'); });
on('eventStart', () => feel('incoming'));
on('eventEnd', (ev, { good }) => { if (good) feel('nailedIt', { delay: 400 }); });
on('achievement', () => feel('trophy', { delay: 1200 }));
on('crawlerBack', () => feel('crawler', { delay: 600 }));
// Hazards (plan C2.3): a cough at full spores or a spore burst, a jolt on every arc, strain in the vacuum
// (a vacuum fight starting, or the airlock purge), relief when a hazard patch installs.
on('hazard', (id, what) => {
  if (id === 'spores' && (what === 'full' || what === 'move')) feel('cough');
  else if (id === 'static' && what === 'arc') feel('zapped', { color: HAZARDS.static.color });
  else if (id === 'vacuum' && what === 'move') feel('strained');
});
on('spawn', e => { const h = hazardOf(e.zone); if (h && h.id === 'vacuum' && !hazardPatched(state, h) && e.boss) feel('strained', { delay: 1600 }); });
on('patch', id => { if (FIRMWARE[id] && FIRMWARE[id].kind === 'hazard') feel('relieved', { delay: 300 }); });
on('story', id => { if (FEEL_STORY.includes(id)) setTimeout(() => feel('puzzled'), 2800); });

// Idle a long time: Scrappy dozes off (lid closed, "z z z"). Any input wakes it; tapping Scrappy
// gets a word.
function sleep() {
  if (feel('sleepy')) asleep = true;   // `ms: 0` holds the emote and the bubble until calm()
}
function input(ev) {
  lastInput = performance.now();
  if (!asleep) return;
  calm();
  if (ev.target && ev.target.closest && ev.target.closest('#playerUnit')) feel('awake');
}
addEventListener('pointerdown', input, true);
addEventListener('keydown', input, true);
addEventListener('wheel', () => { lastInput = performance.now(); }, { passive: true });
setInterval(() => {
  if (!asleep && performance.now() - lastInput > FEEL_IDLE * 1000) sleep();
}, 5000);

// Console helper for testing: feel('ecstatic'), feel('signature', { line: 'Hi.' }), …
window.feel = feel;
