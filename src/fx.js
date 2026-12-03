// Combat visuals. Subscribes to simulation events; never changes game state.

import { DMG, RARITIES, HAZARDS } from './data.js';
import { state } from './state.js';
import { on } from './events.js';
import { mobArt } from './mobs.js';
import { itemSVG } from './art.js';
import { $, fmt } from './util.js';
import { reducedMotion } from './motion.js';

// Visual randomness only — deliberately not the simulation RNG.
const rand = (a, b) => a + Math.random() * (b - a);

const fxOn = () => state.fx && !document.hidden;
// Re-trigger a one-shot animation class, then drop it again so it can't linger: a stuck
// `attack`/`hurt`/`enter` would keep overriding the units' looping idle animations.
const classTimers = new WeakMap();
function restartClass(el, cls, ms = 500) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  let timers = classTimers.get(el);
  if (!timers) classTimers.set(el, timers = {});
  clearTimeout(timers[cls]);
  timers[cls] = setTimeout(() => el.classList.remove(cls), ms);
}

function scenePoint(unitId, fy = 0.55) {
  const scene = $('scene').getBoundingClientRect();
  const r = $(unitId).querySelector('.sprite').getBoundingClientRect();
  return { x: r.left - scene.left + r.width * (unitId === 'playerUnit' ? 0.95 : 0.5), y: r.top - scene.top + r.height * fy };
}
function fxNumber(text, unitId, cls) {
  if (fxOn()) fxNumberAt(text, scenePoint(unitId, 0.2), cls);
}
function fxNumberAt(text, p, cls) {
  const el = document.createElement('div');
  el.className = 'num ' + cls;
  el.textContent = text;
  el.style.left = (p.x + rand(-26, 26)) + 'px';
  el.style.top = p.y + 'px';
  $('fx').appendChild(el);
  el.animate([
    { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: .2 },
    { transform: reducedMotion() ? 'translate(-50%,-130%) scale(1)' : 'translate(-50%,-260%) scale(1)', opacity: 0 },
  ], { duration: 900, easing: 'ease-out' }).onfinish = () => el.remove();
}
function fxSparks(x, y, color, n = 8, spread = 40) {
  if (reducedMotion()) { n = Math.ceil(n / 2); spread *= 0.4; }
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.background = color; el.style.boxShadow = `0 0 6px ${color}`;
    $('fx').appendChild(el);
    const ang = Math.random() * Math.PI * 2, d = rand(spread * .4, spread);
    el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d + 10}px) scale(.2) rotate(${rand(90, 360)}deg)`, opacity: 0 },
    ], { duration: rand(350, 650), easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => el.remove();
  }
}
// Chunks of scrap metal that arc out and fall with a bit of spin.
function fxDebris(x, y, n) {
  if (reducedMotion()) return;
  const cols = ['#7d8896', '#a9b5c1', '#4a525c', '#ffb020'];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'debris';
    const w = rand(5, 11), h = rand(4, 8);
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.background = cols[i % cols.length];
    if (i % 3 === 0) el.style.borderRadius = '50%';
    $('fx').appendChild(el);
    const vx = rand(-90, 90), up = rand(40, 95), fall = rand(30, 60), spin = rand(-540, 540);
    el.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${vx * .5}px), calc(-50% - ${up}px)) rotate(${spin * .5}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
      { transform: `translate(calc(-50% + ${vx}px), calc(-50% + ${fall}px)) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: rand(650, 950), easing: 'ease-out' }).onfinish = () => el.remove();
  }
}
function fxSmoke(x, y, n, size = 1) {
  if (reducedMotion()) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'smoke';
    el.style.left = (x + rand(-20, 20) * size) + 'px'; el.style.top = (y + rand(-10, 15) * size) + 'px';
    $('fx').appendChild(el);
    const s = rand(1.6, 2.8) * size;
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: .85 },
      { transform: `translate(calc(-50% + ${rand(-15, 15)}px), calc(-50% - ${rand(30, 60)}px)) scale(${s})`, opacity: 0 },
    ], { duration: rand(700, 1100), delay: i * 40, easing: 'ease-out', fill: 'backwards' }).onfinish = () => el.remove();
  }
}
// ---- Player attacks. The arm's damage type picks the weapon (bullets, fireball, lightning, acid,
// signal waves); its rarity adds flourishes: more rounds / forks / globs, a charge-up glow (Military+),
// a shockwave on impact (Prototype+) and a second ring with a flash (Precursor).
const SVGNS = 'http://www.w3.org/2000/svg';
// A positioned div in the FX layer, centred on (x, y). The animation removes it when done.
function fxDiv(x, y, w, h, css) {
  const el = document.createElement('div');
  el.className = 'fxp';
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.style.width = w + 'px'; el.style.height = h + 'px';
  el.style.margin = `${-h / 2}px 0 0 ${-w / 2}px`;
  Object.assign(el.style, css);
  $('fx').appendChild(el);
  return el;
}
function play(el, frames, opts) {
  const a = el.animate(frames, opts);
  a.onfinish = () => el.remove();
  return a;
}
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;

