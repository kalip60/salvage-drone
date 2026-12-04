// Entry point: boot, game loop, input wiring, parallax camera.

import { TICK, RARITIES, MASTERY_NAMES, TUTORIAL, BUILDINGS, SEEDS, CHANGELOG, CHAPTERS, ZONES, MATERIALS, CONTACTS, toolSockets } from './data.js';
import { state, setState, save, load, clearSave, exportSave, parseImport } from './state.js';
import {
  rt, tick, spawn, travel, equip, unequip, salvage, salvageFiltered, bulkSalvageList, upgrade,
  calcStats, giveStarterKit, offlineProgress, resetRuntime,
  saveLoadout, applyLoadout, clearLoadout, loadoutEmpty, loadoutsUsing, startFarm, stopFarm, skipTutorial, ackTutorial, tutorialStep,
  coachStep, unlockStory, retune, chooseRetune, reforge, fuse, fuseAll, fuseAllCount, fuseSuggest, setAutoFuse, startBuild,
  plantSeed, harvest, digUp, feed, graft, ownedPart, sendCrawler, upgradeModule, startTrade, installPatch, pickKey,
} from './sim.js';
import { emit, on } from './events.js';
import { startSession } from './track.js';
import { initAnalytics, setStatsEnabled, gaReached } from './analytics.js';
import './fx.js';
import { calm } from './feelings.js';
import { showWiki } from './wiki.js';
import './rollers.js';
import './happenings.js';
import { applyVolumes, toggleMute, syncMuteButton } from './audio.js';
import { applyMotion, reducedMotion, systemReducesMotion, applyGfx, noteFrame } from './motion.js';
import {
  renderPanels, renderHUD, openMenu, closeMenu, showTip, hideTip, placeFloating,
  showModal, statsModal, showAchievements, settingsModal, motionNote, gfxNote, lootModal, logsModal, showChangelog, changelogUnseen, showChangelogPrompt, hideChangelogPrompt, renderVersion, showOutpost, showExplore, outpostBack, opPeek, selectTrough, bookModal, fuseSelection, setFuseSelection, dismissFuseResult, openLoadoutMenu, toggleSalvageFilter, escapeHTML, positionCoach, handOffToObjective, bayPlan, setBayTab, showFirmware, selectPatch,
} from './render.js';
import { $, fmt, fmtTime } from './util.js';
import { startUpdateCheck } from './update.js';
import { askConfirm, askText, showNotice } from './dialog.js';

let saveTimer = null;

