# Salvage Drone — Plan & Ideas

> Living doc for what comes after the MVP. `DESIGN.md` describes what exists; this file is where we
> ideate, prioritise and track what's next. Mark items `[x]` when shipped, strike ideas we drop.

## Where we are (MVP, Dec 2026)

Shipped: auto-combat, 5 slots, 5 damage types with weakness/resistance, 6 rarities, scrap upgrades,
drone level/XP, 5 zones × 10 stages with bosses, death → retreat, auto-advance, auto-salvage threshold,
offline progress (8 h cap), procedural zone art, combat FX, localStorage save.
Phase 1 (Dec 2026) added: versioned saves + export/import, offline loot, a headless balance simulator,
a 30 s boss timer, 3 loadouts with auto-switch, wall hints, and a phone layout.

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

## Phase 1 — Hardening the MVP — ✅ done (2026-12-01)

Goal was: (a) add systems without breaking saves, (b) *measure* pacing instead of guessing, (c) give the
core loop a real tactical decision (boss weakness) and remove a chore (manual arm swapping). All three
are in. What shipped, and the notes worth keeping:

### 1.1 ES modules ✅

```
index.html  → <script type="module" src="src/main.js">
src/data.js     constants, data tables, pure formulas (enemyHp, killScrap, upgradeCost, itemScore…)
src/util.js     $, fmt, fmtTime, mulberry32
src/events.js   tiny on/emit bus
src/state.js    newState(), live `state` binding, save/load, migrations, export/import
src/sim.js      tick, combat, boss timer, walls, loot, inventory, loadouts, offlineProgress — no DOM
src/art.js      drone SVG + zone backgrounds
src/fx.js       subscribes to sim events → animations
src/render.js   HUD, panels, tooltips, menus, modals, battle-log buffer
src/main.js     boot, game loop, input wiring, parallax camera
tools/sim.mjs   headless balance simulator (Node)
```

- Sim events: `spawn · hit · hurt · kill · escape · death · revive · levelUp · loot · newItem · salvage · travel · loadout · log`.
- ⚠️ ES modules don't load from `file://` — run `python3 -m http.server 8123` (the `salvage-drone`
  config in `.claude/launch.json`). GitHub Pages is fine.

### 1.2 Save versioning, export/import ✅

- Save format is now **v2**. `migrate()` runs `MIGRATIONS[v]` steps up to `CURRENT_V`, then fills
  defaults. **Rule: never edit a shipped migration step; add a new one.** `SAVE_KEY` stays fixed forever.
- An older save is copied to `salvage-drone-mvp-v1-backup` before migrating.
- Settings → Export / Copy / Import. Strings are `SD1:` + base64(UTF-8 JSON). Import validates, shows
  a friendly error for garbage, asks for confirmation, then reloads. Saves from a *newer* version are refused.

### 1.3 Offline progress ✅

- Offline time on a boss stage farms the stage before it (boss payout exploit fixed).
- Offline now finds **parts**: expected drops are rolled (cap 1000), auto-salvage applies, the best
  ones that fit in cargo are kept (sorted by rarity, then score), the rest are salvaged. The
  welcome-back screen shows "Parts found (N kept)" and the best find.
- Still 50% efficiency, still no stage progress (decided).

### 1.4 Balance simulator ✅ — `npm run sim` / `node tools/sim.mjs`

`--hours 48 --seed 1 --policy active|idle|returning|all --report 60 --csv out.csv --quiet`

- **active**: tab open, checks every 30 s. **idle**: tab open, checks every 4 h. **returning**: plays
  15 min every 4 h, tab closed in between (real `offlineProgress`).
- Bot: best part per slot by `itemScore`, saves a Farm loadout (normal stages) and a Boss loadout with
  the arm that hits the frontier boss hardest; upgrades cheapest-first; salvages Commons and the weakest
  extras; retries a paused boss every 5 min of play.
- Prints a progress table, detected walls, and a "time to clear each zone" summary. Deterministic per
  seed. All three policies × 48 h run in ~1 s.

