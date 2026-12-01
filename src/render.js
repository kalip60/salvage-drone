// DOM rendering: HUD, panels, tooltips, context menu, modals, battle log.

import {
  DMG, RARITIES, SLOTS, STAT_INFO, ZONES, MAX_LVL, KILLS_PER_STAGE, INV_MAX,
  zoneOf, stageOf, xpNeeded, salvageValue, upgradeCost, itemStats, itemScore,
} from './data.js';
import { state } from './state.js';
import { rt, calcStats } from './sim.js';
import { droneSVG, droneLook, zoneArt } from './art.js';
import { on } from './events.js';
import { $, fmt, fmtTime } from './util.js';

const fmtStat = (k, v) => fmt(v) + (STAT_INFO[k].suffix || '');

// UI-only bookkeeping (never saved, never read by the simulation).
const ui = { log: [], logDirty: false, newIds: new Set(), sceneZone: null, droneLook: null };

on('log', (html, cls = '') => {
  ui.log.unshift(`<div class="${cls}">${html}</div>`);
  ui.log.length = Math.min(ui.log.length, 60);
  ui.logDirty = true;
});
on('loot', it => ui.newIds.add(it.id));

function setHTML(el, html) { if (el._html !== html) { el.innerHTML = html; el._html = html; } }

function statLines(it, compareTo) {
  const st = itemStats(it), cmp = compareTo ? itemStats(compareTo) : null;
  let html = '';
  if (it.dmg) {
    const changed = compareTo && compareTo.dmg !== it.dmg;
    html += `<div><span>Damage type</span><span style="color:${DMG[it.dmg].color}">${DMG[it.dmg].icon} ${DMG[it.dmg].name}${changed ? ` <span class="muted">(was ${DMG[compareTo.dmg].icon})</span>` : ''}</span></div>`;
  }
  for (const k in st) {
    let delta = '';
    if (cmp) {
      const d = st[k] - (cmp[k] || 0);
      if (Math.abs(d) > 0.05) delta = ` <span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${fmt(Math.abs(d))}</span>`;
    }
    html += `<div><span class="muted">${STAT_INFO[k].icon} ${STAT_INFO[k].name}</span><span>${fmtStat(k, st[k])}${delta}</span></div>`;
  }
  return html;
}

function tileHTML(it, attrs = '', extra = '', badge = '') {
  const rar = RARITIES[it.r];
  return `<div class="tile ${rar.id}${extra}" style="--rc:${rar.color}" ${attrs}>
    <span class="ticon">${SLOTS[it.slot].icon}</span>
    <span class="tlv">L${it.lvl}</span>
    ${it.up ? `<span class="tup">+${it.up}</span>` : ''}
    ${it.dmg ? `<span class="tdmg" style="--dc:${DMG[it.dmg].color}">${DMG[it.dmg].icon}</span>` : ''}
    ${badge}
  </div>`;
}

function renderCargo() {
  const sorted = [...state.inv].sort((a, b) => b.r - a.r || b.lvl - a.lvl || a.id - b.id);
  let html = '';
  for (const it of sorted) {
    const eq = state.equipped[it.slot];
    const better = !eq || itemScore(it) > itemScore(eq);
    html += tileHTML(it, `data-action="itemMenu" data-id="${it.id}"`, ui.newIds.has(it.id) ? ' new' : '',
      better ? '<span class="tbetter" title="Better than equipped">▲</span>' : '');
  }
  for (let i = state.inv.length; i < INV_MAX; i++) html += '<div class="tile empty"></div>';
  setHTML($('cargoGrid'), html);
  ui.newIds.clear();
  $('cargoCount').textContent = `${state.inv.length} / ${INV_MAX}`;
}

function renderDoll() {
  const slotHTML = slot => {
    const it = state.equipped[slot];
    const tile = it
      ? tileHTML(it, `data-action="eqMenu" data-slot="${slot}"`)
      : `<div class="tile ghost"><span class="ticon">${SLOTS[slot].icon}</span></div>`;
    return `<div class="doll-slot">${tile}<span class="slot-label">${SLOTS[slot].name}</span></div>`;
  };
  const html = `<div class="doll-col">${slotHTML('sensor')}${slotHTML('arm')}${slotHTML('utility')}</div>
    <div class="doll-center"><div class="doll-drone">${droneSVG(droneLook(), 'doll')}</div></div>
    <div class="doll-col">${slotHTML('core')}${slotHTML('chassis')}</div>`;
  setHTML($('doll'), html);
}

function renderAttrs() {
  const s = calcStats();
  let html = '';
  for (const k of Object.keys(STAT_INFO)) {
    html += `<div class="attr"><span class="ai">${STAT_INFO[k].icon}</span><span class="an">${STAT_INFO[k].name}</span><span class="av">${fmtStat(k, s[k])}</span></div>`;
  }
  html += `<div class="attr"><span class="ai">💨</span><span class="an">Attack every</span><span class="av">${s.interval.toFixed(2)}s</span></div>`;
  html += `<div class="attr wide"><span class="ai">${DMG[s.dmgType].icon}</span><span class="an">Damage type</span><span class="av" style="color:${DMG[s.dmgType].color}">${DMG[s.dmgType].name}</span></div>`;
  setHTML($('attrs'), html);
}

