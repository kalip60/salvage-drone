// GameAnalytics (gameanalytics.com): anonymous play stats sent home, so we can see where real players
// stop and how long they play. The SDK is a plain <script> in index.html that sets window.gameanalytics;
// when it's missing (ad blocker, node tools, offline) every call here is a no-op.
//
//   progression  Z01 / S07   Start when a stage is first reached, Fail on each death or boss escape
//                            before its first clear, Complete on the first clear
//   design       Boss:Z03:FirstKill (drone level), Session:Offline (seconds credited at load)
//   sessions     automatic; ended while the tab is hidden so a background tab isn't counted as play
//
// The player can turn it off in ⚙️ Settings (state.stats). Off at boot = the SDK is never started.

import { state } from './state.js';
import { VERSION, zoneOf, stageOf } from './data.js';

const GAME_KEY = '2d933338e4d0c5277cf4c0ba44f04a9f';
const SECRET_KEY = 'e611e931d5b7cd9f4e34ea3efc1ab14730bde64c';

const sdk = () => globalThis.gameanalytics;
const GA = () => sdk()?.GameAnalytics;
let ready = false;

const pad = n => String(n).padStart(2, '0');
const tiers = lvl => [`Z${pad(zoneOf(lvl) + 1)}`, `S${pad(stageOf(lvl))}`];
const send = fn => { if (ready && state.stats !== false) try { fn(GA(), sdk()); } catch (e) { /* never break the game */ } };

export function initAnalytics() {
  if (ready || !GA() || state.stats === false) return;
  try {
    if (/[?&]gadebug\b/.test(location.search)) GA().setEnabledInfoLog(true);
    GA().configureBuild(VERSION);
    GA().initialize(GAME_KEY, SECRET_KEY);   // starts the first session
    ready = true;
  } catch (e) { return; }
  document.addEventListener('visibilitychange', () => send(ga => (document.hidden ? ga.endSession() : ga.startSession())));
}

// Settings toggle.
export function setStatsEnabled(on) {
  state.stats = on;
  if (on && !ready) initAnalytics();
  else if (ready) try { GA().setEnabledEventSubmission(on); } catch (e) { /* ignore */ }
}

const progress = (status, lvl) => send((ga, m) => ga.addProgressionEvent(m.EGAProgressionStatus[status], ...tiers(lvl)));
export const gaReached = lvl => progress('Start', lvl);
export const gaCleared = lvl => progress('Complete', lvl);
export const gaFailed = lvl => progress('Fail', lvl);
export const gaBossFirstKill = zone => send(ga => ga.addDesignEvent(`Boss:Z${pad(zone + 1)}:FirstKill`, state.level));
export const gaOffline = secs => { if (secs > 0) send(ga => ga.addDesignEvent('Session:Offline', Math.round(secs))); };
