// Combat visuals. Subscribes to simulation events; never changes game state.

import { DMG, RARITIES } from './data.js';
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
function fxPlayerHit(type, dmg, tag) {
  if (!fxOn()) return;
  restartClass($('playerUnit'), 'attack');
  const color = DMG[type].color;
  // Laser beam from the arm's emitter (SVG tip at ~0.5 height) to the enemy.
  const from = scenePoint('playerUnit', 0.5), to = scenePoint('enemyUnit', 0.5);
  to.x += rand(-8, 8); to.y += rand(-10, 10);
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const thick = tag === 'crit' ? 1.6 : 1;
  const beam = document.createElement('div');
  beam.className = 'laser';
  beam.style.left = from.x + 'px'; beam.style.top = from.y + 'px'; beam.style.width = len + 'px';
  beam.style.background = `linear-gradient(to bottom, transparent, ${color} 25%, #fff 45%, #fff 55%, ${color} 75%, transparent)`;
  beam.style.boxShadow = `0 0 10px 2px ${color}, 0 0 22px 6px ${color}66`;
  $('fx').appendChild(beam);
  const muzzle = document.createElement('div');
  muzzle.className = 'muzzle';
  muzzle.style.left = from.x + 'px'; muzzle.style.top = from.y + 'px';
  muzzle.style.background = `radial-gradient(#fff 15%, ${color} 45%, transparent 70%)`;
  $('fx').appendChild(muzzle);
  muzzle.animate([
    { transform: 'scale(.4)', opacity: 1 },
    { transform: `scale(${1.4 * thick})`, opacity: 0 },
  ], { duration: 180, easing: 'ease-out' }).onfinish = () => muzzle.remove();
  const rot = `rotate(${ang}deg)`;
  beam.animate([
    { transform: `${rot} scale(0, ${thick})`, opacity: 1 },
    { transform: `${rot} scale(1, ${thick * 1.3})`, opacity: 1, offset: .3 },
    { transform: `${rot} scale(1, ${thick * .2})`, opacity: 0 },
  ], { duration: 200, easing: 'ease-out' }).onfinish = () => beam.remove();
  setTimeout(() => {
    fxSparks(to.x, to.y, color, tag === 'crit' ? 14 : 7, tag === 'crit' ? 60 : 36);
    restartClass($('enemyUnit'), 'hurt');
    fxNumber((tag === 'crit' ? 'CRIT ' : tag === 'chain' ? '⚡ ' : '') + fmt(dmg), 'enemyUnit', tag || '');
    if (tag === 'crit') restartClass($('scene'), 'shake');
  }, 60);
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

on('hit', ({ type, dmg, tag }) => fxPlayerHit(type, dmg, tag));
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
on('escape', () => {
  fxNumber('ESCAPED!', 'enemyUnit', 'taken');
  const unit = $('enemyUnit');
  unit.classList.remove('enter', 'low');
  unit.classList.add('dead', 'fled');
});
