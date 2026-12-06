// Where the game is published, and the CrazyGames SDK bridge (docs.crazygames.com, SDK v3).
//
// The CrazyGames build (npm run crazygames) adds <meta name="platform" content="crazygames"> and the
// SDK <script> to index.html; every other build has neither, so everything here is a no-op there.
//
//   saves     storage.getItem/setItem/removeItem go through SDK.data (the Data module: localStorage
//             for guests, synced to the CrazyGames account for signed-in players) when it is up, and
//             plain localStorage otherwise. On the first SDK boot an existing local save is copied in.
//   events    loadingStart/Stop around boot; gameplayStart while playing, gameplayStop while a menu (modal or
//             dialog) is open; happytime() on a boss's first kill; reportGameCompletedPercentage by bosses
//   audio     the site's muteAudio setting overrides the in-game sound toggle (audio.js asks sdkMuted())
//
// Never calls the SDK when its environment is 'disabled' (any non-CrazyGames host): every call throws there.

const meta = globalThis.document?.querySelector('meta[name="platform"]');
export const PLATFORM = meta?.content || '';

let sdk = null;   // window.CrazyGames.SDK once init succeeded in 'crazygames' or 'local'
const call = fn => { if (sdk) try { return fn(sdk); } catch (e) { /* never break the game */ } };

export async function initPlatform() {
  const S = globalThis.CrazyGames?.SDK;
  if (!S) return;
  try {
    await S.init();
    if (S.environment !== 'crazygames' && S.environment !== 'local') return;
    sdk = S;
  } catch (e) { return; }
  call(s => s.game.loadingStart());
  migrateLocal();
}

// Called once the game is up and ticking. isPlaying() says whether the player is in gameplay right now
// (not in a menu); it is re-checked whenever the `hidden` attribute of one of `watch` changes, and
// CrazyGames gets gameplayStart / gameplayStop on each change. Watched rather than hooked, since many
// places open and close the views and modals.
export function platformReady(isPlaying = () => true, watch = []) {
  if (!sdk) return;
  call(s => s.game.loadingStop());
  let playing = null;
  const update = () => {
    const now = !!isPlaying();
    if (now === playing) return;
    playing = now;
    call(s => now ? s.game.gameplayStart() : s.game.gameplayStop());
  };
  const mo = new MutationObserver(update);
  for (const el of watch) if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] });
  update();
}

export const happytime = () => call(s => s.game.happytime());
export const reportProgress = pct => call(s => s.game.reportGameCompletedPercentage(Math.max(0, Math.min(100, Math.round(pct)))));

// ---- Audio: the site's mute wins over the in-game toggle ----
export const sdkMuted = () => !!call(s => s.game.settings?.muteAudio);
export const onSdkSettings = fn => call(s => s.game.addSettingsChangeListener(fn));

// ---- Saves ----
const local = {
  getItem: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
  removeItem: k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const cloud = () => sdk?.data;
export const storage = {
  getItem: k => { const d = cloud(); if (d) try { return d.getItem(k); } catch (e) { /* fall through */ } return local.getItem(k); },
  setItem: (k, v) => { const d = cloud(); if (d) try { return d.setItem(k, v); } catch (e) { /* fall through */ } local.setItem(k, v); },
  removeItem: k => { const d = cloud(); if (d) try { return d.removeItem(k); } catch (e) { /* fall through */ } local.removeItem(k); },
};

// A player who played this build before the Data module was in (or on the same origin) keeps their save:
// copied into SDK.data once, only when SDK.data has none, so a synced account save is never overwritten.
const KEYS = ['salvage-drone-mvp-v1', 'salvage-drone-mvp-v1-backup'];   // state.js SAVE_KEY / BACKUP_KEY
function migrateLocal() {
  const d = cloud();
  if (!d) return;
  for (const k of KEYS) try {
    const mine = local.getItem(k);
    if (mine && !d.getItem(k)) d.setItem(k, mine);
  } catch (e) { /* data module disabled */ }
}
