// Packages the game for CrazyGames (docs.crazygames.com).
//
//   npm run crazygames               build crazygames/salvage-drone/ and crazygames/salvage-drone-crazygames.zip
//   npm run crazygames -- --serve    …then serve it at http://localhost:8080 (the SDK runs in 'local' mode there;
//                                     add ?gadebug to see the analytics events, tagged site = crazygames)
//
// Upload the zip in the CrazyGames developer portal as an HTML5 game. On the submission form pick
// "Progress Save: Yes, using the Data Module from the CrazyGames SDK" — saves go through SDK.data
// (src/platform.js), which the portal leaves disabled otherwise.
//
// What differs from the itch/GitHub build, all done to index.html here (the source stays the same):
//   - <meta name="platform" content="crazygames">: src/platform.js turns the SDK bridge on and
//     src/analytics.js reports every event with custom dimension 02 = crazygames
//   - the CrazyGames SDK v3 <script>, before the game modules
//   - the Buy Me a Coffee link is removed (no outbound donation links on the portal)
//   - body text isn't selectable (the portal's mobile requirement); inputs still are

import { join } from 'node:path';
import { root, copyGame, zipDir, serveDir } from '../pack.mjs';

const out = join(root, 'crazygames');
const game = join(out, 'salvage-drone');
const SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

copyGame(game, html => {
  const must = (re, what) => { if (!re.test(html)) throw new Error(`index.html: ${what} not found`); };
  must(/<title>[^<]*<\/title>/, '<title>');
  html = html.replace(/(<title>[^<]*<\/title>)/, `$1
  <meta name="platform" content="crazygames">
  <script src="${SDK}"></script>
  <style>body { -webkit-user-select: none; user-select: none; } input, textarea { -webkit-user-select: text; user-select: text; }</style>`);
  must(/\s*<a class="bmc"[\s\S]*?<\/a>/, 'Buy Me a Coffee link');
  html = html.replace(/\s*<a class="bmc"[\s\S]*?<\/a>/, '');
  return html;
});
zipDir(game, join(out, 'salvage-drone-crazygames.zip'));
if (process.argv.includes('--serve')) serveDir(game);
