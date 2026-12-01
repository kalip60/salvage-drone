# Salvage Drone — Plan & Ideas

> Living doc for what comes after the MVP. `DESIGN.md` describes what exists; this file is where we
> ideate, prioritise and track what's next. Mark items `[x]` when shipped, strike ideas we drop.

## Where we are (MVP, Dec 2026)

Shipped: auto-combat, 5 slots, 5 damage types with weakness/resistance, 6 rarities, scrap upgrades,
drone level/XP, 5 zones × 10 stages with bosses, death → retreat, auto-advance, auto-salvage threshold,
offline progress (8 h cap), procedural zone art, combat FX, localStorage save.

**The gap:** once you hit stage 50 (or a wall before it) there is nothing left to *want*. Every next
step should either add a long-term goal or make the moment-to-moment loop more interesting.

---

## Guiding principles

1. **One new system at a time.** Each phase should be playable and fun on its own before the next starts.
2. **Every system feeds the core loop.** Garden, outpost, prestige — all must end up making the drone
   push deeper, faster. No side games that don't connect.
3. **Decisions over numbers.** Damage-type swapping is our best mechanic; new systems should create
   similar "which one do I pick?" moments, not just bigger multipliers.
4. **Respect the idle player.** Everything must progress offline or be clearly an "active bonus".
5. **Keep it a single static page.** No build step, no backend (GitHub Pages via `.nojekyll`).

---

## Phase 1 — Hardening the MVP (small, do first)

Things that make everything later easier and stop players bouncing. Goal: when Phase 1 is done we can
(a) add systems without breaking saves, (b) *measure* pacing instead of guessing, and (c) the core loop has
one real tactical decision (boss weakness) and one fewer chore (manual arm swapping).

### What the code does today (findings)

- `state.v = 1` already exists but nothing reads it; `load()` is `Object.assign(newState(), data)` — new
  top-level fields get defaults for free, but renamed/removed fields and item-shape changes don't.
- `tick()` mixes simulation with DOM side effects (`fxPlayerHit`, `fxKill`, `log`, `fxCoins`…), and
  `start()` runs on import, so nothing can run headless yet.
- Offline progress (`offlineProgress`) only grants scrap + XP at 50%: **no loot, no stage progress**, and
  if you close the game on a boss stage, every offline "kill" is paid as a boss (8× scrap). Exploit.
- Cargo tiles already show a green ▲ for "better than equipped" (via `itemScore`), so that item is
  mostly done — what's missing is *why* it's better (the score weights in `SCORE_W` are hidden).
- At a wall, the drone dies, retreats one stage, clears it, auto-advances and dies again — an implicit
  farm loop. Fine, but invisible: the player isn't told they've hit a wall.

### 1.1 Split game.js into ES modules — ✅ done (2026-12-01)

```
index.html  → <script type="module" src="src/main.js">
src/data.js     constants, data tables, pure formulas (enemyHp, killScrap, upgradeCost, itemScore…)
src/util.js     $, fmt, fmtTime, mulberry32
src/events.js   tiny on/emit bus
src/state.js    newState(), live `state` binding, save/load
src/sim.js      tick, combat, loot, inventory, offlineProgress — no DOM, seedable via setRng()
src/art.js      drone SVG + zone backgrounds
src/fx.js       subscribes to sim events → animations
src/render.js   HUD, panels, tooltips, menus, modals, battle-log buffer
src/main.js     boot, game loop, input wiring, parallax camera
```

- Sim events: `spawn · hit · hurt · kill · death · revive · levelUp · loot · salvage · travel · log`.
- `offlineProgress()` now returns a summary; `main.js` shows the modal.
- `package.json` only sets `"type": "module"` so Node can import `src/*.js`. No dependencies.
- Checked: existing saves load unchanged; combat, FX, equip, travel and stats work in the browser with
  no console errors; a seeded 1-hour headless run takes ~70 ms in Node.
- ⚠️ ES modules don't load from `file://` — run `python3 -m http.server 8123` (the
  `salvage-drone` config in `.claude/launch.json`). GitHub Pages is fine.

### 1.2 Save versioning, migrations, export/import

- Start reading the existing `v` field. `const MIGRATIONS = { 1: s => {...}, 2: s => {...} }`;
  `load()` runs every migration from `data.v` up to `CURRENT_V`, then the `Object.assign` defaults.
