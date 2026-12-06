// GameAnalytics (gameanalytics.com): anonymous play stats sent home, so we can see where real players
// stop and how long they play. The SDK is a plain <script> in index.html that sets window.gameanalytics;
// when it's missing (ad blocker, node tools, offline) every call here is a no-op.
//
//   progression  Z01 / S07   Start when a stage is first reached, Fail on each death or boss escape
//                            before its first clear, Complete on the first clear
//   dimension 01 the frontier zone (Z01…), so every dashboard can be split by how far the player is
//   dimension 02 where the game is hosted: itch (itch.io's iframe) · crazygames (the CrazyGames build,
//                npm run crazygames, or any *.crazygames.* host) · local (?gadebug) · other
//                (github is still declared for older data, but GitHub Pages no longer sends anything)
//   design       Tutorial:Step:03 · Tutorial:Done · Tutorial:Skipped:03 (the step up when skipped;
//                no Step/Done after a skip)                                 value = play seconds
//                Objective:04 · Achievement:<id> · Story:<id> · Outpost:<building>:L2
//                Boss:Z03:FirstKill (drone level) · Boss:Z03:Mastery (tier) · Elite:Z02:FirstKill
//                Boss:Z01:Death:Weak / Boss:Z01:Escape:Resisted (boss HP % left; arm vs the boss:
//                Weak, Resisted or Neutral) · Boss:Z01:Win:Weak (seconds used), until the first kill
//                Drone:Level (every 5th level) · Happening:<id> (score) · Session:Offline (s credited)
//                Use:<action> (times used this session: fuse, reforge, retune, salvage, plant…)
//                Settings:StatsOff (play seconds): the last event before the player turns stats off
//   chapter 2    Chapter:C01:Done (play seconds) when a chapter's finale boss first falls
//                Expedition:Z03 (material hauled) each Crawler run home · Crawler:<module>:L2 (play seconds)
//                Trade:<contact> (play seconds) each trade sent · Firmware:Ring:01 (play seconds) a ring opens
//                Patch:<id>:L2 (play seconds) each patch level installed · Hybrid:<seed> (play seconds) first find
//                Hazard:<id>:<what> (times this batch: stack, full, charge, arc, shrug, move) with the batches
//   resource     scrap earned / spent by source and sink, batched every 5 minutes and at session end
//   error        uncaught errors (message + where), a few per page load
//   sessions     automatic; a session ends after the tab has been hidden for a minute, so a quick
//                tab switch doesn't split it and a forgotten background tab isn't counted as play
//
// The player can turn it off in ⚙️ Settings (state.stats); that sends Settings:StatsOff, then nothing.
// Off at boot = the SDK is never started.
// Never started when played locally (localhost, LAN IPs, file://), so dev play doesn't pollute the stats,
// nor on GitHub Pages (*.github.io), so only the itch.io build (and other hosts) count.
// ?gadebug in the URL logs every event to the console (and, locally, does send them, for testing).

import { state } from './state.js';
import { on } from './events.js';
import { VERSION, ZONES, TUTORIAL, zoneOf, stageOf } from './data.js';
import { PLATFORM } from './platform.js';

const GAME_KEY = '2d933338e4d0c5277cf4c0ba44f04a9f';
const SECRET_KEY = 'e611e931d5b7cd9f4e34ea3efc1ab14730bde64c';
const HIDDEN_END = 60_000;        // ms hidden before the session ends
const FLUSH_EVERY = 300_000;      // ms between scrap / usage batches
const MAX_ERRORS = 5;             // per page load
const SOURCES = ['kills', 'offline', 'salvage', 'objectives', 'rollers', 'rush'];
const SINKS = ['upgrade', 'retune', 'reforge', 'build', 'packs', 'crawler', 'firmware', 'trade'];

const sdk = () => globalThis.gameanalytics;
const GA = () => sdk()?.GameAnalytics;
let ready = false, live = false, hideTimer = null, errors = 0;

const pad = n => String(n).padStart(2, '0');
const zoneId = z => `Z${pad(z + 1)}`;
const tiers = lvl => [zoneId(zoneOf(lvl)), `S${pad(stageOf(lvl))}`];
const play = () => Math.round(state.playTime);
const send = fn => { if (ready && state.stats !== false) try { fn(GA(), sdk()); } catch (e) { /* never break the game */ } };
const design = (id, value) => send(ga => (value === undefined ? ga.addDesignEvent(id) : ga.addDesignEvent(id, value)));
// Where the page is served from. itch.io runs HTML games in an iframe on *.itch.zone (older: *.hwcdn.net).
const loc = globalThis.location || {};
const HOST = loc.hostname || '';
const LOCAL = loc.protocol === 'file:' || !HOST || HOST === 'localhost' || HOST.endsWith('.localhost')
  || HOST.endsWith('.local') || HOST === '[::1]' || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(HOST);