function renderScene() {
  const z = zoneOf(state.lvl);
  if (ui.sceneZone !== z) {
    ui.sceneZone = z;
    const art = zoneArt(z);
    $('laySky').style.background = art.sky;
    $('layFar').style.backgroundImage = art.far;
    $('layMid').style.backgroundImage = art.mid;
    $('layGround').style.backgroundImage = art.ground;
    $('scene').style.setProperty('--fog', art.fog);
  }
  const look = JSON.stringify(droneLook());
  if (ui.droneLook !== look) {
    ui.droneLook = look;
    $('playerSprite').innerHTML = droneSVG(droneLook(), 'scene');
    $('logoDrone').innerHTML = droneSVG(droneLook(), 'logo');
  }
}

function renderStageNav() {
  const z = zoneOf(state.lvl);
  let pips = '';
  for (let st = 1; st <= 10; st++) {
    const l = z * 10 + st;
    const cls = l === state.lvl ? 'cur' : l < state.maxLvl ? 'done' : l === state.maxLvl ? 'open' : 'locked';
    pips += `<button class="pip ${cls}${st === 10 ? ' boss' : ''}" data-action="goto" data-lvl="${l}" ${l > state.maxLvl ? 'disabled' : ''} title="${st === 10 ? 'Boss' : 'Stage ' + st}">${st === 10 ? '💀' : st}</button>`;
  }
  setHTML($('pips'), pips);
  const zb = ZONES.map((zz, i) => {
    const unlocked = state.maxLvl > i * 10;
    return `<button class="zbtn${i === z ? ' active' : ''}" data-action="zone" data-z="${i}" ${unlocked ? '' : 'disabled'} title="${unlocked ? zz.name : 'Locked'}">${unlocked ? zz.icon : '🔒'}</button>`;
  }).join('');
  setHTML($('zoneButtons'), zb);
}

export function renderHUD() {
  const s = calcStats();
  const z = ZONES[zoneOf(state.lvl)], st = stageOf(state.lvl);
  $('scrap').textContent = fmt(state.scrap);
  $('zoneIcon').textContent = z.icon;
  $('zoneName').textContent = z.name;
  const tag = $('stageTag');
  tag.textContent = st === 10 ? 'BOSS' : `Stage ${st}/10`;
  tag.classList.toggle('boss', st === 10);

  const need = st === 10 ? 1 : KILLS_PER_STAGE;
  const cleared = state.lvl < state.maxLvl;
  $('stageProg').style.width = (cleared ? 100 : state.kills / need * 100) + '%';
  $('stageProgText').textContent = cleared ? 'Stage cleared — farming' : st === 10 ? 'Defeat the boss to unlock the next zone' : `Enemies destroyed ${state.kills} / ${need}`;
  $('autoAdv').checked = state.autoAdvance;
  document.querySelector('[data-action=prev]').disabled = state.lvl <= 1;
  document.querySelector('[data-action=next]').disabled = state.lvl >= state.maxLvl;

  $('playerHp').style.width = Math.max(0, rt.hp / s.hp * 100) + '%';
  $('playerHpText').textContent = `${fmt(Math.max(0, rt.hp))} / ${fmt(s.hp)}`;
  $('plvl').textContent = state.level;
  $('plvl2').textContent = state.level;
  $('xpFill').style.width = (state.xp / xpNeeded(state.level) * 100) + '%';
  $('xpText').textContent = `${fmt(state.xp)} / ${fmt(xpNeeded(state.level))} XP`;
  $('reboot').hidden = rt.rebootT <= 0;
  $('playerUnit').classList.toggle('moving', !rt.enemy && rt.rebootT <= 0);

  const e = rt.enemy || rt.lastEnemy;
  if (e) {
    $('enemyHp').style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
    $('enemyHpText').textContent = `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`;
    let m = `<div class="chip">Weak to <span style="color:${DMG[e.weak].color}">${DMG[e.weak].icon} ${DMG[e.weak].name}</span>${e.resist ? ` · Resists <span style="color:${DMG[e.resist].color}">${DMG[e.resist].icon}</span>` : ''}</div>`;
    if (s.dmgType === e.weak) m += `<div class="chip good">✔ Super effective ×1.5</div>`;
    else if (s.dmgType === e.resist) m += `<div class="chip bad">✖ Resisted ×0.6 — swap your arm</div>`;
    setHTML($('matchup'), m);
  }

  // Sidebar objective
  const pct = (state.maxLvl - 1) / (MAX_LVL - 1) * 100;
  $('missionText').textContent = state.maxLvl >= MAX_LVL ? 'Silence the Reactor (final boss)' : `Push to the ${ZONES[ZONES.length - 1].name}`;
  $('missionFill').style.width = pct + '%';
  $('missionSub').textContent = `Furthest: ${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`;

  if (ui.logDirty) { $('log').innerHTML = ui.log.join(''); ui.logDirty = false; }
}

