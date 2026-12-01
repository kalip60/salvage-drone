// Combat visuals. Subscribes to simulation events; never changes game state.

import { DMG, SLOTS, STATUSES } from './data.js';
import { TIERS } from './parts.js';
import { state } from './state.js';
import { on } from './events.js';
import { $, fmt } from './util.js';

// Visual randomness only — deliberately not the simulation RNG.
const rand = (a, b) => a + Math.random() * (b - a);

const fxOn = () => state.fx && !document.hidden;
function restartClass(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function scenePoint(unitId, fy = 0.55) {
  const scene = $('scene').getBoundingClientRect();
  const r = $(unitId).querySelector('.sprite').getBoundingClientRect();
  return { x: r.left - scene.left + r.width * (unitId === 'playerUnit' ? 0.95 : 0.5), y: r.top - scene.top + r.height * fy };
}
function fxNumber(text, unitId, cls) {
  if (!fxOn()) return;
  const p = scenePoint(unitId, 0.2);
  const el = document.createElement('div');
  el.className = 'num ' + cls;
  el.textContent = text;
  el.style.left = (p.x + rand(-26, 26)) + 'px';
  el.style.top = p.y + 'px';
  $('fx').appendChild(el);
  el.animate([
    { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: .2 },
    { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 },
  ], { duration: 900, easing: 'ease-out' }).onfinish = () => el.remove();
}
function fxSparks(x, y, color, n = 8, spread = 40) {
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
    fxNumber((tag === 'crit' ? 'CRIT ' : tag === 'chain' ? '⚡ ' : tag === 'pulse' ? '🔋 ' : '') + fmt(dmg), 'enemyUnit', tag || '');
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
  unit.classList.remove('dead');
  sp.textContent = e.icon;
  sp.classList.toggle('boss', e.boss);
  $('enemyName').textContent = e.name;
  $('enemyLv').textContent = e.boss ? '👑 BOSS' : `LV ${e.lvl}`;
  if (fxOn()) restartClass(unit, 'enter');
}
function fxKill(e) {
  const unit = $('enemyUnit');
  unit.classList.remove('enter');
  unit.classList.add('dead');
  if (!fxOn()) return;
  const p = scenePoint('enemyUnit', 0.5);
  fxSparks(p.x, p.y, '#ffb020', e.boss ? 30 : 14, e.boss ? 110 : 60);
  fxSparks(p.x, p.y, '#cfd6de', 8, 50);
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
  const from = (fromEl || $('partsGrid')).getBoundingClientRect();
  const target = $('scrapIcon');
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
  if (!fxOn()) return;
  const t = TIERS[it.tier];
  const el = document.createElement('div');
  el.className = `flyer tile ${t.id}`;
  el.style.setProperty('--rc', t.color);
  el.innerHTML = `<span class="ticon">${SLOTS[it.slot].icon}</span>`;
  const from = $('enemyUnit').querySelector('.sprite').getBoundingClientRect();
  flyTo(el, from, $('partsCount').getBoundingClientRect(), 1100).onfinish = () => el.remove();
}

on('hit', ({ type, dmg, tag }) => fxPlayerHit(type, dmg, tag));
on('hurt', fxEnemyHit);
on('dot', ({ id, dmg }) => fxNumber(fmt(dmg), 'enemyUnit', 'dot ' + id));
on('status', ({ id, fresh }) => { if (fresh) fxNumber(`${STATUSES[id].icon} ${STATUSES[id].name}`, 'enemyUnit', 'status ' + id); });
on('spawn', fxSpawn);
on('kill', fxKill);
on('death', fxDown);
on('revive', fxRevive);
on('levelUp', fxLevelUp);
on('loot', fxLoot);
on('salvage', n => fxCoins(null, n));
on('travel', () => $('enemyUnit').classList.add('dead'));
on('escape', () => {
  fxNumber('ESCAPED!', 'enemyUnit', 'taken');
  const unit = $('enemyUnit');
  unit.classList.remove('enter');
  unit.classList.add('dead');
});