const SITES = ['itch', 'github', 'local', 'other', 'crazygames'];
const site = () => LOCAL ? 'local'
  : PLATFORM === 'crazygames' || /(^|\.)crazygames\.[a-z.]+$/.test(HOST) ? 'crazygames'
  :/(^|\.)(itch\.zone|itch\.io|hwcdn\.net)$/.test(HOST) ? 'itch' : HOST.endsWith('.github.io') ? 'github' : 'other';
const DEBUG = /[?&]gadebug\b/.test(loc.search || '');

const slug = s => String(s).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 32) || 'x';

export function initAnalytics() {
  if (ready || !GA() || state.stats === false || (LOCAL && !DEBUG) || site() === 'github') return;
  try {
    const ga = GA();
    if (DEBUG) ga.setEnabledInfoLog(true);
    ga.configureBuild(VERSION);
    ga.configureAvailableCustomDimensions01(ZONES.map((_, z) => zoneId(z)));
    ga.configureAvailableCustomDimensions02(SITES);
    ga.configureAvailableResourceCurrencies(['scrap']);
    ga.configureAvailableResourceItemTypes([...SOURCES, ...SINKS]);
    ga.setCustomDimension01(frontierZone());   // before initialize, so the session-start event carries them too
    ga.setCustomDimension02(site());
    ga.initialize(GAME_KEY, SECRET_KEY);   // starts the first session
    ready = live = true;
  } catch (e) { return; }
  baseline();
  document.addEventListener('visibilitychange', onVisibility);
  addEventListener('pagehide', flush);
  setInterval(flush, FLUSH_EVERY);
  setInterval(watchTutorial, 2000);
  addEventListener('error', ev => reportError(ev.message, ev.filename && `${ev.filename.split('/').pop().split('?')[0]}:${ev.lineno}`));
  addEventListener('unhandledrejection', ev => reportError(String(ev.reason?.message || ev.reason)));
}

// Settings toggle. Turning it off sends one last Settings:StatsOff (play seconds) and ends the session,
// which pushes the queue out at once (the SDK sends nothing while submission is off); then nothing more.
// Turning it back on starts a fresh session.
export function setStatsEnabled(enabled) {
  if (!enabled && ready && state.stats !== false) {
    flush();
    design('Settings:StatsOff', play());
    send(ga => ga.endSession());
    live = false;
  }
  state.stats = enabled;
  if (enabled && !ready) initAnalytics();
  else if (ready) try {
    GA().setEnabledEventSubmission(enabled);
    if (enabled && !live && !document.hidden) { frontier(); GA().startSession(); live = true; }
  } catch (e) { /* ignore */ }
}

// ---- Sessions: end after a minute hidden, resume (or start a new one) when shown again ----
function onVisibility() {
  if (document.hidden) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { flush(); send(ga => ga.endSession()); live = false; }, HIDDEN_END);
  } else {
    clearTimeout(hideTimer);
    if (!live) { frontier(); send(ga => ga.startSession()); live = true; }
  }
}

// ---- Progression (called from track.js / sim.js / main.js) ----
const progress = (status, lvl) => send((ga, m) => ga.addProgressionEvent(m.EGAProgressionStatus[status], ...tiers(lvl)));
export const gaReached = lvl => { progress('Start', lvl); frontier(); };
export const gaCleared = lvl => progress('Complete', lvl);
export const gaFailed = lvl => progress('Fail', lvl);
export const gaBossFirstKill = zone => design(`Boss:${zoneId(zone)}:FirstKill`, state.level);
// A boss fight before its first kill: how it ended, whether the arm matched, and how close it was.
export function gaBossFight(e, outcome, dmgType) {
  if (!e || !e.boss) return;
  const arm = dmgType === e.weak ? 'Weak' : dmgType === e.resist ? 'Resisted' : 'Neutral';
  const value = outcome === 'Win' ? Math.round((e.timeMax || 0) - (e.timeLeft || 0)) : Math.round(100 * Math.max(0, e.hp) / e.maxHp);
  design(`Boss:${zoneId(zoneOf(e.lvl))}:${outcome}:${arm}`, value);
}
export const gaOffline = secs => { if (secs > 0) design('Session:Offline', Math.round(secs)); };
const frontierZone = () => zoneId(Math.min(zoneOf(state.maxLvl), ZONES.length - 1));
function frontier() { send(ga => ga.setCustomDimension01(frontierZone())); }