function fxFlash(p, color, size, ms = 180) {
  play(fxDiv(p.x, p.y, size, size, { borderRadius: '50%', background: `radial-gradient(#fff 15%, ${color} 45%, transparent 70%)` }),
    [{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
}
function fxRing(p, color, size, ms = 380, delay = 0) {
  play(fxDiv(p.x, p.y, size, size, { borderRadius: '50%', border: `3px solid ${color}`, boxShadow: `0 0 12px ${color}, inset 0 0 8px ${color}` }),
    [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
    { duration: ms, delay, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'backwards' });
}
// Particles that fly out then drop (acid droplets, shell casings) or drift up (embers).
function fxBits(p, color, n, { spread = 40, grav = 0, size = 5, ms = 500, dir = null, round = true } = {}) {
  if (reducedMotion()) { n = Math.ceil(n / 2); spread *= 0.5; }
  for (let i = 0; i < n; i++) {
    const s = size * rand(.7, 1.3);
    const el = fxDiv(p.x, p.y, s, s, { background: color, boxShadow: `0 0 6px ${color}`, borderRadius: round ? '50%' : '1px' });
    const ang = dir == null ? Math.random() * Math.PI * 2 : dir + rand(-.6, .6), d = rand(spread * .4, spread);
    const mx = Math.cos(ang) * d, my = Math.sin(ang) * d;
    play(el, [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${mx * .7}px, ${my * .7}px) scale(.9)`, opacity: 1, offset: .45 },
      { transform: `translate(${mx}px, ${my + grav}px) scale(.3) rotate(${rand(90, 360)}deg)`, opacity: 0 },
    ], { duration: ms * rand(.75, 1.2), easing: 'ease-out' });
  }
}

// Kinetic: slug tracers, one per round (2 from Refurbished, 3 from Prototype), with ejected casings.
function shotKinetic(from, to, tier, k, color, land) {
  const rounds = tier >= 4 ? 3 : tier >= 2 ? 2 : 1, len = (16 + tier * 4) * k, ang = angleOf(from, to);
  for (let i = 0; i < rounds; i++) {
    const t = { x: to.x + rand(-6, 6), y: to.y + rand(-8, 8) }, delay = i * 55;
    setTimeout(() => {
      fxFlash(from, color, 18 * k, 120);
      if (tier >= 1 && !reducedMotion()) fxBits({ x: from.x - 14, y: from.y - 4 }, '#e0b040', 1, { spread: 26, grav: 30, size: 4, ms: 520, dir: -Math.PI * .65, round: false });
      const el = fxDiv(from.x, from.y, len, 3.5 * k, {
        borderRadius: '2px', background: `linear-gradient(to right, transparent, ${color} 40%, #fff)`, boxShadow: `0 0 8px ${color}`,
      });
      el.style.margin = `${-1.75 * k}px 0 0 ${-len}px`; el.style.transformOrigin = '100% 50%';
      play(el, [
        { transform: `translate(0,0) rotate(${ang}deg)`, opacity: 1 },
        { transform: `translate(${t.x - from.x}px, ${t.y - from.y}px) rotate(${ang}deg)`, opacity: 1 },
      ], { duration: 90, easing: 'linear' }).onfinish = () => {
        el.remove();
        fxSparks(t.x, t.y, '#fff3c4', 4 + tier, 26 * k);
        fxFlash(t, color, 16 * k, 120);
        if (i === 0) land(t);
      };
    }, delay);
  }
}

// Thermal: a fireball that grows with rarity, leaving embers; bursts into flame.
function shotThermal(from, to, tier, k, color, land) {
  const size = (12 + tier * 3) * k, ms = 170, embers = reducedMotion() ? 2 : 3 + tier * 2;
  fxFlash(from, color, 24 * k, 160);
  const orb = fxDiv(from.x, from.y, size, size, {
    borderRadius: '50%', background: `radial-gradient(circle at 60% 50%, #fff 0 18%, #ffd45e 30%, ${color} 55%, transparent 72%)`,
    boxShadow: `0 0 ${10 + tier * 3}px ${color}`,
  });
  play(orb, [
    { transform: 'translate(0,0) scale(.5)' },
    { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(1)` },
  ], { duration: ms, easing: 'ease-in' }).onfinish = () => {
    orb.remove();
    land(to);
    play(fxDiv(to.x, to.y, size * 2.6, size * 2.6, { borderRadius: '50%', background: `radial-gradient(#fff 0 12%, #ffd45e 25%, ${color} 50%, transparent 70%)`, mixBlendMode: 'screen' }),
      [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 300, easing: 'ease-out' });
    fxBits(to, '#ffb347', 6 + tier * 2, { spread: 30 * k, grav: -35, size: 4, ms: 650 });
  };
  for (let i = 0; i < embers; i++) {
    const t = (i + .5) / embers, p = lerp(from, to, t * t);   // ease-in, so the trail follows the orb
    setTimeout(() => fxBits(p, i % 2 ? color : '#ffd45e', 1, { spread: 10, grav: -18, size: size * .35, ms: 420 }), ms * t);
  }
}

// Electric: a flickering jagged bolt; forks branch off from Refurbished; arcs crackle round the target.
function jag(a, b, segs, amp) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, pts = [a];
  for (let i = 1; i < segs; i++) {
    const t = i / segs, o = rand(-amp, amp) * Math.sin(Math.PI * t);
    pts.push({ x: a.x + dx * t + nx * o, y: a.y + dy * t + ny * o });
  }
  pts.push(b);
  return pts;
}
const ptsAttr = pts => pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
function boltSVG(color, glow) {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'fx-svg');
  svg.style.filter = `drop-shadow(0 0 ${glow}px ${color})`;
  $('fx').appendChild(svg);
  return svg;
}
function polyline(svg, pts, stroke, width) {
  const l = document.createElementNS(SVGNS, 'polyline');
  l.setAttribute('points', ptsAttr(pts)); l.setAttribute('fill', 'none');
  l.setAttribute('stroke', stroke); l.setAttribute('stroke-width', width);
  l.setAttribute('stroke-linejoin', 'round'); l.setAttribute('stroke-linecap', 'round');
  svg.appendChild(l);
  return l;
}
function shotElectric(from, to, tier, k, color, land) {
  const svg = boltSVG(color, 4 + tier), segs = 9, amp = (10 + tier * 2) * k, forks = Math.floor(tier * .8);
  const draw = () => {
    svg.replaceChildren();
    const main = jag(from, to, segs, amp);
    polyline(svg, main, color, 5 * k); polyline(svg, main, '#fff', 1.8 * k);
    for (let f = 0; f < forks; f++) {
      const s = main[1 + Math.floor(Math.random() * (segs - 2))], a = Math.atan2(to.y - from.y, to.x - from.x) + rand(-1, 1), d = rand(20, 45);
      const br = jag(s, { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d }, 4, 6);
      polyline(svg, br, color, 2.5 * k); polyline(svg, br, '#fff', 1);
    }
  };
  draw();
  fxFlash(from, color, 22 * k, 140);
  const flickers = reducedMotion() ? 0 : 2;
  for (let i = 1; i <= flickers; i++) setTimeout(draw, i * 55);
  play(svg, [{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 200 });
  setTimeout(() => {
    land(to);
    fxFlash(to, color, 30 * k, 160);
    // Crackle: short arcs around the impact point.
    const arcs = boltSVG(color, 3), n = 2 + Math.ceil(tier / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r1 = rand(6, 14), r2 = rand(22, 36) * k;
      polyline(arcs, jag({ x: to.x + Math.cos(a) * r1, y: to.y + Math.sin(a) * r1 }, { x: to.x + Math.cos(a) * r2, y: to.y + Math.sin(a) * r2 }, 4, 5), color, 2);
    }
    play(arcs, [{ opacity: 1 }, { opacity: .2, offset: .3 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 260 });
    fxSparks(to.x, to.y, '#e8f7ff', 4 + tier, 30 * k);
  }, 30);
}

// Corrosive: lobbed globs of acid (2 from Refurbished, 3 from Prototype) that splash and drip.
function shotCorrosive(from, to, tier, k, color, land) {
  const globs = tier >= 4 ? 3 : tier >= 2 ? 2 : 1, ms = 260;
  fxFlash(from, color, 20 * k, 160);
  for (let g = 0; g < globs; g++) {
    const t = { x: to.x + rand(-10, 10), y: to.y + rand(-12, 12) }, h = rand(35, 55), size = (10 + tier * 1.5) * k * (g ? .75 : 1);
    const el = fxDiv(from.x, from.y, size, size, {
      borderRadius: '55% 45% 50% 40%', background: `radial-gradient(circle at 35% 35%, #eaffd0 0 15%, ${color} 40%, #3f7d1a)`, boxShadow: `0 0 8px ${color}`,
    });
    const frames = [];
    for (let i = 0; i <= 6; i++) {
      const f = i / 6, p = lerp(from, t, f);
      frames.push({ transform: `translate(${p.x - from.x}px, ${p.y - from.y - h * 4 * f * (1 - f)}px) rotate(${f * 300}deg) scale(${.7 + f * .3}, ${1 - f * .15})` });
    }
    play(el, frames, { duration: ms, delay: g * 60, easing: 'linear', fill: 'backwards' }).onfinish = () => {
      el.remove();
      if (g === 0) land(t);
      fxBits(t, color, 5 + tier, { spread: 26 * k, grav: 28, size: 4.5, ms: 600 });
      if (g === 0) play(fxDiv(t.x, t.y, size * 2.4, size * 2.4, { borderRadius: '50%', background: `radial-gradient(${color}cc 20%, transparent 70%)` }),
        [{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.3, 1)', opacity: 0 }], { duration: 420, easing: 'ease-out' });
    };
  }
}

// Signal: expanding wave arcs (more with rarity) and a glitch on the target.
function shotSignal(from, to, tier, k, color, land) {
  const waves = 2 + Math.floor(tier / 2), ms = 200, ang = angleOf(from, to);
  fxFlash(from, color, 20 * k, 160);
  for (let i = 0; i < waves; i++) {
    const s = 22 * k;
    const el = fxDiv(from.x, from.y, s, s * 1.6, {
      borderRadius: '50%', borderRight: `${3 * k}px solid ${color}`, boxShadow: `6px 0 8px -4px ${color}`, filter: `drop-shadow(0 0 3px ${color})`,
    });
    play(el, [
      { transform: `rotate(${ang}deg) translate(0,0) scale(.5)`, opacity: 1 },
      { transform: `rotate(${ang}deg) translate(${Math.hypot(to.x - from.x, to.y - from.y)}px, 0) scale(${1.4 + tier * .1})`, opacity: .9 },
    ], { duration: ms, delay: i * 45, easing: 'ease-in', fill: 'backwards' }).onfinish = () => {
      el.remove();
      if (i === 0) { land(to); glitch(to, color, tier, k); }
    };
  }
}
function glitch(p, color, tier, k) {
  const art = $('enemySprite').firstElementChild;
  if (art && !reducedMotion()) art.animate([
    { transform: 'translate(4px,0)', filter: 'hue-rotate(90deg) saturate(2)' },
    { transform: 'translate(-5px,1px)', filter: 'hue-rotate(-70deg)', offset: .3 },
    { transform: 'translate(3px,-1px)', filter: 'hue-rotate(40deg) brightness(1.5)', offset: .6 },
    { transform: 'none', filter: 'none' },
  ], { duration: 240, easing: 'steps(4)' });
  // Scanline bars across the target.
  for (let i = 0; i < 3 + tier; i++) {
    const w = rand(30, 70) * k, y = p.y + rand(-35, 35);
    play(fxDiv(p.x + rand(-20, 20), y, w, rand(2, 5), { background: i % 2 ? color : '#fff', opacity: .8, mixBlendMode: 'screen' }),
      [{ transform: 'translateX(0)', opacity: .9 }, { transform: `translateX(${rand(-14, 14)}px)`, opacity: .9, offset: .5 }, { opacity: 0 }],
      { duration: rand(140, 260), delay: rand(0, 80), easing: 'steps(3)', fill: 'backwards' });
  }
}

const SHOTS = { kinetic: shotKinetic, thermal: shotThermal, electric: shotElectric, corrosive: shotCorrosive, signal: shotSignal };

function fxPlayerHit(type, dmg, tag) {
  if (!fxOn()) return;
  restartClass($('playerUnit'), 'attack');
  const arm = state.equipped.arm, tier = arm ? arm.r : 0, rc = RARITIES[tier].color;
  const color = DMG[type].color, k = tag === 'crit' ? 1.4 : 1;
  const from = scenePoint('playerUnit', 0.5), to = scenePoint('enemyUnit', 0.5);
  to.x += rand(-8, 8); to.y += rand(-10, 10);
  // Military+: a rarity-coloured charge glow at the emitter.
  if (tier >= 3) fxFlash(from, rc, (26 + tier * 4) * k, 240);
  let landed = false;
  (SHOTS[type] || shotKinetic)(from, to, tier, k, color, p => {
    if (landed) return;
    landed = true;
    restartClass($('enemyUnit'), 'hurt');
    // A hazard-shielded boss (no patch) takes nothing: say so instead of a 0.
    if (dmg <= 0) fxNumber('🛡️ SHIELDED', 'enemyUnit', 'resist');
    else fxNumber((tag === 'crit' ? 'CRIT ' : tag === 'chain' || tag === 'arc' ? '⚡ ' : '') + fmt(dmg), 'enemyUnit', tag || '');
    if (tag === 'crit') { restartClass($('scene'), 'shake'); fxSparks(p.x, p.y, color, 10, 60); }
    if (tier >= 4) fxRing(p, rc, (70 + tier * 8) * k);
    if (tier >= 5) { fxRing(p, '#fff', 110 * k, 460, 70); fxFlash(p, rc, 60 * k, 220); }
  });
}
function fxEnemyHit(dmg) {
  if (!fxOn()) return;
  restartClass($('enemyUnit'), 'attack');
  setTimeout(() => {
    restartClass($('playerUnit'), 'hurt');
    const p = scenePoint('playerUnit', 0.5);
    fxSparks(p.x - 40, p.y, '#ff6b5e', 6, 30);
    fxNumber('-' + fmt(dmg), 'playerUnit', 'taken');
  }, 110);
}
function fxSpawn(e) {
  const unit = $('enemyUnit'), sp = $('enemySprite');
  unit.classList.remove('dead', 'fled', 'low');
  const art = mobArt(e);
  if (art) sp.innerHTML = art.svg; else sp.textContent = e.icon;
  sp.classList.toggle('art', !!art);
  sp.classList.toggle('boss', e.boss);
  sp.classList.toggle('elite', !!e.elite);
  unit.classList.toggle('floaty', !!(art && art.floaty));
  $('enemyName').textContent = e.name;
  $('enemyLv').textContent = e.boss ? '👑 BOSS' : e.elite ? '★ ELITE' : `LV ${e.lvl}`;
  $('enemyLv').classList.toggle('elite', !!e.elite);
  if (fxOn()) restartClass(unit, 'enter');
}
function fxKill(e) {
  const unit = $('enemyUnit');
  unit.classList.remove('enter');
  unit.classList.add('dead');
  if (!fxOn()) return;
  const p = scenePoint('enemyUnit', 0.5);
  fxSparks(p.x, p.y, '#ffb020', e.boss ? 30 : e.elite ? 22 : 14, e.boss ? 110 : e.elite ? 85 : 60);
  fxSparks(p.x, p.y, '#cfd6de', 8, 50);
  fxDebris(p.x, p.y, e.boss ? 14 : 7);
  fxSmoke(p.x, p.y, e.boss ? 7 : 4, e.boss ? 1.6 : 1);
  if (e.boss) restartClass($('scene'), 'shake');
  fxCoins(unit, e.boss ? 6 : 2);
}
function fxDown() { $('playerUnit').classList.add('down'); if (fxOn()) restartClass($('scene'), 'shake'); }
function fxRevive() { $('playerUnit').classList.remove('down'); }
function fxLevelUp() {
  if (!fxOn()) return;
  fxNumber('LEVEL UP!', 'playerUnit', 'lvl');
  const p = scenePoint('playerUnit', 0.5);
  fxSparks(p.x - 40, p.y, '#8fd0ff', 18, 70);
}

function flyTo(el, fromRect, toRect, duration, delay = 0) {
  const sx = fromRect.left + fromRect.width / 2, sy = fromRect.top + fromRect.height / 2;
  const ex = toRect.left + toRect.width / 2, ey = toRect.top + toRect.height / 2;
  el.style.left = sx + 'px'; el.style.top = sy + 'px';
  document.body.appendChild(el);
  const midX = (sx + ex) / 2 + rand(-40, 40), midY = Math.min(sy, ey) - rand(40, 90);
  return el.animate([
    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
    { transform: `translate(calc(-50% + ${rand(-20, 20)}px), calc(-50% - 30px)) scale(1.1)`, opacity: 1, offset: .25 },
    { transform: `translate(calc(-50% + ${midX - sx}px), calc(-50% + ${midY - sy}px)) scale(1)`, opacity: 1, offset: .6 },
    { transform: `translate(calc(-50% + ${ex - sx}px), calc(-50% + ${ey - sy}px)) scale(.5)`, opacity: .6 },
  ], { duration, delay, easing: 'ease-in-out', fill: 'backwards' });
}
export function fxCoins(fromEl, n) {
  if (!fxOn()) return;
  const from = (fromEl || $('cargoGrid')).getBoundingClientRect();
  const target = $('scrapIcon');
  if (reducedMotion()) { restartClass(target, 'pulse', 150); return; }   // no flying scrap, just the counter's pulse
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'flyer';
    c.textContent = '🔩';
    flyTo(c, from, target.getBoundingClientRect(), 750, i * 70).onfinish = () => {
      c.remove();
      restartClass(target, 'pulse');
      setTimeout(() => target.classList.remove('pulse'), 150);
    };
  }
}
function fxLoot(it) {
  if (!fxOn() || reducedMotion()) return;   // the new tile still gets its highlight in Cargo
  const rar = RARITIES[it.r];
  const el = document.createElement('div');
  el.className = `flyer tile ${rar.id}${it.sig ? ' sig' : ''}`;
  el.style.setProperty('--rc', rar.color);
  el.innerHTML = `<span class="ticon">${itemSVG(it)}</span>`;
  const from = $('enemyUnit').querySelector('.sprite').getBoundingClientRect();
  flyTo(el, from, $('cargoCount').getBoundingClientRect(), 1100).onfinish = () => el.remove();
}

// Zone hazards (plan C2.3): spores puff around Scrappy, static arcs down from the sky (or, grounded, crackles
// into the arm), the airlock purge streaks air past it. Particles follow the motion setting.
function fxHazard(id, what) {
  if (!fxOn()) return;
  const H = HAZARDS[id], p = scenePoint('playerUnit', 0.45);
  p.x -= 30;
  if (id === 'spores') {
    if (what === 'shrug') return fxRing(p, H.color, 70, 420);
    fxBits(p, H.color, what === 'move' ? 12 : 3, { spread: what === 'move' ? 60 : 30, grav: -20, size: 6, ms: 900 });
    if (what === 'move') fxRing(p, H.color, 90, 500);
  } else if (id === 'static') {
    if (what === 'arc') {
      const svg = boltSVG(H.color, 6), top = { x: p.x + rand(-40, 40), y: 0 };
      const main = jag(top, p, 10, 18);
      polyline(svg, main, H.color, 5); polyline(svg, main, '#fff', 2);
      play(svg, [{ opacity: 1 }, { opacity: .3, offset: .3 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 320 });
      fxFlash(p, H.color, 60, 200);
      fxSparks(p.x, p.y, '#fff', 8, 40);
      restartClass($('scene'), 'shake');
    } else if (what === 'charge') {
      fxRing(scenePoint('playerUnit', 0.5), H.color, 50, 360);
      fxSparks(p.x + 30, p.y, H.color, 5, 24);
    } else if (what === 'move') fxFlash(scenePoint('enemyUnit', 0.4), H.color, 90, 260);
  } else if (id === 'vacuum' && what === 'move') {
    for (let i = 0; i < (reducedMotion() ? 3 : 7); i++) {
      const y = p.y + rand(-50, 50), w = rand(40, 90);
      play(fxDiv(p.x + 80, y, w, 2, { background: H.color, opacity: .7 }),
        [{ transform: 'translateX(0)', opacity: .8 }, { transform: `translateX(-${rand(120, 220)}px)`, opacity: 0 }],
        { duration: rand(380, 560), delay: rand(0, 120), easing: 'ease-in', fill: 'backwards' });
    }
  }
}

on('hit', ({ type, dmg, tag }) => fxPlayerHit(type, dmg, tag));
on('hazard', fxHazard);
on('hurt', fxEnemyHit);
on('spawn', fxSpawn);
on('kill', fxKill);
on('death', fxDown);
on('revive', fxRevive);
on('levelUp', fxLevelUp);
on('loot', fxLoot);
on('salvage', n => fxCoins(null, n));
on('objective', () => { const o = $('objective'); fxCoins(o.hidden ? null : o, 5); });
on('travel', () => $('enemyUnit').classList.add('dead'));
// Scrap roller smashed: a burst of junk where it was, the payout, and scrap flying to the counter.
// The number always shows (it's the player's reward for tapping), even with combat FX off.
on('rollerSmash', ({ el, x, y, scrap, golden }) => {
  fxNumberAt('+' + fmt(scrap) + ' 🔩', { x, y: y - 10 }, golden ? 'bonus gold' : 'bonus');
  fxCoins(el, golden ? 8 : 4);
  if (!fxOn()) return;
  fxSparks(x, y, golden ? '#ffd24a' : '#ffb020', golden ? 24 : 14, golden ? 80 : 55);
  fxSparks(x, y, '#cfd6de', 8, 45);
  fxDebris(x, y, golden ? 10 : 6);
  fxSmoke(x, y, 3, 0.8);
  if (golden) restartClass($('scene'), 'shake');
});
// Roll Rush's Big One cracked but not broken yet.
on('rollerHit', ({ x, y }) => {
  if (!fxOn()) return;
  fxSparks(x, y, '#ffb020', 12, 50);
  fxDebris(x, y, 3);
});
on('escape', () => {
  fxNumber('ESCAPED!', 'enemyUnit', 'taken');
  const unit = $('enemyUnit');
  unit.classList.remove('enter', 'low');
  unit.classList.add('dead', 'fled');
});
