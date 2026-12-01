// New-build check. GitHub Pages caches index.html for up to 10 minutes, so a
// player can boot an old build right after a deploy. tools/stamp.mjs writes the
// build id into <meta name="build"> and version.json; we poll version.json past
// every cache and, when it differs, offer a reload to a fresh URL (which skips
// the cached index.html). The game saves on beforeunload, so reloading is safe.

const CHECK_EVERY = 5 * 60 * 1000;
const running = document.querySelector('meta[name="build"]')?.content;
let shown = false;

async function latestBuild() {
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).build || null;
  } catch { return null; }
}

function showBanner(build) {
  shown = true;
  const bar = document.createElement('div');
  bar.className = 'update-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span>🛠️ A new version of Salvage Drone is available.</span>';
  const btn = document.createElement('button');
  btn.className = 'primary mini';
  btn.textContent = 'Reload';
  btn.addEventListener('click', () => {
    // A query string the browser and CDN have never seen forces a fresh index.html.
    location.replace(`${location.pathname}?build=${build}${location.hash}`);
  });
  bar.append(btn);
  document.body.append(bar);
}

async function check() {
  if (shown || !running) return;
  const build = await latestBuild();
  if (build && build !== running) showBanner(build);
}

export function startUpdateCheck() {
  if (!running) return;
  check();
  setInterval(check, CHECK_EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
