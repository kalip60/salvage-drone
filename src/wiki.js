// 📖 Wiki: an in-game guide in tabs, each with a screenshot of the real screen (img/wiki/*.webp, made
// by `npm run wiki:shots`). Numbers come from data.js, so the text follows balance changes. A tab for a
// system that isn't open yet shows only what unlocks it, and zones not reached stay hidden, like the
// matchup table always did.

import {
  BAL, DMG, RARITIES, SLOTS, STAT_INFO, ZONES, CHAPTERS, chapterOf, zoneOf, BOSS_GATE, BOSS_TIME, REBOOT_TIME, WALL_FAILS,
  ELITE_STAGE, STAGE_WEAK, ELITE_HP, ELITE_REWARD, ELITE_MIN_RARITY, eliteOf, RARITY_LINES, DROP_CHANCE, SIGNATURES, PERKS, SIG_CHANCE,
  MASTERY, MASTERY_NAMES, outpostOpen, BUILDINGS, BUILD_MAX, RETUNE_GROWTH, FUSE_COUNT, cargoMax, CARGO_MAX,
  hydroOpen, HYDRO_ZONE, SEEDS, BASE_SEEDS, VAULT_SEEDS, vaultOpen, VAULT_ZONE, GRAFT, GRAFT_SAP, SAP_MIN, SAP_MAX, SEED_SPARE,
  MUT_CHANCE, HYBRID_GROW, HYBRID_GRAFT, BOOK_SCRAP, PACKS,
  expedOpen, EXPED_ZONE, MATERIALS, RUN_LENGTHS, MODULES, MODULE_MAX, TOOLS, CONTACTS, THIRD_SOCKET,
  fwOpen, FW_ZONE, FW_RINGS, ringOpen, FIRMWARE, PATCHES, LOADOUT_BASE, OFFLINE_CAP, HAZARDS, THIN_AIR, FW_TIER, hazardOf,
  SPORE_EVERY, SPORE_MAX, SPORE_REGEN, SPORE_DOT, STATIC_FILL, STATIC_TOTEM, STATIC_STUN, STATIC_HIT, STATIC_CHARGE, VACUUM_SPD,
  ROLLER_EVERY, ROLLER_GOLD, ROLLER_KILLS, ROLLER_GOLD_KILLS, ACHIEVEMENTS, ACH_PCT, STORY,
} from './data.js';
import { state } from './state.js';
import { calcStats, OFFLINE_RATE } from './sim.js';
import { dmgSVG } from './art.js';
import { setView } from './render.js';
import { $, fmtTime } from './util.js';

const reached = () => zoneOf(state.maxLvl);
const boss = z => `${ZONES[z].boss.icon} <b>${ZONES[z].boss.name}</b>`;
const dmg = k => `<b style="color:${DMG[k].color}">${DMG[k].icon} ${DMG[k].name}</b>`;
const rar = r => `<b style="color:${RARITIES[r].color}">${RARITIES[r].name}</b>`;
const pct = x => `${Math.round(x * 100)}%`;
const shot = (file, cap) => `<figure class="wk-shot"><a href="img/wiki/${file}.webp" target="_blank" rel="noopener" title="Open full size">
  <img src="img/wiki/${file}.webp" alt="${cap}" width="1280" height="720" loading="lazy" decoding="async"></a><figcaption>${cap}</figcaption></figure>`;
