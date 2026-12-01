// DOM rendering: HUD, panels, tooltips, context menu, modals, battle log.

import {
  DMG, SLOTS, STAT_INFO, ZONES, MAX_LVL, KILLS_PER_STAGE, BOSS_TIME, LOADOUT_TRIGGERS,
  zoneOf, stageOf, xpNeeded, upgradeCost, itemStats,
  EFFECTS, STATUSES, MASTERY, MASTERY_NAMES, masteryTier,
} from './data.js';
import {
  PARTS, TIERS, dropPool, precursorOf, starCopies, MAX_STARS, partIlvl,
  DROP_CHANCE, DRY_MAX, BOSS_DROP, PRE_CHANCE, PRE_PITY,
} from './parts.js';
import { state } from './state.js';
import {
  rt, calcStats, bossPaused, wallStage, loadoutIds, loadoutsUsing, loadoutMissing, loadoutEmpty,
  isCleared, farmTarget, item, ownedItems,
} from './sim.js';
import { droneSVG, droneLook, zoneArt } from './art.js';
import { on } from './events.js';
import { $, fmt, fmtTime } from './util.js';

const fmtStat = (k, v) => fmt(v) + (STAT_INFO[k].suffix || '');

// UI-only bookkeeping (never saved, never read by the simulation).
const ui = { log: [], logDirty: false, newIds: new Set(), sceneZone: null, droneLook: null, reveals: [] };

on('log', (html, cls = '') => {
  ui.log.unshift(`<div class="${cls}">${html}</div>`);
  ui.log.length = Math.min(ui.log.length, 60);
  ui.logDirty = true;
});
on('loot', it => ui.newIds.add(it.id));
// First drops get a reveal card (not the ones found offline — the welcome-back screen lists those).
on('newPart', (id, quiet) => { if (!quiet) ui.reveals.push(id); });
// Every catalog part except the starter kit.
const CATALOG = Object.values(PARTS).filter(p => p.from !== 'starter' && !p.id.startsWith('__'));

// Touch screens have no hover, so the context menu carries the tooltip's stats.
const noHover = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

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
  html += fxLines(it.fx);
  return html;
}
const fxLines = fx => fx.map(f => `<div class="perk">${EFFECTS[f.id].icon} ${EFFECTS[f.id].text(f.v)}</div>`).join('');
const starsHTML = it => `<span class="stars">${'★'.repeat(it.stars)}<span class="dim">${'★'.repeat(MAX_STARS - it.stars)}</span></span>`;
const sourceText = p => p.from === 'boss' ? `${ZONES[p.zone].boss.icon} ${ZONES[p.zone].boss.name}`
  : p.from === 'starter' ? 'Starting kit'
  : `${ZONES[p.zone].enemies.find(e => e.name === p.from).icon} ${p.from} · ${ZONES[p.zone].name}`;
const bossName = lvl => ZONES[zoneOf(lvl)].boss.name;
const stageLabel = lvl => stageOf(lvl) === 10 ? `${ZONES[zoneOf(lvl)].boss.icon} ${bossName(lvl)}` : `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl)}`;
const masteryLabel = z => {
  const k = state.mastery[z] || 0, t = masteryTier(k);
  return `Mastery ${MASTERY_NAMES[t]} · ${fmt(k)} kills${t < MASTERY.length ? ` (next at ${MASTERY[t]})` : ''}`;
};

function tileHTML(it, attrs = '', extra = '', badge = '') {
  const t = TIERS[it.tier];
  return `<div class="tile ${t.id}${extra}" style="--rc:${t.color}" ${attrs}>
    <span class="ticon">${SLOTS[it.slot].icon}</span>
    <span class="tlv">L${it.lvl}</span>
    ${it.up ? `<span class="tup">+${it.up}</span>` : ''}
    ${it.dmg ? `<span class="tdmg" style="--dc:${DMG[it.dmg].color}">${DMG[it.dmg].icon}</span>` : ''}
    <span class="tstar">${'★'.repeat(it.stars)}</span>
    ${badge}
  </div>`;
}

