// DOM rendering: HUD, panels, tooltips, context menu, modals, battle log.

import {
  BAL, DMG, RARITIES, SLOTS, STAT_INFO, ZONES, MAX_LVL, KILLS_PER_STAGE, cargoMax, BOSS_TIME, LOADOUT_TRIGGERS,
  zoneOf, stageOf, xpNeeded, salvageValue, upgradeCost, itemStats, itemScore, lootTable, dropChanceWith,
  SIGNATURES, PERKS, MASTERY, MASTERY_NAMES, masteryTier, partLevel, bossIlvl, SIG_MIN_RARITY, SIG_STAT_MULT, BOSS_GATE, TUTORIAL, TUTORIAL_JUNK,
  ELITE_STAGE, ELITE_MIN_RARITY, ELITE_ILVL, isElite, eliteOf, STAGE_WEAK, stagesWeakTo, objReward, STORY, storyOf,
  outpostOpen, retuneCost, reforgeCap, reforgeCost, toolDiscount, needsDonor, FORGE_DONOR_LVL, FORGE_DONOR_R, retuneOffers, RETUNE_GROWTH, FUSE_COUNT, FUSE_MAX_R, fusable, fuseGroups, fuseTop, typicalStats, lineCount, lineValue, rescaleStats,
  BUILDINGS, BUILD_MAX, buildCost, buildCap, CARGO_MAX, DEPOT_SLOTS,
  SEEDS, hydroOpen, plantStage, plantProgress, GRAFT_SAP, graftable, graftText, graftPower,
  BASE_SEEDS, isHybrid, canCross, hybridOf, troughNB, crossOdds, HYBRID_GRAFT, BOOK_SCRAP, bookScrap,
  growSpeed, PACKS, packCost, isVault, vaultOpen, VERSION, CHANGELOG, autoSalvageOn, EVENTS, CHAPTERS, chapterOf, VAULT_ZONE,
  STAT_KEYS, ACHIEVEMENTS, ACH_CATS, ACH_PCT, achBonus,
  expedOpen, EXPED_ZONE, MATERIALS, RUN_LENGTHS, routePlating, routeFactor, MODULES, MODULE_MAX, moduleCost, TOOLS, toolSockets, CONTACTS, FAV_BONUS, BOOST_BONUS,
  fwOpen, ringOpen, FW_RINGS, FIRMWARE, PATCHES, patchMax, patchCost, patchEffect, keyOptText, fwBonus, loadoutSlots, MAT, TIPS, fwHazard,
  hazardOf, hazardPatched, SPORE_MAX, SPORE_REGEN, VACUUM_SPD, THIN_AIR,
} from './data.js';
import { achBonusText } from './achievements.js';
import { state } from './state.js';
import {
  rt, calcStats, advancePaused, wallStage, loadoutIds, loadoutsUsing, loadoutMissing, loadoutEmpty,
  isCleared, farmTarget, coachStep, isTip, objective, unlocked, readStory, unreadStories,
  ownedPart, chooseRetune, fuseLevel, fuseAllCount,bulkSalvageList, ripePlants, canFeed, forgeDonor, reforgeBlock, forgeTarget,
  routeOpen, routeTime, runPreview, canUpgradeModule, tradePrice, tradeGives, patchLevel, patchBlock,
} from './sim.js';
import { droneSVG, droneLook, zoneArt, partSVG, itemSVG, dmgSVG, achSVG } from './art.js';
import { outpostMapSVG, buildingSVG, crawlerSVG } from './outpost.js';
import { greenhouseSVG, ghViewBox, plotsSVG, shelfSVG, scrappyAt, harvestFxSVG, bookPlantSVG, jarOf, GH_DEFS } from './greenhouse.js';
import { on } from './events.js';
import { MOTION_MODES, systemReducesMotion, reducedMotion, GFX_MODES, autoLiteOn } from './motion.js';
import { FEELING_MODES } from './data.js';
import { $, fmt, fmtTime } from './util.js';

const fmtStat = (k, v) => fmt(v) + (STAT_INFO[k].suffix || '');

// UI-only bookkeeping (never saved, never read by the simulation).
const ui = { log: [], logDirty: false, newIds: new Set(), shineAt: new Map(), sceneZone: null, droneLook: null };

on('log', (html, cls = '') => {
  ui.log.unshift(`<div class="${cls}">${html}</div>`);
  ui.log.length = Math.min(ui.log.length, 60);
  ui.logDirty = true;
});
// Achievement unlocked: a toast at the top of the page, one at a time.
const achQueue = [];
let achShowing = false;
let achNew = 0;   // earned since the Achievements page was last opened (sidebar badge, not saved)
on('achievement', a => {
  achQueue.push(a); if (!achShowing) nextAchToast();
  achNew++; renderAchBadge();
  if (ui.view === 'ach') refreshAchievements();
});
function renderAchBadge() { const b = $('achBadge'); b.hidden = !achNew; b.textContent = achNew; }
function nextAchToast() {
  const el = $('achToast'), a = achQueue.shift();
  if (!a) { achShowing = false; el.hidden = true; return; }
  achShowing = true;
  el.innerHTML = `<span class="at-icon">${achSVG(a)}</span><span class="at-txt"><span class="at-k">🏆 Achievement</span><b>${a.name}</b><span class="at-b">${achBonusText(a)}</span></span>`;
  el.hidden = false;
  el.classList.remove('show');
  void el.offsetWidth;   // restart the animation for back-to-back toasts
  el.classList.add('show');
  setTimeout(nextAchToast, 3800);
}
// New parts are flagged unseen (saved with the part) and shine in Cargo until looked at.
// For SHINE_MS after it arrives a part is "fresh": its animations (the shine sweep, a boss part's gold
// rays) play, then settle into still pictures. Nothing on a part loops forever: ~150 boss parts each
// spinning their rays made the whole game lag.
const SHINE_MS = 3000;
const markNew = it => { ui.newIds.add(it.id); ui.shineAt.set(it.id, performance.now()); it.unseen = 1; };
on('loot', markNew);
on('newItem', markNew);

// Touch screens have no hover, so the context menu carries the tooltip's stats.
const noHover = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

// `key` (default: the html itself) decides whether the element needs rebuilding: pass one that leaves out
// parts that change on every render but don't need a redraw on their own (see renderCargo).
function setHTML(el, html, key = html) { if (el._html !== key) { el.innerHTML = html; el._html = key; } }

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
  if (it.sig) html += `<div class="perk">${perkText(it.sig)}</div>`;
  if (it.graft) html += `<div class="perk graft" style="--gc:${SEEDS[it.graft].color}">${SEEDS[it.graft].icon} ${graftText(it, state)}</div>`;
  return html;
}
const perkText = key => { const g = SIGNATURES[key]; return `✦ ${PERKS[g.perk].text(g.value)}`; };
const bossName = lvl => ZONES[zoneOf(lvl)].boss.name;
const stageLabel = lvl => stageOf(lvl) === 10 ? `${ZONES[zoneOf(lvl)].boss.icon} ${bossName(lvl)}`
  : isElite(lvl) ? `★ ${eliteOf(zoneOf(lvl)).name}` : `${ZONES[zoneOf(lvl)].name} ${stageOf(lvl)}`;
const eliteBeaten = z => (state.elites[z] || 0) > 0;
const eliteDropText = `a guaranteed ${RARITIES[ELITE_MIN_RARITY].name}+ part (+${ELITE_ILVL} item levels)`;
const masteryLabel = z => {
  const k = state.mastery[z] || 0, t = masteryTier(k);
  return `Mastery ${MASTERY_NAMES[t]} · ${fmt(k)} kills${t < MASTERY.length ? ` (next at ${MASTERY[t]})` : ''}`;
};

function tileHTML(it, attrs = '', extra = '', badge = '', style = '') {
  const rar = RARITIES[it.r];
  return `<div class="tile ${rar.id}${it.sig ? ' sig' : ''}${extra}" style="--rc:${rar.color}${style}" ${attrs}>
    <span class="ticon">${itemSVG(it)}</span>
    <span class="tlv">L${it.lvl}</span>
    ${it.up ? `<span class="tup">+${it.up}</span>` : ''}
    ${it.dmg ? `<span class="tdmg" style="--dc:${DMG[it.dmg].color}">${dmgSVG(it.dmg)}</span>` : ''}
    ${it.sig ? '<span class="tsig" title="Boss signature part">✦</span>' : ''}
    ${it.graft ? `<span class="tgraft" style="--gc:${SEEDS[it.graft].color}" title="Grafted: ${SEEDS[it.graft].name}"></span>` : ''}
    ${badge}
  </div>`;
}

function renderCargo() {
  const sorted = [...state.inv].sort((a, b) => b.r - a.r || b.lvl - a.lvl || a.id - b.id);
  const inSet = loadoutIds();
  const now = performance.now();
  for (const [id, t] of ui.shineAt) if (now - t >= SHINE_MS) ui.shineAt.delete(id);
  // `key` is the grid without its one-shot animation hooks (new / fresh / --shd). --shd changes on every
  // render while a part is fresh, so comparing the full html rebuilt all of Cargo ~2.5×/s for 3s after
  // every drop: with a big hold that alone made the game lag. The hooks only matter when the grid
  // is rebuilt for a real change, and the animations they start end on the tile's still look.
  let html = '', key = '';
  for (const it of sorted) {
    const eq = state.equipped[it.slot];
    const better = !eq || itemScore(it) > itemScore(eq);
    const badges = (better ? '<span class="tbetter" title="Better than equipped">▲</span>' : '') +
      (inSet.has(it.id) ? '<span class="tset" title="Used in a loadout">🔖</span>' : '');
    // A redraw mid-animation picks it up where it was (negative delay) instead of restarting or dropping it.
    const fresh = ui.shineAt.has(it.id), isNew = ui.newIds.has(it.id);
    const attrs = `data-action="itemMenu" data-id="${it.id}"`, unseen = it.unseen ? ' unseen' : '';
    const tile = tileHTML(it, attrs, (isNew ? ' new' : '') + unseen + (fresh ? ' fresh' : ''), badges,
      fresh ? `;--shd:${-Math.round(now - ui.shineAt.get(it.id))}ms` : '');
    html += tile;
    key += fresh || isNew ? tileHTML(it, attrs, unseen, badges) : tile;
  }
  let empty = '';
  for (let i = state.inv.length; i < cargoMax(state); i++) empty += '<div class="tile empty"></div>';
  setHTML($('cargoGrid'), html + empty, key + empty);
  ui.newIds.clear();
  $('cargoCount').textContent = $('mtabCargo').textContent = `${state.inv.length} / ${cargoMax(state)}`;
}

function renderDoll() {
  const slotHTML = slot => {
    const it = state.equipped[slot];
    const tile = it
      ? tileHTML(it, `data-action="eqMenu" data-slot="${slot}"`)
      : `<div class="tile ghost"><span class="ticon">${partSVG(slot)}</span></div>`;
    const cost = it ? upgradeCost(it) : 0;
    const costHTML = it
      ? `<span class="slot-cost ${state.scrap >= cost ? 'can' : ''}" title="Next upgrade">🔧${fmt(cost)}</span>`
      : `<span class="slot-cost">—</span>`;
    return `<div class="doll-slot">${tile}<span class="slot-label">${SLOTS[slot].name}</span>${costHTML}</div>`;
  };
  const html = `<div class="doll-col">${slotHTML('sensor')}${slotHTML('arm')}${slotHTML('utility')}</div>
    <div class="doll-center">${fwOpen(state)
      ? `<button class="doll-drone fw-tap" data-action="openFw" title="Firmware: patch Scrappy">${droneSVG(droneLook(), 'doll')}</button><span class="fw-chip" data-action="openFw">💾 v${FW_RINGS[fwVersion()].v}</span>`
      : `<div class="doll-drone">${droneSVG(droneLook(), 'doll')}</div>`}</div>
    <div class="doll-col">${slotHTML('core')}${slotHTML('chassis')}</div>`;
  setHTML($('doll'), html);
}

function renderLoadouts() {
  const html = state.loadouts.slice(0, loadoutSlots(state)).map((l, i) => {
    const empty = loadoutEmpty(i), missing = loadoutMissing(i).length;
    const trig = LOADOUT_TRIGGERS[l.trigger];
    const parts = Object.keys(l.parts).map(k => {
      const id = l.parts[k];
      if (id == null) return `${SLOTS[k].name}: (keep current)`;
      const it = state.inv.find(x => x.id === id) || Object.values(state.equipped).find(x => x && x.id === id);
      return `${SLOTS[k].name}: ${it ? it.name + (it.up ? ' +' + it.up : '') : 'missing!'}`;
    }).join('\n');
    const title = empty ? 'Empty set — open the menu to save your current parts here' : `${l.name}${trig.icon ? ' · auto on ' + trig.name.toLowerCase() : ''}\n${parts}`;
    return `<div class="lset${state.activeLoadout === i ? ' active' : ''}${empty ? ' empty' : ''}">
      <button class="lset-main" data-action="loadout" data-i="${i}" title="${escapeAttr(title)}">
        ${trig.icon ? `<span class="lset-trig">${trig.icon}</span>` : ''}<span class="lset-name">${escapeHTML(l.name)}</span>${missing ? '<span class="lset-warn" title="Some parts were salvaged">⚠️</span>' : ''}
      </button>
      <button class="lset-more" data-action="loadoutMenu" data-i="${i}" title="Loadout options">⋯</button>
    </div>`;
  }).join('');
  setHTML($('loadouts'), html);
  $('loadouts').style.setProperty('--sets', loadoutSlots(state));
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

// Zone backgrounds are SVGs built in code (art.js zoneArt, cached). Decoding one ahead of time keeps the
// Image alive in `preloaded`, so the browser already holds it when the layer switches to it.
const preloaded = {};
function preloadZoneArt(z) {
  if (preloaded[z]) return;
  const art = zoneArt(z);
  preloaded[z] = ['far', 'mid', 'ground'].map(k => {
    const img = new Image();
    img.src = art[k].slice(5, -2);   // url("…") → …
    img.decode?.().catch(() => {});
    return img;
  });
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
    // Build and decode the next zone's backgrounds while idle, so walking into it doesn't hitch.
    if (z + 1 < ZONES.length) (window.requestIdleCallback || setTimeout)(() => preloadZoneArt(z + 1));
  }
  const look = JSON.stringify(droneLook());
  if (ui.droneLook !== look) {
    ui.droneLook = look;
    $('playerSprite').innerHTML = droneSVG(droneLook(), 'scene');
    $('logoDrone').innerHTML = droneSVG(droneLook(), 'logo');
  }
}

// Zone hazards (plan C2.3): a chip on Scrappy's plate in zones 8–10 with the hazard's strength right now
// (spore stacks, the static meter, the vacuum's slow), or 🛡️ Protected once its patch is installed.
// hazardLine: the same hazard in words, for the zone bar's tooltip and the Firmware card.
export function hazardLine(z) {
  const h = hazardOf(z);
  if (!h) return '';
  const P = FIRMWARE[h.patch];
  return `${h.icon} ${h.name} · ${hazardPatched(state, h) ? '🛡️ Protected' : `${P.icon} ${P.name} in Firmware v${FW_RINGS[P.ring].v}`}`;
}
function renderHazard() {
  const el = $('hazardChip'), h = hazardOf(zoneOf(state.lvl));
  el.hidden = !h;
  if (!h) return;
  const safe = hazardPatched(state, h), z = rt.hz, fighting = !!rt.enemy && rt.rebootT <= 0, P = FIRMWARE[h.patch];
  let txt, bar = null, cls = safe ? 'safe' : '';
  if (h.id === 'spores') {
    const n = fighting ? z.stacks : 0;
    txt = safe ? 'Protected' : n >= SPORE_MAX ? `${n}/${SPORE_MAX} burning!` : n ? `${n}/${SPORE_MAX} · −${n * SPORE_REGEN}% ➕` : `0/${SPORE_MAX}`;
    if (!safe) { bar = n / SPORE_MAX; if (n >= SPORE_MAX) cls = 'hot'; }
  } else if (h.id === 'static') {
    const m = fighting ? Math.min(1, z.meter) : 0;
    bar = m;
    txt = safe ? (z.charged && fighting ? 'Grounded · next hit charged!' : 'Grounded') : z.stun > 0 && fighting ? 'Stunned!' : 'Charging';
    if (!safe && z.stun > 0 && fighting) cls = 'hot';
    if (safe && z.charged && fighting) cls = 'safe hot';
  } else {
    const purge = fighting && z.purge > 0;
    txt = safe ? 'Protected' : `⏱️ −${Math.round((1 - (purge ? VACUUM_SPD * VACUUM_SPD : VACUUM_SPD)) * 100)}% Atk Speed`;
    if (purge && !safe) cls = 'hot';
  }
  el.className = 'hz-chip ' + cls;
  el.style.setProperty('--hc', h.color);
  el.title = `${h.name}: ${h.text}${h.id === 'vacuum' ? ` Thermal does ×${THIN_AIR} here, protected or not.` : ''}\n`
    + (safe ? `🛡️ Protected by ${P.icon} ${P.name}${h.bonus ? ` — ${h.bonus}` : ''}.` : `Install ${P.icon} ${P.name} in 💾 Firmware v${FW_RINGS[P.ring].v} to protect Scrappy.`);
  setHTML(el, `<span class="hz-i">${safe ? '🛡️' : h.icon}</span><span class="hz-t">${safe ? `${h.icon} ` : ''}${txt}</span>`
    + (bar == null ? '' : `<span class="hz-bar"><span style="width:${Math.round(bar * 100)}%"></span></span>`));
}

function renderStageNav() {
  const z = zoneOf(state.lvl);
  let pips = '';
  for (let st = 1; st <= 10; st++) {
    const l = z * 10 + st;
    const cls = l === state.lvl ? 'cur' : l < state.maxLvl ? 'done' : l === state.maxLvl ? 'open' : 'locked';
    const boss = ZONES[z].boss, elite = st === ELITE_STAGE ? eliteOf(z) : null;
    const title = st === 10 ? `Boss: ${boss.name} — weak to ${DMG[boss.weak].name}${boss.resist ? ', resists ' + DMG[boss.resist].name : ''}${state.mastery[z] ? '\n' + masteryLabel(z) : ''}`
      : elite ? `Stage ${st} · Elite: ${elite.name} — weak to ${DMG[elite.weak].name}, like the boss\n${eliteBeaten(z) ? `Beaten ${fmt(state.elites[z])}×` : `First defeat drops ${eliteDropText}`}`
      : `Stage ${st} · enemies weak to ${DMG[STAGE_WEAK[st]].name}`;
    const wall = l === wallStage() ? ' wall' : '';
    const farm = l === state.farm ? ' farm' : '';
    pips += `<button class="pip ${cls}${st === 10 ? ' boss' : ''}${elite ? ' elite' : ''}${wall}${farm}" data-action="goto" data-lvl="${l}" ${l > state.maxLvl ? 'disabled' : ''} title="${title}">${st === 10 ? '💀' : elite ? '★' : `${st}<span class="pip-wk">${dmgSVG(STAGE_WEAK[st])}</span>`}</button>`;
  }
  setHTML($('pips'), pips);
  // Zone buttons for the chapter on screen; with a second chapter unlocked, a tab per chapter in front
  // (it jumps to that chapter's furthest zone).
  const ch = chapterOf(z), [z0, z1] = CHAPTERS[ch].zones;
  const open = CHAPTERS.filter(c => state.maxLvl > c.zones[0] * 10);
  const tabs = open.length < 2 ? '' : open.map((c, i) => {
    const far = Math.min(c.zones[1], zoneOf(state.maxLvl));
    return `<button class="zbtn ch${i === ch ? ' active' : ''}" data-action="zone" data-z="${far}" title="${c.name}: ${c.title}">${['I', 'II', 'III', 'IV'][i]}</button>`;
  }).join('') + '<span class="zsep"></span>';
  const zb = ZONES.slice(z0, z1 + 1).map((zz, k) => {
    const i = z0 + k, unlocked = state.maxLvl > i * 10;
    return `<button class="zbtn${i === z ? ' active' : ''}" data-action="zone" data-z="${i}" ${unlocked ? '' : 'disabled'} title="${unlocked ? zz.name + (hazardOf(i) ? '\n' + hazardLine(i) : '') : 'Locked'}">${unlocked ? zz.icon : '🔒'}</button>`;
  }).join('');
  setHTML($('zoneButtons'), tabs + zb);
}