const sec = (title, body) => `<section class="wk-sec"><h3>${title}</h3>${body}</section>`;
const list = items => `<ul class="wk-list">${items.filter(Boolean).map(i => `<li>${i}</li>`).join('')}</ul>`;
const table = (head, rows) => `<div class="wk-wrap"><table class="wk-t"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

// ---- Pages. `open` gates a page; `lock` says what opens it. ----
const PAGES = [
  { id: 'start', icon: '🧭', name: 'Basics', body: basics },
  { id: 'gear', icon: '🦾', name: 'Parts', body: gear },
  { id: 'match', icon: '🎯', name: 'Matchups', body: matchups },
  { id: 'bosses', icon: '👑', name: 'Bosses', body: bosses },
  { id: 'outpost', icon: '🏚️', name: 'Outpost', open: outpostOpen, lock: () => `Beat ${boss(0)} to open the Outpost.`, body: outpost },
  { id: 'hydro', icon: '🌱', name: 'Greenhouse', open: hydroOpen, lock: () => `Beat ${boss(HYDRO_ZONE)} to open Hydroponics.`, body: greenhouse },
  { id: 'exped', icon: '🚚', name: 'Expeditions', open: expedOpen, lock: () => `Beat ${boss(EXPED_ZONE)} to bring the Comms Tower back online.`, body: expeditions },
  { id: 'fw', icon: '💾', name: 'Firmware', hide: () => FW_ZONE >= ZONES.length, open: fwOpen, lock: () => `Beat ${boss(FW_ZONE)} to recover Scrappy's old firmware.`, body: firmware },
  { id: 'hazards', icon: '🛡️', name: 'Hazards', hide: () => !HZ().length, open: () => state.maxLvl > HZ()[0].zone * 10,
    lock: () => `Reach ${ZONES[HZ()[0].zone].icon} ${ZONES[HZ()[0].zone].name} to meet the first hazard.`, body: hazards },
  { id: 'extras', icon: '✨', name: 'Extras', body: extras },
];
let tab = 'start';
// The hazards of zones in the game, in zone order.
const HZ = () => Object.values(HAZARDS).filter(h => h.zone < ZONES.length).sort((a, b) => a.zone - b.zone);

// Its own page in the centre column, like Achievements (the drone keeps fighting). Drawn on open and on a
// tab switch only, so the screenshots don't reload every tick.
export function showWiki(id = tab) {
  const pages = PAGES.filter(p => !p.hide || !p.hide());
  const page = pages.find(p => p.id === id) || pages[0];
  tab = page.id;
  const open = p => !p.open || p.open(state);
  const tabs = pages.map(p => `<button class="wk-tab${p === page ? ' on' : ''}${open(p) ? '' : ' locked'}" data-action="wikiTab" data-t="${p.id}">
    <span>${open(p) ? p.icon : '🔒'}</span>${p.name}</button>`).join('');
  const body = open(page) ? page.body() : `<div class="wk-locked">🔒 ${page.lock()}</div>`;
  setView('wiki');
  $('wikiBody').innerHTML = `<div class="ach-title">📖 Wiki <span class="muted">how everything works</span></div>
    <nav class="wk-tabs">${tabs}</nav><div class="wk-page">${body}</div>`;
  $('wikiView').scrollTop = 0;
}

function basics() {
  const ch = chapterOf(reached());
  return shot('fight', 'Scrappy (left) fights one machine per stage. The chips under its HP bar show how well your arm hits it.')
    + sec('The loop', `<p>Scrappy fights on its own. Every kill gives <b>🔩 scrap</b> and XP, and sometimes a part (${pct(DROP_CHANCE)} of kills; bosses always drop one).
      Equip the best parts, salvage the rest for scrap, spend scrap upgrading what you wear, then push deeper.</p>
      <p class="muted">Drone levels add only a little. Parts carry the power, so a stuck stage means better or better-matched parts, not more waiting.</p>`)
    + sec('Stages and zones', list([
      `Each zone has <b>10 stages</b>, one enemy each. Stage ${ELITE_STAGE} is an <b>★ elite</b> and stage 10 is the <b>boss</b>.`,
      `Elites have ×${ELITE_HP} HP and pay ×${ELITE_REWARD} scrap and XP. They share the boss's weakness, so the elite hints at the arm the boss needs. The first win drops a ${rar(ELITE_MIN_RARITY)} or better part.`,
      `The numbered buttons under the scene jump to any stage you've reached. <b>Auto</b> moves on after each clear.`,
      `If Scrappy is destroyed it reboots (${REBOOT_TIME} s) and drops back one stage.`,
      ch >= 0 ? `Zones come in chapters. You're in <b>${CHAPTERS[ch].name}: ${CHAPTERS[ch].title}</b>. Each chapter ends on a finale boss.` : '',
    ]))
    + sec('Farming', `<p><b>🔁 Farm</b> repeats any stage you've cleared, or a boss you've beaten (it comes back after a few seconds and
      escaping costs nothing). The previous boss is the best place to gear up for the next: its drops are above its stage and lean toward the arm the next boss is weak to.</p>`)
    + sec('Away from the game', `<p>While you're away Scrappy keeps farming at ${pct(OFFLINE_RATE)} speed for up to <b>${OFFLINE_CAP / 3600} h</b>: a beaten boss on farm if it can win in time, otherwise
      the current stage. You get scrap, XP and parts, but no new stages.</p>
      <p class="muted">Saves can be exported and imported in ⚙️ Settings.</p>`);
}