const SLOT_ORDER = ['arm', 'chassis', 'core', 'sensor', 'utility'];
function renderParts() {
  const sorted = ownedItems().sort((a, b) =>
    SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot) || b.tier - a.tier || b.lvl - a.lvl || a.name.localeCompare(b.name));
  const inSet = loadoutIds();
  let html = '';
  for (const it of sorted) {
    const on = state.equipped[it.slot] === it.id;
    const badges = (on ? '<span class="ton" title="Equipped">✔</span>' : '') +
      (inSet.has(it.id) ? '<span class="tset" title="Used in a loadout">🔖</span>' : '');
    html += tileHTML(it, `data-action="itemMenu" data-id="${it.id}"`, (on ? ' on' : '') + (ui.newIds.has(it.id) ? ' new' : ''), badges);
  }
  setHTML($('partsGrid'), html);
  ui.newIds.clear();
  const found = CATALOG.filter(p => state.parts[p.id]).length;
  $('partsCount').textContent = `${found} / ${CATALOG.length} found`;
}

function renderDoll() {
  const slotHTML = slot => {
    const it = item(state.equipped[slot]);
    const tile = it
      ? tileHTML(it, `data-action="eqMenu" data-slot="${slot}"`)
      : `<div class="tile ghost"><span class="ticon">${SLOTS[slot].icon}</span></div>`;
    const cost = it ? upgradeCost(it) : 0;
    const costHTML = it
      ? `<span class="slot-cost ${state.scrap >= cost ? 'can' : ''}" title="Next upgrade">🔧${fmt(cost)}</span>`
      : `<span class="slot-cost">—</span>`;
    return `<div class="doll-slot">${tile}<span class="slot-label">${SLOTS[slot].name}</span>${costHTML}</div>`;
  };
  const html = `<div class="doll-col">${slotHTML('sensor')}${slotHTML('arm')}${slotHTML('utility')}</div>
    <div class="doll-center"><div class="doll-drone">${droneSVG(droneLook(), 'doll')}</div></div>
    <div class="doll-col">${slotHTML('core')}${slotHTML('chassis')}</div>`;
  setHTML($('doll'), html);
}

function renderLoadouts() {
  const html = state.loadouts.map((l, i) => {
    const empty = loadoutEmpty(i), missing = loadoutMissing(i).length;
    const trig = LOADOUT_TRIGGERS[l.trigger];
    const parts = Object.keys(l.parts).map(k => {
      const id = l.parts[k];
      if (id == null) return `${SLOTS[k].name}: (keep current)`;
      const it = item(id);
      return `${SLOTS[k].name}: ${it ? it.name + (it.up ? ' +' + it.up : '') : 'missing!'}`;
    }).join('\n');
    const title = empty ? 'Empty set — open the menu to save your current parts here' : `${l.name}${trig.icon ? ' · auto on ' + trig.name.toLowerCase() : ''}\n${parts}`;
    return `<div class="lset${state.activeLoadout === i ? ' active' : ''}${empty ? ' empty' : ''}">
      <button class="lset-main" data-action="loadout" data-i="${i}" title="${escapeAttr(title)}">
        ${trig.icon ? `<span class="lset-trig">${trig.icon}</span>` : ''}<span class="lset-name">${escapeHTML(l.name)}</span>${missing ? '<span class="lset-warn" title="Some parts are missing">⚠️</span>' : ''}
      </button>
      <button class="lset-more" data-action="loadoutMenu" data-i="${i}" title="Loadout options">⋯</button>
    </div>`;
  }).join('');
  setHTML($('loadouts'), html);
}