- Keep `SAVE_KEY` fixed from now on (versions live inside the save, not in the key).
- Before migrating, copy the raw save to `SAVE_KEY + '-backup'` — cheap insurance.
- **Export:** Settings → "Export save" → `btoa(JSON)` in a textarea + copy button.
  **Import:** paste → validate (parses, has `v`, `equipped`, `inv`) → confirm → replace → reload.
- Optional: prefix the string (`SD1:…`) so we can reject garbage with a friendly error.
- ✅ Done when: an old v1 save loads into v2 with a no-op migration, and export → reset → import
  restores the exact state.

### 1.3 Fix offline progress

- Cap offline stage to the last **non-boss** stage ≤ current (fixes the boss-payout exploit).
- Grant **loot**: expected drops = `kills × 0.22 × (1 + find%)`, roll them, auto-salvage per the
  player's threshold, put the best N into cargo (respecting `INV_MAX`), salvage the rest. Show
  "📦 12 parts found (3 kept)" in the welcome-back modal.
- Keep the 50% efficiency. **Decided: no offline stage advance** (an Upload/chip-tree perk can add it later).

### 1.4 Balance simulator — `node tools/sim.mjs`

- Imports `src/sim.js`, seeds RNG, runs ticks at `TICK = 0.1` for N simulated hours (fast: ~100k
  ticks/sec should be easy).
- **Bot policy** (configurable): auto-equip when `itemScore` is higher; pick the arm matching the
  current enemy weakness if owned; spend scrap on the cheapest upgrade first; salvage below Refurbished.
- **Output:** a table every 15 sim-minutes — stage, max stage, level, scrap, deaths, equipped rarity
  per slot — plus "time to reach stage 10/20/30/40/50" and detected **walls** (>30 min without a new
  max stage).
- Flags: `--hours 48 --seed 1 --policy greedy|lazy --csv out.csv`. `lazy` = only checks in every
  4 h (equips/upgrades then), to model the idle player.
- Use it to set targets: first draft of pacing goals (to discuss) —

  | Milestone | Active player | Lazy (4 h check-ins) |
  |---|---|---|
  | Clear Zone 1 | ~20 min | ~2 h |
  | Clear Zone 2 (Upload unlock) | ~3 h | ~12 h |
  | First wall | Zone 3 | Zone 3 |

- ✅ Done when: the sim runs 48 h in < 30 s and we have a CSV/chart of the current curve.

### 1.5 Boss timer

- Boss fights get a **30 s timer** (bar under the boss HP bar). Timeout = boss retreats (not a death,
  no reboot delay): drone drops back one stage, log "⏱️ The Lawnmower Warlord got away".
- Makes damage type matter: weakness ×1.5 vs resist ×0.6 is a 2.5× DPS swing — the difference
  between a 20 s kill and a 50 s fail.
- Auto-advance should **stop retrying a boss** after 3 timeouts in a row and farm the previous stage,
  with a "Retry boss" button + a hint "Weak to 🔥 Thermal" on the stage nav.
- Tune the 30 s with the simulator (bot with matching arm should win ~80% of first attempts at the
  "expected" gear level).

### 1.6 Loadouts *(decided: full loadouts, 2026-12-01)*

A loadout is a named, saved set of the 5 equipped parts that you can switch to with one click.

**Data**
- `state.loadouts = [{ name: 'Set 1', parts: { chassis: id, arm: id, core: id, sensor: id, utility: id } }, …]`,
  3 sets to start (more = a chip-tree perk later). `state.activeLoadout = 0`.
- Sets store **item ids**, not copies — a part is one physical object. Parts in a non-active set
  sit in cargo as normal.

**Behaviour**
- **Save:** "Save current to Set N" overwrites the set with what's equipped right now.
- **Switch:** equip every part in the set; whatever was equipped goes back to cargo. If a part in the
  set no longer exists, leave the current part in that slot and show a ⚠️ on the set.
- **Cargo space:** switching is a swap, so it never needs free cargo (a slot that's empty in the set
  but filled now is the only case needing space — skip it if cargo is full).
- **Protection:** parts used by any set get a small 🔖 badge and are **excluded from auto-salvage and
  "Salvage below"**. Manual salvage asks for confirmation.