**First measurement (current balance, seeds 1 and 2):**

| Zone cleared | active | idle (4 h check-ins) | returning (15 min / 4 h) |
|---|---|---|---|
| Suburb Ruins | 9 min | 4 h | 9 min |
| Flooded Metro | 37–40 min | 4–8 h | 4 h |
| Dead Mall | ~1 h 10 min | 12–20 h | 8 h |
| Server Farm | ~1 h 50 min | 20–40 h | 8–16 h |
| Reactor Zone (game done) | **~2 h 45 min** | 36 h – not in 48 h | 12–20 h |

**What this tells us**
- 🚩 **An active player finishes all content in under 3 hours.** Against the draft targets (Zone 2 in
  ~3 h active) the game is ~5× too fast for active play. Idle pacing is closer to the targets.
- The gap between active and idle is huge (~13×). Most of it is upgrades: idle players sit on piles of
  scrap between check-ins. Phase 2+ systems that spend scrap automatically (or Upload perks) would close it.
- Walls are real for idle players (Dead Mall, Server Farm, Reactor 8 each 3–8 h).
- The boss timer bites: the active bot logs ~20 escapes in its 2¾ h run, mostly before its gear catches up.

### 1.5 Boss timer ✅

- 30 s timer bar under the boss HP bar (turns red under 10 s). Timeout = "got away": drone drops back
  one stage, no reboot delay.
- Deaths and escapes at the frontier stage count as failures. After **3 in a row** at a frontier boss,
  auto-advance stops walking into it, a log line says what it's weak to, and a **👑 Retry boss** button
  appears. The boss pip's tooltip always shows weakness/resistance.
- Not tuned yet — see "Next" below; the whole curve needs a pass first.

### 1.6 Loadouts ✅

- 3 sets above the doll. Click = equip set (an empty set opens its menu). `⋯` menu: Equip · Save
  current parts here · Auto-switch on *Manual only / Normal stages / Boss stages* · Rename · Clear.
- Sets store item ids; a `null` slot means "keep whatever is equipped". Salvaged parts show ⚠️ on the set.
- Set parts get a 🔖 badge, are skipped by "Salvage below", and manual salvage asks first.
- One set per trigger. Auto-switch happens when an enemy spawns and only when the wanted set changes,
  so manual tweaks are kept until the next stage type.

### 1.7 Clarity & QoL ✅

- Tooltip says "▲ 23% better overall" / "▼ worse" vs. the equipped part (same weights as the green ▲),
  and which loadouts use the part.
- **Wall chip** in the scene after 3 failures at the frontier stage ("🧱 Wall at stage 7 — upgrade
  parts…"), and the pip gets a red ring.
- Each equipped slot shows its next upgrade cost (green when affordable).
- Phone layout (≤ 480 px): checked at 375 px — no horizontal scroll, stage pips on their own row, tap
  menus include the part's stats (no hover on touch). Right column scrolls instead of clipping.

### Decisions

- ✔️ Boss timeout → drone **drops back one stage** (no reboot delay). *(2026-12-01)*
- ✔️ Offline progress **does not advance stages** for now; maybe an Upload perk later. *(2026-12-01)*
- ✔️ **Full loadouts** (3 sets, auto-switch on boss/normal stages) instead of a spare arm. *(2026-12-01)*

### Next: balance pass (before Phase 2)

Use `npm run sim` to retune, then re-measure:
1. Decide the pacing targets (open question below) — the sim now gives real numbers to react to.
2. Slow the active curve: enemy HP/ATK growth (`1.19` / `1.16` per stage) vs. upgrade growth (+10%
   per level, cost ×1.45) is where most of the speed comes from.
3. Then tune `BOSS_TIME` so a bot with the right arm at "expected" gear wins most first attempts.

### Open questions

- Pacing targets: how long should the first full run take for an active vs. an idle player?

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

1. ~~Phase 1~~ ✅ — then a balance pass with the simulator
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