function gear() {
  const slots = Object.values(SLOTS).map(s => [`${s.icon} ${s.name}`, `${STAT_INFO[s.main].icon} ${STAT_INFO[s.main].name}`]);
  const rars = RARITIES.map((r, i) => [rar(i), `×${r.mult}`, RARITY_LINES[i]]);
  return shot('gear', "Tap a part for its menu: equip it, salvage it, or take it to the Workshop.")
    + sec('Slots', `<p>Five slots. Each part always has its slot's main stat; the arm also sets your <b>damage type</b>.</p>`
      + table(['Slot', 'Main stat'], slots))
    + sec('Rarity', `<p>Rarer parts have bigger stats and more <b>stat lines</b>: the main stat plus random extra ones, any of the other stats.
      Two parts of the same rarity can play very differently.</p>` + table(['Rarity', 'Stats', 'Lines'], rars)
      + `<p class="muted">Higher rarities drop more in later zones and from bosses. Past ${rar(BAL.dropTopR)} they're rare as drops: fusing at the Recycler is the main way up.</p>`)
    + sec('Upgrading and salvage', list([
      `Tap an equipped part to <b>upgrade</b> it with scrap: +${Math.round(BAL.upStep * 100)}% stats per level. Each level costs more than the last.`,
      `<b>♻ Salvage</b> turns cargo into scrap. The filter next to it picks which rarities a bulk salvage takes, and <b>Auto</b> salvages new drops as they land.`,
      `A green arrow ▲ on a tile means it beats what you're wearing. The 🎁 <b>Loot</b> button shows what each stage drops.`,
      `Cargo holds ${cargoMax({ outpost: {} })} parts to start (${CARGO_MAX} with the Cargo Depot). When it's full, new drops are salvaged.`,
    ]))
    + sec('Signature parts', `<p>Every boss has two named parts with a perk on top of their stats, such as +damage to bosses or a longer boss timer.
      They're an extra drop (${pct(SIG_CHANCE[0])}–${pct(SIG_CHANCE[SIG_CHANCE.length - 1])} per kill, rising with mastery). Their perk stays useful long after their stats fall behind. See the 👑 Bosses tab.</p>`)
    + sec('Gear sets', `<p>The <b>Set</b> buttons above the drone save what you're wearing (${LOADOUT_BASE} sets). A set can switch in by itself on normal or boss stages, so a boss set with the right arm swaps in on its own. Parts in a set are safe from bulk salvage.</p>`)
    + shot('loot', 'The loot table: what each stage drops, rarity odds, and the boss\'s signature parts.');
}

// Which damage type is good against which enemy. Zones not reached yet stay hidden.
function matchups() {
  const types = Object.keys(DMG), mine = calcStats().dmgType, top = reached();
  const cls = (...c) => c.filter(Boolean).join(' ');
  const head = `<tr><th></th>${types.map(t => `<th class="${cls(t === mine && 'mine')}" title="${DMG[t].name}" style="--dc:${DMG[t].color}">${dmgSVG(t)}<span>${DMG[t].name}</span></th>`).join('')}</tr>`;
  const row = (e, tag = '') => `<tr class="${tag}"><td class="wk-foe"><span>${e.icon}</span><span class="wk-name">${tag === 'elite' ? '★ ' : ''}${e.name}${e.armor ? ' 🛡️' : ''}${e.repair ? ' 🔧' : ''}</span></td>${types.map(t =>
    `<td class="${cls(t === mine && 'mine', e.weak === t && 'wk-weak', e.resist === t && 'wk-res')}">${e.weak === t ? `×${BAL.weakMult}` : e.armor ? `×${Math.round(BAL.armor * (e.resist === t ? 0.6 : 1) * 100) / 100}` : e.resist === t ? '×0.6' : ''}</td>`).join('')}</tr>`;
  const span = types.length + 1;
  const body = ZONES.map((z, i) => i > top
    ? `<tr class="wk-zone locked"><td colspan="${span}">🔒 Unscanned zone</td></tr>`
    : `<tr class="wk-zone"><td colspan="${span}">${z.icon} ${z.name}</td></tr>`
      + stageRows(z) + z.enemies.filter(e => e.resist).map(e => row(e)).join('') + row(eliteOf(i), 'elite') + row(z.boss, 'boss')).join('');
  // Normal stages grouped by the weakness their enemies share (STAGE_WEAK); then the enemies that resist something.
  function stageRows(z) {
    const groups = types.map(t => ({ t, st: STAGE_WEAK.flatMap((w, s) => w === t ? [s] : []) })).filter(g => g.st.length);
    return groups.map(g => row({ icon: z.enemies.map(e => e.icon).join(''), name: `Stage${g.st.length > 1 ? 's' : ''} ${g.st.join(' & ')}`, weak: g.t })).join('');
  }
  return `<p class="muted wk-note">Hit a <b class="wk-weak-t">weakness</b> for ×${BAL.weakMult} damage; a <b class="wk-res-t">resisted</b> type only does ×0.6. Blank is ×1.
    Every enemy on a normal stage shares that stage's weakness, the same in every zone; an enemy's resistance doesn't count on the stage weak to that type.
    🛡️ Armoured bosses barely feel anything but their weakness. 🔧 Self-repairing ones heal unless you stop them. Your equipped arm's column is highlighted.</p>
    <div class="wk-wrap"><table class="wk">${head}${body}</table></div>`;
}