export function renderHUD() {
  const s = calcStats();
  const z = ZONES[zoneOf(state.lvl)], st = stageOf(state.lvl);
  $('scrap').textContent = fmt(state.scrap);
  $('zoneIcon').textContent = z.icon;
  $('zoneName').textContent = z.name;
  const tag = $('stageTag');
  const elite = isElite(state.lvl);
  tag.textContent = st === 10 ? 'BOSS' : elite ? `★ Elite ${st}/10` : `Stage ${st}/10`;
  tag.classList.toggle('boss', st === 10);
  tag.classList.toggle('elite', elite);

  const need = st === 10 ? 1 : KILLS_PER_STAGE;
  const cleared = state.lvl < state.maxLvl;
  const paused = advancePaused();
  const frontSt = stageOf(state.maxLvl);
  const frontFoe = frontSt === 10 ? ZONES[zoneOf(state.maxLvl)].boss : isElite(state.maxLvl) ? eliteOf(zoneOf(state.maxLvl)) : null;
  $('stageProg').style.width = (cleared ? 100 : state.kills / need * 100) + '%';
  const farming = state.farm && state.farm === state.lvl;
  $('stageProgText').textContent =
    farming && st === 10 ? `🔁 Farming ${z.boss.name} · ${masteryLabel(zoneOf(state.lvl))}`
    : farming ? `🔁 Farming ${z.name} ${st} — staying here`
    : paused && cleared && state.lvl === state.maxLvl - 1 ? (frontFoe
      ? `Farming — retries paused. ${frontFoe.name} is weak to ${DMG[frontFoe.weak].icon} ${DMG[frontFoe.weak].name}`
      : `Farming — retries of stage ${frontSt} paused. Get better parts first`)
    : cleared ? 'Stage cleared — farming'
    : st === 10 ? `Defeat the boss within ${BOSS_TIME}s to unlock the next zone`
    : elite && !eliteBeaten(zoneOf(state.lvl)) ? `Defeat the elite — the first one drops ${eliteDropText}`
    : need === 1 ? 'Destroy the enemy to clear the stage'
    : `Enemies destroyed ${state.kills} / ${need}`;
  // Farming with a full hold quietly turns every drop into scrap — make that impossible to miss.
  const full = state.inv.length >= cargoMax(state);
  $('cargoAlert').hidden = !(full && (farming || cleared));
  $('cargoCount').classList.toggle('full', full);
  $('mtabCargo').classList.toggle('full', full);
  $('retryBoss').hidden = !(paused && state.lvl !== state.maxLvl);
  const retryText = frontSt === 10 ? '👑 Retry boss' : isElite(state.maxLvl) ? '★ Retry elite' : `↻ Retry stage ${frontSt}`;
  if ($('retryBoss').textContent !== retryText) $('retryBoss').textContent = retryText;
  const fb = $('farmBtn'), canFarm = isCleared(state.lvl);
  // Progressive UI: hidden until the objectives strip reaches it (always shown while it's in use).
  fb.hidden = !unlocked('farm') && !farming;
  $('loadouts').hidden = !unlocked('loadouts');
  $('autoSalvageBox').hidden = !unlocked('autoSalvage') && !autoSalvageOn(state.autoSalvage);
  fb.disabled = !canFarm && !farming;
  fb.classList.toggle('on', !!farming);
  fb.textContent = farming ? '🔁 Farming' : '🔁 Farm';
  fb.title = farming ? 'Stop farming (resume auto-advance)' : canFarm ? `Repeat ${st === 10 ? z.boss.name : elite ? eliteOf(zoneOf(state.lvl)).name : 'this stage'} instead of advancing` : 'Clear this stage first to farm it';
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
  $('playerUnit').classList.toggle('low', rt.rebootT <= 0 && rt.hp < s.hp * 0.3);
  $('enemyUnit').classList.toggle('low', !!rt.enemy && rt.enemy.hp > 0 && rt.enemy.hp < rt.enemy.maxHp * 0.3);

  const e = rt.enemy || rt.lastEnemy;
  if (e) {
    $('enemyHp').style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
    $('enemyHpText').textContent = `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`;
    $('bossTimerBar').hidden = !e.boss;
    if (e.boss) {
      const left = Math.max(0, e.timeLeft);
      $('bossTimer').style.width = (left / (e.timeMax || BOSS_TIME) * 100) + '%';
      $('bossTimer').classList.toggle('low', left < 10);
      $('bossTimerBar').classList.toggle('low', left < 10);
      $('bossTimerText').textContent = `⏱ ${Math.ceil(left)}s`;
    }
    // Weakness / resistance badges on the enemy's plate; the one your equipped arm hits lights up.
    const badge = (t, kind, mult, label) =>
      `<span class="emu-b ${kind}${s.dmgType === t ? ' hit' : ''}" style="--c:${DMG[t].color}" title="${label} ${DMG[t].name}: ×${mult} damage">` +
      `<span class="emu-i">${DMG[t].icon}</span><span class="emu-k">×${mult}</span></span>`;
    setHTML($('enemyMatch'), badge(e.weak, 'weak', BAL.weakMult, 'Weak to') + (e.resist ? badge(e.resist, 'res', 0.6, 'Resists') : '')
      + (e.armor ? `<span class="emu-b res" title="Armoured: every type but its weakness does ×${BAL.armor}">🛡️</span>` : '')
      + (e.repair ? `<span class="emu-b res" title="Repairs itself fast; rust stops it">🔧</span>` : ''));
    let m = e.armor && s.dmgType !== e.weak ? `<div class="chip bad">🛡️ Armoured — only ${DMG[e.weak].icon} ${DMG[e.weak].name} gets through</div>`
      : s.dmgType === e.resist ? `<div class="chip bad">✖ Resisted ×0.6 — swap your arm</div>` : '';
    if (e.repair && !(s.perks && s.perks.rust)) m += `<div class="chip bad">🔧 It repairs itself — ${BOSS_GATE.repair}</div>`;
    if (e.boss && hazardOf(e.zone) && !hazardPatched(state, hazardOf(e.zone))) {
      const h = hazardOf(e.zone);
      m += `<div class="chip bad">${h.icon} Shielded by ${h.name} — ${BOSS_GATE.hazard(FIRMWARE[h.patch])}</div>`;
    }
    const w = wallStage();
    if (w) {
      const wb = stageOf(w) === 10 ? ZONES[zoneOf(w)].boss : isElite(w) ? eliteOf(zoneOf(w)) : null;
      const ft = farmTarget(w);
      m += `<div class="chip wallchip">🧱 Wall at ${stageOf(w) === 10 ? 'the boss' : isElite(w) ? 'the elite' : 'stage ' + stageOf(w)} — ${wb ? `bring ${DMG[wb.weak].icon} ${DMG[wb.weak].name} or ` : ''}get better parts</div>`;
      if (ft && state.farm !== ft.lvl && (unlocked('farm') || zoneOf(w) === 0)) {   // the tutorial already pointed at stage 9 for the Warlord
        const what = ft.dmg && ft.armChance ? `${DMG[ft.dmg].icon} ${DMG[ft.dmg].name} arms` : 'better parts';
        const sig = ft.sig ? ` (and ✦ ${SIGNATURES[ft.sig].name})` : '';
        m += `<button class="chip farmchip" data-action="farmAt" data-lvl="${ft.lvl}">🔁 Farm ${stageLabel(ft.lvl)} for ${what}${sig}</button>`;
      }
    }
    setHTML($('matchup'), m);
  }
  renderHazard();

  // Objectives strip (top-left of the scene); a new goal pops in.
  const goal = objective(), ob = $('objective');
  ob.hidden = !goal;
  if (goal && ui.objId !== goal.id) {
    ui.objId = goal.id;
    $('objIcon').textContent = goal.icon;
    $('objText').textContent = goal.text;
    $('objReward').textContent = `+${fmt(objReward(goal))} 🔩`;
    ob.title = goal.hint;
    ob.classList.remove('new'); void ob.offsetWidth; ob.classList.add('new');
  }

  if (ui.logDirty) { $('log').innerHTML = ui.log.join(''); ui.logDirty = false; }
}

export function renderPanels() {
  renderCargo();
  renderDoll();
  renderLoadouts();
  renderAttrs();
  renderStageNav();
  renderScene();
  renderLogsBadge();
  $('outpostBtn').hidden = !outpostOpen(state);
  $('outpostBadge').hidden = !state.retune;
  $('fwBtn').hidden = !fwOpen(state);
  $('fwBadge').hidden = !fwOpen(state) || state.fw.seen >= fwVersion() + 1;
  if (ui.view === 'outpost') refreshOutpost();
  if (ui.view === 'ach') refreshAchievements();
  if (ui.view === 'fw') refreshFirmware();
  renderBulkSalvage();
}

// ---- Cargo "♻ Salvage" split button + its filter popover (also drives the CARGO FULL clear button) ----
const SIG_MODES = [
  { id: 'keep',  name: 'Keep',   hint: 'Signature parts are never salvaged.' },
  { id: 'extra', name: 'Spares', hint: 'Keeps your best copy of each ✦ part (highest rarity, then stats, not counting upgrades; equipped counts) and salvages the other copies.' },
  { id: 'all',   name: 'All',    hint: 'Signature parts are salvaged like any other part. Careful!' },
];
const FUNNEL = '<svg class="sf-ico" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1 2h10L7.2 6.6V10L4.8 11V6.6z" fill="currentColor"/></svg>';
function rarSummary(rar) {
  if (!rar.length) return 'None';
  if (rar.length === RARITIES.length) return 'All';
  if (rar.every((r, i) => r === i)) return rar.length === 1 ? RARITIES[0].name : `≤ ${RARITIES[rar[rar.length - 1]].name}`;
  if (rar.length === 1) return RARITIES[rar[0]].name;
  return `${rar.length} rarities`;
}
function renderBulkSalvage() {
  const f = state.salvageFilter, n = bulkSalvageList().length;
  const kinds = [f.plain && 'ordinary', f.sig === 'extra' && 'spare ✦', f.sig === 'all' && '✦'].filter(Boolean);
  const rarText = f.rar.length === RARITIES.length ? 'all rarities' : f.rar.map(r => RARITIES[r].name).join(', ') || 'no rarities';
  const title = `Salvage ${n} part${n === 1 ? '' : 's'}: ${kinds.join(' + ') || 'no'} parts, ${rarText}. Parts saved in a set are kept.`;
  const btn = $('salvageBtn');
  btn.title = title;
  btn.disabled = !n;
  setHTML(btn, `♻ Salvage${n ? `<span class="btn-count">${n}</span>` : ''}`);
  const sigBadge = f.sig === 'keep' ? '' : `<span class="sf-badge ${f.sig}" title="${f.sig === 'all' ? 'Includes ✦ signature parts' : 'Includes spare ✦ signature parts'}">✦</span>`;
  setHTML($('salvageFilterBtn'), `${FUNNEL}<span class="sf-sum-txt">${f.plain ? rarSummary(f.rar) : '✦ only'}</span>${sigBadge}`);
  $('salvageFilterBtn').classList.toggle('open', isFilterOpen());
  $('cargoAlertSalvage').title = title;
  $('cargoAlertLabel').textContent = ` Clear ${n}`;
  // Auto-salvage: the same filter, applied to new drops as they land.
  const a = state.autoSalvage, aOn = autoSalvageOn(a), ab = $('autoSalvageBtn');
  const aBadge = !aOn || a.sig === 'keep' ? '' : `<span class="sf-badge ${a.sig}">✦</span>`;
  setHTML(ab, `<span class="as-label">Auto</span>${FUNNEL}<span class="sf-sum-txt">${!aOn ? 'Off' : a.plain ? rarSummary(a.rar) : '✦ only'}</span>${aBadge}`);
  ab.classList.toggle('on', aOn);
  ab.classList.toggle('open', isFilterOpen('auto'));
  ab.title = aOn ? `Auto-salvage new drops: ${[a.plain && 'ordinary', a.sig === 'extra' && 'spare ✦', a.sig === 'all' && '✦'].filter(Boolean).join(' + ')} parts, ${a.rar.map(r => RARITIES[r].name).join(', ')}` : 'Auto-salvage is off: choose which new drops are scrapped the moment they land';
  if (isFilterOpen('salvage')) setHTML($('ctx'), salvageFilterHTML('salvage'));
  if (isFilterOpen('auto')) setHTML($('ctx'), salvageFilterHTML('auto'));
}
const isFilterOpen = (kind = 'salvage') => !$('ctx').hidden && $('ctx').dataset.kind === kind;
const AUTO_SIG_HINT = {
  keep: 'New ✦ signature parts are always kept.',
  extra: 'A new ✦ part is salvaged only if you already have a copy of at least its rarity with stats at least as good, not counting upgrades (equipped counts).',
  all: 'Every new ✦ part of these rarities is salvaged the moment it drops. Careful!',
};
// The filter popover. kind 'salvage': the Salvage button's filter, with counts from cargo and the
// button. kind 'auto': the auto-salvage filter for new drops (data-t="auto" on its controls).
function salvageFilterHTML(kind) {
  const auto = kind === 'auto', f = auto ? state.autoSalvage : state.salvageFilter, t = auto ? ' data-t="auto"' : '';
  const list = auto ? [] : bulkSalvageList();
  const total = list.reduce((a, it) => a + salvageValue(it), 0);
  const sigs = list.filter(it => it.sig).length;
  const count = g => auto ? '' : `<span class="sf-n">${bulkSalvageList({ ...f, ...g }).length}</span>`;
  const chips = RARITIES.map((x, i) => {
    const on = f.rar.includes(i);
    return `<button class="sf-chip${on ? ' on' : ''}" style="--rc:${x.color}" data-action="sfRar"${t} data-r="${i}" aria-pressed="${on}">
      <span class="sf-dot"></span>${x.name}${count({ rar: [i] })}</button>`;
  }).join('');
  const seg = SIG_MODES.map(m => `<button class="${f.sig === m.id ? 'on ' : ''}${m.id}" data-action="sfSig"${t} data-m="${m.id}" aria-pressed="${f.sig === m.id}">${m.name}${m.id === 'keep' ? '' : count({ plain: false, sig: m.id })}</button>`).join('');
  const foot = auto
    ? `<div class="sf-preview">${autoSalvageOn(f) ? 'New drops that match are salvaged as they land.' : '<span class="muted">Off: nothing is salvaged automatically.</span>'}</div>
      <div class="sf-note">Parts already in cargo are left alone. Guaranteed elite drops are always kept.</div>`
    : `<div class="sf-preview">${list.length ? `<b>${list.length}</b> part${list.length === 1 ? '' : 's'} → <b class="sf-scrap">+🔩${fmt(total)}</b>${sigs ? ` <span class="sf-sigwarn">incl. ✦ ${sigs}</span>` : ''}` : '<span class="muted">Nothing in cargo matches</span>'}</div>
      <button class="danger wide" data-action="salvageBulk" ${list.length ? '' : 'disabled'}>♻ Salvage${list.length ? ` ${list.length}` : ''}</button>
      <div class="sf-note">🔖 Parts saved in a loadout set are always kept.</div>`;
  return `<div class="ctx-title">${FUNNEL} ${auto ? 'Auto-salvage new drops' : 'Salvage filter'}</div>
    <div class="ctx-label sf-label">Rarity
      <span class="sf-quick"><button class="ghost" data-action="sfRarSet"${t} data-upto="1">≤ Common</button><button class="ghost" data-action="sfRarSet"${t} data-upto="${RARITIES.length - 1}">All</button><button class="ghost" data-action="sfRarSet"${t} data-upto="-1">${auto ? 'Off' : 'None'}</button></span></div>
    <div class="sf-chips">${chips}</div>
    <div class="ctx-label">Parts</div>
    <button class="sf-row${f.plain ? ' on' : ''}" data-action="sfPlain"${t} aria-pressed="${f.plain}"><span class="sf-check"></span>Ordinary parts${count({ plain: true, sig: 'keep' })}</button>
    <div class="sf-sig"><span class="sf-sig-name">✦ Signature</span><div class="sf-seg">${seg}</div></div>
    <div class="sf-hint">${auto ? AUTO_SIG_HINT[f.sig] : SIG_MODES.find(m => m.id === f.sig).hint}</div>
    <div class="sf-foot">${foot}</div>`;
}
export function toggleSalvageFilter(anchor, kind = 'salvage') {
  if (isFilterOpen(kind)) return closeMenu();
  const m = $('ctx');
  showMenu(salvageFilterHTML(kind), 0, 0, kind);
  const r = anchor.getBoundingClientRect();
  placeFloating(m, Math.max(8, r.right - m.offsetWidth), r.bottom + 6);
  renderBulkSalvage();
}

// ============================================================
//  Guided tutorial: a spotlight on the thing to look at, and a bubble pointing at it
// ============================================================
const isTutItem = (target, it) => !!it && (
  target === 'salvage' ? it.name === TUTORIAL_JUNK
  : target === 'chassis' ? it.slot === 'chassis' && it.name !== TUTORIAL_JUNK
  : it.slot === 'arm' && it.dmg === 'electric');