export const escapeHTML = str => String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escapeAttr = escapeHTML;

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
    const boss = ZONES[z].boss;
    const title = st === 10 ? `Boss: ${boss.name} — weak to ${DMG[boss.weak].name}${boss.resist ? ', resists ' + DMG[boss.resist].name : ''}${state.mastery[z] ? '\n' + masteryLabel(z) : ''}` : 'Stage ' + st;
    const wall = l === wallStage() ? ' wall' : '';
    const farm = l === state.farm ? ' farm' : '';
    pips += `<button class="pip ${cls}${st === 10 ? ' boss' : ''}${wall}${farm}" data-action="goto" data-lvl="${l}" ${l > state.maxLvl ? 'disabled' : ''} title="${title}">${st === 10 ? '💀' : st}</button>`;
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
  const paused = bossPaused();
  const frontBoss = ZONES[zoneOf(state.maxLvl)].boss;
  $('stageProg').style.width = (cleared ? 100 : state.kills / need * 100) + '%';
  const farming = state.farm && state.farm === state.lvl;
  $('stageProgText').textContent =
    farming && st === 10 ? `🔁 Farming ${z.boss.name} · ${masteryLabel(zoneOf(state.lvl))}`
    : farming ? `🔁 Farming ${z.name} ${st} — staying here`
    : paused && cleared && state.lvl === state.maxLvl - 1 ? `Farming — boss retries paused. ${frontBoss.name} is weak to ${DMG[frontBoss.weak].icon} ${DMG[frontBoss.weak].name}`
    : cleared ? 'Stage cleared — farming'
    : st === 10 ? `Defeat the boss within ${BOSS_TIME}s to unlock the next zone`
    : need === 1 ? 'Destroy the enemy to clear the stage'
    : `Enemies destroyed ${state.kills} / ${need}`;
  $('retryBoss').hidden = !(paused && state.lvl !== state.maxLvl);
  const fb = $('farmBtn'), canFarm = isCleared(state.lvl);
  fb.disabled = !canFarm && !farming;
  fb.classList.toggle('on', !!farming);
  fb.textContent = farming ? '🔁 Farming' : '🔁 Farm';
  fb.title = farming ? 'Stop farming (resume auto-advance)' : canFarm ? `Repeat ${st === 10 ? z.boss.name : 'this stage'} instead of advancing` : 'Clear this stage first to farm it';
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
    setHTML($('enemyStatus'), Object.keys(e.st || {}).map(id => {
      const d = STATUSES[id], st = e.st[id];
      return `<span class="stchip" style="--sc:${d.color};--p:${Math.round(st.t / st.max * 100)}%" title="${d.name}: ${d.text(st)}">${d.icon}${st.stacks > 1 ? `<b>${st.stacks}</b>` : ''}</span>`;
    }).join(''));
    $('bossTimerBar').hidden = !e.boss;
    if (e.boss) {
      const left = Math.max(0, e.timeLeft);
      $('bossTimer').style.width = (left / (e.timeMax || BOSS_TIME) * 100) + '%';
      $('bossTimer').classList.toggle('low', left < 10);
      $('bossTimerBar').classList.toggle('low', left < 10);
      $('bossTimerText').textContent = `⏱ ${Math.ceil(left)}s`;
    }
    let m = `<div class="chip">Weak to <span style="color:${DMG[e.weak].color}">${DMG[e.weak].icon} ${DMG[e.weak].name}</span>${e.resist ? ` · Resists <span style="color:${DMG[e.resist].color}">${DMG[e.resist].icon}</span>` : ''}</div>`;
    if (s.dmgType === e.weak) m += `<div class="chip good">✔ Super effective ×1.5</div>`;
    else if (s.dmgType === e.resist) m += `<div class="chip bad">✖ Resisted ×0.6 — swap your arm</div>`;
    const w = wallStage();
    if (w) {
      const wb = stageOf(w) === 10 ? ZONES[zoneOf(w)].boss : null;
      const ft = farmTarget(w);
      m += `<div class="chip wallchip">🧱 Wall at ${stageOf(w) === 10 ? 'the boss' : 'stage ' + stageOf(w)} — ${wb ? `bring ${DMG[wb.weak].icon} ${DMG[wb.weak].name} or ` : ''}get better parts</div>`;
      if (ft && state.farm !== ft.lvl) {
        const what = ft.part ? `a ${DMG[ft.dmg].icon} ${DMG[ft.dmg].name} arm (${PARTS[ft.part].name})` : 'better parts';
        m += `<button class="chip farmchip" data-action="farmAt" data-lvl="${ft.lvl}">🔁 Farm ${stageLabel(ft.lvl)} for ${what}</button>`;
      }
    }
    setHTML($('matchup'), m);
  }

  // Sidebar objective
  const pct = (state.maxLvl - 1) / (MAX_LVL - 1) * 100;
  $('missionText').textContent = state.maxLvl >= MAX_LVL ? 'Silence the Reactor (final boss)' : `Push to the ${ZONES[ZONES.length - 1].name}`;
  $('missionFill').style.width = pct + '%';
  $('missionSub').textContent = `Furthest: ${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`;

  if (ui.logDirty) { $('log').innerHTML = ui.log.join(''); ui.logDirty = false; }
  if (ui.reveals.length && $('modal').hidden) revealModal(ui.reveals.shift());
}