function bosses() {
  const top = reached();
  const rows = ZONES.map((z, i) => {
    if (i > top) return '';
    const b = z.boss, kills = state.mastery[i] || 0;
    const sigs = Object.values(SIGNATURES).filter(s => s.zone === i)
      .map(s => `<span class="wk-sig">✦ ${s.name} <span class="muted">${SLOTS[s.slot].icon} ${PERKS[s.perk].text(s.value)}</span></span>`).join('');
    const hz = hazardOf(i);
    const gate = [hz && `${hz.icon} ${hz.name}: ${BOSS_GATE.hazard(FIRMWARE[hz.patch])}.`, b.armor && `🛡️ Armoured: ${BOSS_GATE.armor}.`, b.repair && `🔧 Repairs itself: ${BOSS_GATE.repair}.`].filter(Boolean).join(' ');
    return `<div class="wk-boss${kills ? '' : ' fresh'}">
      <div class="wk-bhead"><span class="wk-bicon">${b.icon}</span><div><b>${b.name}</b><div class="muted">${z.icon} ${z.name}${kills ? ` · ${kills} kill${kills > 1 ? 's' : ''}` : ' · not beaten yet'}</div></div></div>
      <div class="wk-bmatch">Weak to ${dmg(b.weak)}${b.resist ? ` · resists ${dmg(b.resist)}` : ''}</div>
      ${gate ? `<div class="wk-gate">${gate}</div>` : ''}
      <div class="wk-sigs">${sigs}</div></div>`;
  }).join('');
  const tiers = MASTERY.map((k, i) => `${MASTERY_NAMES[i + 1]} at ${k}`).join(' · ');
  return shot('boss', 'A boss fight: the timer above the boss shows how long before it escapes.')
    + sec('Boss fights', list([
      `Bosses must be destroyed within <b>${BOSS_TIME} s</b> or they escape and Scrappy drops back a stage.`,
      `After ${WALL_FAILS} failed tries in a row at your furthest stage (a boss, an elite or any other stage), Auto stops retrying and a 🧱 wall shows the weakness and a good boss to farm. The <b>Retry</b> button tries again; an elite or stage wall also gets a new try each time Scrappy levels up.`,
      `Boss drops are a few item levels above their stage: farm the last boss to gear up for the next.`,
      `<b>Mastery</b> counts your kills of each boss (tiers ${tiers}). Each tier raises that boss's rarity odds and signature chance.`,
    ]))
    + sec('Bosses so far', `<div class="wk-bosses">${rows}</div>`);
}