// ============================================================
//  Input
// ============================================================
// Clicking the dimmed backdrop (outside the box) closes the modal. Both the press and the
// release must land on the backdrop, so dragging a text selection out of the box doesn't close it.
let modalPress = false;
$('modal').addEventListener('pointerdown', ev => { modalPress = ev.target === $('modal'); });
$('modal').addEventListener('click', ev => {
  if (modalPress && ev.target === $('modal')) $('modal').hidden = true;
  modalPress = false;
});
const filterOf = el => el.dataset.t === 'auto' ? state.autoSalvage : state.salvageFilter;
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
    case 'itemMenu': case 'eqMenu': if (el.classList.contains('unseen')) markSeen(el); openMenu(el, ev.clientX + 4, ev.clientY + 4); return;
    case 'equip': equip(+el.dataset.id); closeMenu(); break;
    case 'unequip': unequip(el.dataset.slot); closeMenu(); break;
    case 'salvage': {
      const id = +el.dataset.id, sets = loadoutsUsing(id);
      guarded(sets.length && {
        title: 'Salvage this part?', ok: '♻ Salvage', danger: true,
        text: `It's used in ${sets.map(l => l.name).join(', ')}. Salvage it anyway?`,
      }, () => { salvage(id); closeMenu(); });
      return;
    }
    case 'retryBoss': travel(state.maxLvl); break;
    case 'toggleFarm': if (state.farm && state.farm === state.lvl) stopFarm(); else startFarm(); break;
    case 'farmAt': {
      // The tutorial's last step offers this too: then the bubble hands over to the objectives strip.
      const last = el.id === 'coachFarm' && tutorialStep() === TUTORIAL[TUTORIAL.length - 1];
      const from = $('coachBubble').getBoundingClientRect();
      startFarm(+el.dataset.lvl); $('modal').hidden = true;
      if (last) { tutorialStep(); handOffToObjective(from); }
      break;
    }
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
      closeMenu();
      askText({ title: 'Rename loadout', ok: 'Rename', input: { value: l.name, maxLength: 16, placeholder: 'Loadout name' } })
        .then(name => { if (name && name.trim()) { l.name = name.trim().slice(0, 16); renderPanels(); } });
      return;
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
      askConfirm({
        title: 'Import this save?', ok: 'Import', danger: true,
        text: `Your current save will be replaced with this one (drone LV ${s.level}, ${s.inv.length} parts in cargo).`,
      }).then(ok => { if (ok) { setState(s); save(); location.reload(); } });
      return;
    }
    case 'salvageBulk': {
      const sigs = bulkSalvageList().filter(it => it.sig);
      guarded(state.salvageFilter.sig === 'all' && sigs.length && {
        title: 'Salvage signature parts?', ok: '♻ Salvage', danger: true,
        text: `This includes ${sigs.length} ✦ signature part${sigs.length === 1 ? '' : 's'} (${sigs.map(it => it.name).join(', ')}). Salvage anyway?`,
      }, salvageFiltered);
      return;
    }
    case 'salvageFilterMenu': toggleSalvageFilter(el); return;
    case 'autoSalvageMenu': toggleSalvageFilter(el, 'auto'); return;
    // Filter controls: the Salvage button's filter, or auto-salvage's (data-t="auto").
    case 'sfRar': {
      const f = filterOf(el), r = +el.dataset.r;
      f.rar = f.rar.includes(r) ? f.rar.filter(x => x !== r) : [...f.rar, r].sort();
      break;
    }
    case 'sfRarSet': filterOf(el).rar = RARITIES.map((_, i) => i).filter(i => i <= +el.dataset.upto); break;
    case 'sfPlain': filterOf(el).plain = !filterOf(el).plain; break;
    case 'sfSig': filterOf(el).sig = el.dataset.m; break;
    case 'skipTutorial': skipTutorial(); break;
    case 'ackTutorial': {
      const last = tutorialStep() === TUTORIAL[TUTORIAL.length - 1];
      const from = $('coachBubble').getBoundingClientRect();
      ackTutorial();
      if (last) handOffToObjective(from);
      break;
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
    case 'openLogs': logsModal(el.dataset.id); return;
    case 'openWiki': closeMenu(); hideTip(); $('modal').hidden = true; showWiki(); return;
    case 'wikiTab': showWiki(el.dataset.t); return;
    case 'clPromptView': hideTip(); $('modal').hidden = true; showChangelog(); return;
    case 'clPromptLater': hideChangelogPrompt(); return;
    case 'openChangelog': closeMenu(); hideTip(); $('modal').hidden = true; showChangelog(); return;
    case 'openOutpost': closeMenu(); hideTip(); $('modal').hidden = true; showOutpost(el.dataset.id, el.dataset.id ? 'workshop' : 'map'); return;
    case 'openExplore': showExplore(); return;
    case 'opOpen': showOutpost(null, el.dataset.b); return;
    case 'opBack': showOutpost(null, 'map'); return;
    case 'opPeekMenu': opPeek(el.dataset.b, ev.clientX + 4, ev.clientY + 4); return;
    case 'opBuild': startBuild(el.dataset.b); break;
    // Expedition Bay (plan C2.1)
    case 'bayTab': setBayTab(el.dataset.t); break;
    case 'bayZone': bayPlan().z = +el.dataset.z; break;
    case 'bayLen': bayPlan().len = el.dataset.len; break;
    case 'bayTool': {
      const p = bayPlan(), t = el.dataset.t;
      if (p.tools.includes(t)) p.tools = p.tools.filter(x => x !== t);
      else if (p.tools.length < toolSockets(state.exped.mods)) p.tools.push(t);
      break;
    }
    case 'baySend': { const p = bayPlan(); sendCrawler(p.z, p.len, p.tools); break; }
    case 'bayMod': upgradeModule(el.dataset.m); break;
    case 'bayTrade': {
      const c = el.dataset.c, C = CONTACTS[c], z = +el.dataset.z, M = MATERIALS[z];
      // Parts, sap and seeds are worth a look before they go; scrap is just scrap.
      guarded(C.wants !== 'scrap' && {
        title: `Trade with the ${C.name}?`, ok: 'Trade',
        text: `It takes ${C.n} ${{ parts: 'spare parts (your weakest cargo parts that aren\'t signature, grafted or in a set)', sap: 'sap, from your biggest jars first', seeds: 'seeds, from your biggest piles first' }[C.wants]} for ${M.icon} ${M.name}.`,
      }, () => startTrade(c, z));
      return;
    }
    case 'ghSel': selectTrough(+el.dataset.i); break;
    case 'ghBook': bookModal(); return;
    case 'ghPlant': plantSeed(+el.dataset.i, el.dataset.sp); break;
    case 'ghHarvest': harvest(+el.dataset.i); break;
    case 'ghFeed': feed(+el.dataset.i, el.dataset.k); break;
    case 'ghDig': {
      const i = +el.dataset.i, t = state.hydro.troughs[i];
      guarded(t && t.age > 60 && {
        title: `Dig up the ${SEEDS[t.sp].name}?`, ok: 'Dig up', danger: true,
        text: 'You keep the seed, but its growth is lost.',
      }, () => digUp(i));
      return;
    }
    case 'fzToggle': {
      const id = +el.dataset.id, sel = fuseSelection();
      setFuseSelection(sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]);
      showOutpost(); return;
    }
    case 'fzPick': setFuseSelection(fuseSuggest(el.dataset.slot, +el.dataset.r)); showOutpost(); return;
    case 'fzClear': setFuseSelection([]); showOutpost(); return;
    case 'fzAll': {
      const n = fuseAllCount();
      if (!n) return;
      guarded({
        title: 'Fuse all sets?', ok: `Fuse ${n}×`,
        text: `Fuses every full set in cargo (${n} fusion${n > 1 ? 's' : ''}), keeping the best item level in each. Loadout parts are left alone.`,
      }, () => { fuseAll(); setFuseSelection([]); });
      return;
    }
    case 'fzDone': dismissFuseResult(); showOutpost(); return;
    case 'fzFuse': {
      const ids = fuseSelection(), sets = [...new Set(ids.flatMap(id => loadoutsUsing(id).map(l => l.name)))];
      guarded(sets.length && {
        title: 'Fuse these parts?', ok: 'Fuse', danger: true,
        text: `Some of them are used in ${sets.join(', ')}. Fuse them anyway?`,
      }, () => { if (fuse(ids)) setFuseSelection([]); });
      return;
    }
    case 'wsPick': showOutpost(el.dataset.id); return;
    case 'wsRetune': retune(+el.dataset.id); break;
    case 'wsChoose': chooseRetune(el.dataset.dmg || null); break;
    case 'wsReforge': reforge(+el.dataset.id); break;
    case 'wsGraft': {
      const id = +el.dataset.id, sp = el.dataset.sp, it = ownedPart(id);
      guarded(it && it.graft && {
        title: 'Replace graft?', ok: 'Replace', danger: true,
        text: `The ${SEEDS[it.graft].name} graft on ${it.name} will be gone.`,
      }, () => graft(id, sp));
      return;
    }
    case 'openStats': statsModal(); return;
    case 'openAch': closeMenu(); hideTip(); $('modal').hidden = true; showAchievements(); return;
    case 'openFw': closeMenu(); hideTip(); $('modal').hidden = true; showFirmware(); return;
    case 'fwSel': {
      selectPatch(el.dataset.id);
      renderPanels();
      // One column (phones): the card sits under the rings, so bring it into view.
      if (matchMedia('(max-width: 900px)').matches) $('fwSide').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
      return;
    }
    case 'fwInstall': installPatch(el.dataset.id); break;
    case 'fwKey': pickKey(el.dataset.id, +el.dataset.o); break;
    case 'openSettings': settingsModal(); return;
    case 'resetSave':
      askConfirm({ title: 'Wipe your save?', text: 'You will start over from scratch. This cannot be undone.', ok: 'Wipe save', danger: true })
        .then(ok => { if (ok) resetGame(); });
      return;
    case 'closeModal': $('modal').hidden = true; return;
  }
  renderPanels(); renderHUD();
});
// Run `fn` (then refresh), asking first when `ask` is a dialog spec; a falsy `ask` runs it straight away.
function guarded(ask, fn) {
  const go = () => { fn(); renderPanels(); renderHUD(); };
  if (!ask) return go();
  askConfirm(ask).then(ok => { if (ok) go(); });
}
document.addEventListener('dblclick', ev => {
  const el = ev.target.closest('[data-action="itemMenu"]');
  if (!el) return;
  equip(+el.dataset.id); closeMenu(); hideTip(); renderPanels();
});
const TIP_SEL = '[data-action="itemMenu"],[data-action="eqMenu"]';
// Hovering (or tapping) a new part counts as looking at it: its shine stops.
function markSeen(el) {
  const it = state.inv.find(i => i.id === +el.dataset.id);
  if (it) delete it.unseen;
  el.classList.remove('unseen');
}
let tipEl = null;   // the part the tooltip is showing
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest(TIP_SEL);
  if (el?.classList.contains('unseen')) markSeen(el);
  if (el && $('ctx').hidden) { tipEl = el; showTip(el, ev.clientX, ev.clientY); }
  else { tipEl = null; hideTip(); }
});
document.addEventListener('mousemove', ev => {
  const tip = $('tooltip');
  if (tip.hidden) return;
  // Hide as soon as the cursor is off the part, even if no mouseover reached us.
  if (!ev.target.closest(TIP_SEL)) { tipEl = null; return hideTip(); }
  placeFloating(tip, ev.clientX + 16, ev.clientY + 16);
});
// Leaving the window, switching away, or the part being re-rendered from under the cursor.
document.documentElement.addEventListener('mouseleave', () => { tipEl = null; hideTip(); });
addEventListener('blur', () => { tipEl = null; hideTip(); });
setInterval(() => {
  if (!$('tooltip').hidden && (!tipEl || !tipEl.isConnected || !tipEl.matches(':hover'))) { tipEl = null; hideTip(); }
}, 150);
document.addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest && ev.target.closest('.gh-trough')) {
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  if (ev.key === 'Escape') {
    const busy = !$('modal').hidden || !$('ctx').hidden;
    closeMenu(); $('modal').hidden = true;
    if (!busy) outpostBack();   // nothing else open: step out of an Outpost building
  }
  if ((ev.key === 'm' || ev.key === 'M') && !ev.target.closest('input, textarea, select')) {
    toggleMute();
    const t = $('muteToggle'); if (t) t.checked = state.muted;
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'autoAdv') state.autoAdvance = ev.target.checked;
  if (ev.target.dataset.autofuse != null) { setAutoFuse(+ev.target.dataset.autofuse, ev.target.checked); renderPanels(); }
  if (ev.target.dataset.tradePick != null) { state.exped.pick[ev.target.dataset.tradePick] = +ev.target.value; renderPanels(); }
  if (ev.target.id === 'fxToggle') { state.fx = ev.target.checked; calm(); }
  if (ev.target.id === 'feelSel') { state.feelings = ev.target.value; calm(); }
  if (ev.target.id === 'motionSel') {
    state.motion = ev.target.value;
    state.motionNoted = true;
    applyMotion();
    $('motionNote').innerHTML = motionNote();
  }
  if (ev.target.id === 'gfxSel') { state.gfx = ev.target.value; applyGfx(); $('gfxNote').innerHTML = gfxNote(); }
  if (ev.target.id === 'statsToggle') setStatsEnabled(ev.target.checked);
  if (ev.target.id === 'muteToggle') { state.muted = ev.target.checked; applyVolumes(); syncMuteButton(); }
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'musicVol') { state.musicVol = +ev.target.value; applyVolumes(); }
  if (ev.target.id === 'sfxVol') { state.sfxVol = +ev.target.value; applyVolumes(); }
});

