// Entry point: boot, game loop, input wiring, parallax camera.

import { TICK, MASTERY_NAMES } from './data.js';
import { PARTS, TIERS } from './parts.js';
import { state, setState, save, load, clearSave, exportSave, parseImport } from './state.js';
import {
  rt, tick, spawn, travel, equip, unequip, upgrade,
  calcStats, giveStarterKit, offlineProgress, resetRuntime,
  saveLoadout, applyLoadout, clearLoadout, loadoutEmpty, loadoutsUsing, startFarm, stopFarm,
} from './sim.js';
import { emit } from './events.js';
import './fx.js';
import { applyVolumes, toggleMute, syncMuteButton } from './audio.js';
import {
  renderPanels, renderHUD, openMenu, closeMenu, showTip, hideTip, placeFloating,
  showModal, statsModal, settingsModal, lootModal, openLoadoutMenu, escapeHTML,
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
    case 'equip': equip(el.dataset.id); closeMenu(); break;
    case 'revealEquip': equip(el.dataset.id); $('modal').hidden = true; break;
    case 'unequip': unequip(el.dataset.slot); closeMenu(); break;
    case 'retryBoss': travel(state.maxLvl); break;
    case 'toggleFarm': if (state.farm && state.farm === state.lvl) stopFarm(); else startFarm(); break;
    case 'farmAt': startFarm(+el.dataset.lvl); $('modal').hidden = true; break;
    case 'loadout': {
      const i = +el.dataset.i;
      if (loadoutEmpty(i)) { const r = el.getBoundingClientRect(); openLoadoutMenu(i, r.left, r.bottom + 4); return; }
      applyLoadout(i); closeMenu(); break;
    }
    case 'loadoutMenu': { const r = el.getBoundingClientRect(); openLoadoutMenu(+el.dataset.i, r.left - 120, r.bottom + 4); return; }
    case 'loadoutSave': saveLoadout(+el.dataset.i); closeMenu(); break;
    case 'loadoutTrigger': {
      const i = +el.dataset.i, t = el.dataset.t;
      // One set per trigger, so "boss stages" always means exactly one set.
      if (t !== 'never') state.loadouts.forEach((l, j) => { if (j !== i && l.trigger === t) l.trigger = 'never'; });
      state.loadouts[i].trigger = t;
      closeMenu(); break;
    }
    case 'loadoutRename': {
      const l = state.loadouts[+el.dataset.i];
      const name = prompt('Name this loadout', l.name);
      if (name && name.trim()) l.name = name.trim().slice(0, 16);
      closeMenu(); break;
    }
    case 'loadoutClear': clearLoadout(+el.dataset.i); closeMenu(); break;
    case 'exportSave': $('saveText').value = exportSave(); $('saveText').select(); $('saveMsg').textContent = 'Copy this string somewhere safe.'; return;
    case 'copySave': {
      const t = $('saveText');
      if (!t.value) t.value = exportSave();
      navigator.clipboard?.writeText(t.value).then(
        () => { $('saveMsg').textContent = '✔ Copied to clipboard.'; },
        () => { t.select(); $('saveMsg').textContent = 'Select the text and copy it manually.'; });
      return;
    }
    case 'importSave': {
      let s;
      try { s = parseImport($('saveText').value); } catch (err) { $('saveMsg').textContent = '✖ ' + err.message; return; }
      if (!confirm(`Replace your current save with this one (drone LV ${s.level}, ${Object.keys(s.parts).length} parts)?`)) return;
      setState(s);
      save();
      location.reload();
      return;
    }
    case 'upgrade': {
      // Keep the menu open so repeated upgrades are quick.
      const m = $('ctx'), x = parseFloat(m.style.left), y = parseFloat(m.style.top);
      upgrade(el.dataset.slot);
      renderPanels();
      const tile = document.querySelector(`[data-action="eqMenu"][data-slot="${el.dataset.slot}"]`);
      if (tile) openMenu(tile, x, y);
      break;
    }
    case 'toggleMute': toggleMute(); return;
    case 'openLoot': lootModal(); return;
    case 'lootStage': lootModal(+el.dataset.lvl); return;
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
  equip(el.dataset.id); closeMenu(); hideTip(); renderPanels();
});
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest('[data-action="itemMenu"],[data-action="eqMenu"]');
  if (el && $('ctx').hidden) showTip(el, ev.clientX, ev.clientY); else hideTip();
});
document.addEventListener('mousemove', ev => {
  const tip = $('tooltip');
  if (!tip.hidden) placeFloating(tip, ev.clientX + 16, ev.clientY + 16);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { closeMenu(); $('modal').hidden = true; }
  if ((ev.key === 'm' || ev.key === 'M') && !ev.target.closest('input, textarea, select')) {
    toggleMute();
    const t = $('muteToggle'); if (t) t.checked = state.muted;
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'autoAdv') state.autoAdvance = ev.target.checked;
  if (ev.target.id === 'fxToggle') state.fx = ev.target.checked;
  if (ev.target.id === 'muteToggle') { state.muted = ev.target.checked; applyVolumes(); syncMuteButton(); }
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'musicVol') { state.musicVol = +ev.target.value; applyVolumes(); }
  if (ev.target.id === 'sfxVol') { state.sfxVol = +ev.target.value; applyVolumes(); }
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
  const name = id => `<span style="color:${TIERS[PARTS[id].tier].color}">${escapeHTML(PARTS[id].name)}</span>`;
  showModal(`<h2>🛰️ While you were away</h2>
    <p class="muted">Scrappy kept ${r.boss ? `farming ${r.boss.icon} <b>${escapeHTML(r.boss.name)}</b>` : 'scavenging'} for ${fmtTime(r.elapsed)}.</p>
    ${r.farmFailed ? '<p class="muted" style="font-size:12px">⚠️ The farmed boss was too tough to beat in time, so Scrappy farmed the stage before it.</p>' : ''}
    <div class="kv"><span>🎯 Machines destroyed</span><b>${fmt(r.kills)}</b></div>
    <div class="kv"><span>🔩 Scrap collected</span><b>+${fmt(r.scrap)}</b></div>
    <div class="kv"><span>⬆️ Levels gained</span><b>+${r.levels}</b></div>
    ${r.newParts.length ? `<div class="kv"><span>✨ New parts</span><b>${r.newParts.map(name).join(', ')}</b></div>` : ''}
    ${r.stars.length ? `<div class="kv"><span>⭐ New stars</span><b>${r.stars.map(name).join(', ')}</b></div>` : ''}
    ${r.copies ? `<div class="kv"><span>📦 Copies toward stars</span><b>${fmt(r.copies)}</b></div>` : ''}
    ${r.recycled ? `<div class="kv"><span>♻ Copies past ★5 (scrap)</span><b>${fmt(r.recycled)}</b></div>` : ''}
    ${!r.newParts.length && !r.stars.length && !r.copies && !r.recycled ? '<p class="muted" style="font-size:12px">No parts this time — they are rare.</p>' : ''}
    ${r.mastery && r.mastery.to > r.mastery.from ? `<div class="kv"><span>🏅 Boss mastery</span><b>${MASTERY_NAMES[r.mastery.from]} → ${MASTERY_NAMES[r.mastery.to]}</b></div>` : ''}`);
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
  resetRuntime();
  syncMuteButton();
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