function outpost() {
  const W = BUILDINGS.workshop, R = BUILDINGS.recycler;
  return shot('outpost', 'The Outpost map: tap a building to open it. A green ring means it can be upgraded now.')
    + sec('Buildings', `<p>The Outpost opens after the first boss (🏚️ in the sidebar). Scrappy keeps fighting while you're here.
      Buildings level up instantly for scrap, to level ${BUILD_MAX}, but never past the number of bosses you've beaten.</p>`)
    + sec(`${W.icon} Workshop`, list([
      `<b>Retune</b> (arms only): pay, then pick one of 2 random damage types or keep the one you have. Each retune of the same part costs ×${RETUNE_GROWTH} more. The offer waits until you pick.`,
      `<b>Re-forge</b>: raise a part's item level to the best you can reach. Rarity, upgrades and perks stay. Past item level 20 it needs a donor part of the same slot.`,
      `Levels: cheaper tools, re-forge reaches further, and 3 retune choices from level 4.`,
    ]) + shot('workshop', 'The Workshop: pick a part, then retune or re-forge it.'))
    + sec(`${R.icon} Recycler`, list([
      `<b>Fuse</b> ${FUSE_COUNT} parts of the same slot and rarity into 1 of the next rarity, at the best item level of the three.`,
      `Signature parts, grafted parts and gear-set parts can't be fused. Auto-fuse can fuse full sets as parts land, offline too.`,
      `Levels: fuse to higher rarities, fused parts get extra item levels, and a chance to keep one of the inputs.`,
    ]) + shot('recycler', 'The Recycler: full sets of three are ready to fuse.'))
    + sec('📦 Cargo Depot', `<p>More room: cargo goes from ${cargoMax({ outpost: {} })} to ${CARGO_MAX} parts at level ${BUILD_MAX}.</p>`);
}

function greenhouse() {
  const found = state.hydro.found, top = reached();
  const seeds = [...BASE_SEEDS.filter(k => SEEDS[k].zone <= top), ...(vaultOpen(state) ? VAULT_SEEDS : [])].map(k => {
    const s = SEEDS[k], known = found.includes(k);
    return [known ? `${s.icon} <b>${s.name}</b>` : '❔ <span class="muted">Not found yet</span>',
      s.vault ? '<span class="muted">Seed vault</span>' : `${ZONES[s.zone].icon} ${ZONES[s.zone].name}`,
      known ? fmtTime(s.grow) : '—', known ? GRAFT[k].text(GRAFT[k].base) : s.perk];
  });
  return shot('greenhouse', 'Hydroponics: plants grow in real time in the troughs, even while you\'re away.')
    + sec('Growing', list([
      `Hydroponics opens when ${boss(HYDRO_ZONE)} falls, with your first seed. Plant a seed in a trough; it grows in real time, offline too.`,
      `<b>Harvest</b> a ripe plant for ${SAP_MIN}–${SAP_MAX} sap of its kind, the seed back, and a ${pct(SEED_SPARE)} chance of a spare. Nothing ever dies: a plant left ripe for long just goes to seed.`,
      `Every zone's machines rarely drop that zone's seed (elites and bosses more often).`,
      `${Object.values(PACKS).map(p => `${p.icon} <b>${p.name}</b>: ${p.text}`).join('. ')}. Both cost scrap.`,
    ]))
    + sec('🧬 Grafts', `<p>At the Workshop, <b>${GRAFT_SAP} sap</b> puts a plant's perk into a part's one graft socket. A new graft replaces the old one, and the same perk on two parts only counts once.
      A graft is strongest on a part at your best item level, so re-forging a part brings its graft back up.</p>`)
    + sec('Seeds', table(['Plant', 'From', 'Grows', 'Graft perk'], seeds)
      + `<p class="muted">Perks at full strength.${vaultOpen(state) ? '' : ` Beat ${boss(VAULT_ZONE)} for a few more.`}</p>`)
    + sec('🌸 Hybrids and the seed book', `<p>Plants of two kinds side by side can cross: each harvest has a ${pct(MUT_CHANCE)} chance per different neighbour (more with Hydroponics levels) to give a <b>hybrid seed</b>.
      Hybrids grow ×${HYBRID_GROW} slower but graft both parents' perks at ${pct(HYBRID_GRAFT)}. The 📗 seed book lists every plant you've found; each entry adds +${BOOK_SCRAP}% Scrap Gain.</p>`);
}