// ============================================================
//  Parallax camera
// ============================================================
// The layers slide with a transform (compositor only: no repaint, no layout). Each is one background
// tile wider than the scene, so shifting it by the camera offset modulo the tile width loops seamlessly.
// A tile is 800×300 drawn at the scene's height (art.js svgUrl, `background-size: auto 100%`).
let camX = 0, camV = 0, lastFrame = performance.now(), tileW = 0;
const PARALLAX = [['layFar', 0.2], ['layMid', 0.5], ['layGround', 1]].map(([id, k]) => [$(id), k]);
new ResizeObserver(() => {
  tileW = $('layGround').clientHeight * 800 / 300;
  $('scene').style.setProperty('--tile', Math.ceil(tileW) + 'px');
}).observe($('scene'));
function frame(now) {
  noteFrame(now - lastFrame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  positionCoach();   // reads layout first, before this frame's style writes
  const travelling = !rt.enemy && rt.rebootT <= 0;
  camV += ((travelling ? 260 : 6) - camV) * Math.min(1, dt * 5);
  if (!reducedMotion()) camX += camV * dt;   // reduced motion: the background holds still
  if (tileW) for (const [el, k] of PARALLAX) el.style.transform = `translate3d(${-((camX * k) % tileW)}px,0,0)`;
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
  const best = r.bestKept;
  showModal(`<h2>🛰️ While you were away</h2>
    ${r.quiet ? '<p class="muted">The Outpost kept busy while you were gone.</p>' : `<p class="muted">Scrappy kept ${r.boss ? `farming ${r.boss.icon} <b>${escapeHTML(r.boss.name)}</b>` : 'scavenging'} for ${fmtTime(r.elapsed)}.</p>
    ${r.farmFailed ? '<p class="muted" style="font-size:12px">⚠️ The farmed boss was too tough to beat in time, so Scrappy farmed the stage before it.</p>' : ''}
    <div class="kv"><span>🎯 Machines destroyed</span><b>${fmt(r.kills)}</b></div>
    <div class="kv"><span>🔩 Scrap collected</span><b>+${fmt(r.scrap)}</b></div>
    <div class="kv"><span>⬆️ Levels gained</span><b>+${r.levels}</b></div>
    <div class="kv"><span>📦 Parts found</span><b>${fmt(r.found)} (${fmt(r.kept)} kept)</b></div>`}
    ${r.fused ? `<div class="kv"><span>♻️ Auto-fused</span><b>${fmt(r.fused)}×</b></div>` : ''}
    ${r.hydro && r.hydro.ripe ? `<div class="kv"><span>🌱 Greenhouse</span><b>${r.hydro.ripe} plant${r.hydro.ripe > 1 ? 's' : ''} ready to harvest</b></div>` : ''}
    ${r.seeds ? `<div class="kv"><span>🌱 Seeds found</span><b>${SEEDS[r.seeds.sp].icon} ${SEEDS[r.seeds.sp].name} ×${r.seeds.n}</b></div>` : ''}
    ${r.exped ? r.exped.runs.map(x => `<div class="kv"><span>🚚 Crawler back from ${ZONES[x.z].icon} ${escapeHTML(ZONES[x.z].name)}</span><b>+${x.n} ${MATERIALS[x.z].icon} ${MATERIALS[x.z].name}${x.parts.length ? ` · ${x.parts.length} cache${x.parts.length > 1 ? 's' : ''}` : ''}${x.seeds ? ` · ${x.seeds} seed${x.seeds > 1 ? 's' : ''}` : ''}</b></div>`).join('')
      + r.exped.trades.map(t => `<div class="kv"><span>📡 ${CONTACTS[t.c].icon} ${CONTACTS[t.c].name}</span><b>+${t.n} ${MATERIALS[t.z].icon} ${MATERIALS[t.z].name}</b></div>`).join('') : ''}
    ${r.mats ? `<div class="kv"><span>🧰 Materials dropped</span><b>+${r.mats.n} ${MATERIALS.find(m => m.id === r.mats.mat).icon} ${MATERIALS.find(m => m.id === r.mats.mat).name}</b></div>` : ''}
    ${r.built ? `<div class="kv"><span>🏗️ Construction done</span><b>${r.built.map(d => `${BUILDINGS[d.b].icon} ${BUILDINGS[d.b].name} level ${d.l}`).join(', ')}</b></div>` : ''}
    ${r.sigs && r.sigs.length ? `<div class="kv"><span>✦ Signature parts</span><b>${r.sigs.map(it => `<span style="color:${RARITIES[it.r].color}">${escapeHTML(it.name)}</span>`).join(', ')}</b></div>` : ''}
    ${r.mastery && r.mastery.to > r.mastery.from ? `<div class="kv"><span>🏅 Boss mastery</span><b>${MASTERY_NAMES[r.mastery.from]} → ${MASTERY_NAMES[r.mastery.to]}</b></div>` : ''}
    ${best ? `<p class="muted" style="font-size:12px">Best find: <span style="color:${RARITIES[best.r].color}">${escapeHTML(best.name)}</span> (${RARITIES[best.r].name})</p>` : ''}
    ${r.found > r.kept ? '<p class="muted" style="font-size:12px">The rest was salvaged for scrap.</p>' : ''}`);
}

function start() {
  let firstBoot = false, away = 0;
  if (!load()) {
    giveStarterKit();
    emit('log', '🛸 SD-7 online. Power at 12%. Scavenging protocol engaged.', 'big');
    unlockStory('wake', true);
    firstBoot = true;
  } else {
    emit('log', '🛸 SD-7 rebooted from saved state.');
    const r = offlineProgress();
    if (r) { showOfflineSummary(r); away = r.elapsed; }
  }
  // Balance tracking: one session per page load, and the build it started on.
  if (!state.track.since.build) state.track.since.build = document.querySelector('meta[name="build"]')?.content || '';
  initAnalytics();
  if (firstBoot) gaReached(1);
  startSession(away);
  applyMotion();
  applyGfx();
  if (state.motion === 'system' && !state.motionNoted && systemReducesMotion()) {
    emit('log', '🎞️ Animations are reduced to match your system setting — change it in ⚙️ Settings.');
    state.motionNoted = true;
  }
  resetRuntime();
  syncMuteButton();
  renderVersion();
  renderPanels();
  spawn();
  renderHUD();
  if (firstBoot) {
    logsModal('wake');   // the boot log sets the scene before the first fight
    if (CHANGELOG.length) { state.clSeen = CHANGELOG[0].version; renderVersion(); }   // a new player has nothing to catch up on
  } else if (changelogUnseen() && state.clPrompted !== CHANGELOG[0].version) {
    // First load since a new changelog entry: a banner offers the changelog instead of opening it.
    showChangelogPrompt();
  }

  let last = performance.now(), acc = 0;
  setInterval(() => {
    const now = performance.now();
    acc += Math.min(60, (now - last) / 1000);   // cap catch-up when the tab was throttled
    last = now;
    const step = coachStep();
    if (step && (step.ack || step.pause)) acc = 0;   // the game waits while a tutorial explanation, tip or `pause` step is open
    while (acc >= TICK) { tick(TICK); acc -= TICK; }
    renderHUD();
  }, 100);
  setInterval(renderPanels, 400);
  saveTimer = setInterval(save, 10000);
  window.addEventListener('beforeunload', save);
  requestAnimationFrame(frame);
  startUpdateCheck();
  dockMatchupOnPhones();
}
// A chapter's finale boss, first kill: the next chapter opens, once the kill has had a moment to land.
// The thank-you comes with the Chapter 2 finale (THANKS_CH); a build without Chapter 2 says it's on the way.
const CHAPTER_END = [
  boss => `${boss.name} is scrap, and the dead city is yours.`,
  boss => `${boss.name} is down, and Skyhook Station is open. Someone was waiting for Scrappy up here.`,
];
const THANKS_CH = 1;
on('chapterEnd', (boss, ch) => setTimeout(() => {
  const next = CHAPTERS[ch + 1], done = `${(CHAPTER_END[ch] || (() => ''))(boss)}`;
  showNotice(next ? {
    title: `🏁 ${CHAPTERS[ch].name} complete!`,
    text: `${done}\n\nThe Comms Tower is picking up a signal from the sky. ${next.name}: ${next.title} begins `
      + `in ${ZONES[next.zones[0]].icon} ${ZONES[next.zones[0]].name}. Read the new 📼 log for the details.`
      + (ch === 0 ? '\n\nExploration is unlocked too: the 📡 tour will show you the Outpost\'s new 🚚 Expedition Bay.' : ''),
    ok: 'Onward',
  } : ch < THANKS_CH ? {
    title: `🏁 ${CHAPTERS[ch].name} complete!`,
    text: `${done}\n\nChapter 2 is on the way. Until then, keep farming the bosses for better Precursor gear: `
      + 'every kill raises their mastery and improves their drops.',
    ok: 'Keep playing',
  } : {
    title: `🏁 ${CHAPTERS[ch].name} complete!`,
    text: `${done} Thanks for playing!\n\n`
      + `This was ${CHAPTERS[ch].name} of the game, and there is more to come. Until then, keep farming the bosses `
      + 'for better Precursor gear: every kill raises their mastery and improves their drops.',
    ok: 'Keep playing',
  });
}, 1500));
// Phones: the matchup chips (armour, wall, farm...) would cover the enemy in the short scene,
// so they move to a strip under it. render.js writes to #matchup by id, so it updates wherever it is.
function dockMatchupOnPhones() {
  const mq = matchMedia('(max-width: 480px)');
  const m = $('matchup'), hud = m.parentElement, scene = $('scene');
  const place = () => { if (mq.matches) scene.after(m); else hud.append(m); };
  mq.addEventListener('change', place);
  place();
}
start();