export function renderPanels() {
  renderParts();
  renderDoll();
  renderLoadouts();
  renderAttrs();
  renderStageNav();
  renderScene();
}

// ============================================================
//  Tooltip & context menu
// ============================================================
function findItem(el) {
  if (el.dataset.id) { const it = item(el.dataset.id); return { it, equipped: !!it && state.equipped[it.slot] === it.id }; }
  if (el.dataset.slot) return { it: item(state.equipped[el.dataset.slot]), equipped: true };
  return {};
}
function tooltipHTML(it, equipped) {
  const p = PARTS[it.id], t = TIERS[it.tier];
  const eq = item(state.equipped[it.slot]);
  const cmp = equipped ? undefined : eq;
  const need = it.stars < MAX_STARS ? starCopies(p, it.stars) : 0;
  const foot = equipped
    ? `Upgrade cost 🔩${fmt(upgradeCost(it))} · click for actions`
    : 'Click for actions · double-click to equip';
  return `<div class="tt-head"><span class="tt-icon">${SLOTS[it.slot].icon}</span>
      <div><div class="tt-name">${it.name}${it.up ? ` +${it.up}` : ''}</div>
      <div class="tt-sub">${t.name} ${SLOTS[it.slot].name} · Level ${it.lvl}${equipped ? ' · <b>Equipped</b>' : ''}</div>
      <div class="tt-sub">${starsHTML(it)} ${need ? `<span class="muted">${it.copies}/${need} copies to ★${it.stars + 1}</span>` : '<span class="muted">max stars</span>'}</div></div></div>
    ${p.flavor ? `<div class="tt-flavor">“${p.flavor}”</div>` : ''}
    <div class="tt-stats">${statLines(it, cmp)}</div>
    ${!equipped && !cmp ? '<div class="tt-note up">Empty slot — free upgrade!</div>' : ''}
    <div class="tt-note muted">From ${sourceText(p)}</div>
    ${loadoutsUsing(it.id).length ? `<div class="tt-note muted">🔖 In ${loadoutsUsing(it.id).map(l => escapeHTML(l.name)).join(', ')}</div>` : ''}
    <div class="tt-foot">${foot}</div>`;
}