function expeditions() {
  const ex = state.exped, top = reached();
  const mats = MATERIALS.map((m, z) => z <= top ? `<span class="wk-chip">${m.icon} ${m.name} <span class="muted">${ZONES[z].icon}</span></span>` : '').join('');
  const lens = RUN_LENGTHS.map(r => `<b>${r.name}</b> ${fmtTime(r.t)}`).join(' · ');
  const known = Object.keys(CONTACTS).filter(c => ex.contacts.includes(c));
  return shot('bay', 'The Expedition Bay: choose a zone, a run length and tools, then send the Crawler.')
    + sec('The Crawler', list([
      `The Expedition Bay opens when ${boss(EXPED_ZONE)} falls. The <b>Crawler</b> is a salvage hauler: send it on a timed run to any zone you've beaten and it brings back that zone's <b>material</b>.`,
      `Runs: ${lens}. Longer runs bring more. They carry on while you're away.`,
      `Tougher routes need more <b>Plating</b>; without it the haul is smaller. The planner shows "Full haul" when the Crawler is ready for a route.`,
    ]))
    + sec('Materials', `<p>One per zone. Bosses and elites of beaten zones drop a little too. They pay for Crawler upgrades and Firmware.</p><div class="wk-chips">${mats}</div>`)
    + sec('Tools', `<p>Pack 2 tools on each run (3 once the Scanner is level ${THIRD_SOCKET}).</p>`
      + list(Object.values(TOOLS).map(t => `${t.icon} <b>${t.name}</b>: ${t.text}.`)))
    + sec('Upgrades', `<p>Each module goes to level ${MODULE_MAX} for scrap and materials.</p>`
      + list(Object.values(MODULES).map(m => `${m.icon} <b>${m.name}</b>: ${m.role}.`)))
    + sec('Signal contacts', `<p>Machines still out there on the radio. Trade them what you have spare for materials; each pays more for its favourite ones.
      Pack the 📶 Signal Booster to find more.</p>`
      + list(Object.keys(CONTACTS).map(c => known.includes(c)
        ? `${CONTACTS[c].icon} <b>${CONTACTS[c].name}</b>: takes ${CONTACTS[c].wants}. <span class="muted">${CONTACTS[c].text}</span>`
        : '📶 <span class="muted">Unknown signal</span>')));
}