// ---- Milestones and feature use, from the game's event bus ----
const uses = {};
const used = k => { uses[k] = (uses[k] || 0) + 1; };
on('achievement', a => design(`Achievement:${slug(a.id)}`, play()));
on('story', id => design(`Story:${slug(id)}`, play()));
on('objective', () => design(`Objective:${pad(state.obj.i)}`, play()));
on('built', (b, l) => design(`Outpost:${slug(b)}:L${l}`, play()));
on('mastery', (z, tier) => design(`Boss:${zoneId(z)}:Mastery`, tier));
on('kill', e => { if (e.elite && state.elites[zoneOf(e.lvl)] === 1) design(`Elite:${zoneId(zoneOf(e.lvl))}:FirstKill`, state.level); });
on('levelUp', () => { if (state.level % 5 === 0) design('Drone:Level', state.level); });
on('eventEnd', (ev, res) => design(`Happening:${slug(ev.id)}`, Number(res?.score) || 0));
on('vault', () => design('Vault:Open', play()));
for (const k of ['fuse', 'reforge', 'retune', 'salvage', 'equip', 'loadout', 'plant', 'harvest', 'graft', 'feed']) on(k, () => used(k));
on('fuse', (out, kept, auto) => { if (auto) used('autofuse'); });
// Chapter 2 systems
on('chapterEnd', (e, ch) => design(`Chapter:C${pad(ch + 1)}:Done`, play()));
on('crawlerBack', res => design(`Expedition:${zoneId(res.z)}`, res.n));
on('module', (m, l) => design(`Crawler:${slug(m)}:L${l}`, play()));
on('trade', c => design(`Trade:${slug(c)}`, play()));
on('firmware', i => design(`Firmware:Ring:${pad(i + 1)}`, play()));
on('patch', (id, l, swap) => { if (swap === undefined) design(`Patch:${slug(id)}:L${l}`, play()); else used('keystone'); });
on('hybrid', (id, first) => { if (first) design(`Hybrid:${slug(id)}`, play()); });
on('hazard', (id, what) => used(`hazard:${slug(id)}:${slug(what)}`));

// ---- Tutorial funnel: each step reached, finished or skipped ----
// Tutorial:Skipped:03 = skipped while step 03 was up. After a skip the steps still tick over in the
// background (sim.js tutorialStep), so they are no longer sent: the funnel counts only guided players.
let tutSeen = -1, tutSkipped = false;
function watchTutorial() {
  const t = state.tut;
  if (tutSeen < 0) { tutSeen = t.step; tutSkipped = !!t.skipped; return; }   // where this load started
  if (t.skipped && !tutSkipped) { tutSkipped = true; design(`Tutorial:Skipped:${pad(tutSeen)}`, play()); }
  while (tutSeen < t.step && tutSeen < TUTORIAL.length) {
    tutSeen++;
    if (!tutSkipped) design(tutSeen >= TUTORIAL.length ? 'Tutorial:Done' : `Tutorial:Step:${pad(tutSeen)}`, play());
  }
}

// ---- Batches: scrap flow and feature use since the last flush ----
let lastIncome = {}, lastSpend = {};
function baseline() { lastIncome = { ...state.track.income }; lastSpend = { ...state.track.spend }; }
function flush() {
  if (!ready) return;
  const flow = (now, before, kinds, type) => {
    for (const k of kinds) {
      const n = Math.round((now[k] || 0) - (before[k] || 0));
      if (n > 0) send((ga, m) => ga.addResourceEvent(m.EGAResourceFlowType[type], 'scrap', n, k, k));
    }
  };
  flow(state.track.income, lastIncome, SOURCES, 'Source');
  flow(state.track.spend, lastSpend, SINKS, 'Sink');
  baseline();
  for (const [k, n] of Object.entries(uses)) {
    design(k.startsWith('hazard:') ? `Hazard:${k.slice(7)}` : `Use:${k}`, n);
    delete uses[k];
  }
}

// ---- Errors ----
function reportError(msg, where) {
  if (!msg || errors >= MAX_ERRORS) return;
  errors++;
  send((ga, m) => ga.addErrorEvent(m.EGAErrorSeverity.Error, `${VERSION} ${where || ''} ${msg}`.slice(0, 8000)));
}