// What a step points at: { el, avoid? } — `avoid` is a box the bubble must not cover (an open menu).
function coachTarget(step) {
  const ctx = $('ctx'), menu = !ctx.hidden;
  const q = sel => document.querySelector(sel);
  switch (step.target) {
    case 'enemy': return { el: $('enemyUnit'), clip: $('scene') };
    case 'weakness': return { el: $('enemyMatch') };
    case 'chassis': case 'electric': case 'salvage': {
      // Junk chassis bolted on by mistake: point at it on the drone so it can be swapped back.
      if (step.target === 'salvage' && isTutItem('salvage', state.equipped.chassis)) return { el: q('#doll [data-action=eqMenu][data-slot=chassis]') };
      const btn = menu && ctx.querySelector(step.target === 'salvage' ? '[data-action=salvage]' : '[data-action=equip]');
      if (btn && isTutItem(step.target, state.inv.find(i => i.id === +btn.dataset.id))) return { el: btn, avoid: ctx };
      const tiles = [...document.querySelectorAll('#cargoGrid [data-action=itemMenu]')];
      return { el: tiles.find(t => isTutItem(step.target, state.inv.find(i => i.id === +t.dataset.id))) };
    }
    case 'upgrade': {
      const btn = menu && ctx.querySelector('[data-action=upgrade]');
      if (btn) return { el: btn, avoid: ctx };
      // Point at an equipped part: one we can afford to upgrade, else the cheapest one's 🔧 cost
      // (never an empty slot's "—").
      const eq = Object.keys(state.equipped).filter(k => state.equipped[k])
        .sort((a, b) => upgradeCost(state.equipped[a]) - upgradeCost(state.equipped[b]));
      if (!eq.length) return {};
      const tile = q(`#doll [data-action=eqMenu][data-slot=${eq[0]}]`);
      if (state.scrap >= upgradeCost(state.equipped[eq[0]])) return { el: tile };
      return { el: tile && tile.closest('.doll-slot').querySelector('.slot-cost') };
    }
    case 'bossPip': return { el: q('#pips .pip.boss') };
    case 'stage9': return { el: q(`#pips .pip[data-lvl="${zoneOf(state.lvl) * 10 + 9}"]`) };
    case 'loadouts': return { el: $('loadouts') };
    case 'hazard': return { el: $('hazardChip') };   // plan C2.3: the chip under Scrappy's health bar
    case 'outpost': return { el: $('outpostBtn') };
    case 'fwBtn': return { el: $('fwBtn') };
    case 'fwRings': return { el: q('#fwRings .fw-svg') };
    case 'fwPatch': { const h = fwHazard(state); return { el: h && q(`#fwRings .fw-node[data-id="${h.patch}"]`) }; }
    case 'fwCard': return { el: q('#fwSide .fw-card') };
    case 'opWorkshop': return { el: q('.op-plot[data-b="workshop"]') };
    case 'wsArm': return { el: state.equipped.arm && q(`.ws-pick .tile[data-id="${state.equipped.arm.id}"]`) };
    case 'wsReforge': return { el: q('[data-action=wsReforge]') };
    case 'bayStorage': return { el: q('.bay-storage') };
    case 'roller': return { el: q('.roller:not(.missed)'), clip: $('scene') };
    case 'event': return { el: $('eventBanner'), clip: $('scene') };
    case 'elite':   // the elite itself while it's on screen, else its pip
      return rt.enemy && rt.enemy.elite ? { el: $('enemyUnit'), clip: $('scene') } : { el: q('#pips .pip.elite') };
    case 'boss':   // during the fight, keep the bubble off the scene so the fight stays visible
      return stageOf(state.lvl) === 10 && rt.enemy ? { el: $('bossTimerBar'), avoid: $('scene'), below: true } : { el: q('#pips .pip.boss') };
  }
  if (step.target.startsWith('bayTab:')) return { el: q(`.bay-tab[data-t="${step.target.slice(7)}"]`) };
  return {};
}