function firmware() {
  const rings = FW_RINGS.map((r, i) => ringOpen(state, i)
    ? `<b>v${r.v}</b> ${boss(r.zone)}` : `<span class="muted">🔒 v${r.v}</span>`).join(' · ');
  const kinds = {};
  for (const id of PATCHES) kinds[FIRMWARE[id].kind] = (kinds[FIRMWARE[id].kind] || 0) + 1;
  return shot('firmware', 'Firmware: tap a patch on the rings to see what it does and install it.')
    + sec('Upgrading Scrappy itself', `<p>Firmware opens when ${boss(FW_ZONE)} falls (💾 in the sidebar). Patches are permanent upgrades to Scrappy, whatever parts it wears,
      paid with scrap and expedition materials. Each ring is a version; each later boss of the chapter opens the next one.</p>
      <p>From here on Firmware is where Scrappy's power comes from: each zone after ${boss(FW_ZONE)}'s is about ×${FW_TIER} tougher than the one before, and parts alone won't keep up. Fill each ring's Attack and Max HP tracks before the next zone.</p><p>${rings}</p>`)
    + sec('Kinds of patch', list([
      `<b>Stat tracks</b> have several levels. ⚔️ Attack, ❤️ Max HP and ➕ Regen levels multiply (a maxed ring's Attack track is about ×${FW_TIER}); the others add points.`,
      `<b>🔑 Keystones</b> install once, then you pick one of two options. Swap between them any time, for free.`,
      `<b>Utilities</b> are one-offs: a longer offline time, or an extra gear set.`,
      `<b>Hazard protection</b> guards Scrappy against the next zone's hazard (see the 🛡️ Hazards tab).`,
    ]) + `<p class="muted">Nothing is refunded, so there's no wrong order: every patch stays.</p>`);
}
// Plan C2.3: the zone hazards, a section each for zones reached (the rest stay hidden).
function hazards() {
  const seen = HZ().filter(h => state.maxLvl > h.zone * 10), more = HZ().length - seen.length;
  return sec('Zones that fight back', `<p>The last zones of Chapter 2 each have a hazard: one mechanic that weakens Scrappy in every fight there, bosses included.
      A chip under Scrappy's health bar shows it as it builds, and each zone's boss has a hazard move that makes it worse.</p>
      <p>Without protection, the hazard <b>shields the zone's boss completely</b>: Scrappy's hits do nothing until the patch is in.
      Only that zone's 💾 Firmware hazard patch protects Scrappy; parts and stats don't. The patch sits on the ring the previous boss opens,
      so it can be ready before you arrive. Whatever a hazard builds up clears when the fight ends.</p>`)
    + seen.map(hazardSec).join('')
    + (more ? `<p class="muted">🔒 ${more} more hazard${more > 1 ? 's' : ''} further on.</p>` : '');
}
function hazardSec(h) {
  const Z = ZONES[h.zone], P = FIRMWARE[h.patch], mv = h.move;
  const adds = Z.enemies.filter(e => e.hz).map(e => `${e.icon} <b>${e.name}</b>`).join(', ');
  const mats = P.mats.map(m => MATERIALS.find(x => x.id === m)).filter(Boolean).map(m => `${m.icon} ${m.name}`).join(' + ');
  const how = {
    spores: [
      `Every ${SPORE_EVERY} s of fighting adds a spore stack, up to ${SPORE_MAX}. Each stack cuts <b>Regen</b> by ${SPORE_REGEN}%.`,
      `At ${SPORE_MAX} stacks Scrappy <b>burns</b> for ${SPORE_DOT}% of its Max HP every second.`,
      adds && `Each hit from ${adds} adds a stack.`,
      `${boss(h.zone)}'s <b>${mv.name}</b> adds ${mv.n} stacks every ${mv.every} s, so long boss fights hurt most.`,
      `${P.icon} <b>${P.name}</b> keeps the spores out completely.`,
    ],
    static: [
      `The static meter fills in ${STATIC_FILL} s${adds ? ` (×${STATIC_TOTEM} faster against ${adds})` : ''}.`,
      `When it's full, an <b>arc</b> stuns Scrappy for ${STATIC_STUN} s and hits it for ${STATIC_HIT}% of its Max HP.`,
      `${boss(h.zone)}'s <b>${mv.name}</b> fills ${pct(mv.fill)} of the meter every ${mv.every} s.`,
      `${P.icon} <b>${P.name}</b> stops the stun and the hit, and turns each arc into a charge: Scrappy's next hit does +${STATIC_CHARGE}% (an ⚡ hit). Then the Overload only means more charged hits.`,
    ],
    vacuum: [
      `No air to cool the servos: <b>Attack Speed ×${VACUUM_SPD}</b>.`,
      `${boss(h.zone)}'s <b>${mv.name}</b> every ${mv.every} s cuts it by the same again for ${mv.time} s.`,
      `${P.icon} <b>${P.name}</b> removes both cuts.`,
      `Fire needs air: ${DMG.thermal.icon} Thermal does ×${THIN_AIR} damage here, sealed or not.`,
    ],
  }[h.id] || [h.text];
  return sec(`${h.icon} ${h.name} <span class="muted">· ${Z.icon} ${Z.name}</span>`,
    list(how) + `<p class="muted">Patch: ${P.icon} ${P.name}, Firmware v${FW_RINGS[P.ring].v}${mats ? `, paid with scrap and ${mats}` : ''}.</p>`);
}

function extras() {
  return sec('🛞 Scrap rollers', `<p>Every ${ROLLER_EVERY[0]}–${ROLLER_EVERY[1] / 60} min a piece of junk rolls toward Scrappy. <b>Tap it</b> to smash it for ${ROLLER_KILLS} kills' worth of scrap.
      ${pct(ROLLER_GOLD)} are <b>golden</b>: ${ROLLER_GOLD_KILLS} kills' worth plus a part. Missing one costs nothing.
      Now and then a <b>Roll Rush</b> sends a whole wave: keep a combo going and finish with the Big One.</p>`)
    + sec('🏆 Achievements', `<p>${ACHIEVEMENTS.length} achievements, each worth a small permanent +${ACH_PCT}% to one stat. Some are hidden until earned and only show a hint.</p>`)
    + sec('📼 Logs', `<p>${STORY.length} story entries tell what happened to the city. You get one at the start and one for each boss's first defeat.</p>`)
    + sec('🎯 Objectives', `<p>The banner at the top of the scene gives the next goal and pays scrap when it's done. Some goals unlock new buttons along the way.</p>`)
    + sec('🤖 Scrappy', `<p>Scrappy reacts to what happens: a nod for a better part, a happy hop for a big one, a groan when a boss escapes. It dozes off if you leave it alone for a while; tap it to wake it.
      Turn its chatter down in ⚙️ Settings.</p>`);
}