export function renderPanels() {
  renderCargo();
  renderDoll();
  renderAttrs();
  renderStageNav();
  renderScene();
  const sel = $('autoSalvage');
  if (document.activeElement !== sel) {
    const opts = ['Off', ...RARITIES.slice(1, 5).map(r => `< ${r.name}`)];
    setHTML(sel, opts.map((o, i) => `<option value="${i}" ${state.autoSalvage === i ? 'selected' : ''}>${o}</option>`).join(''));
  }
}

// ============================================================
//  Tooltip & context menu
// ============================================================
function findItem(el) {
  if (el.dataset.id) return { it: state.inv.find(i => i.id === +el.dataset.id), equipped: false };
  if (el.dataset.slot) return { it: state.equipped[el.dataset.slot], equipped: true };
  return {};
}
function tooltipHTML(it, equipped) {
  const rar = RARITIES[it.r];
  const cmp = equipped ? undefined : state.equipped[it.slot];
  const foot = equipped
    ? `Upgrade cost 🔩${fmt(upgradeCost(it))} · click for actions`
    : `Salvage 🔩${fmt(salvageValue(it))} · click for actions · double-click to equip`;
  return `<div class="tt-head"><span class="tt-icon">${SLOTS[it.slot].icon}</span>
      <div><div class="tt-name">${it.name}${it.up ? ` +${it.up}` : ''}</div>
      <div class="tt-sub">${rar.name} ${SLOTS[it.slot].name} · Level ${it.lvl}${equipped ? ' · <b>Equipped</b>' : ''}</div></div></div>
    <div class="tt-stats">${statLines(it, cmp)}</div>
    ${!equipped && !cmp ? '<div class="tt-note up">Empty slot — free upgrade!</div>' : ''}
    ${!equipped && cmp ? `<div class="tt-note muted">Compared with your ${cmp.name}${cmp.up ? ' +' + cmp.up : ''}</div>` : ''}
    <div class="tt-foot">${foot}</div>`;
}
export function showTip(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return hideTip();
  const tip = $('tooltip');
  tip.style.setProperty('--rc', RARITIES[it.r].color);
  tip.innerHTML = tooltipHTML(it, equipped);
  tip.hidden = false;
  placeFloating(tip, x + 16, y + 16);
}
export function hideTip() { $('tooltip').hidden = true; }
export function placeFloating(el, x, y) {
  const w = el.offsetWidth, h = el.offsetHeight;
  if (x + w > innerWidth - 8) x = Math.max(8, x - w - 32);
  if (y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
export function openMenu(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return closeMenu();
  const rar = RARITIES[it.r];
  let html = `<div class="ctx-title" style="color:${rar.color}">${SLOTS[it.slot].icon} ${it.name}${it.up ? ' +' + it.up : ''}</div>`;
  if (equipped) {
    const c = upgradeCost(it);
    html += `<button class="primary" data-action="upgrade" data-slot="${it.slot}" ${state.scrap < c ? 'disabled' : ''}>🔧 Upgrade (🔩${fmt(c)})</button>`;
    html += `<button data-action="unequip" data-slot="${it.slot}" ${state.inv.length >= INV_MAX ? 'disabled' : ''}>⬇ Unequip</button>`;
  } else {
    html += `<button class="primary" data-action="equip" data-id="${it.id}">⬆ Equip</button>`;
    html += `<button data-action="salvage" data-id="${it.id}">♻ Salvage (+🔩${fmt(salvageValue(it))})</button>`;
  }
  const m = $('ctx');
  m.innerHTML = html;
  m.hidden = false;
  placeFloating(m, x, y);
  hideTip();
}
export function closeMenu() { $('ctx').hidden = true; }

// ============================================================
//  Modals
// ============================================================
export function showModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; }
export function statsModal() {
  const rows = [
    ['Drone level', state.level],
    ['Furthest stage', `${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`],
    ['Machines destroyed', fmt(state.totalKills)],
    ['Bosses destroyed', fmt(state.bossKills)],
    ['Times rebooted', fmt(state.deaths)],
    ['Parts salvaged', fmt(state.salvaged)],
    ['Time played', fmtTime(state.playTime)],
  ];
  showModal(`<h2>📊 Statistics</h2>${rows.map(([k, v]) => `<div class="kv"><span class="muted">${k}</span><b>${v}</b></div>`).join('')}`);
}
export function settingsModal() {
  showModal(`<h2>⚙️ Settings</h2>
    <div class="kv"><span>Combat effects</span><label class="switch"><input type="checkbox" id="fxToggle" ${state.fx ? 'checked' : ''}><span class="knob"></span></label></div>
    <p class="muted" style="font-size:12px">The game saves automatically every 10 seconds.</p>
    <button class="wide" data-action="resetSave" style="border-color:#ff6b5e;color:#ffb3ab">🗑 Wipe save and restart</button>`);
}