- **Upgrades** follow the part (they're on the item), so upgrading a part helps every set using it.
- A part can be in several sets (e.g. the same chassis in all three).

**Auto-switch rules** (the idle-friendly bit)
- Per set, an optional trigger: *Boss stages* / *Normal stages* / *Never*. Example: "Boss set" on boss
  stages, "Farm set" everywhere else. Checked when a stage starts, not mid-fight.
- Natural partner for the boss timer (1.5): the stage nav's "Weak to 🔥" hint tells you what to put
  in your boss set.
- Later chip-tree perk: "Adaptive set" — auto-picks the arm matching the enemy's weakness from cargo.

**UI**
- A row of 3 set buttons above the doll (`[⚔️ Farm] [👑 Boss] [Set 3]`), active one highlighted,
  rename on double-click. Right-click / long-press a set → Save current · Rename · Trigger · Clear.
- Tooltip on a set lists its 5 parts and the stat totals vs. current.

**Sim (1.4):** the bot uses two sets (farm + boss with the weakness arm) to measure how much loadouts
help clear bosses within the timer.

✅ Done when: save → switch → switch back restores the exact gear; auto-switch triggers on boss
stages; set parts survive auto-salvage; loadouts persist through save/export/import (and a v1→v2
migration adds `loadouts`).

### 1.7 Clarity & QoL

- Tooltip on compare: show the **score delta** and the weighted reason ("+42 ATK, −30 HP").
- **Wall indicator:** after 3 deaths on the same stage, the stage nav shows "🧱 Wall — upgrade parts or
  find a weakness arm" instead of silently looping.
- Show next upgrade cost on the equipped slot so "can I afford it?" is visible without clicking.
- **Mobile pass:** test at 375 px — the two existing breakpoints (1250 px, 860 px) need a phone layout
  check; context menu & tooltips must work on tap (no hover).

### Order & size

| # | Task | Size | Depends on |
|---|---|---|---|
| 1.1 | ES modules + event emitter | M | — |
| 1.2 | Save versioning, export/import | S | 1.1 |
| 1.3 | Offline fix | S | 1.1 |
| 1.4 | Simulator | M | 1.1 |
| 1.5 | Boss timer | S | 1.4 (to tune) |
| 1.6 | Loadouts (3 sets + auto-switch) | M | 1.2 (migration), 1.5 |
| 1.7 | Clarity & mobile | S–M | — (can run any time) |

### Decisions

- ✔️ Boss timeout → drone **drops back one stage** (no reboot delay). *(2026-12-01)*
- ✔️ Offline progress **does not advance stages** for now; maybe an Upload perk later. *(2026-12-01)*
- ✔️ **Full loadouts** (3 sets, auto-switch on boss/normal stages) instead of a spare arm. *(2026-12-01)*

### Open questions (Phase 1)

- Pacing targets in 1.4: roughly the feel you want?

## Phase 2 — Upload (prestige)

The biggest missing piece: a reason to keep playing after the wall. Do this before outpost/garden
because it defines the long-term pacing every other system must fit.

- Unlocks after beating the Zone 2 boss (Tunnel Leviathan).
- Reset stage, level, scrap, parts → gain **Memory Chips** based on highest stage reached
  (e.g. `floor((maxStage / 10) ^ 1.6)`).
- Each chip: small passive bonus (+5% ATK/HP/Scrap) — and spendable in the **Chip Tree**:
  - Start with a Refurbished arm of your choice of damage type
  - Auto-equip better parts
  - Auto-swap arm to enemy weakness
  - Keep one equipped part through Upload ("memory backup")
  - +1 cargo rows, longer offline cap
  - 6th equipment slot (🦿 Legs? 🧠 AI module?)
- **Flavour:** every upload, the drone gets a new body — visually change the drone SVG per upload
  count / dominant damage type. Nice payoff for little work.

**Open questions**
- Chips spent vs. chips kept? (Spending = more decisions; keeping = simpler. Maybe both: tree costs
  nothing, chips just unlock nodes at thresholds.)
- How fast should the 2nd run feel? Target: reach the old wall in ~25% of the time.

## Phase 3 — Outpost (scrap sink)

Late-game scrap piles up with nothing to buy. Buildings fix that.

| Building | Effect | Notes |
|---|---|---|
| Weapon Bench | +ATK% | |
| Armor Bay | +HP% / +DEF% | |
| Generator | +Atk speed | |
| Scrap Magnet | +Scrap% & passive scrap/sec | makes offline feel better |
| Recycler | salvage gives more; unlock **crafting** (3 → 1 of next rarity) | |
| Workshop | reroll a part's damage type / one stat | strong decision tool |
| Comms Tower | unlocks Expeditions (Phase 5) | |

- Buildings reset on Upload but chip perks can make them cheaper / keep a level.

## Phase 4 — Hydroponics (the heart of the theme)

"Keep the last plants on Earth alive." Slow, permanent, *not* reset by Upload — this is the
long-term emotional anchor.

- A small grid of plots (start 2×2, expand with chips). Plant seeds, they grow in real time (minutes →
  hours), harvest for permanent % bonuses.
- Seeds drop rarely from enemies; each zone drops its own species (Rust Moss, Sewer Lotus, Mall Fern,
  Server Ivy, Glow Bloom…).
- **Mutations:** adjacent plots of different species have a chance to cross into a hybrid seed.
  Collectible "seed book" with silhouettes for undiscovered ones — great completionist hook.
- Plants need **water/power** produced by the outpost → ties Phase 3 and 4 together.

## Phase 5 — Expeditions & crafting materials

- Send sub-drones (built from spare parts! — another use for junk) on timed runs to cleared zones.
- Return with materials: Copper, Coolant, Rare Earth, Data Shards, Seeds.
- Materials feed crafting at the Recycler/Workshop and outpost upgrades.
- Good "check back in 2 hours" loop for idle players.

## Phase 6 — Content & endgame

- **Zones 6+:** Orbital Elevator, Frozen Data Vault, Overgrown Citadel, …, then **endless zones**
  with procedurally mixed enemy pools and scaling for prestige pushing.
- **Elite enemies** with modifiers (Shielded, Regenerating, Splitting, Reflects Thermal).
- **Set bonuses:** parts from the same zone boss = 2/3/5-piece bonus. Gives a reason to farm specific bosses.
- **Story logs:** terminal entries per zone telling what happened to the city — drop on first
  boss kill. Cheap, adds a lot of atmosphere.
- **Achievements** with tiny permanent bonuses.

---

## Wilder ideas (unsorted, not committed)

- **Drone companion:** a second, tiny drone assembled from junk parts that fights alongside you.
- **Signal damage hacks enemies** — chance to convert a hacked enemy into a temporary ally.
- **Weather / day-night** per zone affecting damage types (rain → Electric ×1.2).
- **Daily "salvage contract"**: a seeded challenge run with fixed loadout and leaderboard via a shared seed.
- **Radio:** occasional transmissions from other surviving drones; choose to reply → small events.
- **Overclock:** active ability — 10 s of double speed, then a cooldown/overheat. Rewards attention
  without punishing idling.
- **Part affixes:** "of the Leviathan" (+% vs bosses), "Leaky" (corrosive DoT) — Diablo-lite.
- **Sound:** subtle synth bleeps for hits/crits/loot, off by default.

## Tech notes

- Keep the sim deterministic-ish and decoupled from rendering so the balance simulator and offline
  progress can reuse the same `tick()`.
- Big numbers: if endless zones arrive, `Math.pow(1.19, lvl)` overflows around lvl ~4000 —
  plan for log-space or a `break_infinity`-style lib (via CDN) before then.
- Consider a tiny test harness for formulas (upgrade cost, salvage value, chip gain).

## Suggested order

1. Phase 1: save versioning, export/import, sim script, boss timer
2. Phase 2: Upload + small chip tree
3. Phase 3: Outpost (3–4 buildings)
4. Phase 4: Hydroponics
5. Re-balance with the sim, then Phase 5/6 content

## Open questions for us

- Target session pattern: check-in every few hours, or active play sessions? (Affects offline cap,
  active abilities, timer lengths.)
- How long should a "full" first run (to The Meltdown) take? 3 days? 2 weeks?
- Should Hydroponics come *before* Upload because it's the theme's hook?
- Keep emoji icons, or move to custom SVG icons for a more consistent look?