export function showTip(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return hideTip();
  const tip = $('tooltip');
  tip.style.setProperty('--rc', TIERS[it.tier].color);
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
  let html = `<div class="ctx-title" style="color:${TIERS[it.tier].color}">${SLOTS[it.slot].icon} ${it.name}${it.up ? ' +' + it.up : ''} ${starsHTML(it)}</div>`;
  if (noHover) html += `<div class="ctx-stats tt-stats">${statLines(it, equipped ? undefined : item(state.equipped[it.slot]))}</div>`;
  if (equipped) {
    const c = upgradeCost(it);
    html += `<button class="primary" data-action="upgrade" data-slot="${it.slot}" ${state.scrap < c ? 'disabled' : ''}>🔧 Upgrade (🔩${fmt(c)})</button>`;
    html += `<button data-action="unequip" data-slot="${it.slot}">⬇ Unequip</button>`;
  } else {
    html += `<button class="primary" data-action="equip" data-id="${it.id}">⬆ Equip</button>`;
  }
  showMenu(html, x, y);
}
function showMenu(html, x, y) {
  const m = $('ctx');
  m.innerHTML = html;
  m.hidden = false;
  placeFloating(m, x, y);
  hideTip();
}
export function openLoadoutMenu(i, x, y) {
  const l = state.loadouts[i];
  const empty = loadoutEmpty(i);
  let html = `<div class="ctx-title">🔖 ${escapeHTML(l.name)}</div>`;
  if (!empty) html += `<button class="primary" data-action="loadout" data-i="${i}">🔁 Equip this set</button>`;
  html += `<button data-action="loadoutSave" data-i="${i}">💾 Save current parts here</button>`;
  html += `<div class="ctx-label">Auto-switch on</div>`;
  for (const [k, t] of Object.entries(LOADOUT_TRIGGERS)) {
    html += `<button data-action="loadoutTrigger" data-i="${i}" data-t="${k}" ${empty && k !== 'never' ? 'disabled' : ''}>${l.trigger === k ? '● ' : '○ '}${t.icon} ${t.name}</button>`;
  }
  html += `<button data-action="loadoutRename" data-i="${i}">✏️ Rename</button>`;
  if (!empty) html += `<button data-action="loadoutClear" data-i="${i}">🗑 Clear set</button>`;
  showMenu(html, x, y);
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
    ['Bosses escaped', fmt(state.bossEscapes)],
    ['Times rebooted', fmt(state.deaths)],
    ['Parts found', `${CATALOG.filter(p => state.parts[p.id]).length} / ${CATALOG.length}`],
    ['Part drops', fmt(state.partDrops)],
    ['Time played', fmtTime(state.playTime)],
  ];
  const mastery = ZONES.map((z, i) => state.mastery[i]
    ? `<div class="kv"><span class="muted">${z.boss.icon} ${z.boss.name}</span><b>${MASTERY_NAMES[masteryTier(state.mastery[i])]} · ${fmt(state.mastery[i])} kills</b></div>` : '').join('');
  showModal(`<h2>📊 Statistics</h2>${rows.map(([k, v]) => `<div class="kv"><span class="muted">${k}</span><b>${v}</b></div>`).join('')}
    ${mastery ? `<h3>🏅 Boss mastery</h3>${mastery}` : ''}`);
}
// What one stage can drop: each enemy's (or the boss's) parts, the chances, and bad-luck counters.
// Parts you haven't found show as ??? with their tier.
const pct = p => (p >= 0.1 ? (p * 100).toFixed(0) : p >= 0.01 ? (p * 100).toFixed(1) : (p * 100).toFixed(2)) + '%';
function partRow(p, chance) {
  const own = state.parts[p.id], t = TIERS[p.tier];
  const name = own ? `${SLOTS[p.slot].icon} ${p.name}${p.dmg ? ` <span style="color:${DMG[p.dmg].color}">${DMG[p.dmg].icon}</span>` : ''} ${starsHTML(item(p.id))}`
    : `${SLOTS[p.slot].icon} <span class="muted">???</span>${p.dmg ? ` <span style="color:${DMG[p.dmg].color}">${DMG[p.dmg].icon}</span>` : ''}`;
  return `<div class="lrow"><span>${name}</span><span class="ltier" style="color:${t.color}">${t.name}</span><b>${chance == null ? '' : pct(chance)}</b></div>`;
}
export function lootModal(lvl = state.lvl) {
  lvl = Math.max(1, Math.min(MAX_LVL, lvl));
  const zi = zoneOf(lvl), z = ZONES[zi], boss = stageOf(lvl) === 10;
  const find = calcStats().find;
  const locked = lvl > state.maxLvl;
  let body;
  if (boss) {
    const tier = masteryTier(state.mastery[zi] || 0), pre = precursorOf(zi);
    body = `<div class="kv"><span>Part drop per kill</span><b>${pct(Math.min(1, BOSS_DROP * (1 + find / 100)))}${find ? ` <span class="muted">(${pct(BOSS_DROP)} + ${fmt(find)}% find)</span>` : ''}</b></div>
      ${dropPool(zi, 'boss').map(x => partRow(x.part, x.chance)).join('')}
      <h3>✦ Precursor</h3>
      ${partRow(pre, PRE_CHANCE[tier])}
      <div class="kv"><span>Guaranteed in</span><b>${PRE_PITY - (state.pity[zi] || 0)} kills</b></div>
      <div class="kv"><span>🏅 ${masteryLabel(zi)}</span><b></b></div>
      <p class="muted" style="font-size:12px">Each mastery tier (${MASTERY.join(' / ')} kills) raises the Precursor chance: ${PRE_CHANCE.map(pct).join(' → ')}.</p>`;
  } else {
    body = `<div class="kv"><span>Part drop per kill</span><b>${pct(Math.min(1, DROP_CHANCE * (1 + find / 100)))}${find ? ` <span class="muted">(${pct(DROP_CHANCE)} + ${fmt(find)}% find)</span>` : ''}</b></div>
      <div class="kv"><span>Guaranteed in</span><b>${DRY_MAX - state.dry} kills</b></div>
      ${z.enemies.map(e => `<h3>${e.icon} ${e.name}</h3>${dropPool(zi, e.name).map(x => partRow(x.part, x.chance)).join('')}`).join('')}`;
  }
  const farmBtn = isCleared(lvl) && state.farm !== lvl ? `<button class="wide" data-action="farmAt" data-lvl="${lvl}">🔁 Farm ${boss ? z.boss.name : 'this stage'}</button>` : '';
  showModal(`<h2>🎁 Loot table</h2>
    <div class="lnav">
      <button class="mini" data-action="lootStage" data-lvl="${lvl - 1}" ${lvl <= 1 ? 'disabled' : ''}>◀</button>
      <b>${z.icon} ${z.name} ${stageOf(lvl)}/10${boss ? ' 👑' : ''}</b>
      <button class="mini" data-action="lootStage" data-lvl="${lvl + 1}" ${lvl >= MAX_LVL ? 'disabled' : ''}>▶</button>
    </div>
    <p class="muted" style="font-size:12px;text-align:center">${boss ? `${z.boss.icon} ${z.boss.name}` : z.enemies.map(e => e.icon).join(' ')} · part level ${boss ? partIlvl({ from: 'boss', zone: zi }) : partIlvl({ from: '', zone: zi })}${locked ? ' · 🔒 not reached yet' : ''}</p>
    ${body}
    <p class="muted" style="font-size:12px">Part odds are given that a part drops. A copy of a part you own adds toward its next ★.</p>
    ${farmBtn}`);
}

