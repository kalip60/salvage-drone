// Entry point: boot, game loop, input wiring, parallax camera.

import { TICK } from './data.js';
import { state, save, load, clearSave } from './state.js';
import {
  rt, tick, spawn, travel, equip, unequip, salvage, salvageBelow, upgrade,
  calcStats, giveStarterKit, offlineProgress,
} from './sim.js';
import { emit } from './events.js';
import './fx.js';
import {
  renderPanels, renderHUD, openMenu, closeMenu, showTip, hideTip, placeFloating,
  showModal, statsModal, settingsModal,
} from './render.js';
import { $, fmt, fmtTime } from './util.js';

let saveTimer = null;

// ============================================================
//  Input
// ============================================================
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (!ev.target.closest('#ctx') && !(el && /Menu$/.test(el.dataset.action))) closeMenu();
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  switch (a) {
    case 'prev': if (state.lvl > 1) travel(state.lvl - 1); break;
    case 'next': if (state.lvl < state.maxLvl) travel(state.lvl + 1); break;
    case 'goto': travel(+el.dataset.lvl); break;
    case 'zone': travel(+el.dataset.z * 10 + 1); break;
    case 'itemMenu': case 'eqMenu': openMenu(el, ev.clientX + 4, ev.clientY + 4); return;
    case 'equip': equip(+el.dataset.id); closeMenu(); break;
    case 'unequip': unequip(el.dataset.slot); closeMenu(); break;
    case 'salvage': salvage(+el.dataset.id); closeMenu(); break;
    case 'salvageBelow': salvageBelow(+el.dataset.r); break;
    case 'upgrade': {
      // Keep the menu open so repeated upgrades are quick.
      const m = $('ctx'), x = parseFloat(m.style.left), y = parseFloat(m.style.top);
      upgrade(el.dataset.slot);
      renderPanels();
      const tile = document.querySelector(`[data-action="eqMenu"][data-slot="${el.dataset.slot}"]`);
      if (tile) openMenu(tile, x, y);
      break;
    }
    case 'openStats': statsModal(); return;
    case 'openSettings': settingsModal(); return;
    case 'resetSave': if (confirm('Wipe your save and start over? This cannot be undone.')) resetGame(); return;
    case 'closeModal': $('modal').hidden = true; return;
  }
  renderPanels(); renderHUD();
});
document.addEventListener('dblclick', ev => {
  const el = ev.target.closest('[data-action="itemMenu"]');
  if (!el) return;
  equip(+el.dataset.id); closeMenu(); hideTip(); renderPanels();
});
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest('[data-action="itemMenu"],[data-action="eqMenu"]');
  if (el && $('ctx').hidden) showTip(el, ev.clientX, ev.clientY); else hideTip();
});
document.addEventListener('mousemove', ev => {
  const tip = $('tooltip');
  if (!tip.hidden) placeFloating(tip, ev.clientX + 16, ev.clientY + 16);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { closeMenu(); $('modal').hidden = true; } });
document.addEventListener('change', ev => {
  if (ev.target.id === 'autoAdv') state.autoAdvance = ev.target.checked;
  if (ev.target.id === 'autoSalvage') state.autoSalvage = +ev.target.value;
  if (ev.target.id === 'fxToggle') state.fx = ev.target.checked;
});

// ============================================================
//  Parallax camera
// ============================================================
let camX = 0, camV = 0, lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const travelling = !rt.enemy && rt.rebootT <= 0;
  camV += ((travelling ? 260 : 6) - camV) * Math.min(1, dt * 5);
  camX += camV * dt;
  $('layFar').style.backgroundPositionX = (-camX * 0.2) + 'px';
  $('layMid').style.backgroundPositionX = (-camX * 0.5) + 'px';
  $('layGround').style.backgroundPositionX = (-camX) + 'px';
  requestAnimationFrame(frame);
}

// ============================================================
//  Save reset / offline / boot
// ============================================================
function resetGame() {
  window.removeEventListener('beforeunload', save);
  clearInterval(saveTimer);
  clearSave();
  location.reload();
}
window.resetGame = resetGame;

function showOfflineSummary(r) {
  showModal(`<h2>🛰️ While you were away</h2>
    <p class="muted">Scrappy kept scavenging for ${fmtTime(r.elapsed)}.</p>
    <div class="kv"><span>🎯 Machines destroyed</span><b>${fmt(r.kills)}</b></div>
    <div class="kv"><span>🔩 Scrap collected</span><b>+${fmt(r.scrap)}</b></div>
    <div class="kv"><span>⬆️ Levels gained</span><b>+${r.levels}</b></div>`);
}

function start() {
  if (!load()) {
    giveStarterKit();
    emit('log', '🛸 SD-7 online. Power at 12%. Scavenging protocol engaged.', 'big');
  } else {
    emit('log', '🛸 SD-7 rebooted from saved state.');
    const r = offlineProgress();
    if (r) showOfflineSummary(r);
  }
  rt.hp = calcStats().hp;
  renderPanels();
  spawn();
  renderHUD();

  let last = performance.now(), acc = 0;
  setInterval(() => {
    const now = performance.now();
    acc += Math.min(60, (now - last) / 1000);   // cap catch-up when the tab was throttled
    last = now;
    while (acc >= TICK) { tick(TICK); acc -= TICK; }
    renderHUD();
  }, 100);
  setInterval(renderPanels, 400);
  saveTimer = setInterval(save, 10000);
  window.addEventListener('beforeunload', save);
  requestAnimationFrame(frame);
}
start();