// The last tutorial step hands over to the objectives strip: call this right after its "Got it"
// with the bubble's box. A copy of the bubble shrinks into the strip, which then flashes.
// One-shot classes come off again so the next one can play (`.arrive` would otherwise mask `.new`).
$('objective').addEventListener('animationend', ev => ev.currentTarget.classList.remove('new', 'arrive'));
export function handOffToObjective(from) {
  renderHUD();   // shows the strip
  const ob = $('objective');
  const flash = () => { ob.classList.remove('arrive'); void ob.offsetWidth; ob.classList.add('arrive'); };
  if (ob.hidden || reducedMotion() || !from || !from.width) { flash(); return; }
  const to = ob.getBoundingClientRect();
  const ghost = $('coachBubble').cloneNode(true);
  ghost.removeAttribute('id');
  ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  ghost.classList.remove('enter');
  ghost.classList.add('coach-ghost');
  Object.assign(ghost.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px' });
  document.body.appendChild(ghost);
  ghost.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`, opacity: 0.2 },
  ], { duration: 650, easing: 'cubic-bezier(.55,0,.35,1)' }).onfinish = () => { ghost.remove(); flash(); };
}

const coach = { key: null };
// Called every animation frame so the spotlight follows scrolling and layout changes.
export function positionCoach() {
  const step = coachStep();
  const box = $('coach');
  const t = step ? coachTarget(step) : {};
  // Phones: a step pointing into the hidden Cargo / Equipment tab opens that tab (once per step,
  // so the player can still switch back).
  if (t.el && step !== coach.tabStep) {
    const p = t.el.closest('.panel.cargo, .panel.equip');
    if (p && !p.getClientRects().length) { coach.tabStep = step; setMobileTab(p.classList.contains('cargo') ? 'cargo' : 'equip'); }
  }
  let r = t.el && t.el.getBoundingClientRect();
  if (r && t.clip) {   // keep the spotlight inside a clipping container (the scene)
    const c = t.clip.getBoundingClientRect();
    const left = Math.max(r.left, c.left), top = Math.max(r.top, c.top);
    const right = Math.min(r.right, c.right), bottom = Math.min(r.bottom, c.bottom);
    r = { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }
  if (!r || (!r.width && !r.height)) { box.hidden = true; coach.key = null; return; }
  box.hidden = false;
  box.classList.toggle('dim', !!step.dim);
  box.classList.toggle('over-menu', !!t.avoid && t.avoid === $('ctx'));   // a button inside the open menu: draw above it
  const tip = isTip(step), i = tip ? 'tip-' + step.id : TUTORIAL.indexOf(step);
  const key = `${i}:${t.el.id || t.el.dataset.action || t.el.className}`;
  const bubble = $('coachBubble');
  if (key !== coach.key) {
    const newStep = !coach.key || !coach.key.startsWith(i + ':');
    coach.key = key;
    $('coachIcon').textContent = step.icon;
    const tour = tip && step.tour && TIPS.filter(t => t.tour === step.tour);
    $('coachCount').textContent = tour ? `${step.tour} ${tour.indexOf(step) + 1} / ${tour.length}`
      : tip ? step.label || 'New feature' : `Tutorial ${i + 1} / ${TUTORIAL.length}`;
    $('coachText').innerHTML = typeof step.text === 'function' ? step.text(state) : step.text;
    $('coachAck').hidden = !step.ack;
    $('coachFarm').hidden = !step.farm;   // a step can offer to farm a stage right away
    if (step.farm) { $('coachFarm').dataset.lvl = step.farm; $('coachFarm').textContent = `🔁 Farm stage ${stageOf(step.farm)}`; }
    $('coachSkip').hidden = tip;   // a tip is a single bubble: "Got it" is all it needs
    if (newStep) bubble.classList.remove('enter'), void bubble.offsetWidth, bubble.classList.add('enter');
    if (r.top < 0 || r.bottom > innerHeight) t.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  const pad = 6, spot = $('coachSpot');
  Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });

  // Bubble: below the target (or the menu it's in), else above; arrow points at the target's centre.
  const a = t.avoid ? t.avoid.getBoundingClientRect() : r;
  const top = Math.min(r.top, a.top) - pad, bottom = Math.max(r.bottom, a.bottom) + pad;
  const w = bubble.offsetWidth, h = bubble.offsetHeight, gap = 14, m = 8;
  const below = t.below || bottom + gap + h <= innerHeight - m || top - gap - h < m;
  const y = Math.max(m, Math.min(innerHeight - h - m, below ? bottom + gap : top - gap - h));
  const cx = r.left + r.width / 2;
  const x = Math.max(m, Math.min(innerWidth - w - m, cx - w / 2));
  bubble.style.left = x + 'px';
  bubble.style.top = y + 'px';
  bubble.classList.toggle('above', !below);
  $('coachArrow').style.left = Math.max(14, Math.min(w - 14, cx - x)) + 'px';
}

// ============================================================
//  Tooltip & context menu
// ============================================================
function findItem(el) {
  if (el.dataset.id) return { it: state.inv.find(i => i.id === +el.dataset.id), equipped: false };
  if (el.dataset.slot) return { it: state.equipped[el.dataset.slot], equipped: true };
  return {};
}
function tooltipHTML(it, equipped, noFoot) {
  const rar = RARITIES[it.r];
  const cmp = equipped ? undefined : state.equipped[it.slot];
  const foot = equipped
    ? `Upgrade cost 🔩${fmt(upgradeCost(it))} · click for actions`
    : `Salvage 🔩${fmt(salvageValue(it))} · click for actions · double-click to equip`;
  return `<div class="tt-head"><span class="tt-icon${it.sig ? ' sig' : ''}">${itemSVG(it)}</span>
      <div><div class="tt-name">${it.name}${it.up ? ` +${it.up}` : ''}</div>
      <div class="tt-sub">${rar.name} ${SLOTS[it.slot].name} · Level ${it.lvl}${equipped ? ' · <b>Equipped</b>' : ''}</div>
      ${it.sig ? `<div class="tt-sub sigsrc">✦ Signature part of ${ZONES[SIGNATURES[it.sig].zone].boss.icon} ${ZONES[SIGNATURES[it.sig].zone].boss.name}</div>` : ''}</div></div>
    <div class="tt-stats">${statLines(it, cmp)}</div>
    ${!equipped && !cmp ? '<div class="tt-note up">Empty slot — free upgrade!</div>' : ''}
    ${!equipped && cmp ? scoreNote(it, cmp) : ''}
    ${loadoutsUsing(it.id).length ? `<div class="tt-note muted">🔖 In ${loadoutsUsing(it.id).map(l => escapeHTML(l.name)).join(', ')}</div>` : ''}
    ${noFoot ? '' : `<div class="tt-foot">${foot}</div>`}`;
}
// "Overall" verdict from the same weights as the green ▲ (data.js SCORE_W).
function scoreNote(it, cmp) {
  const a = itemScore(it), b = itemScore(cmp);
  const pct = b > 0 ? (a / b - 1) * 100 : 100;
  const cls = Math.abs(pct) < 1 ? 'muted' : pct > 0 ? 'up' : 'down';
  const verdict = Math.abs(pct) < 1 ? 'About the same' : `${pct > 0 ? '▲' : '▼'} ${fmt(Math.abs(pct))}% ${pct > 0 ? 'better' : 'worse'} overall`;
  return `<div class="tt-note ${cls}">${verdict}</div>
    <div class="tt-note muted">vs. your ${cmp.name}${cmp.up ? ' +' + cmp.up : ''} · weights: ATK×1, DEF×3, Regen×3, HP×0.2…</div>`;
}

export function showTip(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return hideTip();
  const tip = $('tooltip');
  const card = (item, eq, extra = '') =>
    `<div class="tt-card${extra}${item.sig ? ' sig' : ''}" style="--rc:${RARITIES[item.r].color}">${extra ? '<span class="tt-tag">EQUIPPED</span>' : ''}${item.sig ? '<span class="tt-tag tt-sigtag">✦ SIGNATURE</span>' : ''}${tooltipHTML(item, eq, !!extra)}</div>`;
  const cur = !equipped && state.equipped[it.slot];
  tip.innerHTML = card(it, equipped) + (cur ? card(cur, true, ' cur') : '');
  tip.hidden = false;
  placeFloating(tip, x + 16, y + 16);
}
export function hideTip() { $('tooltip').hidden = true; }
export function placeFloating(el, x, y) {
  const w = el.offsetWidth, h = el.offsetHeight;
  // Phone layout: the nav is a fixed bottom tab bar, so menus stop above it instead of the screen edge.
  const nav = document.querySelector('.side-nav');
  const floor = getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight;
  if (x + w > innerWidth - 8) x = Math.max(8, x - w - 32);
  if (y + h > floor - 8) y = Math.max(8, floor - h - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
export function openMenu(el, x, y) {
  const { it, equipped } = findItem(el);
  if (!it) return closeMenu();
  const rar = RARITIES[it.r];
  let html = `<div class="ctx-title" style="color:${rar.color}">${itemSVG(it)} ${it.name}${it.up ? ' +' + it.up : ''}</div>`;
  if (noHover) html += `<div class="ctx-stats tt-stats">${statLines(it, equipped ? undefined : state.equipped[it.slot])}</div>`;
  if (equipped) {
    const c = upgradeCost(it);
    html += upgradePreview(it);
    html += `<button class="primary" data-action="upgrade" data-slot="${it.slot}" ${state.scrap < c ? 'disabled' : ''}>🔧 Upgrade (🔩${fmt(c)})</button>`;
    html += `<button data-action="unequip" data-slot="${it.slot}" ${state.inv.length >= cargoMax(state) ? 'disabled' : ''}>⬇ Unequip</button>`;
  } else {
    html += `<button class="primary" data-action="equip" data-id="${it.id}">⬆ Equip</button>`;
    html += `<button class="danger" data-action="salvage" data-id="${it.id}">♻ Salvage (+🔩${fmt(salvageValue(it))})</button>`;
  }
  if (outpostOpen(state)) html += `<button data-action="openOutpost" data-id="${it.id}">🛠️ Workshop…</button>`;
  showMenu(html, x, y);
}
// What the next 🔧 Upgrade gives: each stat now → after, with the gain in green.
function upgradePreview(it) {
  const now = itemStats(it), next = itemStats({ ...it, up: it.up + 1 });
  let rows = '';
  for (const k in now) {
    const d = next[k] - now[k];
    rows += `<div><span class="muted">${STAT_INFO[k].icon} ${STAT_INFO[k].name}</span><span>${fmtStat(k, now[k])} → <b>${fmtStat(k, next[k])}</b>${fmt(d) !== '0' ? ` <span class="up">▲${fmtStat(k, d)}</span>` : ''}</span></div>`;
  }
  return `<div class="ctx-label">Upgrade to +${it.up + 1} gives</div><div class="ctx-stats tt-stats up-preview">${rows}</div>`;
}
function showMenu(html, x, y, kind = '') {
  const m = $('ctx');
  m.innerHTML = html;
  m._html = html;
  m.dataset.kind = kind;
  m.classList.toggle('sf-pop', kind === 'salvage' || kind === 'auto');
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
  if (!empty) html += `<button class="danger" data-action="loadoutClear" data-i="${i}">🗑 Clear set</button>`;
  showMenu(html, x, y);
}
export function closeMenu() { $('ctx').hidden = true; $('salvageFilterBtn').classList.remove('open'); $('autoSalvageBtn').classList.remove('open'); }

// ============================================================
//  Modals
// ============================================================
// `cls` is an extra class for the box (e.g. 'wide-box'); every call resets it.
export function showModal(html, cls = '') {
  $('modalBody').innerHTML = html;
  $('modalBody')._html = html;   // keeps setHTML (refreshOutpost) in sync
  $('modalBody').parentElement.className = 'modalbox' + (cls ? ' ' + cls : '');
  $('modal').hidden = false;
}

// ---- Story logs: a list of entries (locked ones show as encrypted) and the open one as a terminal ----
function renderLogsBadge() {
  const n = unreadStories(), b = $('logsBadge');
  b.hidden = !n;
  b.textContent = n;
}
export function logsModal(id) {
  const got = state.story.got;
  if (!got.includes(id)) id = got.find(x => !state.story.read.includes(x)) || got[got.length - 1];
  const entry = storyOf(id);
  const fresh = !!entry && !state.story.read.includes(id);   // first read types itself out
  if (entry) readStory(id);
  const list = STORY.map(e => got.includes(e.id)
    ? `<button class="log-row${e.id === id ? ' on' : ''}" data-action="openLogs" data-id="${e.id}"><span>${e.icon}</span><span class="lr-title">${e.title}</span>${state.story.read.includes(e.id) ? '' : '<span class="lr-new">NEW</span>'}</button>`
    : `<div class="log-row locked"><span>🔒</span><span class="lr-title">Encrypted · ${e.lock}</span></div>`).join('');
  const term = entry ? `<div class="term${fresh ? ' typing' : ''}">
      <div class="term-head">&gt; ${entry.title.toUpperCase()}</div>
      ${entry.lines.map((l, i) => `<p style="--i:${i}">${l}</p>`).join('')}
      <span class="term-cursor" style="--i:${entry.lines.length}"></span>
    </div>` : '';
  showModal(`<h2>📼 Logs <span class="muted" style="font-size:13px">${got.length}/${STORY.length} recovered</span></h2>
    ${term}<div class="log-list">${list}</div>`, 'wide-box');
  renderLogsBadge();
}
export function statsModal() {
  const rows = [
    ['Drone level', state.level],
    ['Furthest stage', `${ZONES[zoneOf(state.maxLvl)].name} ${stageOf(state.maxLvl)}/10`],
    ['Machines destroyed', fmt(state.totalKills)],
    ['Bosses destroyed', fmt(state.bossKills)],
    ['Bosses escaped', fmt(state.bossEscapes)],
    ['Times rebooted', fmt(state.deaths)],
    ['Parts salvaged', fmt(state.salvaged)],
    ['Rollers smashed', fmt(state.rollers)],
    ...(Object.keys(state.happenings.seen).length ? [['Random events', fmt(Object.values(state.happenings.seen).reduce((a, b) => a + b, 0))]] : []),
    ...EVENTS.filter(e => e.id in state.happenings.best).map(e => [`${e.icon} ${e.name} best`, e.best(state.happenings.best[e.id])]),
    ...(hydroOpen(state) ? [['Plants harvested', fmt(state.hydro.harvests)], ['Hybrids crossed', fmt(state.hydro.hybrids || 0)],
      ['Seed book', `${state.hydro.found.length} / ${Object.keys(SEEDS).length}`], ['Grafts', fmt(state.workshop.grafts || 0)], ['Nutrient packs used', fmt(state.hydro.packs || 0)]] : []),
    ...(expedOpen(state) ? [['Crawler runs', fmt(state.exped.runs)], ['Trades', fmt(state.exped.traded)],
      ['Signal contacts', `${state.exped.contacts.length} / ${Object.keys(CONTACTS).length}`]] : []),
    ['Parts retuned', fmt(state.workshop.retunes)],
    ['Parts re-forged', fmt(state.workshop.reforges)],
    ['Parts fused', fmt(state.workshop.fused)],
    ['Time played', fmtTime(state.playTime)],
  ];
  const mastery = ZONES.map((z, i) => state.mastery[i]
    ? `<div class="kv"><span class="muted">${z.boss.icon} ${z.boss.name}</span><b>${MASTERY_NAMES[masteryTier(state.mastery[i])]} · ${fmt(state.mastery[i])} kills</b></div>` : '').join('');
  showModal(`<h2>📊 Statistics</h2>${rows.map(([k, v]) => `<div class="kv"><span class="muted">${k}</span><b>${v}</b></div>`).join('')}
    ${mastery ? `<h3>🏅 Boss mastery</h3>${mastery}` : ''}
    <button class="kv kv-link" data-action="openAch"><span class="muted">🏆 Achievements</span><b>${state.ach.got.length} / ${ACHIEVEMENTS.length} ›</b></button>`, 'wide-box');
}
// ---- Achievements page: its own view in the centre column, like the Outpost (the drone keeps
// fighting). The bonus they add up to, then a card per achievement by category. Each card has its
// medallion (art.js achSVG), what to do, a line of flavour and a progress bar while locked. Hidden
// ones stay ??? with a hint until earned. Re-rendered from renderPanels while open.
export function showAchievements() {
  setView('ach');
  refreshAchievements();
}
function refreshAchievements() {
  achNew = 0; renderAchBadge();
  const got = new Set(state.ach.got), bonus = achBonus(state), n = ACHIEVEMENTS.length;
  const total = STAT_KEYS.filter(k => bonus[k]).map(k => `<span class="ach-sum">+${bonus[k]}% ${STAT_INFO[k].icon} ${STAT_INFO[k].name}</span>`).join('');
  const card = a => {
    const has = got.has(a.id), hide = a.hidden && !has;
    const cur = !has && !hide && a.prog ? Math.min(a.goal, a.prog(state)) : null;
    const bar = cur === null ? '' : `<div class="achc-prog"><div class="lbar"><span style="width:${(cur / a.goal * 100).toFixed(1)}%"></span></div><span>${fmt(cur)} / ${fmt(a.goal)}</span></div>`;
    return `<div class="achc${has ? ' got' : ''}${hide ? ' secret' : ''}">
      <div class="achc-icon">${achSVG(a, hide)}</div>
      <div class="achc-body">
        <div class="achc-head"><b>${hide ? '???' : a.name}</b><span class="achc-b" title="${achBonusText(a)}">${has ? '✔ ' : ''}+${ACH_PCT}% ${STAT_INFO[a.stat].icon}</span></div>
        <div class="achc-req">${hide ? 'Hidden achievement' : a.text}</div>
        <div class="achc-detail">${hide ? `<b>Hint:</b> ${a.hint}` : a.detail}</div>${bar}
      </div></div>`;
  };
  const cats = ACH_CATS.map(c => {
    const list = ACHIEVEMENTS.filter(a => a.cat === c.id);
    return `<div class="ach-cat">${c.name} <span>${list.filter(a => got.has(a.id)).length} / ${list.length}</span></div>
      <div class="ach-grid">${list.map(card).join('')}</div>`;
  }).join('');
  setHTML($('achBody'), `<div class="ach-top">
      <div class="ach-title">🏆 Achievements <span class="muted">${got.size} / ${n} earned</span></div>
      <div class="lbar ach-all"><span style="width:${(got.size / n * 100).toFixed(1)}%"></span></div>
      <div class="ach-total">${total || '<span class="muted">Each one adds a tiny permanent bonus to one stat.</span>'}</div>
    </div>
    ${cats}`);
}
// ---- Firmware (plan C2.2): its own view in the centre column. Scrappy sits in the middle with one ring
// of patches per version around it (locked rings show what's coming); the card beside it shows the picked
// patch: what it does now and next, its cost, and Install. Keystones pick one of two options, free to swap.
// The rings, the drone and the card are separate blocks, so a scrap tick only redraws what changed.
const fwVersion = () => Math.max(0, FW_RINGS.map((_, i) => ringOpen(state, i)).lastIndexOf(true));
const KIND_NAME = { stat: 'Stat track', key: 'Keystone', qol: 'Utility', hazard: 'Hazard protection' };
// A hazard patch's card: what the hazard does without it (plan C2.3).
function hazardCard(P) {
  const h = hazardOf(P.zone);
  if (!h) return '';
  return `<div class="fw-eff"><span class="muted">Without it:</span> ${h.icon} ${h.text}</div>`
    + (h.bonus ? `<div class="fw-eff"><span class="muted">Bonus:</span> <b>${h.bonus}.</b></div>` : '');
}
export function showFirmware(id) {
  if (id) ui.fwSel = id;
  setView('fw');
  refreshFirmware();
}
export function selectPatch(id) { if (PATCHES.includes(id)) ui.fwSel = id; }
function refreshFirmware() {
  const fw = state.fw, top = fwVersion();
  fw.seen = Math.max(fw.seen, top + 1);
  if (!PATCHES.includes(ui.fwSel)) ui.fwSel = PATCHES.find(id => FIRMWARE[id].ring === top);
  const body = $('fwBody');
  if (!body.firstChild) body.innerHTML = '<div class="fw-head" id="fwHead"></div><div class="fw-layout"><div class="fw-rings"><div id="fwRings"></div><div class="fw-drone" id="fwDrone"></div></div><div class="fw-side" id="fwSide"></div></div>';
  const { b, perks } = fwBonus(state);
  const total = [...STAT_KEYS.filter(k => b[k]).map(k => `<span class="ach-sum${b[k] < 0 ? ' neg' : ''}">${b[k] > 0 ? '+' : '−'}${fmt(Math.round(Math.abs(b[k])))}% ${STAT_INFO[k].icon} ${STAT_INFO[k].name}</span>`),
    ...Object.entries(perks).map(([k, v]) => `<span class="ach-sum">${PERKS[k].icon} ${PERKS[k].text(v)}</span>`)].join('');
  const installed = PATCHES.reduce((n, id) => n + patchLevel(id), 0), all = PATCHES.reduce((n, id) => n + patchMax(id), 0);
  setHTML($('fwHead'), `<div class="ach-title">💾 Firmware <span class="muted">v${FW_RINGS[top].v} · ${installed} / ${all} patch levels</span></div>
    <p class="muted fw-intro">Patches upgrade Scrappy itself, whatever parts it wears. Pay with 🔩 scrap and materials from the 🚚 Expedition Bay. Each boss of Chapter 2 opens the next ring.</p>
    <div class="ach-total">${total || '<span class="muted">Nothing installed yet. Pick a patch on the rings.</span>'}</div>`);
  setHTML($('fwRings'), fwRingsSVG(ui.fwSel));
  setHTML($('fwDrone'), droneSVG(droneLook(), 'fw'));
  setHTML($('fwSide'), patchCardHTML(ui.fwSel));
}
// The rings: v1.0 innermost. Nodes avoid the bottom of each ring, where its version label sits.
const FW_R = [100, 155, 210, 265], FW_GAP = 26, FW_NR = 19;   // ring radii, gap at the bottom (degrees), node radius
function fwRingsSVG(sel) {
  const rings = FW_RINGS.map((R, i) => {
    const open = ringOpen(state, i), r = FW_R[i], ids = PATCHES.filter(id => FIRMWARE[id].ring === i), n = ids.length;
    const nodes = ids.map((id, k) => {
      const a = (90 + FW_GAP + (n > 1 ? k * (360 - 2 * FW_GAP) / (n - 1) : 180)) * Math.PI / 180;
      const x = 200 + r * Math.cos(a), y = 200 + r * Math.sin(a), P = FIRMWARE[id], l = patchLevel(id), max = patchMax(id);
      const why = patchBlock(id), st = !open ? 'locked' : why === 'max' ? 'max' : !why ? 'ready' : l ? 'part' : 'short';
      // Level progress: an arc around the node plus a badge beside it (both only on multi-level patches).
      // Nodes on neighbouring rings line up, so the badge sits along the ring, pointing away from the bottom gap.
      const arc = max > 1 && l ? `<circle class="fw-arc" r="${FW_NR}" pathLength="100" stroke-dasharray="${l / max * 100} 100" transform="rotate(-90)"/>` : '';
      const dir = k < (n - 1) / 2 ? 1 : -1, bx = -Math.sin(a) * dir * (FW_NR + 12), by = Math.cos(a) * dir * (FW_NR + 12);
      const lv = max > 1 && open ? `<g class="fw-lv" transform="translate(${bx.toFixed(1)} ${by.toFixed(1)})"><rect x="-15" y="-7" width="30" height="14" rx="7"/><text y="0.5">${l}/${max}</text></g>` : '';
      return `<g class="fw-node ${st} k-${P.kind}${sel === id ? ' sel' : ''}" data-action="fwSel" data-id="${id}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
        <title>${escapeAttr(P.name)}</title><circle class="fw-halo" r="${FW_NR + 6}"/><circle class="fw-nc" r="${FW_NR}"/>${arc}<text class="fw-ni" y="1">${open ? P.icon : '🔒'}</text>${lv}</g>`;
    }).join('');
    return `<circle class="fw-ring${open ? ' on' : ''}" cx="200" cy="200" r="${r}"/>
      <g class="fw-ver${open ? ' on' : ''}" transform="translate(200 ${200 + r})"><rect x="-22" y="-10" width="44" height="20" rx="10"/><text y="1">v${R.v}</text></g>${nodes}`;
  }).join('');
  // A soft glow behind the rings lifts them off the dark panel.
  const glow = `<defs><radialGradient id="fwGlow"><stop offset="0" stop-color="#5ee7ff" stop-opacity=".16"/><stop offset=".55" stop-color="#5ee7ff" stop-opacity=".05"/><stop offset="1" stop-color="#5ee7ff" stop-opacity="0"/></radialGradient></defs><circle cx="200" cy="200" r="300" fill="url(#fwGlow)"/>`;
  return `<svg class="fw-svg" viewBox="-110 -110 620 620" aria-label="Firmware rings">${glow}${rings}</svg>`;
}
function patchCardHTML(id) {
  if (!id) return '';
  const P = FIRMWARE[id], R = FW_RINGS[P.ring], open = ringOpen(state, P.ring), l = patchLevel(id), max = patchMax(id), Z = ZONES[R.zone];
  const head = `<div class="fw-card-head"><span class="fw-ci">${P.icon}</span><div><b>${P.name}</b><small>v${R.v} · ${KIND_NAME[P.kind]}</small></div>
    ${max > 1 ? `<span class="fw-lvl">${l} / ${max}</span>` : l ? '<span class="fw-lvl done">✓ Installed</span>' : ''}</div><p class="fw-flavour">${P.text}</p>`;
  if (!open) return `<div class="fw-card panel">${head}<p class="fw-lock">🔒 Beat ${Z.boss.icon} <b>${Z.boss.name}</b> to open Firmware v${R.v}.</p></div>`;
  let what = '';
  if (P.kind === 'key') {
    const pick = state.fw.key[id] ?? -1;
    what = `<div class="fw-opts">${P.opts.map((o, i) => `<button class="fw-opt${l && pick === i ? ' on' : ''}" ${l ? `data-action="fwKey" data-id="${id}" data-o="${i}"` : 'disabled'}>
      <b>${o.icon} ${o.name}</b><small>${keyOptText(o)}</small>${l && pick === i ? '<span class="fw-on">Active</span>' : ''}</button>`).join('')}</div>
      <p class="muted fw-note">${l ? 'Swap between them any time, for free.' : 'Install the socket, then pick one. You can swap later for free.'}</p>`;
  } else if (P.kind === 'stat') what = `<div class="fw-eff"><span class="muted">Now:</span> ${l ? patchEffect(id, l) : 'not installed'}</div>${l < max ? `<div class="fw-eff"><span class="muted">Next:</span> <b>${patchEffect(id, l + 1)}</b></div>` : ''}`;
  else what = `<div class="fw-eff">${patchEffect(id)}</div>${P.kind === 'hazard' ? hazardCard(P) : ''}`;
  let buy = '';
  if (l < max) {
    const c = patchCost(id, l + 1), poor = state.scrap < c.scrap;
    const mats = c.mats.map(m => {
      const have = state.exped.mats[m.mat] || 0, M = MAT[m.mat], short = have < m.n;
      const where = short ? `<small class="bay-bad">${routeOpen(M.zone) ? `Crawler route: ${ZONES[M.zone].icon} ${ZONES[M.zone].name}` : `beat ${ZONES[M.zone].boss.name} first`}</small>` : '';
      return `<div class="fw-mat${short ? ' short' : ''}"><span>${M.icon} ${M.name}</span><b>${fmt(have)} / ${m.n}</b>${where}</div>`;
    }).join('');
    const label = P.kind === 'stat' ? (l ? `⬆️ Upgrade to level ${l + 1}` : '💾 Install level 1') : P.kind === 'key' ? '💾 Install the socket' : '💾 Install';
    buy = `<div class="fw-cost"><div class="fw-mat${poor ? ' short' : ''}"><span>🔩 Scrap</span><b>${fmt(c.scrap)}</b></div>${mats}</div>
      <button class="primary wide" data-action="fwInstall" data-id="${id}" ${patchBlock(id) ? 'disabled' : ''}>${label}</button>`;
  } else if (P.kind !== 'key') buy = '<div class="bay-ok fw-done">✓ Fully installed</div>';
  return `<div class="fw-card panel">${head}${what}${buy}</div>`;
}
// Loot table for one stage: drop chance, what kinds of part, and rarity odds.
const pct = p => (p >= 0.1 ? (p * 100).toFixed(0) : p >= 0.01 ? (p * 100).toFixed(1) : (p * 100).toFixed(2)) + '%';
const SLOT_ORDER = ['arm', 'chassis', 'core', 'sensor', 'utility'];
// What a signature part would look like for the loot table: your best copy if you still have one,
// else a typical Refurbished one (the minimum) at the boss's part level.
function sigPreview(key) {
  const g = SIGNATURES[key];
  const owned = [...state.inv, ...Object.values(state.equipped)].filter(it => it && it.sig === key)
    .sort((a, b) => itemScore(b) - itemScore(a))[0];
  if (owned) return { it: owned, owned: true };
  const lvl = partLevel(g.zone * 10 + 10), stats = typicalStats(g.slot, SIG_MIN_RARITY, lvl, SIG_STAT_MULT * BAL.sigMult);
  const it = { slot: g.slot, r: SIG_MIN_RARITY, lvl, up: 0, stats, sig: key, name: g.name };
  if (g.dmg) it.dmg = g.dmg;
  return { it, owned: false };
}
// One line: how this part compares to what's equipped in its slot.
function vsEquipped(it, pre = '') {
  const cur = state.equipped[it.slot];
  if (cur === it) return '<div class="lt-vs muted">Equipped now</div>';
  if (!cur) return `<div class="lt-vs up">Fills your empty ${SLOTS[it.slot].name} slot</div>`;
  const a = itemScore(it), b = itemScore(cur);
  const p = b > 0 ? (a / b - 1) * 100 : a > 0 ? Infinity : 0;
  const cls = Math.abs(p) < 1 ? 'muted' : p > 0 ? 'up' : 'down';
  const verdict = Math.abs(p) < 1 ? 'About the same as'
    : `${p > 0 ? '▲' : '▼'} ${Number.isFinite(p) ? fmt(Math.abs(p)) + '% ' : ''}${p > 0 ? 'better than' : 'worse than'}`;
  return `<div class="lt-vs ${cls}">${pre}${verdict} your <span style="color:${RARITIES[cur.r].color}">${escapeHTML(cur.name)}${cur.up ? ' +' + cur.up : ''}</span></div>`;
}
// A signature part card. Found ones show the real part and its stats; unfound ones a silhouette and
// only the verdict, so the slot is always clear but the stats stay a surprise.
function sigCard(key, chance) {
  const g = SIGNATURES[key], found = state.sigsFound[key] || 0;
  const { it, owned } = sigPreview(key);
  const rar = RARITIES[it.r];
  const icon = `<div class="tile sig lt-sigtile${found ? '' : ' unknown'}" style="--rc:${rar.color}">
      <span class="ticon">${itemSVG(it)}</span>${found ? '' : '<span class="lt-q">?</span>'}
      ${it.dmg ? `<span class="tdmg" style="--dc:${DMG[it.dmg].color}">${dmgSVG(it.dmg)}</span>` : ''}</div>`;
  const sub = `${partSVG(g.slot)} ${SLOTS[g.slot].name}${g.dmg ? ` · <span style="color:${DMG[g.dmg].color}">${DMG[g.dmg].name}</span>` : ''}`;
  const stats = found
    ? `<div class="lt-sigsrc muted">${owned ? `Your best copy · <span style="color:${rar.color}">${rar.name}</span> L${it.lvl}${it.up ? ' +' + it.up : ''}` : `You salvaged it · a ${rar.name} one at L${it.lvl}:`}</div>
       <div class="tt-stats">${statLines(it, state.equipped[it.slot] === it ? undefined : state.equipped[it.slot])}</div>`
    : `<div class="perk">${perkText(key)}</div>
       <div class="lt-sigsrc muted">Not found yet · stats hidden until your first one</div>`;
  return `<div class="lt-sig${found ? ' found' : ''}">
    ${icon}
    <div class="lt-sigbody">
      <div class="lt-sighead"><b>${g.name}</b><span class="lt-pct">${pct(chance)}<small>per kill</small></span></div>
      <div class="lt-slot">${sub} · <span class="muted">${RARITIES[SIG_MIN_RARITY].name}+</span>${found ? ` · <span class="lt-found">found ×${fmt(found)}</span>` : ''}</div>
      ${stats}
      ${vsEquipped(it, found ? '' : `<span class="muted">As ${rar.name}:</span> `)}
    </div>
  </div>`;
}
// The regular stage a zone's loot table shows: where you are if you're in that zone, else the furthest
// stage reached there (rarity odds creep up a little each stage), else its first stage.
const lootStageOf = zi => {
  if (zoneOf(state.lvl) === zi && stageOf(state.lvl) < 10) return state.lvl;
  return Math.max(zi * 10 + 1, Math.min(zi * 10 + 9, state.maxLvl));
};
// `lvl` picks the zone and the view: the boss (stage 10) or the regular stages (any other).
export function lootModal(lvl = state.lvl) {
  lvl = Math.max(1, Math.min(MAX_LVL, lvl));
  if (stageOf(lvl) !== 10) lvl = lootStageOf(zoneOf(lvl));
  const zi = zoneOf(lvl), z = ZONES[zi], bossLvl = zi * 10 + 10;
  const tier = masteryTier(state.mastery[zi] || 0);
  const t = lootTable(lvl, stageOf(lvl) === 10 ? tier : 0);
  const bt = t.boss ? t : lootTable(bossLvl, tier);
  const find = calcStats().find;
  const elite = t.boss ? null : eliteOf(zi);
  const foe = t.boss ? `${z.boss.icon} ${z.boss.name} · stage 10`
    : `Stages 1–9 · ${z.enemies.map(e => e.icon).join(' ')}${elite ? ` · <span class="muted">★ ${elite.icon} ${elite.name} at stage ${ELITE_STAGE}</span>` : ''}`;
  const locked = (t.boss ? bossLvl : zi * 10 + 1) > state.maxLvl;

  // Zone tabs (they keep the Regular / Boss view), then the switch between the two.
  const tabs = ZONES.map((zz, i) => {
    const cls = (i === zi ? ' on' : '') + (i * 10 + 1 > state.maxLvl ? ' locked' : '');
    return `<button class="lt-ztab${cls}" data-action="lootStage" data-lvl="${t.boss ? i * 10 + 10 : lootStageOf(i)}" title="${zz.name}">
      <span class="lt-zicon">${zz.icon}</span><span class="lt-zname">${zz.name}</span></button>`;
  }).join('');
  const seg = `<div class="lt-seg">
    <button class="${t.boss ? '' : 'on'}" data-action="lootStage" data-lvl="${lootStageOf(zi)}">Regular stages</button>
    <button class="${t.boss ? 'on' : ''}" data-action="lootStage" data-lvl="${bossLvl}">${z.boss.icon} Boss</button>
  </div>`;

  // Part types: one card per slot; the arm card lists its damage types.
  const bySlot = {};
  for (const p of t.parts) (bySlot[p.slot] = bySlot[p.slot] || []).push(p);
  const cards = SLOT_ORDER.filter(s => bySlot[s]).map(slot => {
    const ps = bySlot[slot], total = ps.reduce((a, p) => a + p.chance, 0);
    const eq = state.equipped[slot];
    const dmgs = slot === 'arm' ? `<div class="lt-dmgs">${ps.map(p =>
      `<span class="lt-dmg" style="--dc:${DMG[p.dmg].color}" title="${DMG[p.dmg].name} Arm">${dmgSVG(p.dmg)}<b>${pct(p.chance)}</b></span>`).join('')}</div>` : '';
    return `<div class="lt-slotcard${slot === 'arm' ? ' arm' : ''}" style="--share:${(total * 100).toFixed(1)}%">
      <span class="lt-sicon">${partSVG(slot, slot === 'arm' ? DMG[ps[0].dmg].color : undefined, slot === 'arm' ? ps[0].dmg : undefined)}</span>
      <span class="lt-sname">${SLOTS[slot].name}</span>
      <b class="lt-spct">${pct(total)}</b>
      ${dmgs}
      <span class="lt-yours muted" title="Equipped">${eq ? `yours: <span style="color:${RARITIES[eq.r].color}">${RARITIES[eq.r].name}</span> L${eq.lvl}` : 'empty slot'}</span>
      <span class="lt-share"></span>
    </div>`;
  }).join('');

  // Rarity: one stacked bar, then a legend with the odds.
  const rs = t.rarities.map((p, i) => ({ p, i })).filter(x => x.p > 0);
  const stack = rs.map(({ p, i }) => `<span style="flex:${p} 0 0;background:${RARITIES[i].color}" title="${RARITIES[i].name} ${pct(p)}"></span>`).join('');
  const legend = rs.map(({ p, i }) => `<div class="lt-rar"><i style="background:${RARITIES[i].color}"></i><span style="color:${RARITIES[i].color}">${RARITIES[i].name}</span><b>${pct(p)}</b></div>`).join('');

  // Signature parts: always the zone boss's, so you can see what's waiting at stage 10.
  const each = bt.sigChance / bt.sigs.length;
  const sigs = `<section class="lt-col lt-sigs">
    <h3>✦ ${z.boss.icon} ${z.boss.name}'s signature parts</h3>
    <p class="muted lt-note">${t.boss ? `An <b>extra</b> drop on top of the normal part: ${pct(bt.sigChance)} per kill, either one.` : `Only the zone boss (stage 10) drops these: ${pct(bt.sigChance)} per kill.`}</p>
    ${bt.sigs.map(k => sigCard(k, each)).join('')}
    <div class="lt-mastery"><span>🏅 ${masteryLabel(zi)}</span>
      <span class="muted">Each tier (${MASTERY.join(' / ')} kills) raises boss rarity odds, item level and the signature chance.</span></div>
  </section>`;

  const dropTxt = t.boss ? '100%' : pct(dropChanceWith(t, find));
  const chips = `<div class="lt-chips">
    <div class="lt-chip"><span class="muted">Part drop per kill</span><b>${dropTxt}</b>${!t.boss && find ? `<small class="muted">${pct(t.dropChance)} + ${fmt(find)}% find</small>` : ''}</div>
    <div class="lt-chip"><span class="muted">Part level</span><b>L${partLevel(lvl, t.tier)}</b>${t.boss ? `<small class="muted">+${bossIlvl(t.tier)} for bosses (mastery adds more)</small>` : ''}</div>
    ${elite ? `<div class="lt-chip elite"><span class="muted">★ First defeat</span><b>${eliteBeaten(zi) ? `done · ${fmt(state.elites[zi])}×` : `${RARITIES[ELITE_MIN_RARITY].name}+`}</b><small class="muted">${eliteBeaten(zi) ? 'bonus collected' : `guaranteed, +${ELITE_ILVL} levels`}</small></div>` : ''}
  </div>`;
  const farmBtn = isCleared(lvl) && state.farm !== lvl ? `<button class="wide" data-action="farmAt" data-lvl="${lvl}">🔁 Farm ${t.boss ? z.boss.name : `stage ${stageOf(lvl)}`}</button>` : '';
  showModal(`<h2>🎁 Loot table</h2>
    <div class="lt-ztabs">${tabs}</div>
    ${seg}
    <p class="lt-foe">${foe}${locked ? ' · <span class="muted">🔒 not reached yet</span>' : ''}</p>
    ${chips}
    <div class="lt-grid">
      <section class="lt-col">
        <h3>What part drops</h3>
        <div class="lt-slots">${cards}</div>
        <h3>Rarity</h3>
        <div class="lt-stack">${stack}</div>
        <div class="lt-legend">${legend}</div>
        <p class="muted lt-note">Odds are per part dropped. Rarer parts have more stat lines: the slot's main stat plus random ones (${RARITIES.map((x, i) => `${x.name} ${lineCount(i)}`).join(' · ')}). Arms are split by damage type.${t.boss ? '' : ` Rarity odds improve a little each stage; shown for stage ${stageOf(lvl)}.`}</p>
      </section>
      ${sigs}
    </div>
    ${farmBtn}`, 'loot-box');
}
// ---- Outpost city view: the centre column shows the compound instead of the scene and cargo (the
// drone keeps fighting). The map's buildings open their own screens: Workshop (plan 4.1, retune and
// re-forge), Recycler (plan 4.2, fusing) and Cargo Depot (more cargo slots), each under its building
// card (plan 4.3).
// Phones (≤860px) show Cargo or Equipment under the scene, not both: style.css hides the other by .app[data-mtab].
export function setMobileTab(t) {
  document.querySelector('.app').dataset.mtab = t;
  document.querySelectorAll('.mtab').forEach(b => {
    const on = b.dataset.tab === t;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
}
// ui.view: 'explore' | 'outpost'; ui.opBld: null (the map) | 'workshop' | 'recycler' | 'depot' | 'hydro' | 'bay'.
const OP_PEEK = {
  hydro: ['🌱 Hydroponics', `Locked. Grow the last plants on Earth in here — beat ${ZONES[1].boss.icon} <b>${ZONES[1].boss.name}</b> to open it.`],
  bay: ['🚚 Expedition Bay', `Locked. The Comms Tower comes back online when ${ZONES[EXPED_ZONE].boss.icon} <b>${ZONES[EXPED_ZONE].boss.name}</b> falls: then send the Crawler out for materials.`],
};
// `id`: open the Workshop on that part. `bld`: 'map' | 'workshop' | 'recycler' (default: stay where you were).
export function showOutpost(id, bld) {
  if (id != null) { if (+id !== ui.wsSel) ui.wsTo = null; ui.wsSel = +id; bld = 'workshop'; }
  if (bld !== undefined) {
    if (bld === 'map' && ui.opBld) ui.opEnter = true;   // back from a building: the yard drops in again
    if (bld !== 'map' && bld !== ui.opBld) ui.opScreenEnter = true;   // a building's screen zooms in once
    ui.opBld = bld === 'map' ? null : bld;
  }
  setView('outpost');
  refreshOutpost();
}
export function showExplore() { setView('explore'); }
// The Workshop's re-forge target level (null: as far as it reaches). Cleared when another part is picked.
export function setForgeTarget(to) { ui.wsTo = to == null ? null : +to; }
// Esc steps back from a building to the map; returns whether it did anything.
export function outpostBack() {
  if (ui.view !== 'outpost' || !ui.opBld) return false;
  showOutpost(null, 'map');
  return true;
}
// ui.view: 'explore' | 'outpost' | 'ach' | 'fw' | 'wiki' | 'cl' — which page fills the centre column.
export function setView(v) {
  if ((ui.view || 'explore') === v) return;
  ui.view = v;
  const op = v === 'outpost';
  if (op) ui.opEnter = true;
  $('outpostView').hidden = !op;
  $('achView').hidden = v !== 'ach';
  $('fwView').hidden = v !== 'fw';
  $('wikiView').hidden = v !== 'wiki';
  $('clView').hidden = v !== 'cl';
  $('exploreView').hidden = v !== 'explore';
  $('exploreBtn').classList.toggle('active', v === 'explore');
  $('outpostBtn').classList.toggle('active', op);
  $('achBtn').classList.toggle('active', v === 'ach');
  $('fwBtn').classList.toggle('active', v === 'fw');
  $('wikiBtn').classList.toggle('active', v === 'wiki');
  $('clBtn').classList.toggle('active', v === 'cl');
  ui.opKey = null;
  // Phone layout scrolls .app as one page: a new tab starts at its top, not wherever the last one was.
  document.querySelector('.app').scrollTop = 0;
  if (v === 'explore') setHTML($('ribbon'), '<span>🧭</span>Explore');
  if (v === 'ach') { setHTML($('ribbon'), '<span>🏆</span>Achievements'); $('achView').scrollTop = 0; }
  if (v === 'fw') { setHTML($('ribbon'), '<span>💾</span>Firmware'); $('fwView').scrollTop = 0; }
  if (v === 'wiki') setHTML($('ribbon'), '<span>📖</span>Wiki');
  if (v === 'cl') { setHTML($('ribbon'), '<span>📋</span>Changelog'); $('clView').scrollTop = 0; }
}
export function opPeek(b, x, y) {
  const [title, text] = OP_PEEK[b];
  showMenu(`<div class="ctx-title">${title}</div><div class="op-peek">${text}</div>`, x, y);
}
// What the map shows for each plot.
function opInfo() {
  const cap = buildCap(state), bds = state.builds;
  const bld = b => {
    const l = state.outpost[b];
    return { name: BUILDINGS[b].name, lv: l, building: b in bds,
      canUp: !(b in bds) && l < cap && l < BUILD_MAX && state.scrap >= buildCost(l + 1) };
  };
  const workshop = bld('workshop'), recycler = bld('recycler'), depot = bld('depot'), sets = fuseGroups(state.inv, undefined, state.outpost.recycler).length;
  const hydro = { ...bld('hydro'), locked: !hydroOpen(state), alert: ripePlants() || '' };
  if (state.retune) workshop.alert = '!';
  if (sets) recycler.alert = sets;
  if (state.inv.length >= cargoMax(state)) depot.alert = '!';
  // A level that went up since the last look celebrates for a moment on the map.
  const now = Date.now(), seen = ui.opSeen || (ui.opSeen = { ...state.outpost });
  for (const [b, p] of [['workshop', workshop], ['recycler', recycler], ['depot', depot], ['hydro', hydro]]) {
    if (p.lv > seen[b]) ui.opBurst = { b, until: now + 2000 };
    seen[b] = p.lv;
    if (ui.opBurst && ui.opBurst.b === b && now < ui.opBurst.until) p.burst = true;
  }
  // Expedition Bay (plan C2.1): ! while the Crawler is home and idle; tyre tracks while it's out.
  const ex = state.exped, open = expedOpen(state);
  const bay = { name: 'Expedition Bay', locked: !open, away: !!(open && ex.run), alert: open && !ex.run ? '!' : '' };
  return { workshop, recycler, depot, dock: { name: 'Drone Dock' }, hydro, bay };
}
// The Recycler's picked parts (cargo ids); main.js edits it through these.
export const fuseSelection = () => (ui.fuseSel = ui.fuseSel || []);
export function setFuseSelection(ids) { ui.fuseSel = ids; if (ids.length) ui.fuseLast = null; }
// Re-rendered from renderPanels while open. The map SVG is only rebuilt when something drawn on it
// changes; scrap, timers and progress bars are set separately so the buttons under the cursor stay put.
function refreshOutpost() {
  if (state.retune && !ownedPart(state.retune.id)) chooseRetune(null);   // the part is gone: drop the offer
  const view = $('outpostView'), b = ui.opBld;
  if (!b) {
    const info = opInfo(), look = droneLook(), calm = reducedMotion(), key = JSON.stringify([info, look, calm]);
    if (ui.opKey !== key) {
      ui.opKey = key;
      // Buildings drop in only when you arrive, not when the map redraws for a change.
      const enter = ui.opEnter ? ' op-enter' : '';
      ui.opEnter = false;
      setHTML($('ribbon'), '<span>🏚️</span>Outpost');
      setHTML(view, `<div class="op-map${enter}" data-screen="opmap">${outpostMapSVG(info, look, calm)}
        <div class="op-hud op-title">🏚️ Scrapyard Outpost</div>
        <button class="op-hud op-away" data-action="openExplore" id="opAway" title="Back to Explore"></button>
        </div>`);
    }
    const z = ZONES[zoneOf(state.lvl)];
    setHTML($('opAway'), `<span class="op-dot"></span>Scrappy · ${z.icon} ${z.name} ${stageOf(state.lvl)}/10 <span class="op-go">🧭 Explore</span>`);
  } else if (b === 'bay') {
    ui.opKey = null;
    setHTML($('ribbon'), '<span class="op-crumb" data-action="opBack" title="Back to the Outpost (Esc)">🏚️ Outpost</span><span class="op-sep">›</span><span>🚚</span>Expedition Bay');
    const keep = ui.opScreenEnter || ui.bayTop ? 0 : view.querySelector('.op-main')?.scrollTop || 0;
    ui.bayTop = false;
    setHTML(view, bayHTML(ui.opScreenEnter));
    const main = view.querySelector('.op-main');
    if (main && keep) main.scrollTop = keep;
    ui.opScreenEnter = false;
  } else if (b === 'hydro') {
    ui.opKey = null;
    setHTML($('ribbon'), '<span class="op-crumb" data-action="opBack" title="Back to the Outpost (Esc)">🏚️ Outpost</span><span class="op-sep">›</span><span>🌱</span>Hydroponics');
    refreshGreenhouse(view, ui.opScreenEnter);
    ui.opScreenEnter = false;
  } else {
    ui.opKey = null;
    const B = BUILDINGS[b];
    setHTML($('ribbon'), `<span class="op-crumb" data-action="opBack" title="Back to the Outpost (Esc)">🏚️ Outpost</span><span class="op-sep">›</span><span>${B.icon}</span>${B.name}`);
    // A redraw (picking a part, spending scrap) keeps the scrolled lists where they were.
    const keep = ui.opScreenEnter ? [] : ['.op-main', '.ws-pick'].map(s => [s, view.querySelector(s)?.scrollTop || 0]);
    setHTML(view, opScreenHTML(b, ui.opScreenEnter));
    for (const [s, top] of keep) { const el = view.querySelector(s); if (el && top) el.scrollTop = top; }
    ui.opScreenEnter = false;
  }
  const sc = $('wsScrap');
  if (sc) sc.textContent = fmt(state.scrap);
  if (b === 'bay') bayTimers(view);
}
// ---- Hydroponics greenhouse (plan 5.1): the scene is built once per visit; the plots, the shelf and
// Scrappy's spot are swapped only when they change, and bars and countdowns are set in place, so the
// scene's animations keep running and the tray's buttons stay put under the cursor.
const STAGE_NAMES = ['', 'Sprout', 'Growing', 'Nearly there', 'Ripe'];
const ghSel = () => {
  const n = state.hydro.troughs.length;
  if (ui.ghSel != null && ui.ghSel >= n) ui.ghSel = null;
  return (ui.ghSel ??= Math.max(0, state.hydro.troughs.findIndex(t => t && plantProgress(t) >= 1)));
};
export function selectTrough(i) { ui.ghSel = i; }
on('harvest', (i, sp, n) => { ui.ghFx = { i, sp, n }; });
// Real seconds until a plant has grown `to` × its grow time, with the grow-lights' speed.
const growLeft = (t, to) => Math.ceil(Math.max(0, to * SEEDS[t.sp].grow - t.age) / growSpeed(state.outpost.hydro));
// The camera follows the scene box's shape (the tray below can squeeze it short and wide), so the
// troughs and Scrappy stay in frame; the vignette follows the camera.
function fitGreenhouse() {
  const box = $('ghScene'), svg = box && box.querySelector('.gh-svg');
  if (!svg) return;
  const vb = ghViewBox(box.clientWidth, box.clientHeight, state.hydro.troughs.length), [x, y, w, h] = vb.split(' ');
  if (svg.getAttribute('viewBox') === vb) return;
  svg.setAttribute('viewBox', vb);
  const v = $('ghVignette');
  if (v) { v.setAttribute('x', x); v.setAttribute('y', y); v.setAttribute('width', w); v.setAttribute('height', h); }
}
const ghResize = new ResizeObserver(fitGreenhouse);
function refreshGreenhouse(view, enter) {
  const h = state.hydro, n = h.troughs.length, sel = ghSel(), calm = reducedMotion(), look = droneLook(), sceneKey = JSON.stringify([look, calm, n]);
  if (!$('ghScene') || ui.ghSceneKey !== sceneKey) {
    ui.ghSceneKey = sceneKey;
    ui.ghPlotsKey = ui.ghShelfKey = ui.ghSeen = null;
    setHTML(view, `<div class="gh-screen${enter ? ' op-enter' : ''}">
      <div class="gh-house panel"><div class="gh-scene" id="ghScene">${greenhouseSVG(look, sel, n)}
        <button class="op-hud gh-back" data-action="opBack" title="Back to the Outpost (Esc)">◀ Outpost</button>
        <div class="op-hud gh-title">🌱 Greenhouse <small>· tap a trough</small></div>
        <button class="op-hud gh-bookbtn" data-action="ghBook" title="Every species and hybrid found">📗 Seed book <b id="ghBookN"></b></button></div></div>
      <div class="gh-bottom"><div class="panel gh-tray" id="ghTray"></div><div class="panel gh-store" id="ghStore"></div></div>
    </div>`);
    fitGreenhouse();
    ghResize.disconnect();
    ghResize.observe($('ghScene'));
  }
  // Plots: rebuilt when a plant changes stage, gets a nutrient pack, or the selection moves. A plant
  // that just reached a new stage pops up once.
  const now = h.troughs.map(t => (t ? t.sp + plantStage(t) : ''));
  const key = h.troughs.map((t, i) => now[i] + (t && t.fed ? 'f' : '') + (t && t.pollen ? 'p' : '')).join('|')
    + sel + '/' + state.outpost.hydro;
  if (ui.ghPlotsKey !== key) {
    const grew = ui.ghSeen ? now.map((k, i) => !!k && k !== ui.ghSeen[i]) : [];
    ui.ghSeen = now;
    ui.ghPlotsKey = key;
    $('ghPlots').innerHTML = plotsSVG(h.troughs, sel, grew, h.found, state.outpost.hydro);
    $('ghScrappy').style.transform = scrappyAt(sel, n);
    const t = h.troughs[sel];
    $('ghMist').style.display = t && plantStage(t) < 4 ? '' : 'none';
  }
  const shelfKey = JSON.stringify(h.sap);
  if (ui.ghShelfKey !== shelfKey) { ui.ghShelfKey = shelfKey; $('ghShelf').innerHTML = shelfSVG(h.sap, n); }
  h.troughs.forEach((t, i) => { const bar = $('ghBar' + i); if (t && bar) bar.setAttribute('width', (146 * Math.min(1, plantProgress(t))).toFixed(1)); });
  setHTML($('ghTray'), ghTrayHTML(sel));
  setHTML($('ghStore'), ghStoreHTML());
  const t = h.troughs[sel], left = $('ghLeft'), fill = $('ghFill');
  if (t && left) {
    const p = plantProgress(t);
    left.textContent = p < 1 ? `ripe in ${fmtTime(growLeft(t, 1))}` : 'ripe — it waits for you';
    fill.style.width = Math.min(100, p * 100) + '%';
  }
  if (ui.ghFx) { ghHarvestFx(ui.ghFx, calm); ui.ghFx = null; }
  const bn = $('ghBookN');
  if (bn) bn.textContent = `${h.found.length}/${Object.keys(SEEDS).length}`;
  if (ui.ghFound) { showModal(ghFoundHTML(ui.ghFound)); ui.ghFound = null; }
}
on('hybrid', (k, first) => { if (first) ui.ghFound = k; });
// A new hybrid: its silhouette fills in with colour.
function ghFoundHTML(k) {
  const S = SEEDS[k], [a, b] = S.parents;
  return `<div class="gh-found"><svg width="0" height="0" style="position:absolute">${GH_DEFS}</svg>
    <div class="gh-kick">🧬 New hybrid</div>${bookPlantSVG(k)}<h2>${S.name}</h2>
    <p class="muted">${SEEDS[a].icon} ${SEEDS[a].name} × ${SEEDS[b].icon} ${SEEDS[b].name} · grows in ${fmtTime(S.grow)}</p>
    <p>Graft: <b class="gh-hy">${S.perk}</b> <span class="muted">(both at ${Math.round(HYBRID_GRAFT * 100)}%)</span></p>
    <p class="muted ws-note">Added to the 📗 seed book: +${BOOK_SCRAP}% Scrap Gain.</p></div>`;
}
// The seed book (plan 5.3): every species and hybrid, found ones drawn, the rest as silhouettes with a hint.
export function bookModal() {
  const h = state.hydro, all = Object.keys(SEEDS);
  const card = k => {
    const S = SEEDS[k], got = h.found.includes(k), hy = isHybrid(k);
    const hint = hy ? S.hint : S.vault ? 'Vault G' : `Drops in ${ZONES[S.zone].icon} ${ZONES[S.zone].name}`;
    return `<div class="gh-card${got ? '' : ' unk'}${hy ? ' hyb' : ''}${isVault(k) ? ' vlt' : ''}" title="${escapeAttr(got ? `${S.name}: ${S.perk}` : hint)}">
      ${bookPlantSVG(k)}<span class="nm">${got ? `${S.icon} ${S.name}` : '???'}</span><span class="ds">${got ? S.perk : hint}</span></div>`;
  };
  // Vault G (plan 5.4): locked until The Meltdown falls, then its Precursor plants and their hybrids.
  const meltdown = ZONES[VAULT_ZONE].boss;
  const lock = `<div class="gh-card vault" title="Beat ${escapeAttr(meltdown.name)} to open Vault G"><div class="lock">🔒</div><span class="nm">Vault G</span><span class="ds">Beat ${meltdown.icon} ${meltdown.name}</span></div>`;
  const vaultKeys = all.filter(isVault);
  showModal(`<svg width="0" height="0" style="position:absolute">${GH_DEFS}</svg>
    <h2>📗 Seed book</h2>
    <p class="muted">${h.found.length} of ${all.length} found · each one adds <b>+${BOOK_SCRAP}%</b> Scrap Gain (now +${fmt(bookScrap(state))}%).
      Cross two different plants in neighbouring troughs to find hybrids.</p>
    <div class="ws-label">Plants</div><div class="gh-book">${BASE_SEEDS.map(card).join('')}</div>
    <div class="ws-label">Hybrids</div><div class="gh-book">${all.filter(k => isHybrid(k) && !isVault(k)).map(card).join('')}</div>
    <div class="ws-label">Vault G <span class="muted">· Precursor seeds: they only cross with each other</span></div>
    <div class="gh-book">${vaultOpen(state) || h.vault ? vaultKeys.map(card).join('') : lock.repeat(vaultKeys.length)}</div>`, 'book-box');
}
// Sap droplets arc from the trough to its jar, and the jar bumps as they land.
function ghHarvestFx({ i, sp, n }, calm) {
  if (calm) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = harvestFxSVG(i, sp, n, state.hydro.troughs.length);
  $('ghFx').append(g);
  g.querySelectorAll('circle[data-delay]').forEach(c =>
    setTimeout(() => c.querySelectorAll('animateMotion, animate').forEach(a => a.beginElement()), +c.dataset.delay));
  setTimeout(() => {
    const jar = document.querySelector(`#ghShelf [data-jar="${jarOf(sp)}"]`);
    if (jar) { jar.classList.remove('bump'); void jar.getBBox(); jar.classList.add('bump'); }
  }, 900 + n * 110);
  setTimeout(() => g.remove(), 1700 + n * 110);
}
function ghTrayHTML(sel) {
  const h = state.hydro, t = h.troughs[sel], n = `0${sel + 1}`;
  if (!t) {
    const seeds = Object.entries(h.seeds).filter(([, c]) => c > 0);
    return `<h3>🪴 Trough ${n} · empty</h3><p class="gh-sub">Plant a seed. It grows in real time, even while you're away.</p>
      <div class="gh-row">${seeds.length
        ? seeds.map(([k, c]) => `<button data-action="ghPlant" data-i="${sel}" data-sp="${k}">${SEEDS[k].icon} Plant ${SEEDS[k].name} <span class="gh-n">×${c}</span></button>`).join('')
        : '<span class="muted">No seeds in the pouch. A harvest gives the seed back, sometimes a spare.</span>'}</div>`;
  }
  const S = SEEDS[t.sp], st = plantStage(t), z = ZONES[S.zone];
  const from = isHybrid(t.sp) ? `🧬 ${S.parents.map(p => SEEDS[p].name).join(' × ')}` : S.vault ? '🔐 Vault G' : `${z.icon} ${z.name}`;
  // Cross odds with each neighbour (plan 5.3; 5.4: the building level and a pollen pack raise them)
  const odds = Math.round(crossOdds(t, state.outpost.hydro) * 100);
  const cross = isHybrid(t.sp) ? '<div class="muted">Hybrids don\'t cross again.</div>'
    : troughNB(h.troughs.length).filter(p => p.includes(sel)).map(p => {
      const o = h.troughs[p[0] === sel ? p[1] : p[0]], j = p[0] === sel ? p[1] : p[0];
      if (!o) return `<div class="muted">Trough 0${j + 1} is empty</div>`;
      if (!canCross(t.sp, o.sp)) return `<div class="muted">${SEEDS[o.sp].icon} ${SEEDS[o.sp].name}: ${o.sp === t.sp ? 'same plant' : isHybrid(o.sp) ? 'a hybrid' : S.vault ? 'not a Vault G plant' : 'a Vault G plant'}, no cross</div>`;
      const k = hybridOf(t.sp, o.sp);
      return `<div class="gh-x">🧬 ${odds}% with ${SEEDS[o.sp].icon} ${SEEDS[o.sp].name} → ${h.found.includes(k) ? SEEDS[k].name : '???'}</div>`;
    }).join('');
  // Nutrient packs (plan 5.4): one of each per planting, paid in scrap.
  const pack = k => {
    const P = PACKS[k], used = k === 'grow' ? t.fed : t.pollen, c = packCost(k, state);
    if (k === 'pollen' && isHybrid(t.sp)) return '';
    if (used) return `<span class="gh-pack used" title="${escapeAttr(P.text)}">${P.icon} ${P.name} ✓</span>`;
    if (k === 'grow' && st >= 4) return '';
    return `<button class="mini" data-action="ghFeed" data-i="${sel}" data-k="${k}" title="${escapeAttr(`${P.text}. One per planting.`)}" ${canFeed(sel, k) ? '' : 'disabled'}>${P.icon} ${P.name} <span class="gh-n">🔩${fmt(c)}</span></button>`;
  };
  return `<h3>${S.icon} ${S.name} <span class="gh-zone">${from}</span></h3>
    <p class="gh-sub">${STAGE_NAMES[st]} · <span id="ghLeft"></span></p>
    <div class="gh-bar"><div class="fill${st >= 4 ? ' ready' : ''}" id="ghFill"></div></div>
    <p class="gh-perk">Its sap will graft <b>${S.perk}</b> onto a part <span class="muted">· 🛠️ Workshop → 🌿 Graft</span></p>
    <div class="gh-cross"><span class="muted">On harvest it may cross with its neighbours:</span>${cross}</div>
    <div class="gh-row gh-packs"><span class="muted">🧺 Nutrients:</span>${pack('grow')}${pack('pollen')}</div>
    <div class="gh-row">${st >= 4 ? `<button class="primary" data-action="ghHarvest" data-i="${sel}">🌿 Harvest</button>` : ''}
      <button class="ghost mini gh-dig" data-action="ghDig" data-i="${sel}">Dig up (keep the seed)</button></div>`;
}
function ghStoreHTML() {
  const h = state.hydro, list = (o, empty, unit) => {
    const rows = Object.entries(o).filter(([, c]) => c > 0);
    return rows.length
      ? rows.map(([k, c]) => `<div class="gh-item"><span class="gh-sw" style="--c:${SEEDS[k].color}"></span>${SEEDS[k].icon} ${SEEDS[k].name}${unit}<b>${fmt(c)}</b></div>`).join('')
      : `<p class="muted ws-note">${empty}</p>`;
  };
  return `<div class="panel-head">🫘 Seeds &amp; sap</div><div class="gh-body">
    ${buildingHTML('hydro')}
    <div class="ws-label">Seed pouch</div>${list(h.seeds, 'Empty — every seed is in the soil.', '')}
    <div class="ws-label">Sap</div>${list(h.sap, 'Harvest a ripe plant for its sap.', ' sap')}
    ${Object.keys(h.sap).length ? `<p class="muted ws-note">🌿 Graft it at the 🛠️ Workshop: ${GRAFT_SAP} sap of one plant puts its perk into a part.</p>` : ''}
  </div>`;
}
// ---- Expedition Bay (plan C2.1): three tabs — the Crawler (plan a run, or watch it), its upgrades, and
// Signal contacts. Storage sits on the left with the Bay. The HTML only changes when something it shows
// changes; countdowns, bars and the Crawler's spot on the route are set in place by bayTimers(), so a
// <select> or a button under the cursor stays put.
const MATZ = id => MATERIALS.findIndex(m => m.id === id);
const matName = z => `${MATERIALS[z].icon} ${MATERIALS[z].name}`;
const openRoutes = () => ZONES.map((_, z) => z).filter(routeOpen);
const seedOfZoneSafe = z => BASE_SEEDS.find(k => SEEDS[k].zone === z);
// The plan on the planner: the last run's (or the best full-haul route), kept in ui while you pick.
export function bayPlan() {
  const ex = state.exped, routes = openRoutes(), mods = ex.mods;
  if (!ui.bayPlan) {
    const l = ex.last, best = [...routes].reverse().find(z => routePlating(z) <= mods.plating) ?? routes[0];
    ui.bayPlan = l ? { ...l, tools: [...l.tools] } : { z: best, len: 'mid', tools: ['drill'] };
  }
  const p = ui.bayPlan;
  if (!routes.includes(p.z)) p.z = routes[routes.length - 1];
  p.tools = p.tools.filter(t => t !== 'jars' || seedOfZoneSafe(p.z)).slice(0, toolSockets(mods));
  return p;
}
export function setBayTab(t) { if (ui.bayTab !== t) ui.bayTop = true; ui.bayTab = t; }
const BAY_TABS = [
  ['crawler', '🚚 Crawler'],
  ['upgrades', '🧰 Upgrades'],
  ['contacts', '📡 Contacts'],
];
function bayHTML(enter) {
  const ex = state.exped, tab = ui.bayTab || 'crawler';
  const canUp = Object.keys(MODULES).filter(canUpgradeModule).length, trades = Object.keys(ex.trades).length;
  const badge = { crawler: ex.run ? '<span class="bay-tb busy">out</span>' : '<span class="bay-tb">ready</span>',
    upgrades: canUp ? `<span class="bay-tb">${canUp}</span>` : '', contacts: trades ? `<span class="bay-tb busy">${trades}</span>` : '' };
  const tabs = BAY_TABS.map(([k, name]) => `<button class="bay-tab${tab === k ? ' on' : ''}" data-action="bayTab" data-t="${k}">${name}${badge[k]}</button>`).join('');
  const body = tab === 'upgrades' ? bayUpgradesHTML() : tab === 'contacts' ? bayContactsHTML() : ex.run ? bayRunHTML() : bayPlannerHTML();
  return `<div class="op-screen bay-screen${enter ? ' op-enter' : ''}" data-screen="bay">
    <div class="op-side">
      <button class="ghost op-back" data-action="opBack">◀ Back to the Outpost</button>
      <div class="op-stage">${buildingSVG('bay', false, 0, { away: !!ex.run })}</div>
      ${bayStorageHTML()}
    </div>
    <div class="op-main panel">
      <div class="bay-tabs">${tabs}</div>
      ${body}
    </div>
  </div>`;
}
// Storage: every material you have or can get, with where it comes from.
function bayStorageHTML() {
  const ex = state.exped, routes = openRoutes();
  const rows = MATERIALS.map((m, z) => {
    const n = ex.mats[m.id] || 0;
    if (!n && !routes.includes(z)) return '';
    return `<div class="bay-st${n ? '' : ' none'}" title="${escapeAttr(`${m.name}: from ${ZONES[z].name}`)}"><span>${m.icon} ${m.name}</span><small>${ZONES[z].icon}</small><b>${fmt(n)}</b></div>`;
  }).join('');
  return `<div class="op-bld bay-storage"><div class="op-bld-head"><b>📦 Storage</b><span class="muted">🔩 <b id="wsScrap"></b></span></div>
    ${rows}<p class="muted bay-hint">Each zone has its own material. The Crawler brings it back; bosses and elites drop a little too.</p></div>`;
}
// A route's status in plain words: full haul, or how much it loses and why.
function routeStatus(z, plating) {
  const need = routePlating(z), f = routeFactor(z, plating);
  if (f >= 1) return `<span class="bay-ok">✓ Full haul${f > 1 ? ` +${Math.round((f - 1) * 100)}%` : ''}</span>`;
  return `<span class="bay-bad">⚠ ${Math.round(f * 100)}% haul · needs 🛡️ Plating ${need}</span>`;
}
// What a run brings back, as a list of rows.
function haulRows(p, z) {
  const rows = [[matName(z), `~${fmt(Math.round(p.n))}`, true]];
  if (p.caches) rows.push(['🎁 Sealed caches (Prototype+ parts)', `~${p.caches.toFixed(1)}`]);
  if (p.seeds) rows.push([`🌱 ${SEEDS[seedOfZoneSafe(z)].name} seeds`, `~${p.seeds.toFixed(1)}`]);
  if (p.signals) rows.push(['📶 Signals (new contacts)', p.signals < 1 ? `${Math.round(p.signals * 100)}% chance` : `~${p.signals.toFixed(1)}`]);
  return rows.map(([k, v, main]) => `<div class="bay-hr${main ? ' main' : ''}"><span>${k}</span><b>${v}</b></div>`).join('');
}
function bayPlannerHTML() {
  const ex = state.exped, mods = ex.mods, plan = bayPlan(), sockets = toolSockets(mods);
  const routes = openRoutes().map(z => `<button class="bay-route-btn${plan.z === z ? ' on' : ''}" data-action="bayZone" data-z="${z}">
      <span class="bay-rm">${MATERIALS[z].icon}</span><span class="bay-rt"><b>${MATERIALS[z].name}</b><small>${ZONES[z].icon} ${ZONES[z].name}</small>${routeStatus(z, mods.plating)}</span></button>`).join('');
  const lens = RUN_LENGTHS.map(r => {
    const n = Math.round(runPreview(plan.z, r.id, plan.tools).n);
    return `<button class="bay-len${plan.len === r.id ? ' on' : ''}" data-action="bayLen" data-len="${r.id}"><b>${r.name}</b><span>${fmtTime(routeTime(r.id))}</span><small>~${n} ${MATERIALS[plan.z].icon}</small></button>`;
  }).join('');
  const tools = Object.entries(TOOLS).map(([k, T]) => {
    const on = plan.tools.includes(k), noSeed = k === 'jars' && !seedOfZoneSafe(plan.z), full = !on && plan.tools.length >= sockets;
    const off = full || noSeed;
    const note = noSeed ? 'No plants grow on this route.' : '';
    return `<button class="bay-tool${on ? ' on' : ''}" data-action="bayTool" data-t="${k}" ${off && !on ? 'disabled' : ''} title="${full ? 'Both slots are full: untick a tool first' : ''}">
      <span class="bay-check">${on ? '✓' : ''}</span><span><b>${T.icon} ${T.name}</b><small>${note || T.text}</small></span></button>`;
  }).join('');
  const slots = Array.from({ length: sockets }, (_, i) => `<span class="bay-slot${plan.tools[i] ? ' on' : ''}">${plan.tools[i] ? TOOLS[plan.tools[i]].icon : ''}</span>`).join('');
  const p = runPreview(plan.z, plan.len, plan.tools);
  const warn = p.factor < 1 ? `<p class="bay-warn">⚠ This route is too rough for the Crawler's armour: it only brings back <b>${Math.round(p.factor * 100)}%</b>.
    Upgrade 🛡️ Plating to level ${routePlating(plan.z)} in <a data-action="bayTab" data-t="upgrades">🧰 Upgrades</a>, or pick a route marked ✓.</p>` : '';
  return `<p class="bay-intro">Send the Crawler to a zone you've beaten. It drives out, scavenges, and brings back that zone's material, even while you're away.</p>
    <div class="bay-step"><span class="bay-n">1</span>Where to?</div><div class="bay-routes">${routes}</div>
    <div class="bay-step"><span class="bay-n">2</span>How long?</div><div class="bay-lens">${lens}</div>
    <div class="bay-step"><span class="bay-n">3</span>Pack tools <span class="bay-slots">${slots}</span><span class="muted bay-sub">${plan.tools.length} of ${sockets} slots</span></div>
    <div class="bay-tools">${tools}</div>
    <div class="bay-sum"><div class="bay-sum-head">Expected haul from ${ZONES[plan.z].icon} ${ZONES[plan.z].name} · back in ${fmtTime(routeTime(plan.len))}</div>
      ${haulRows(p, plan.z)}${warn}
      <button class="primary wide" data-action="baySend">🚚 Send the Crawler</button></div>`;
}
function bayRunHTML() {
  const r = state.exped.run, Z = ZONES[r.z], p = runPreview(r.z, r.len, r.tools, r.mods);
  const tools = r.tools.length ? r.tools.map(t => `${TOOLS[t].icon} ${TOOLS[t].name}`).join(' · ') : 'no tools';
  return `<p class="bay-intro">The Crawler is out on a run. When it's back, the haul goes straight into 📦 Storage and you can send it again.</p>
    <div class="bay-run">
      <div class="bay-trip"><span class="bay-end">🏚️<small>Outpost</small></span>
        <div class="bay-track"><div class="bay-crawler" id="bayCrawler">${crawlerSVG(true)}</div></div>
        <span class="bay-end">${Z.icon}<small>${Z.name}</small></span></div>
      <div class="bay-run-head"><b id="bayLeg"></b><span>back in <b data-run-left></b></span></div>
      <div class="op-progress"><div class="bar"><div class="fill" data-run-fill></div></div></div>
    </div>
    <div class="bay-sum"><div class="bay-sum-head">Expected haul · ${tools}</div>${haulRows(p, r.z)}</div>`;
}
function bayUpgradesHTML() {
  const ex = state.exped, mods = ex.mods;
  const cards = Object.entries(MODULES).map(([k, M]) => {
    const l = mods[k];
    let next;
    if (l >= MODULE_MAX) next = '<div class="bay-ok">✓ Fully upgraded</div><div></div><div></div>';
    else {
      const c = moduleCost(k, l + 1), z = MATZ(c.mat), have = ex.mats[c.mat] || 0, short = have < c.n, poor = state.scrap < c.scrap;
      const where = short ? `<small class="bay-bad">Need ${c.n - have} more: ${routeOpen(z) ? `send the Crawler to ${ZONES[z].icon} ${ZONES[z].name}` : `beat ${ZONES[z].boss.icon} ${ZONES[z].boss.name} first`}.</small>` : '';
      next = `<div class="bay-next"><span class="muted">Next level:</span> ${M.perk(l + 1)}</div>
        <div class="bay-cost-box"><div class="bay-cost"><span class="${poor ? 'bay-bad' : ''}">🔩 ${fmt(c.scrap)}</span><span class="${short ? 'bay-bad' : ''}">${MATERIALS[z].icon} ${have}/${c.n} ${MATERIALS[z].name}</span></div>${where}</div>
        <button class="primary wide" data-action="bayMod" data-m="${k}" ${canUpgradeModule(k) ? '' : 'disabled'}>⬆️ Upgrade to level ${l + 1}</button>`;
    }
    const pips = Array.from({ length: MODULE_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
    return `<div class="bay-card" style="--rows:6"><div class="bay-card-head"><b>${M.icon} ${M.name}</b><span class="bay-pips">${pips}</span></div>
      <div class="bay-role">${M.role}</div><div class="bay-now"><span class="muted">Now:</span> ${l ? M.perk(l) : 'not upgraded yet'}</div>${next}</div>`;
  }).join('');
  return `<p class="bay-intro">Make the Crawler better with scrap and materials. Upgrades take effect on the next run.</p>
    <div class="bay-cards">${cards}</div>`;
}
function bayContactsHTML() {
  const ex = state.exped, routes = openRoutes();
  const cards = ex.contacts.map(c => {
    const C = CONTACTS[c], t = ex.trades[c], favs = C.fav.filter(z => z < ZONES.length);
    let body;
    if (t) {
      body = `<div></div><div class="op-progress"><span>📦 Delivering <b>${t.n} ${matName(t.z)}</b> · <b data-trade-left="${c}"></b> left</span>
        <div class="bar"><div class="fill" data-trade-fill="${c}"></div></div></div>`;
    } else {
      const pick = routes.includes(ex.pick[c]) ? ex.pick[c] : (C.fav.find(z => routes.includes(z)) ?? routes[routes.length - 1]);
      const price = tradePrice(c), opts = routes.map(z => `<option value="${z}"${z === pick ? ' selected' : ''}>${matName(z)}${C.fav.includes(z) ? ' ★' : ''}</option>`).join('');
      const have = C.wants === 'scrap' ? '' : `<small class="${price.ok ? 'muted' : 'bay-bad'}">you have ${fmt(price.have)}</small>`;
      body = `<div class="bay-deal">
          <div class="bay-give"><span class="muted">You give</span><b class="${price.ok ? '' : 'bay-bad'}">${price.text}</b>${have}</div>
          <div class="bay-arrow">→</div>
          <div class="bay-give"><span class="muted">You get, in ${fmtTime(C.time)}</span><b>${tradeGives(c, pick)}×</b><select data-trade-pick="${c}">${opts}</select></div>
        </div>
        <button class="primary wide" data-action="bayTrade" data-c="${c}" data-z="${pick}" ${price.ok ? '' : 'disabled'}>📡 Send the trade</button>`;
    }
    const fav = `<div class="bay-fav">${favs.length ? `★ Pays ×${FAV_BONUS} for ${favs.map(matName).join(', ')}` : ''}</div>`;
    return `<div class="bay-card" style="--rows:5"><div class="bay-card-head"><b>${C.icon} ${C.name}</b></div>
      <div class="muted bay-c-text">${C.text}</div>${fav}${body}</div>`;
  }).join('');
  const left = Object.keys(CONTACTS).length - ex.contacts.length;
  return `<p class="bay-intro">Other machines are still out there. Trade them things you have spare for the material you're short on. One trade per contact at a time.</p>
    ${ex.boost ? `<p class="bay-boost">📶 Strong signal: your next trade pays <b>+${Math.round((BOOST_BONUS - 1) * 100)}%</b>.</p>` : ''}
    <div class="bay-cards">${cards}</div>
    ${left ? `<p class="muted bay-hint">📶 ${left} more contact${left > 1 ? 's' : ''} on the air. Pack the Signal Booster on a Crawler run to find them.</p>` : ''}`;
}
// Countdowns, bars and the Crawler's spot: out to the zone for the first half, home for the second.
function bayTimers(view) {
  const ex = state.exped, r = ex.run;
  if (r) {
    const p = Math.min(1, Math.max(0, 1 - r.left / r.time)), home = p > 0.5, pos = home ? 2 - 2 * p : 2 * p;
    const cr = $('bayCrawler');
    if (cr) { cr.style.left = (pos * 100).toFixed(2) + '%'; cr.classList.toggle('home', home); }
    const leg = $('bayLeg');
    if (leg) leg.textContent = home ? `Heading home from ${ZONES[r.z].name}` : `On the way to ${ZONES[r.z].name}`;
    for (const el of view.querySelectorAll('[data-run-left]')) el.textContent = fmtTime(Math.max(0, Math.ceil(r.left)));
    for (const el of view.querySelectorAll('[data-run-fill]')) el.style.width = (p * 100).toFixed(1) + '%';
  }
  for (const el of view.querySelectorAll('[data-trade-left]')) {
    const t = ex.trades[el.dataset.tradeLeft];
    if (t) el.textContent = fmtTime(Math.max(0, Math.ceil(t.left)));
  }
  for (const el of view.querySelectorAll('[data-trade-fill]')) {
    const c = el.dataset.tradeFill, t = ex.trades[c];
    if (t) el.style.width = (100 - Math.max(0, t.left) / CONTACTS[c].time * 100) + '%';
  }
}
// A building's screen: its picture and card on the left, its tools on the right.
function opScreenHTML(b, enter) {
  const building = b in state.builds;
  const tools = b === 'workshop' ? workshopHTML() : b === 'depot' ? depotHTML() : recyclerHTML();
  return `<div class="op-screen${enter ? ' op-enter' : ''}" data-screen="${b}">
    <div class="op-side">
      <button class="ghost op-back" data-action="opBack">◀ Back to the Outpost</button>
      <div class="op-stage">${buildingSVG(b, building, state.outpost[b])}<span class="op-stage-lv">LV ${state.outpost[b]}</span></div>
      ${buildingHTML(b)}
    </div>
    <div class="op-main panel">
      <p class="ws-scrap">🔩 <b id="wsScrap"></b> scrap${b === 'workshop' ? ` · re-forge reaches <b>L${reforgeCap(state)}</b> (furthest stage + Workshop level)` : ''}</p>
      ${tools}
    </div>
  </div>`;
}
// A building's card at the top of its tab: level, perks, and the next upgrade or its progress.
function buildingHTML(b) {
  const B = BUILDINGS[b], l = state.outpost[b], cap = buildCap(state);
  const perks = list => list.map(p => `<li>${p}</li>`).join('');
  let action;
  if (l >= BUILD_MAX) action = '<div class="muted ws-note">Fully upgraded.</div>';
  else if (l >= cap) {
    const z = ZONES.findIndex((_, i) => !(state.mastery[i] > 0));
    action = `<div class="muted ws-note">🔒 Level ${l + 1} needs one more boss beaten${z >= 0 ? ` — ${ZONES[z].boss.icon} ${ZONES[z].boss.name}` : ''}.</div>`;
  } else {
    const c = buildCost(l + 1);
    action = `<div class="op-next"><span class="muted">Level ${l + 1}:</span><ul>${perks(B.perks(l + 1))}</ul></div>
      <button class="primary wide" data-action="opBuild" data-b="${b}" ${state.scrap < c ? 'disabled' : ''}>🏗️ Upgrade (🔩${fmt(c)})</button>`;
  }
  return `<div class="op-bld"><div class="op-bld-head"><b>${B.icon} ${B.name} · level ${l}</b><span class="muted">max ${cap} (bosses beaten)</span></div>
    ${l ? `<ul>${perks(B.perks(l))}</ul>` : ''}${action}</div>`;
}
// What the offered type does in the frontier zone: who's weak to it, who resists it.
function retuneMatch(dmg) {
  const z = zoneOf(state.maxLvl), boss = ZONES[z].boss;
  const foes = [...ZONES[z].enemies, eliteOf(z), boss], sts = stagesWeakTo(dmg);
  const weak = foes.filter(e => e.weak === dmg), res = foes.filter(e => e.resist === dmg);
  const icons = list => list.map(e => `<span title="${escapeAttr(e.name)}">${e.icon}</span>`).join(' ');
  return `<div class="ws-match">${ZONES[z].icon} ${ZONES[z].name}:</div>
    ${boss.weak === dmg ? `<div class="ws-match good">👑 ${boss.name} is weak to it</div>` : ''}
    ${sts.length ? `<div class="ws-match good">×${BAL.weakMult} on stage${sts.length > 1 ? 's' : ''} ${sts.join(' & ')}</div>` : ''}
    ${weak.length ? `<div class="ws-match good">×${BAL.weakMult} vs ${icons(weak)}</div>` : sts.length ? '' : '<div class="ws-match muted">No weak spots here</div>'}
    ${res.length ? `<div class="ws-match bad">×0.6 vs ${icons(res)}</div>` : ''}`;
}
function wsPartHead(it) {
  const rar = RARITIES[it.r], on = Object.values(state.equipped).includes(it);
  return `<div class="ws-head">${tileHTML(it, '', ' still ws-big')}
    <div><div class="ws-name" style="color:${rar.color}">${escapeHTML(it.name)}${it.up ? ' +' + it.up : ''}</div>
    <div class="muted ws-sub">${rar.name} ${SLOTS[it.slot].name} · L${it.lvl}${on ? ' · <b>Equipped</b>' : ''}${it.rt ? ` · retuned ${it.rt}×` : ''}</div></div></div>`;
}
// Workshop tools (plan 4.1): pick a part, then Retune (arms) or Re-forge. A paid retune waiting for
// its pick takes over the panel until the player chooses.
function workshopHTML() {
  const r = state.retune, head = '';
  if (r) {
    const it = ownedPart(r.id);
    const card = d => `<button class="ws-offer" data-action="wsChoose" data-dmg="${d}" style="--dc:${DMG[d].color}">
        <span class="ws-oicon">${dmgSVG(d)}</span><b>${DMG[d].name}</b>${retuneMatch(d)}</button>`;
    return `${head}${wsPartHead(it)}
      <h3>🎲 Pick a damage type</h3>
      <div class="ws-offers">${r.opts.map(card).join('')}</div>
      <button class="ghost wide" data-action="wsChoose" data-dmg="">Keep ${DMG[it.dmg].icon} ${DMG[it.dmg].name}</button>
      <p class="muted ws-note">The scrap is already spent — keeping the current type is still a retune.</p>`;
  }

  const eq = Object.keys(SLOTS).map(k => state.equipped[k]).filter(Boolean);
  const inv = [...state.inv].sort((a, b) => !!b.dmg - !!a.dmg || b.r - a.r || b.lvl - a.lvl || a.id - b.id);
  const sel = ownedPart(ui.wsSel) || state.equipped.arm || eq[0] || inv[0];
  if (!sel) return '<p class="muted">No parts to work on yet.</p>';
  if (sel.id !== ui.wsSel) ui.wsTo = null;
  ui.wsSel = sel.id;
  const tiles = list => list.map(it => tileHTML(it, `data-action="wsPick" data-id="${it.id}" title="${escapeAttr(it.name)}"`, it === sel ? ' on' : '')).join('');

  // Each tool is a card: title and its button on one line, the details under it.
  const act = (title, btn, body, off) => `<div class="ws-act${off ? ' off' : ''}"><div class="ws-act-head"><b>${title}</b>${btn}</div>${body}</div>`;
  const price = c => `<span class="ws-cost${state.scrap < c ? ' short' : ''}">🔩${fmt(c)}</span>`;

  let retune;
  if (sel.dmg) {
    const c = retuneCost(sel, state.outpost.workshop);
    retune = act('🎲 Retune',
      `<button class="primary" data-action="wsRetune" data-id="${sel.id}" ${state.scrap < c ? 'disabled' : ''}>Retune ${price(c)}</button>`,
      `<p class="muted ws-note">Pay, then pick one of ${retuneOffers(state.outpost.workshop)} random damage types — or keep ${DMG[sel.dmg].icon} ${DMG[sel.dmg].name}.
      Each retune of this part costs ×${RETUNE_GROWTH} more.${sel.sig ? ' Its ✦ perk stays.' : ''}</p>`);
  } else retune = act('🎲 Retune', '', '<p class="muted ws-note">Only arms have a damage type to retune.</p>', true);

  const cap = reforgeCap(state);
  let reforge;
  if (sel.lvl >= cap) reforge = act('🔨 Re-forge', '', `<p class="muted ws-note">Already at L${sel.lvl} — reach further stages or build up the Workshop to raise the limit.</p>`, true);
  else {
    // The target level: as far as it reaches unless the player dialled it back. A cheaper, shorter
    // re-forge is fine; each Workshop level makes the same target cheaper.
    const to = forgeTarget(sel, ui.wsTo), wl = state.outpost.workshop;
    const c = reforgeCost(sel, to, wl);
    const after = { ...sel, dmg: undefined, lvl: to, stats: rescaleStats(sel.stats, sel.lvl, to) };
    // Plan 6.6: above FORGE_DONOR_LVL a donor part of the same slot is melted down.
    const donor = forgeDonor(sel, to), minR = RARITIES[Math.min(sel.r, FORGE_DONOR_R)];
    const donorNote = !needsDonor(to) ? ''
      : donor ? `<p class="ws-note">♻️ Melts down <b style="color:${RARITIES[donor.r].color}">${escapeHTML(donor.name)}</b> <span class="muted">(${RARITIES[donor.r].name} · L${donor.lvl}, the weakest fitting part in cargo)</span></p>`
      : `<p class="ws-note ws-cost short">♻️ Needs a donor: a ${minR.name} or better ${SLOTS[sel.slot].name.toLowerCase()} in cargo to melt down. Fuse parts at the Recycler or farm a boss for one.</p>`;
    const lo = sel.lvl + 1, step = (d, label) => {
      const n = Math.min(cap, Math.max(lo, to + d));
      return `<button class="ghost" data-action="wsTo" data-to="${n}" ${n === to ? 'disabled' : ''} title="Target L${n}">${label}</button>`;
    };
    const stepper = cap - lo < 1 ? '' : `<div class="ws-forge-to" title="Re-forge to this level: lower is cheaper">
      ${step(-5, '−5')}${step(-1, '−1')}<b>L${to}</b>${step(1, '+1')}${step(5, '+5')}
      <button class="ghost" data-action="wsTo" data-to="" ${to === cap ? 'disabled' : ''}>Max L${cap}</button></div>`;
    reforge = act(`🔨 Re-forge <span class="ws-lv">L${sel.lvl} → L${to}</span>`,
      `<button class="primary" data-action="wsReforge" data-id="${sel.id}" data-to="${to}" ${reforgeBlock(sel, to) ? 'disabled' : ''}>Re-forge ${price(c)}</button>`,
      `${stepper}<div class="tt-stats ws-stats">${statLines(after, sel)}</div>
      ${donorNote}<p class="muted ws-note">Rarity, upgrades and perks stay.${wl ? ` Price includes the Workshop's −${Math.round((1 - toolDiscount(wl)) * 100)}%.` : ''}</p>`);
  }

  // Graft (plan 5.2): once the greenhouse is open. One option per species found; sap pays.
  let graftCard = '';
  if (hydroOpen(state)) {
    if (!graftable(sel)) graftCard = act('🌿 Graft', '', '<p class="muted ws-note">This part has no graft socket.</p>', true);
    else {
      const found = Object.keys(SEEDS).filter(sp => state.hydro.found.includes(sp));
      const pct = Math.round(graftPower(sel, state) * 100), cap = reforgeCap(state);
      const opt = sp => {
        const have = state.hydro.sap[sp] || 0, cur = sel.graft === sp, short = have < GRAFT_SAP;
        return `<button class="ws-graft${cur ? ' cur' : ''}" style="--gc:${SEEDS[sp].color}" data-action="wsGraft" data-id="${sel.id}" data-sp="${sp}" ${cur || short ? 'disabled' : ''}>
          <span class="wg-name">${SEEDS[sp].icon} ${SEEDS[sp].name}${cur ? ' <span class="muted">· grafted</span>' : ''}</span>
          <span class="wg-perk">${graftText(sel, state, sp)}</span>
          <span class="wg-cost${short ? ' short' : ''}">🧴 ${GRAFT_SAP} sap · you have ${have}</span></button>`;
      };
      graftCard = act('🌿 Graft', '', `${sel.graft ? '' : '<p class="muted ws-note">No graft yet — pick a plant to grow into this part.</p>'}
        ${found.length ? `<div class="ws-grafts">${found.map(opt).join('')}</div>` : '<p class="muted ws-note">Find seeds and harvest sap in the greenhouse first.</p>'}
        <p class="muted ws-note">Strength follows item level: <b>${pct}%</b> at L${sel.lvl}${sel.lvl < cap ? ` (full at L${cap} — re-forge it)` : ' (full)'}.
        One graft per part; a new one replaces it. The same perk from two grafts counts once (the stronger); a 🧬 hybrid carries both its parents' perks at ${Math.round(HYBRID_GRAFT * 100)}%.</p>`);
    }
  }

  return `<div class="ws-layout">
    <section class="ws-pick">
      <div class="ws-label">On your drone</div><div class="ws-grid">${tiles(eq)}</div>
      ${inv.length ? `<div class="ws-label">Cargo · ${inv.length}</div><div class="ws-grid">${tiles(inv)}</div>` : ''}
    </section>
    <section class="ws-bench">${wsPartHead(sel)}
      <div class="tt-stats ws-stats">${statLines(sel)}</div>
      ${retune}${reforge}${graftCard}
    </section>
  </div>`;
}

// ---- Recycler (plan 4.2): pick a set (or 3 matching cargo parts) on the left; the bench on the right
// shows what the fusion makes, then the part it actually made. Auto-fuse toggles sit under the cargo.
// The last fusion (manual or auto) stays on the bench until the player picks again or dismisses it.
on('fuse', (out, kept, auto) => { ui.fuseLast = { id: out.id, kept: kept ? kept.name : null, auto }; });
export function dismissFuseResult() { ui.fuseLast = null; }
function fuseResultHTML() {
  const last = ui.fuseLast;
  const it = last && (state.inv.find(x => x.id === last.id) || Object.values(state.equipped).find(x => x && x.id === last.id));
  if (!it) { ui.fuseLast = null; return ''; }
  const rar = RARITIES[it.r], eq = state.equipped[it.slot], on = eq === it;
  return `<div class="fz-done" style="--rc:${rar.color}">
      <div class="fz-done-tag">${last.auto ? '♻️ Auto-fused' : '✨ Fused! You got'}</div>
      <div class="ws-head">${tileHTML(it, '', ' still ws-big fz-pop')}
        <div><div class="ws-name" style="color:${rar.color}">${escapeHTML(it.name)}</div>
        <div class="muted ws-sub">${rar.name} ${SLOTS[it.slot].name} · L${it.lvl}${on ? ' · <b>Equipped</b>' : ' · in cargo'}</div></div></div>
      <div class="tt-stats ws-stats">${statLines(it, on ? null : eq)}</div>
      ${!on && eq ? `<div class="muted ws-sub">▲▼ compared with your equipped ${SLOTS[it.slot].name.toLowerCase()}.</div>` : ''}
      ${last.kept ? `<div class="fz-kept">♻️ The Recycler saved <b>${escapeHTML(last.kept)}</b> — it's back in cargo.</div>` : ''}
      <div class="fz-btns">${on ? '' : `<button class="primary" data-action="equip" data-id="${it.id}">Equip</button>`}
        <button class="ghost" data-action="fzDone">OK</button></div>
    </div>`;
}
function recyclerHTML() {
  // Keep the selection valid: owned cargo parts matching the first one picked.
  const sel = (ui.fuseSel || []).map(id => state.inv.find(it => it.id === id)).filter(it => it && fusable(it, state.outpost.recycler));
  const lead = sel[0];
  ui.fuseSel = sel.filter(it => it.slot === lead.slot && it.r === lead.r).slice(0, FUSE_COUNT).map(it => it.id);
  const picked = ui.fuseSel.map(id => state.inv.find(it => it.id === id));
  const ready = picked.length === FUSE_COUNT, inSet = loadoutIds();
  const busy = it => state.retune && state.retune.id === it.id;

  // Left, step 1: the full sets in cargo; one tap picks the best 3.
  const groups = fuseGroups(state.inv, undefined, state.outpost.recycler).sort((a, b) => b.r - a.r || a.slot.localeCompare(b.slot));
  const setsHTML = groups.length
    ? `<div class="fz-sets">${groups.map(g => {
        const nr = RARITIES[g.r + 1], on = lead && lead.slot === g.slot && lead.r === g.r;
        return `<button class="fz-set${on ? ' on' : ''}" data-action="fzPick" data-slot="${g.slot}" data-r="${g.r}" style="--rc:${RARITIES[g.r].color}">
          <span class="fz-set-ic">${partSVG(g.slot)}</span>
          <span class="fz-set-txt"><b style="color:${RARITIES[g.r].color}">${RARITIES[g.r].name} ${SLOTS[g.slot].name}</b>
          <span class="muted">×${g.items.length} → <span style="color:${nr.color}">${nr.name}</span></span></span></button>`;
      }).join('')}</div>`
    : '<p class="muted ws-note fz-empty">No full sets yet — collect 3 parts of the same slot and rarity.</p>';
  const allN = fuseAllCount();

  // Left, step 2: cargo. Only parts that could go in now are shown; the rest are counted.
  const inv = [...state.inv].sort((a, b) => a.slot.localeCompare(b.slot) || b.r - a.r || b.lvl - a.lvl || a.id - b.id);
  const shown = inv.filter(it => fusable(it, state.outpost.recycler) && !busy(it) && (!lead || (it.slot === lead.slot && it.r === lead.r)));
  const hidden = inv.length - shown.length;
  const tiles = shown.map(it => tileHTML(it, `data-action="fzToggle" data-id="${it.id}" title="${escapeAttr(it.name)}"`,
    ui.fuseSel.includes(it.id) ? ' on' : '', inSet.has(it.id) ? '<span class="tset" title="Used in a loadout">🔖</span>' : '')).join('');
  const cargoLabel = lead ? `Matching ${RARITIES[lead.r].name} ${SLOTS[lead.slot].name} parts` : 'Or pick parts from cargo';
  const hiddenNote = hidden ? `<p class="muted ws-note">${lead ? `${hidden} other part${hidden > 1 ? 's' : ''} hidden — they don't match.`
    : `${hidden} part${hidden > 1 ? 's' : ''} hidden — signature, grafted and ${RARITIES[fuseTop(state.outpost.recycler)].name}+ parts can't be fused${fuseTop(state.outpost.recycler) <= FUSE_MAX_R ? ' (build up the Recycler to fuse higher)' : ''}.`}</p>` : '';

  const auto = RARITIES.slice(0, FUSE_MAX_R + 1).map((rr, i) =>
    `<label class="fz-chip${state.autoFuse.includes(i) ? ' on' : ''}" style="--rc:${rr.color}"><input type="checkbox" data-autofuse="${i}" ${state.autoFuse.includes(i) ? 'checked' : ''}>${rr.name}</label>`).join('');

  // Right: the bench. A fresh result first; otherwise the 3 slots and what they'll make.
  const done = !picked.length ? fuseResultHTML() : '';
  const slotsHTML = Array.from({ length: FUSE_COUNT }, (_, i) => picked[i]
    ? tileHTML(picked[i], `data-action="fzToggle" data-id="${picked[i].id}" title="Take ${escapeAttr(picked[i].name)} out"`, ' still fz-in')
    : '<div class="tile ghost still"><span class="ticon">＋</span></div>').join('');
  let preview;
  if (lead) {
    const lvl = fuseLevel(picked), nr = RARITIES[lead.r + 1], S = SLOTS[lead.slot];
    const types = lead.slot === 'arm' ? [...new Set(picked.map(it => it.dmg))] : [];
    // Only the main line is known; the extra lines are rolled on fusing.
    const avg = { slot: lead.slot, r: lead.r + 1, lvl, up: 0, dmg: types.length === 1 ? types[0] : undefined,
      stats: { [S.main]: lineValue(S.main, lvl, lead.r + 1, true) } };
    const extra = lineCount(lead.r + 1) - 1;
    const eq = state.equipped[lead.slot];
    preview = `<div class="fz-out${ready ? ' ready' : ''}" style="--rc:${nr.color}">
        <div class="ws-head">${tileHTML(avg, '', ' still ws-big')}
          <div><div class="fz-out-tag">${ready ? 'You will get' : 'Will become'}</div>
          <div class="ws-name" style="color:${nr.color}">${nr.name} ${S.name}</div>
          <div class="muted ws-sub">Item level <b>L${lvl}</b>${lvl > Math.max(...picked.map(it => it.lvl)) ? ' <span class="up">(Recycler bonus)</span>' : ''}</div></div></div>
        ${types.length > 1 ? `<div class="fz-types">Type, by chance: ${types.map(t => `<span style="color:${DMG[t].color}">${DMG[t].icon} ${DMG[t].name} ${Math.round(picked.filter(it => it.dmg === t).length / picked.length * 100)}%</span>`).join(' · ')}</div>` : ''}
        <div class="tt-stats ws-stats">${statLines(avg, eq)}</div>
        ${extra ? `<div class="fz-types">+ <b>${extra}</b> random stat line${extra > 1 ? 's' : ''}</div>` : ''}
        <div class="muted ws-sub">Typical main stat, ±20%${eq ? ` · ▲▼ vs your equipped ${S.name.toLowerCase()}` : ''}.</div>
      </div>`;
  } else {
    preview = `<div class="fz-out empty"><div class="tile ghost still ws-big"><span class="ticon">?</span></div>
      <p class="muted ws-note">Pick a set, or tap 3 matching parts — what they'll fuse into shows up here.</p></div>`;
  }
  const bench = `${done}<div class="fz-bench-body${done ? ' dim' : ''}">
      <div class="fz-slots">${slotsHTML}</div>
      <div class="fz-arrow">▼</div>
      ${preview}
      <div class="fz-btns"><button class="primary" data-action="fzFuse" ${ready ? '' : 'disabled'}>♻️ Fuse${ready ? '' : ` (${picked.length}/${FUSE_COUNT})`}</button>
        <button class="ghost" data-action="fzClear" ${picked.length ? '' : 'disabled'}>Clear</button></div>
    </div>`;

  return `<p class="fz-rule">♻️ <b>3</b> parts of one slot &amp; rarity → <b>1</b> of the <b>next rarity</b>, at their best item level.</p>
    <div class="ws-layout">
    <section class="ws-pick">
      <div class="ws-label fz-head"><span><span class="fz-step">1</span>Pick a set</span>${allN > 1
        ? `<button class="fz-all" data-action="fzAll" title="Fuse every full set in cargo (loadout parts are left alone)">♻️ Fuse all · ${allN}</button>` : ''}</div>${setsHTML}
      <div class="ws-label"><span class="fz-step">2</span>${cargoLabel}${shown.length ? ` · ${shown.length}` : ''}</div>
      ${tiles ? `<div class="ws-grid">${tiles}</div>` : `<p class="muted ws-note">${inv.length ? 'Nothing here can be fused.' : 'Cargo is empty.'}</p>`}
      ${hiddenNote}
      <div class="fz-autobox">
        <div class="ws-label">Auto-fuse</div>
        <div class="fz-chips">${auto}</div>
        <p class="muted ws-note">Ticked rarities fuse their 3 weakest parts on their own, offline too. Loadout parts are never auto-fused.</p>
      </div>
    </section>
    <section class="ws-bench fz-bench">${bench}</section>
  </div>`;
}

// ---- Cargo Depot: each level adds cargo slots, up to CARGO_MAX. ----
function depotHTML() {
  const n = state.inv.length, cap = cargoMax(state), pct = Math.min(100, n / cap * 100);
  const steps = Array.from({ length: BUILD_MAX + 1 }, (_, l) => {
    const c = cargoMax({ outpost: { depot: l } }), cur = l === state.outpost.depot;
    return `<div class="dp-step${cur ? ' on' : ''}${l < state.outpost.depot ? ' done' : ''}"><span>LV ${l}</span><b>${c}</b></div>`;
  }).join('');
  return `<p class="muted ws-note">The Depot stacks spare parts in crates out in the yard, so the hold fills up slower and fewer drops get auto-salvaged. Each level adds <b>${DEPOT_SLOTS}</b> cargo slots, up to <b>${CARGO_MAX}</b>.</p>
    <div class="ws-label">Cargo hold</div>
    <div class="dp-hold"><span>📦 <b>${n}</b> / ${cap} parts</span><div class="bar"><div class="fill${n >= cap ? ' full' : ''}" style="width:${pct}%"></div></div></div>
    <div class="ws-label">Capacity by level</div>
    <div class="dp-steps">${steps}</div>`;
}

export function motionNote() {
  return 'Reduced keeps hit flashes and recoil but stops idle loops, screen shake, scrolling and flying loot.' +
    (state.motion === 'system' ? ` Your system currently asks for <b>${systemReducesMotion() ? 'reduced' : 'full'}</b> motion.` : '');
}
export function gfxNote() {
  return 'Light stops the small looping animations inside the drone, enemy and Outpost art, for slower computers.' +
    (state.gfx === 'auto' ? ` Auto is using <b>${autoLiteOn() ? 'Light' : 'Full'}</b>${autoLiteOn() ? ': frames were running slow' : ''}.` : '');
}
export function settingsModal() {
  showModal(`<h2>⚙️ Settings</h2>
    <div class="kv"><span>Combat effects</span><label class="switch"><input type="checkbox" id="fxToggle" ${state.fx ? 'checked' : ''}><span class="knob"></span></label></div>
    <div class="kv"><span>🎞️ Motion</span><select id="motionSel">${MOTION_MODES.map(m => `<option value="${m.id}" ${state.motion === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>
    <p class="muted" id="motionNote" style="font-size:12px;margin:2px 0 6px">${motionNote()}</p>
    <div class="kv"><span>🖥️ Graphics</span><select id="gfxSel">${GFX_MODES.map(m => `<option value="${m.id}" ${state.gfx === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>
    <p class="muted" id="gfxNote" style="font-size:12px;margin:2px 0 6px">${gfxNote()}</p>
    <div class="kv"><span>💬 Scrappy's feelings</span><select id="feelSel">${FEELING_MODES.map(m => `<option value="${m.id}" ${state.feelings === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>
    <div class="kv"><span>🎵 Music volume</span><input type="range" class="vol" id="musicVol" min="0" max="1" step="0.05" value="${state.musicVol}"></div>
    <div class="kv"><span>🔊 Sound effects</span><input type="range" class="vol" id="sfxVol" min="0" max="1" step="0.05" value="${state.sfxVol}"></div>
    <div class="kv"><span>Mute all audio <span class="muted">(M)</span></span><label class="switch"><input type="checkbox" id="muteToggle" ${state.muted ? 'checked' : ''}><span class="knob"></span></label></div>
    <div class="kv"><span>📊 Send anonymous play stats</span><label class="switch"><input type="checkbox" id="statsToggle" ${state.stats !== false ? 'checked' : ''}><span class="knob"></span></label></div>
    <p class="muted" style="font-size:12px;margin:2px 0 6px">Stages reached, deaths and play time, via GameAnalytics. No names or personal details. Helps tune the game.</p>
    <p class="muted" style="font-size:12px">The game saves automatically every 10 seconds.</p>
    <h3>Backup / move your save</h3>
    <button class="wide" data-action="exportSave">📤 Export save</button>
    <textarea id="saveText" class="savebox" rows="3" spellcheck="false" placeholder="Paste a save string (SD1:…) here to import"></textarea>
    <div class="row2">
      <button data-action="copySave">📋 Copy</button>
      <button data-action="importSave">📥 Import</button>
    </div>
    <p class="muted" id="saveMsg" style="font-size:12px;min-height:1em"></p>
    <button class="danger wide" data-action="resetSave">🗑 Wipe save and restart</button>`);
}

// Sidebar label; the version itself lives in data.js so the label and the changelog never disagree.
// A NEW badge on it, and on the Changelog tab, while the newest changelog entry hasn't been seen.
export function renderVersion() {
  const el = document.getElementById('version');
  if (!el) return;
  el.textContent = `v${VERSION}`;
  el.classList.toggle('new', changelogUnseen());
  const badge = document.getElementById('clBadge');
  if (badge) badge.hidden = !changelogUnseen();
}

// The newest changelog entry hasn't been seen (state.clSeen holds the newest version the player saw).
export const changelogUnseen = () => CHANGELOG.length > 0 && state.clSeen !== CHANGELOG[0].version;

// One changelog line: a leading emoji becomes the line's icon, and **text** is bold.
const clItem = c => {
  const m = /^(\P{L}+?)\s+(.*)$/su.exec(c);
  const [icon, text] = m && /[\p{Extended_Pictographic}✦]/u.test(m[1]) ? [m[1], m[2]] : ['•', c];
  return `<li><span class="cl-ico">${icon}</span><span>${text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</span></li>`;
};

// "What's new" banner: slides in at the top on the first load after an update, so the player chooses
// whether to read the changelog. Shown once per version; the NEW badges stay until the changelog is opened.
export function showChangelogPrompt() {
  const e = CHANGELOG[0];
  if (!e || document.getElementById('clPrompt')) return;
  state.clPrompted = e.version;
  const bar = document.createElement('div');
  bar.id = 'clPrompt';
  bar.className = 'cl-prompt';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<div class="clp-icon">📋</div>
    <div class="clp-txt">
      <span class="clp-k">Updated to v${e.version}</span>
      <b>${e.title || "What's new"}</b>
      ${e.intro ? `<span class="clp-intro">${e.intro}</span>` : ''}
    </div>
    <div class="clp-btns">
      <button class="mini primary" data-action="clPromptView">See what's new</button>
      <button class="mini ghost" data-action="clPromptLater">Later</button>
    </div>`;
  document.body.append(bar);
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('show')));
}

export function hideChangelogPrompt() {
  const bar = document.getElementById('clPrompt');
  if (!bar || bar.classList.contains('leaving')) return;
  bar.classList.remove('show');
  bar.classList.add('leaving');
  setTimeout(() => bar.remove(), 300);
}

// Each version is a fold-out: the newest, and any the player hasn't seen yet, start open.
// Entries newer than the last one seen get a NEW! badge; opening the changelog marks them all seen.
// Its own page in the centre column, like the Wiki (the drone keeps fighting).
export function showChangelog() {
  const seen = CHANGELOG.findIndex(e => e.version === state.clSeen);
  const fresh = seen < 0 ? CHANGELOG.length : seen;
  const body = CHANGELOG.length
    ? CHANGELOG.map((e, i) => {
      const sections = e.sections || [{ items: e.changes || [] }];
      const count = sections.reduce((n, s) => n + s.items.length, 0);
      return `<details class="cl-entry${i < fresh ? ' fresh' : ''}"${i === 0 || i < fresh ? ' open' : ''}>
        <summary>
          <span class="cl-ver">v${e.version}</span>
          <span class="cl-title">${i < fresh ? '<span class="cl-new">NEW!</span> ' : ''}${e.title || ''}</span>
          <span class="muted cl-date">${e.date || ''} · ${count} change${count === 1 ? '' : 's'}</span>
        </summary>
        <div class="cl-body">${e.intro ? `<p class="cl-intro">${e.intro}</p>` : ''}${sections.map(s => `
          ${s.name ? `<h4>${s.name}</h4>` : ''}<ul>${s.items.map(clItem).join('')}</ul>`).join('')}
        </div>
      </details>`;
    }).join('')
    : '<p class="muted">No changes logged yet.</p>';
  setView('cl');
  $('clBody').innerHTML = `<div class="ach-title">📋 Changelog <span class="muted">you are playing v${VERSION}</span></div><div class="cl-page">${body}</div>`;
  $('clView').scrollTop = 0;
  if (CHANGELOG.length) state.clSeen = CHANGELOG[0].version;
  hideChangelogPrompt();
  renderVersion();
}