// The first time a part drops: a full card before you equip it.
export function revealModal(id) {
  const it = item(id);
  if (!it) return;
  const p = PARTS[id], t = TIERS[it.tier];
  const eq = item(state.equipped[it.slot]);
  showModal(`<div class="reveal ${t.id}" style="--rc:${t.color}">
    <div class="rv-kicker">New part · ${t.name}</div>
    <div class="rv-icon">${SLOTS[it.slot].icon}</div>
    <div class="rv-name">${it.name}</div>
    <div class="rv-sub">${SLOTS[it.slot].name}${it.dmg ? ` · <span style="color:${DMG[it.dmg].color}">${DMG[it.dmg].icon} ${DMG[it.dmg].name}</span>` : ''} · Level ${it.lvl}</div>
    <div class="rv-flavor">“${p.flavor}”</div>
    <div class="tt-stats">${statLines(it, eq || undefined)}</div>
    <div class="rv-src muted">From ${sourceText(p)}</div>
    <div class="row2">
      <button class="primary" data-action="revealEquip" data-id="${id}">⬆ Equip${eq ? ` <span class="muted">(replaces ${escapeHTML(eq.name)})</span>` : ''}</button>
      <button data-action="closeModal">Keep current</button>
    </div>
  </div>`);
}

export function settingsModal() {
  showModal(`<h2>⚙️ Settings</h2>
    <div class="kv"><span>Combat effects</span><label class="switch"><input type="checkbox" id="fxToggle" ${state.fx ? 'checked' : ''}><span class="knob"></span></label></div>
    <div class="kv"><span>🎵 Music volume</span><input type="range" class="vol" id="musicVol" min="0" max="1" step="0.05" value="${state.musicVol}"></div>
    <div class="kv"><span>🔊 Sound effects</span><input type="range" class="vol" id="sfxVol" min="0" max="1" step="0.05" value="${state.sfxVol}"></div>
    <div class="kv"><span>Mute all audio <span class="muted">(M)</span></span><label class="switch"><input type="checkbox" id="muteToggle" ${state.muted ? 'checked' : ''}><span class="knob"></span></label></div>
    <p class="muted" style="font-size:12px">The game saves automatically every 10 seconds.</p>
    <h3>Backup / move your save</h3>
    <button class="wide" data-action="exportSave">📤 Export save</button>
    <textarea id="saveText" class="savebox" rows="3" spellcheck="false" placeholder="Paste a save string (SD1:…) here to import"></textarea>
    <div class="row2">
      <button data-action="copySave">📋 Copy</button>
      <button data-action="importSave">📥 Import</button>
    </div>
    <p class="muted" id="saveMsg" style="font-size:12px;min-height:1em"></p>
    <button class="wide" data-action="resetSave" style="border-color:#ff6b5e;color:#ffb3ab">🗑 Wipe save and restart</button>`);
}
