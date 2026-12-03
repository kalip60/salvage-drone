# Salvage Drone — Plan & Ideas

> Living doc for what comes after the MVP. `DESIGN.md` describes what exists; this file is where we
> ideate, prioritise and track what's next. Mark items `[x]` when shipped, strike ideas we drop.

## Where we are (MVP, Dec 2026)

Shipped: auto-combat, 5 slots, 5 damage types with weakness/resistance, 6 rarities, scrap upgrades,
drone level/XP, 5 zones × 10 stages with bosses, death → retreat, auto-advance, auto-salvage threshold,
offline progress (8 h cap), procedural zone art, combat FX, localStorage save.
Phase 1 (Dec 2026) added: versioned saves + export/import, offline loot, a headless balance simulator,
a 30 s boss timer, 3 loadouts with auto-switch, wall hints, and a phone layout.

Phase 2 (Dec 2026) added: boss signature parts, boss mastery, farm mode (online and offline),
a farming bot with a gate report, and a retune. An active full run is ~2 h and its gates are broken
by better parts, not levels. Next: early game & onboarding (Phase 3), then the Outpost (Phase 4): scrap spent on Retune, Re-forge and fusing, not stats.

---

## Guiding principles

1. **One new system at a time.** Each phase should be playable and fun on its own before the next starts.
2. **Every system feeds the core loop.** Garden, outpost, expeditions — all must end up making the drone
   push deeper, faster. No side games that don't connect.
3. **Decisions over numbers.** Damage-type swapping is our best mechanic; new systems should create
   similar "which one do I pick?" moments, not just bigger multipliers.
4. **Respect the idle player.** Everything must progress offline or be clearly an "active bonus".
5. **Keep it a single static page.** No build step, no backend (GitHub Pages via `.nojekyll`).
6. **Progress is gated by getting stronger, not by waiting.** Some stages can't be passed with drone
   levels alone — you need better parts, which means going back to farm older stages and bosses.
   No reset/prestige for now. *(decided 2026-12-01)*
7. **A "full run" = finishing all current content.** It gets longer every time we add zones or systems;
   pacing targets are always "time to clear everything that exists today".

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
- ⚠️ "Never a boss offline" conflicts with Phase 2's boss farming — see *Offline farming* there.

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
- **Active length is close to the target** (~2¾ h vs. ~2 h, decided later). The problem is *how*
  that time is spent: levels and cheap upgrades walk you through, so there are no real gates (Phase 2).
- The gap between active and idle is huge (~13×). Most of it is upgrades: idle players sit on piles of
  scrap between check-ins. Later systems that spend scrap automatically (Outpost) would close part of it.
- Walls are real for idle players (Dead Mall, Server Farm, Reactor 8 each 3–8 h).
- The boss timer bites: the active bot logs ~20 escapes in its 2¾ h run, mostly before its gear catches up.

### 1.5 Boss timer ✅

- 30 s timer bar under the boss HP bar (turns red under 10 s). Timeout = "got away": drone drops back
  one stage, no reboot delay.
- Deaths and escapes at the frontier stage count as failures. After **3 in a row** at a frontier boss,
  auto-advance stops walking into it, a log line says what it's weak to, and a **👑 Retry boss** button
  appears. The boss pip's tooltip always shows weakness/resistance.
- Not tuned yet — part of the Phase 2 retune.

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
- ✔️ Offline progress **does not advance stages** for now; maybe a later unlock. *(2026-12-01)*
- ✔️ **Full loadouts** (3 sets, auto-switch on boss/normal stages) instead of a spare arm. *(2026-12-01)*

---

## Phase 2 — Gear-gated progression & pacing — ✅ done (2026-12-01)

**Decided (2026-12-01):** no reset/prestige yet. Progress stops at gates until the drone is genuinely
stronger, and the way to get stronger is to **go back and farm older bosses for better parts**.
Steps 1–5 shipped; step 6 (boss traits, mid-zone elites, set bonuses) is still open.

### 2.1 Boss signature parts + mastery ✅ (save v3)

- Two fixed named parts per boss (`SIGNATURES` in data.js) with a **perk** on top of normal stats.
  A boss's signature arm has the damage type the *next* boss is weak to.

  | Boss | Signature parts |
  |---|---|
  | Lawnmower Warlord | Warlord's Blade (⚡ arm, +25% vs bosses) · Mower Deck (chassis, +20% HP) |
  | Tunnel Leviathan | Leviathan Coil (core, 20% strike twice) · Abyssal Lens (sensor, crits +60%) |
  | Santa-Tron 9000 | Sleigh Cannon (📶 arm, +25% on weakness hits) · Naughty List (utility, +8 s boss timer) |
  | Root Process | Kernel Spike (📶 arm, +20% ATK) · Root Shell (chassis, −20% damage taken) |
  | The Meltdown | Meltdown Core (core, +25% ATK) · Half-Life Lens (sensor, crits +80%) |

- Signature parts are an **extra** drop on a boss kill, at least Military, ×1.1 stats. Perks are
  fixed (not stored on the item, so they can be retuned); upgrades raise the base stats as usual.
  `itemScore` counts them +30%, so the green ▲ and the bot value them.
- **Mastery** = kills per boss (`state.mastery[zone]`). Tiers at 1/5/10/25 kills raise boss rarity
  odds and the signature chance (10% → 12/17/24/33%). Shown in the loot modal, boss pip tooltip,
  Statistics and the farm status line.
- **Boss drops are +6 item levels** above the boss stage (`BOSS_ILVL`; +5 since 4.4). Without this, parts from the
  previous boss were 10 levels behind the next gate (1.19¹⁰ ≈ 5.7× HP) and gates held for hours.
- Signature parts never get auto-salvaged: with full cargo they replace the weakest ordinary part
  (online and offline).
- Save v2 → v3: adds `farm` and `mastery`; bosses the save has already beaten start at 1 kill.
- **Loot table redesign** *(2026-12-01)*: wide modal with zone tabs and a Regular stages / Boss switch
  (regular odds shown for your current stage in that zone, else the furthest reached), chips (drop
  chance, part level, elite bonus), one card per slot (the arm card splits by damage type and each
  card shows your equipped rarity), rarity as one stacked bar, and the zone boss's signature parts on
  every stage of the zone, each with its slot, damage type, perk and per-item chance. A signature part
  you have found (`state.sigsFound`, save v15) shows its real icon and stats (your best copy, or a
  Military one at the boss's part level if you salvaged it); an unfound one shows a gold silhouette
  and only how a Military copy would compare to your equipped part.

### 2.2 Farm mode + farm hints ✅

- **🔁 Farm** button on any cleared stage or beaten boss: the drone repeats it instead of
  advancing. A farmed boss respawns after 3 s (`BOSS_RESPAWN`); if it escapes there's no retreat.
  Dying stops farming. Travelling elsewhere stops farming.
- `farmTarget(wall)` picks the most recent beaten boss (of the wall's chapter, since the Chapter 2 balance pass) whose drops are ≥ 10% arms of the type the
  wall boss is weak to (else the latest beaten boss, else stage 9 of that zone). The wall chip
  gets a **🔁 Farm Tunnel Leviathan for 🔥 Thermal arms** button. The loot modal has a Farm button.

### 2.3 Offline farming of beaten bosses ✅

- With farm mode on a beaten boss, offline time farms that boss if `fightEstimate` says the drone
  wins inside the boss timer: boss scrap/XP, a part per kill, signature rolls and mastery, at 50%.
  Otherwise it falls back to the stage before (and the welcome-back screen says so).
- The uncleared frontier boss still never counts offline.
- `fightEstimate(lvl, stats)` is the shared "can I win this?" check (offline, sim bot, wall
  report). For normal stages it requires surviving all 8 fights on one HP bar.

### 2.4 Simulator: farming bot + gate report ✅

- At a wall every bot picks `farmTarget`, farms it until its best gear would win the gate with 15%
  slack (or 10 min of play), then retries. Its Boss loadout targets the boss it's about to fight.
- **Gate report** per run: each gate's duration, levels gained, new parts, and a counterfactual —
  *would the gear we had when we got stuck have won at today's drone level?* ("broken by levels
  alone"). Gates where the old gear was already enough are reported as bad luck.

### 2.5 Retune ✅

- Drone base HP/ATK growth `1.08` → **`1.05`** per level (`droneHp` / `droneAtk` in data.js).
- `BOSS_ILVL = 6` (swept 5/6/7; 6 centres the active run on ~2 h). *(4.4: now 5, with tougher bosses.)*
- `BOSS_TIME` stays 30 s.

**Measured (seeds 1–5, 48 h cap):**

| | active | idle (4 h check-ins) | returning (15 min / 4 h) |
|---|---|---|---|
| Full run | **1h31m – 2h40m** (median ~1h48m) | 36 h or not in 48 h | 16–20 h |
| Gates broken by levels alone | 0 of 27 | 1 of 22 | 1 of 17 |
| Longest gate (% of run) | 10–20%, one seed 33% | 8–25% | 1–39% |

- ✔️ Active run ≈ 2 h target, and gates are broken by parts, not levels.
- The longest active gate is usually Root Process or The Meltdown; one seed in five goes over the
  25% target. Watch it when step 6 adds boss traits.
- Idle/returning targets are still to decide. The idle bot only acts every 4 h, so most of its time
  is waiting at normal-stage walls with the wrong Farm-set arm.

### Still open (step 6, optional)

- Boss traits (armored / regenerating / hits hard), set bonuses. (Mid-zone elites moved to Phase 3.)
- Re-forge (Outpost Workshop) to raise an old signature part's item level — see Phase 4.

### Decisions

- ✔️ Signature parts are **fixed named items** with fixed perks (not random affixes). *(2026-12-01)*
- ✔️ Signature parts stay relevant via upgrades for now; Re-forge comes with the Outpost. *(2026-12-01)*

## Phase 3 — Early game & onboarding

**Why (measured 2026-12-01, active policy, seeds 1–5):** Zone 1 stages 1–9 take about 2 min, then the
Lawnmower Warlord stalls the run for 7–23 min (seed 1: 39% of the run, 19 deaths in the first 10 min).
The Warlord resists ⚙️ Kinetic, the starter arm is Kinetic, and half of Zone 1's arm drops are Kinetic,
so a new player meets the first wall holding the wrong damage type and nothing explains why. Seed 1 had
no chassis until ~16 min. Clearing Zone 1 takes 9–26 min depending on the seed, so the early game is
where luck swings pacing the most.

### 3.1 Tutorial with fixed first drops ✅ (save v4)

The first minutes are scripted instead of rolled. They teach the core loop in order and remove early luck.

- **Fixed first drops** (`TUTORIAL_DROPS` in data.js, new games only): the first clear of stage 1-2
  drops a **Refurbished Plating** (chassis), and the first clear of 1-6 drops a **Mil-Spec Arc Welder**
  (⚡ Electric arm). *(3.3 moved the arm to 1-5: it's the Rat King elite's first-defeat drop.)* They replace that kill's random roll, have average stats for their stage (no
  roll), and are never auto-salvaged.
- **Guided steps** (`TUTORIAL`): a spotlight rings the thing to look at and a bubble with an arrow
  points at it (`positionCoach` in render.js, every frame, so it follows scrolling and menus). Most
  steps dim the rest of the screen. If the target is off-screen, it scrolls into view.
  1. ⚔️ The enemy: Scrappy fights on its own. *(Got it)*
  2. 🎯 The weakness chip: matching arm ×1.5, resisted ×0.6. *(Got it)*
  3. 🛡️ The chassis in Cargo → then the **Equip** button once its menu is open.
  4. 🔧 An equipped part you can afford to upgrade → then the **Upgrade** button.
  5. ★ The elite (added in 3.3): shares the boss's weakness, first defeat drops a part. *(Got it)*
  6. 💀 The boss pip: like the Rat King it's weak to ⚡ Electric, and it resists ⚙️ Kinetic. *(Got it)*
  7. ⚡ The Electric arm the Rat King dropped, in Cargo → **Equip**.
  8. 👑 The boss pip, then the boss timer during the fight (no dimming, bubble kept below the scene).
- **"Got it" steps pause the game** until clicked, so nothing happens while you read. Action steps
  don't pause. A step already done out of order completes instantly; salvaging the tutorial part also
  completes its step. "Tutorial complete" is logged at the end.
- **Skip tutorial** (on every bubble) hides the steps; the fixed drops still happen.
- Save v3 → v4 adds `tut: { drops, step, skipped }`. Existing saves are marked done (no drops, no prompts).
- Saving a Boss loadout is left for the objectives strip (3.4).

**Measured (active, seeds 1–8):** the drop rarities were picked with the sim.

| | Zone 1 cleared | spread |
|---|---|---|
| Before | 9m 27s – 26m 28s (median ~12 min) | 17 min |
| Common chassis + Refurbished arm | 6m 55s – 17m 25s | 10 min |
| Common chassis + Military arm | 5m 0s – 13m 0s | 8 min |
| **Refurbished chassis + Military arm (shipped)** | **5m 0s – 11m 25s** (median ~7 min) | **6 min** |

- Full active runs are 1h 8m – 2h 34m (one seed in eight not done in 4 h); before, 1h 18m – 2h 58m
  (one in eight not done). The late-game spread comes from the long Root Process / Meltdown gates,
  not from this change.
- Returning policy (seed 1): Zone 1 in 6 min instead of 4 h, full run 12 h instead of 16 h.

### 3.2 Motion setting ✅ (save v5)

**Why:** the game turned off *all* animation when the OS asks for reduced motion
(`@media (prefers-reduced-motion: reduce)` at the end of style.css). On Windows, Chrome asks for it
whenever **Settings → Accessibility → Visual effects → Animation effects** is off, which is common and
often not a deliberate choice. Those players get a static scene: no enemy or drone animation, no hit
flashes, no recoil. Only static state changes show (e.g. the drone's eye locking onto the enemy).

- **Settings → Motion**, three options: **Full** / **Reduced** / **Follow system** (default).
  Saved in state (`state.motion`), so it needs a save version bump with a default of `'system'`.
- Put the current blanket rule behind a class instead of the media query: `html.reduce-motion`.
  main.js sets the class from the setting, and for `'system'` from
  `matchMedia('(prefers-reduced-motion: reduce)')`, listening for changes.
- **Reduced** should be gentler than today's "everything off": keep short, small feedback (hit flash,
  recoil, red alarm on the drone's eye, death fade), and stop the looping and large motion (idle bobbing,
  walking legs, spinning parts, screen shake, parallax scroll, flying loot).
- When the system asks for reduced motion and the player hasn't picked a mode yet, mention it once in
  the log: "Animations are reduced to match your system setting — change it in ⚙️ Settings."

**Shipped:** `src/motion.js` owns the setting (`applyMotion`, `reducedMotion()`); style.css stops every
animation under `html.reduce-motion`, then brings back hurt flash, arm recoil, eye alarm, a small
enemy attack flash, and fades for spawn / death / escape. Damage smoke and the drone's sparks show
still instead of vanishing. In JS: the parallax camera holds, scrap and loot don't fly (the scrap
counter just pulses), no debris or smoke, fewer and tighter sparks, damage numbers rise half as far.
Transitions (bars, toggles) are kept. Picking any mode in Settings counts as a choice (`motionNoted`),
so the log line never shows after that. Save v4 → v5 adds `motion: 'system'`, `motionNoted: false`.

**Later (save v14):** the default is now **Full**; saves still on Follow system move to Full. Players who
want the OS setting pick Follow system (or Reduced) in Settings.

### 3.3 Mid-zone elites (stage 5) ✅ (save v6)

Moved here from Phase 2 step 6. Stages 1–9 had no friction at all.

- Stage 5 of every zone is an **elite** (`ZONES[z].elite`, `eliteOf` in data.js): a zone enemy's art,
  bigger, with a gold aura; **★ pip**, "★ Elite 5/10" tag, "★ ELITE" on its plate. ×3 HP, ×1.3 attack,
  ×3 scrap/XP, no resistance, no timer.

  | Zone | Elite (art) | Weak to (= boss) |
  |---|---|---|
  | Suburb Ruins | Rat King (Rust Rat) | ⚡ Electric |
  | Flooded Metro | Barnacle Tank (Barnacle Bot) | ⚡ Electric |
  | Dead Mall | Mall-Cop Sergeant (Mall-Cop Bot) | 🔥 Thermal |
  | Server Farm | Fork Bomb (Daemon) | 📶 Signal |
  | Reactor Zone | Geiger Alpha (Geiger Hound) | 📶 Signal |

- The **first defeat of each elite drops a guaranteed part**: Refurbished or better, **+2 item levels**,
  never auto-salvaged. Later kills use the normal table. A log line names the weakness it shares with
  the boss. The pip tooltip, progress text and loot table say whether the drop is still pending.
- **Tutorial:** the Electric arm is now the Rat King's first-defeat drop (1-5 instead of 1-6, and
  L7 instead of L6 thanks to the +2). A new step (5 of 8) spotlights the elite once it's on screen
  (`ready(state, rt)` on a step gates it), and the boss/arm steps refer back to it.
- `fightEstimate`, offline progress and the wall chip know about elites ("🧱 Wall at the elite — bring ⚡ …").
- Save v5 → v6 adds `elites` (kills per zone). Elites the save is already past count as beaten (no
  drop); tutorial saves past step 4 shift by one.
- Elite modifiers (Shielded, Regenerating…) can come later with boss traits.

**Measured (active, seeds 1–8, 4 h cap):** +2 item levels was needed — without it the Electric arm
dropped a level lower than before and the Warlord gate grew (Zone 1 median ~11 min).

| | Zone 1 cleared | Full run |
|---|---|---|
| Before | 5m 0s – 11m 25s (median ~6½ min) | 1h 8m – 2h 34m, one seed not done |
| **Elites (shipped)** | **6m 26s – 7m 56s** (median ~7 min) | **1h 12m – 2h 21m, all done** |

- Elites show up as 1–2 min gates for the bot in some zones (Metro, Mall, Server Farm), never long walls.
- Idle / returning (seeds 1–4, 48 h) are within seed noise: returning median ~16 h either way.

### 3.4 Objectives strip ✅ (save v7)

A short list of goals with small scrap rewards that introduces the systems one at a time:

> Beat the Lawnmower Warlord → Save a Boss loadout → Farm a boss → Turn on Auto-salvage → beat each
> remaining zone boss (the last one is the final boss)

(Equip and Upgrade were already taught by the tutorial, so the strip starts at the Warlord.)

- **Hand-off from the tutorial:** the strip stays hidden until the tutorial's last step (the Warlord).
  That step is now a "Got it" step; on Got it its bubble shrinks into the strip (skipped with reduced
  motion), which then flashes. Skipping the tutorial shows the strip at once.
- **Where:** pinned to the battle scene's top-left corner (icon, label and reward on one line, the goal
  below it, up to two lines). Under the title, a centered column holds the boss timer and the matchup
  chips (Weak to…, wall, farm hint). On phones the title and chips move to the right. The old sidebar "Objective" box
  (push to the Reactor) is gone. Hovering the strip shows a hint for the goal.
- One goal at a time with its reward shown (`2 × boss kill scrap` at the goal's stage: ~100 🔩 early,
  ~12.7k for the final boss). Paid automatically on completion with a log line and a scrap burst.
  Goals already done when reached complete at once.
- **Progressive UI:** the loadout row, the 🔁 Farm button (and the wall chip's farm hint) and the
  Auto-salvage selector stay hidden until the strip reaches them (still shown if already in use).
- **Save v6 → v7** adds `obj` (current goal, unlocked UI). Saves past the tutorial or the first boss
  unlock everything at once and skip goals already done, without rewards.
- Later goals can point to new systems as they ship (first Outpost building, first plant…).
- **Chapter 2 goals** (only while Chapter 2 is live), after The Meltdown: Send the Crawler on an
  expedition → Beat Jackknife → Upgrade a Bay module → Trade with a Signal contact → Beat The Archivist
  → Install a Firmware patch → each hazard patch, then its zone's boss (C2.3)
  The save now keeps the current goal's id (`obj.at`) and finds it by id on load, so new
  goals can go in mid-list without a version bump; older saves past The Meltdown land on the first new goal.

### 3.5 Scrap rollers (active bonus) ✅

Instead of an Overclock button (dropped, see *Wilder ideas*): every so often something **rolls across
the scene towards the drone**. Click or tap it before it reaches the drone and it bursts into scrap.

- **Custom SVG per zone** (the plan's emoji list was replaced): Runaway Tire with a chrome hubcap
  (Suburb), Loose Manhole Cover rolling on its edge, dripping (Metro), Runaway Cart with spinning
  castors (Mall), Data Tape Reel unspooling behind it (Server Farm), Waste Drum end-on with a glowing
  trefoil and ooze (Reactor). Round ones turn with the distance rolled and hop a little; the cart rattles.
- **Timing:** only after the tutorial, with the drone up and no modal open; first one 35–50 s into a
  session, then every 60–120 s. Takes 7 s to reach the drone. Page clock only, so never offline.
- **Payout:** 5 kills' worth of scrap at the current stage (Scrap Gain applies). **Golden** (8%):
  gilded and glowing, 25 kills' worth **plus a part** (Refurbished or better, at the current stage).
- **Missed:** bounces back off the drone and fades, no loss.
- **FX / sound:** sparks, debris, the payout number, scrap flying to the counter (golden adds a shake);
  a rattling rumble on arrival, a crunch + coin chime on smash, a clonk on a miss. The first roller of a
  new player pauses on screen under a coach tip that explains it. Reduced motion: it still slides in
  from the right (its position is the timer), just without the spin and hop; a miss fades out.
- Statistics show "Rollers smashed" (`state.rollers`, a new counter; no save version bump needed).
- `spawnRoller()` / `spawnRoller(true)` in the console spawns one for testing.

### 3.6 Story logs ✅ (save v8)

Moved here from Content & endgame. Short terminal entries about what happened to the city.

- **One at first boot:** the drone wakes up (sets the scene before the first fight).
- **One on each first boss kill**, a few lines each.
- A Logs panel to reread them; unread ones get a badge. Cheap, and the opening has almost no story today.

**Shipped:** six entries in `STORY` (data.js): the boot log and one per zone boss. Together they tell
how the city was evacuated (metro trains → mall shelter → the city AI), that SD-7 was assigned as
custodian of a seed vault under the reactor, and the final one ends on "keep the last plants alive",
which sets up Hydroponics (Phase 5).

- A new game opens the boot log over the first tutorial step (the game is paused there anyway).
- A first boss kill logs "📼 Log recovered" with a **Read** button in the battle log; no popup.
- **📼 Logs** in the sidebar shows an unread count. The panel shows the open entry as a green terminal
  (lines type in on first read, instantly when reread or with reduced motion), then the list; locked
  entries show as "Encrypted · beat *boss* to decrypt". It opens on the first unread entry.
- **Save v7 → v8** adds `story: { got, read }`. Existing saves get the boot log plus one per boss
  they have beaten, all unread, so the badge points returning players at the new panel.

## Phase 4 — Outpost (scrap → choices, not stats)

**Why:** late-game scrap piles up with nothing to buy, and idle players sit on the biggest piles (the
~13× active/idle gap in 1.4 is mostly unspent scrap). But scrap must not buy raw power: that would let
saved-up scrap break gates (principle 6) and adds bigger numbers instead of decisions (principle 3).
So the Outpost turns scrap into **better choices about parts**, never into flat stats.

### 4.1 Outpost screen + Workshop ✅ (save v11)
- **🏚️ Outpost** in the sidebar, shown once the first boss is beaten (battle-log line + a one-off tip).
  A **🛠️ Workshop…** button in every part's menu opens it on that part. Pick any part, equipped or in cargo.
- **Retune** (arms): pay `retuneCost` (25 × 1.13^(L−1) × (rarity+1), ×1.5 per earlier retune of
  that part), then pick one of **2 random types** (never the current one) or keep the current type
  (still counts, scrap stays spent). Each offer shows what it does in the frontier zone: the boss's
  weakness, ×1.5 and ×0.6 foes. The open offer is saved (`state.retune`) and shows a "!" on the
  sidebar until picked, so closing the panel or reloading never loses it. Ordinary arms swap their
  noun ("Rivet Gun" → "Arc Welder"); signature arms keep their name and perk.
- **Re-forge:** raise a part to `reforgeCap` = max(furthest stage reached, any beaten boss's drop
  level), so it never beats what farming already gives. Stats scale like a fresh drop of that level;
  rarity, roll, upgrades and perks stay. Cost `12 × 1.13^(cap−1) × (rarity+1) × √(levels gained)`.
  The panel previews the stat gain.
- New objective after Auto-salvage: **Retune or re-forge a part**. Statistics count both.
- **Save v10 → v11** adds `workshop: { retunes, reforges }` and `retune`; saves already past
  objective 5 skip the new goal (the tip still introduces the Outpost).
- Costs are first guesses; the sim bot doesn't use the Workshop yet — tune in 4.4.

### 4.2 Recycler: fusing ✅ (save v12)
- The Outpost has two tabs: 🛠️ Workshop and ♻️ **Recycler** (its badge counts full sets in cargo).
- **Fuse 3 cargo parts of one slot and rarity → 1 fresh part of the next rarity** in that slot, rolled
  like a drop at the **highest item level of the three**. A fused arm takes one of its inputs' damage
  types at random (the panel shows the odds, e.g. Electric 67% · Thermal 33%). Signature and
  Precursor parts can't be inputs. No scrap cost: the inputs' salvage value is the price.
- Pick parts by clicking cargo tiles, or **Pick 3** on a full set (its highest-level part, which sets
  the result's level, plus the two weakest; loadout parts last). The preview shows the average result
  against the equipped part. Fusing loadout parts asks first.
- **Auto-fuse** per rarity (Junk → Prototype, off by default): whenever a ticked rarity has a full set,
  its 3 weakest cargo parts fuse, and results can cascade into the next rarity. It runs as parts land,
  before a full hold salvages a drop, and in `offlineProgress` (best drops first; fusing frees room).
  Never touches loadout parts or a part with an open retune offer.
- One-off tip the first time cargo holds a full set (after the Outpost tip). Statistics count fusions;
  the welcome-back screen shows auto-fusions.
- **Save v11 → v12** adds `autoFuse` and `workshop.fused`.

### 4.3 Workshop & Recycler upgrades (the scrap sink) ✅ (save v13)
- Each Outpost tab opens with its building's card: level, current perks, the next level's perks and an
  **🏗️ Upgrade** button (scrap + real time). Levels 1–5 cost `30 × killScrap(n×10, boss)` (~30 kills of
  the n-th boss: 1.4K, 4.9K … 191K) and take 10 min, 30 min, 1 h, 2 h, 4 h.
- **Parallel construction:** every building can upgrade at the same time; scrap is the only limit.
  Time counts in `tick()` and in `offlineProgress` on real elapsed time (not the 8 h loot cap).
- **Max level = bosses beaten** (`buildCap`), so saved-up scrap can't run ahead of progress.
- **Workshop:** retune and re-forge cost −10% per level; from level 4, retune offers **3** types.
- **Recycler:** fused parts +1 item level per level (never past `reforgeCap`, the best you can
  already get); 4% per level that one input (random) survives the fusion.
- Battle-log line when a level finishes; the welcome-back screen shows construction finished offline.
- **Save v12 → v13** adds `outpost: { workshop, recycler }` and `build`.

### 4.3b Outpost city view ✅
- The Outpost is no longer a modal: it swaps the centre column (scene + cargo) for a top-down map of the
  compound, Travian-style, while the drone keeps fighting. Buildings open their own screens (the old
  Workshop / Recycler tabs, each under its building card). Locked plots tease Hydroponics (Phase 5) and
  the Expedition Bay (Chapter 2). Prototype kept in `prototypes/outpost-city-view.html`. No save change.

### 4.4 Sim pass ✅
- **Bot:** retunes its boss arm when it owns no arm of the frontier boss's weakness (takes the weakness
  if offered, else the best offer or keeps), re-forges its boss arm to the cap, auto-fuses Common →
  Prototype (stops salvaging Commons) and builds Workshop/Recycler, lowest level first. Outpost actions
  run before upgrades. `--no-outpost` keeps the old bot.
- **Gate report** adds "broken by the Outpost alone": the parts owned when stuck, with today's retune /
  re-forge but their old upgrades, at the old drone level.

**Found (seeds 1–16, active):** the run had already drifted to ~1h27m during Phase 3 (not traced), and
the Outpost took it to **1h08m** (48m–1h24m). No gate was broken by the Outpost alone.

**Retuned:** later bosses have **11×** a normal enemy's HP (`BOSS_HP`, was 8; the first boss keeps 8,
`FIRST_BOSS_HP`, so Zone 1 stays ~7 min) and boss drops are **+5** item levels (`BOSS_ILVL`, was 6).
Boss HP was the only lever that lengthened the run without 5–20 h outlier seeds; per-zone HP ramps
made outliers worse.

| seeds 1–16 | before (old bot) | Outpost bot, old balance | **shipped** |
|---|---|---|---|
| Active run | 1h27m (1h02m–4h03m) | 1h08m (48m–1h24m) | **2h00m** (1h22m–2h36m) |
| Active run, Outpost ignored | — | 1h27m | ~8h (4h18m–25h, 2 not done in 48 h) |
| Longest active gate | ≤ 56% | ≤ 30% | ≤ 49% |
| Returning (15 min / 4 h) | — | 12h (8–16h) | 14h (8–20h) |
| Idle (4 h check-ins, 96 h cap) | — | 28h (20–40h) | 36h (24–64h, 2 not done) |
| Gates broken by the Outpost alone | — | 0 | 1 of 102 |

- ✔️ Active run ≈ 2 h; gates are still broken by parts (one gate in each run, the first boss, falls
  to levels alone, as before).
- ⚠️ **The Outpost is now required:** without re-forge, boss drops at +5 can't keep up with the tougher
  bosses. Decided: accept it, the Outpost is a core system. *(2026-12-01)* (Briefly reversed in 6.6, then
  confirmed: without the Outpost you get stuck at the second boss. *(2026-12-02)*)
- ⚠️ Late gates (Server Farm, Reactor boss) run 50–75 min on some seeds, over the 25% target.
- ⚠️ The idle/returning gap did not shrink (everyone got slower). Upgrades still take 83–98% of scrap;
  buildings ~1–2%, so they are a weak scrap sink. The active bot almost never retunes (it usually owns
  the right type already); re-forge does the work.

### Decisions
- ✔️ **No stat buildings.** Weapon Bench, Armor Bay, Generator and Scrap Magnet are dropped. *(2026-12-01)*
- ✔️ **Retune offers 2 random damage types; the player picks one.** *(2026-12-01)*
- Comms Tower moves to Chapter 2 (it unlocks Expeditions). ~~Power/Generator is reconsidered with Phase 5
  if plants need it.~~ Dropped: plants need no water/power resource (see Phase 5 decisions).

## Phase 5 — Hydroponics: grafts (the heart of the theme)

"Keep the last plants on Earth alive." Real-time growth is the long-term emotional anchor and the
"check back in a few hours" loop.

**Why grafts, not flat %:** the old idea (harvests give permanent % bonuses) breaks principle 6, since
waiting would break gates, and repeats the stat buildings Phase 4 dropped. Instead, a harvest gives
**sap** that grafts a **living perk** onto a part: a choice about parts, like Retune, not a bigger
number (principle 3). Graft strength scales with the part's item level, so it never outruns farming.

### 5.1 Greenhouse + first seed ✅ (save v16)
**Shipped:** `src/greenhouse.js` (art ported from the prototype, minus pollen arcs and the seed book), the
🌱 Hydroponics plot opens on the map once the Leviathan is beaten (green rows, lit door; a green badge
counts ripe plants), and its screen is the greenhouse scene with a tray for the tapped trough (stage,
countdown, Harvest / Dig up / plant buttons) and a Seeds & sap panel. Plates show only the bar and READY.
Growth is `age` seconds per trough (`state.hydro`), counted in `tick()` and, uncapped, in
`offlineProgress` like construction; the welcome-back screen lists ripe plants and seeds from going to
seed. Harvest: 3–5 sap, the seed back, 25% a spare. Statistics count harvests; a 🌱 tip follows the
Outpost tip. **Save v15 → v16** adds `hydro: { troughs, seeds, sap, harvests }`; saves that already beat
the Leviathan get the Lotus seed. Only the Sewer Lotus can be had for now (the other four species are
defined and drawn; their drops come with 5.2). Sap has no use until grafting (the tray says "Workshop,
coming soon"). The bot ignores the greenhouse (it gives no power yet).

- **Unlocks after boss 2 (Tunnel Leviathan).** The Hydroponics plot on the Outpost city view opens,
  and the Leviathan's first kill **always drops a Sewer Lotus seed**. That way every player's first seed
  arrives at unlock (the first boss kill already gives a log; this gives a seed). A battle-log line and
  a one-off tip point at the greenhouse.
- **Greenhouse interior screen:** tapping the building opens a side-on greenhouse instead of a flat
  grid: a cracked glass roof with patched panels, flickering grow-lights, drip lines, and planter troughs
  on a scrap-metal floor. Plots are troughs in a **2×2** layout (front row, back row), so neighbours are
  easy to read. Plants draw in visible stages (sprout → growing → ready glow), hand-drawn SVG in the
  Outpost palette (`src/outpost.js` style). **Prototype:** `prototypes/greenhouse.html` (fake data, a ×60/×600
  clock; uses the real style.css and droneSVG): troughs made of salvaged steel and rust, a drip line from a rusty
  water drum, grow-lights that switch on over planted troughs, a sap-jar shelf that fills as you harvest, Scrappy
  hovering and misting the selected trough, dotted pollen arcs with the cross odds between eligible neighbours,
  and a new-hybrid reveal. The tray under the scene has the trough details and the building card.
- **Plant → grow → harvest:** a seed takes 20–60 min (base species) in real time, also while offline at
  full speed, outside the 8 h offline-loot cap. Harvest gives that species' **sap** (a small stack) and
  usually its seed back, plus a chance at a spare.
- **No death:** a plant left ready for 2× its grow time **goes to seed**. It drops a spare seed and resets
  to a sprout. Neglecting it never punishes you (principle 4).

### 5.2 Grafting (Workshop) ✅
**Shipped** (no save bump: parts get an optional `graft`, `hydro.found` and `workshop.grafts` are filled
in by `migrate()`):
- **🌿 Graft** is the Workshop's third card, once the greenhouse is open: one button per species found,
  each showing its perk at this part's strength, for **5 sap**. Replacing a graft asks first.
- **Strength** = base × (0.5 + 0.5 × item level / re-forge cap): half at L1, full at your best item
  level, so re-forging a part also brings its graft back up (the Re-forge preview shows it).
- **Perks** (base values): Rust Moss **rust** +1.5% damage per hit on the target, up to 10 stacks ·
  Sewer Lotus heal **5%** Max HP per kill · Mall Fern **+20%** Loot Find · Server Ivy **+30%** attack
  speed for 3 s after a crit · Glow Bloom crits **+40%** damage. They ride `calcStats().perks` like
  signature perks; `fightEstimate` counts rust (~70% of full stacks) and haste uptime. Two parts with
  the same plant count once (the stronger).
- Signature parts have no socket. Grafted parts can't be fused and bulk salvage skips them; they score
  a little extra for the green ▲.
- **On the drone:** a sprig of the plant grows on the grafted part (moss on the hull, ivy on the arm, a
  flower by the antenna, a fern on the side pod, a plant hanging under the thruster), everywhere the
  drone is drawn. Tiles carry a leaf badge; tooltips and the bench show the graft line.
- **Seeds** drop from their own zone once the greenhouse is open: 0.05% per enemy, 2% from the elite,
  1% from the boss (≈2/h active, ≈6/h farming a boss); offline farming finds them at the same odds and
  the welcome-back screen lists them. A first find of a species gets a big log line. A 🌿 tip points at
  the Workshop once you have 5 sap of one kind. Statistics count grafts.
- Sim: the bot doesn't graft yet (5.5). Seeds 1–5: ~1h46m vs ~1h52m before — same within seed noise.

- The Workshop gets a third tool, **🌿 Graft**. Spend sap to put a species' perk into a part's one
  **graft socket**. A new graft replaces the old one, with a confirm step.
- Perk strength = f(part item level), shown in the preview. Signature parts can't be grafted (decide in
  tuning whether late-game opens this).
- Grafted parts **show the plant on the drone** (moss on the chassis, ivy on the arm…), building on the
  gear-built drone art.
- Species and starting perks (numbers are first guesses, tune in 5.5):

| Seed | Drops in | Perk idea |
|---|---|---|
| 🌿 Rust Moss | Suburb Ruins | Corrosive hits shred the target's armor (stacking −DEF) |
| 🪷 Sewer Lotus | Flooded Metro | Heal a % of max HP on kill |
| 🌱 Mall Fern | Dead Mall ("the plastic one was real") | + loot find or scrap gain |
| 🍃 Server Ivy | Server Farm | Attack-speed burst after a crit |
| 🌸 Glow Bloom | Reactor Zone | Thermal and crit damage burst |

- Seeds besides the guaranteed Lotus drop rarely from their zone's enemies (more from elites and
  bosses). Earlier zones' seeds are farmable after the unlock (Rust Moss from the Suburb).

### 5.3 Mutations + seed book ✅
**Shipped** (no save bump: `hydro.hybrids` and hybrid keys are filled in by `migrate()`):
- **Crossing:** on harvest, each planted neighbour (side by side or front to back) of another base species
  rolls **12%**; the first hit gives one hybrid seed. Dotted pollen arcs with a "🧬 12%" chip join the
  pairs that can cross, and the tray lists each neighbour's odds and the hybrid's name once known.
- **10 hybrids** (one per pair: Rust Lotus, Patina Fern, Copper Ivy, Ember Moss, Fountain Fern, Coolant
  Ivy, Meltwater Lily, Wi-Fern, Neon Frond, Core Creeper) are species of their own in `SEEDS` (key
  `a+b`): they grow **2.5 × both parents' time** (2.5–4.6 h), give their own sap (one violet jar on the
  shelf), draw as both parents under a violet glow, and **can't cross again**. Their graft carries **both
  parents' perks at 60%** — two perks in one socket — and on the drone a sprig of each parent.
- **Grafts don't stack by perk** now (was: by plant): each perk counts once, the strongest.
- **📗 Seed book** (button on the greenhouse scene): 5 plants, 10 hybrids, 3 locked Vault G slots.
  Unknown entries are silhouettes with a hint (zone for plants, "cross something that rusts × something
  from the water" for hybrids). Each entry found gives **+0.3% Scrap Gain** (4.5% for the whole book). A
  new hybrid opens a reveal (silhouette → colour) and a big log line. Statistics count hybrids and the book.
- Sim: seeds 1–6 ~2h12m vs ~1h58m on main — within seed noise (the bot finds seeds, so the book's
  Scrap Gain nudges every later roll; one seed swung an hour). The bot still doesn't use the greenhouse.

- When a plant is harvested, each **adjacent plot with a different species** has a chance to cross into
  a **hybrid seed**. Hybrids grow slower (2–6 h) and their perk mixes both parents (e.g. Rust Lotus:
  Corrosive kills heal). On a 2×2 grid each plot has 2 neighbours, so the layout is a small puzzle.
- **📗 Seed book:** a page in the greenhouse with every species and hybrid, undiscovered ones as
  silhouettes with a hint ("cross something from the water with something that rusts"). Each discovery
  gives a tiny, **capped** reward: cosmetic (vines on the Outpost wall, a plant on the dock) or a story
  line, and at most a few % of scrap gain over the whole book, not combat stats.

### 5.4 Building levels, nutrients, Vault G ✅
**Shipped** (no save bump: `outpost.hydro`, `hydro.packs`, `hydro.vault` and the trough grid are filled
in by `migrate()`):
- **🌱 Hydroponics is a building** (`BUILDINGS.hydro`, levels 0–5, same cost/time/`buildCap` as the
  others). Its card sits above the seed pouch in the greenhouse; the map plot gets a level badge and a
  crane. Each level: grow-lights **+10%** growth speed (`growSpeed`, also offline) and **+2%** cross odds
  (`mutChance`, 12% → 22%). Level 2 makes it **2×3**, level 4 **3×3** (`troughCount`); a new column goes
  on the right, a new row at the front, and planted troughs keep their row and column (`regridTroughs`).
  Neighbours come from the grid (`troughNB`). The scene lays out 2 or 3 rows with perspective; front-row
  plants let taps through to the trough behind.
- **Nutrient packs** (tray, one of each per planting, gone when it's harvested, dug up or goes to seed):
  🧪 **Grow pack** (20 frontier kills of scrap) grows the plant 40% of its grow time at once, never past
  ripe; 🌼 **Pollen pack** (30 kills) adds **+15%** cross odds to that plant's harvest. Sachets show on the
  trough; the pollen chip shows the better side's odds. Statistics count packs.
- **Vault G:** The Meltdown's first kill gives one seed each of 🌳 **Ironbark** (−15% damage taken),
  🌻 **Sunvine** (+30% boss damage) and 🌹 **Vault Rose** (+25% Max HP) — perks the zone plants don't
  have, 60–90 min to grow, after the last gate so they can't break one. They only cross with each other:
  3 more hybrids (Gilded Bark, Thornheart, Dawn Rose). Gold sap jar, their own sprigs on the drone, and
  the seed book's Vault G row fills in (21 entries, +6.3% Scrap Gain for all). Saves past The Meltdown
  get the seeds on load.
- Sim: unchanged (the bot doesn't build Hydroponics or use the greenhouse; 5.5). Seed 1 active: 2h13m.

- **Hydroponics building levels (1–5)** like the Workshop/Recycler (scrap + build time, capped by bosses
  beaten): more troughs (2×2 → 2×3 → 3×3), faster grow-lights, better mutation odds. No separate
  water/power building.
- **Nutrient packs** (scrap): speed up one plant, or raise one harvest's mutation odds. This is a scrap
  sink that buys time and odds, never power (buildings take only ~1–2% of scrap today).
- **Vault G** (beating The Meltdown, where the story already ends on "time to grow something"): unlocks
  **Precursor seeds**, a late payoff with stronger perks and their own hybrids, instead of being the start.

### 5.5 Sim pass (measured; balance not changed yet)
**Bot** (`--no-hydro` keeps the old one): builds Hydroponics with the other buildings (lowest level
first), harvests what's ripe and replants every check: hybrid seeds first, then a species that crosses
with its neighbours into an unfound hybrid, then one it's short of sap for, no doubles. Grafts the boss
arm, then the chassis, with the sap that makes the frontier boss easiest (≥ 1% better); a chassis with
nothing better gets the Sewer Lotus (heal on kill, which `fightEstimate` doesn't count) or the Mall Fern.
No nutrient packs. **Gate report** adds "broken by Hydroponics alone": the parts as they were when stuck
with only today's grafts, at the old level (the Outpost counterfactual now keeps the old grafts).
`--seeds 1-16` runs many seeds and prints medians and ranges.

**Found (seeds 1–40, active/returning 48 h, idle 96 h):**

| | with greenhouse | greenhouse ignored |
|---|---|---|
| Active run (1–16) | 2h00m (1h26m–3h07m) | 1h54m (1h15m–2h26m) |
| Active run (17–40) | 2h12m (1h20m–5h16m) | 1h59m (1h24m–7h04m) |
| Returning (1–16 · 17–40) | 12h · 12h | 12h · 12h |
| Idle (1–16 · 17–40) | 36h, 2 not done · 44h, 2 not done | 40h · 40h, 3 not done |
| Gates broken by Hydroponics alone | active 0/234 · returning 0/209 · idle 2/154 | — |
| Per active run | ~6 harvests, ~1 hybrid, ~2 grafts, Hydroponics L2 | |

- ✔️ Hydroponics alone broke no active or returning gate. Idle: 2 Meltdown gates of one 4 h check
  each (seed 20: Glow Bloom + Server Ivy on the arm; seed 35: the Outpost alone would do too).
- Grafts barely move power: 9 in 10 are a Sewer Lotus on the chassis. Arm grafts are rare because seeds
  only drop in the zone you're in and a 20–60 min grow fits only ~6 harvests in a 2 h run, so the bot
  rarely holds Rust Moss / Glow Bloom sap when it needs it. The greenhouse makes the active run a bit
  *slower* (~6–13 min: Hydroponics scrap, ~1.4%, and a heal perk the estimate can't see).
- Idle and returning: no real change; the idle outliers (not done in 96 h) are seed noise both ways.
- Not yet decided: whether to lengthen the active run (to ~3 h?) before tuning grafts.

**Playtest (2026-12-01):** full run in **~2h15m** with signature parts only: no upgrades, almost no
buildings, no fusing, just re-forge. The greenhouse opened around 1h30m; one harvest, and it wasn't
clear where the sap went or what to do with it.
- The sim bot plays a different game: it spends ~92% of its scrap on upgrades. Signature parts
  (Military+, ×1.1, boss drops +5 item levels) plus re-forge are enough alone, so upgrades, buildings
  and fusing are optional. A slower curve has to slow *this* player too, so pricier upgrades alone won't do.
- Grafts can't reach a signature-only build: **signature parts have no graft socket** (the Workshop
  only says so once one is selected). Sap shows in the tray's Sap list and on the jar shelf and is spent
  in Workshop → 🌿 Graft; the only pointer is one line in the trough details. One harvest gives 3–5 sap
  for a 5-sap graft, and the 🌿 tip waits for 5 of one kind, so a first harvest can leave you with sap
  and no hint.
- Direction: **slow the whole curve** toward ~3 h rather than raising boss HP. Measure first.

### Decisions *(2026-12-01)*
- ✔️ **Payoff = grafts (option B),** not flat % bonuses or timed buffs. The seed book reward stays small
  and capped.
- ✔️ **Boss 2's first kill always drops a Sewer Lotus seed;** Hydroponics unlocks there.
- ✔️ **The greenhouse is an interior screen** (troughs under glass), not a flat grid on the map.
- ✔️ Plants never die (they go to seed). No water/power resource or building.

## Phase 6 — Balance checks, then a 3–4 h run (next)

The 5.5 playtest showed the sim bot plays a different game from a real player (see 5.5). Build better
checks into `tools/sim.mjs` first, so "3–4 h" becomes targets the sim checks, then slow the whole curve.

### 6.1 Playstyle bots ✅
`--bot optimiser|sig|casual|all` (default optimiser; works with `--seeds`). A curve change has to move them all.
- **optimiser** (the 4.4/5.5 bot): upgrades cheapest-first with all its scrap, boss loadout, retune and
  re-forge of the boss arm, builds, auto-fuses, greenhouse and grafts.
- **sig** (the playtest): a signature part wherever it has one, re-forges every equipped part with all its
  scrap, no upgrades, buildings, retune or fusing; plants and grafts what it can. After **15 min stuck
  at one gate** it upgrades with all its scrap anyway (counted), since a strict no-upgrade bot can stall
  forever with millions of scrap and nothing to spend it on.
- **casual**: equips the best drop, upgrades only when it costs ≤ 25% of its scrap, no boss loadout,
  ignores the Outpost and the greenhouse.

**Found (seeds 1–16; active 17–40 in brackets):**

| | optimiser | sig | casual |
|---|---|---|---|
| Active run | 2h00m (1h26m–3h07m) [2h12m] | **1h33m** (1h08m–2h30m) [1h45m] | 20h, 13 of 16 not done in 48 h |
| Returning (15 min / 4 h) | 12h | 12h | none done in 48 h |
| Idle (4 h, 96 h cap) | 36h, 2 not done | 32h | 1 of 16 done (68h) |
| Ended at (active) | level 52, +10 per part, 1/5 signature | level 48, +3 per part, 3/5 signature | level 67, +22 per part, 0/5 signature |
| Scrap went to | upgrades 92%, re-forge 3% | re-forge 58%, upgrades 42% | upgrades 100% |

- ⚠️ **Re-forging signature parts beats upgrading.** The sig bot is ~25 min *faster* than the optimiser,
  matching the playtest. Upgrades, buildings and fusing are optional, and the optimiser's "upgrade
  everything cheapest-first" is the weaker strategy.
- ⚠️ **But not upgrading at all stalls.** With the 15-min fallback off, 7 of 16 seeds never finished:
  re-forge hits its cap, the next boss is out of reach, and scrap piles up with no use. With it on, 15 of
  16 runs needed it (~2 gates per run). The playtest's no-upgrade 2h15m was likely a kind seed or the
  player farmed through it. Upgrades are the "unstuck" button, not the main power source.
- ⚠️ **Ignoring the Outpost is close to impossible** (casual): re-forge is required, as 4.4 found. A
  player who misses the Workshop hits a wall around the Dead Mall and Server Farm.
- The sig bot almost never grafts (signature parts have no socket): ~0.1 grafts per run.
- Idea for 6.6: if the retune slows the curve, it has to slow re-forge too (cap, cost), or the sig
  player stays at ~1h30m while the optimiser goes to 3 h.

### 6.2 Power breakdown per gate ✅
Each gate stores the gear that broke it, rebuilt layer by layer from a level-1 drone with no parts:
**level** (the drone's own) → **parts** as they dropped (drop item level and damage type) → **re-forge**
(and retune) → **upgrades** → **signature perks** → **grafts**. Each layer is a factor on **damage** (DPS
against the gate) and **toughness** (seconds to lose all HP, regen ignored). The gate report prints the
factors per gate; `--seeds` prints each layer's median share of the gain (log terms) at each zone's boss.
`--no-power` hides it.

**Found (seeds 1–16, active, boss gates; damage / toughness share):**

| | level | parts | re-forge | upgrades | sig perks | grafts |
|---|---|---|---|---|---|---|
| optimiser, Dead Mall → Reactor | 35% / 33% | 50% / 60% | 5–9% / — | 5% / 5–9% | ≤ 2% | — |
| sig, Dead Mall → Reactor | 32–36% / 25% | 30–55% / 8–19% | 7–27% / **41–54%** | 1–3% / 7–10% | 3–6% / 2–3% | — |
| casual, Dead Mall → Reactor | 45–55% / 45–49% | 34–40% / 35–52% | — | 13% / 0–23% | — | — |

- **Parts and level do most of the work** (~85% for the optimiser). Both follow item level / drone
  level, so the curve lives in three numbers: part stats per item level (`SLOTS[].stats`), drone stats
  per level, and enemy HP/ATK per stage. Slowing those is "slowing the whole curve".
- ⚠️ **Upgrades are ~5% of power for 92% of the optimiser's scrap.** +10 per part is only ×2 stats, against
  ×1,000–40,000 total gains. Upgrades are a weak sink, which is why the sig bot (no upgrades) is faster.
- **Re-forge is the sig bot's toughness** (41–54% from the Dead Mall on): it lifts old signature chassis,
  core and sensor parts to the boss-drop level. The optimiser only re-forges its arm, so re-forge barely
  shows for it.
- Signature perks add 2–6%, grafts ~0 (no sockets on signature parts, few grafts at all).
- How to read it: shares are order-dependent (each layer is added on top of the earlier ones) and enemy
  DEF makes low-stat layers look small, so "parts" also absorbs the jump past enemy DEF. The medians
  don't sum to 100%.

### 6.3 System knockouts ✅
`--seeds 1-16 --knockouts`: the same seeds with one system switched off at a time (upgrades, re-forge,
retune, fusing, buildings, greenhouse, boss loadout), compared seed by seed with the full bot. A run
that doesn't finish counts as the whole cap. Systems a bot doesn't use are skipped.

**Found (seeds 1–16, 48 h cap; change in run time vs the full bot, median per seed):**

| switched off | optimiser, active (2h00m) | sig, active (1h33m) | optimiser, returning (12h) |
|---|---|---|---|
| upgrades | **15 of 16 never finish** | 7 of 16 never finish | none finish |
| re-forge | +2h45m (worst +12h) | **none finish** | +15h47m |
| boss loadout | +2h35m, 1 never finishes | +56m (worst +7h42m) | +3h50m, 1 never finishes |
| fusing | +4m | — | +4m |
| retune | 0 (worst +42m) | — | 0 |
| greenhouse | −2m | +1m | 0 |
| buildings | **−15m** (faster) | — | +4m |

- **Required:** re-forge, upgrades and the boss loadout. Switching one off costs hours or the whole run.
- ⚠️ **Worth ~0 today:** retune, fusing, buildings and the greenhouse. Buildings even slow the active
  run (their scrap would do more as upgrades); the greenhouse and retune don't move it at all.
- **Upgrades: small share, still required.** 6.2 says they're ~5% of power, yet without them most runs
  stall: gates are decided at the margin, and upgrades are the only scrap sink once re-forge is capped
  (the optimiser only re-forges its arm). They're the "get unstuck" button, not a power source.
- For 6.6: the "worth ~0" systems need a job (buildings that pay back, retune that's needed for
  weakness bosses, grafts on parts people use), or a slower curve will still leave them optional.

### 6.4 Unlock → payoff (skipped for now)
For each system, the time from unlock to its first real effect (first re-forge, first graft, first
fusion…) against the run time left. Skipped: the playtest and 6.3 already answer it (the greenhouse pays
off for nobody). Add it later if we want to watch it after 6.6.

### 6.5 Zone pacing (folded into 6.6)
Each zone's share of the run, so a slower curve spreads out instead of piling onto the last boss. The
sim already prints time per zone; 6.6 turns it into a share and checks it while tuning.

### 6.6 Systems as gates, 3–4 h ✅ (save v17; open items below)
**Goal *(2026-12-02, revised)*: you only finish in 3–4 h if you use every system, and use it right.**
Skip one, or use it wrong (retune to the wrong type, graft the wrong perk), and you get stuck: no amount
of grinding gets you past that boss. Casual play without the Outpost gets stuck
too. Signature parts may stay up to ~30% faster, as a shortcut through one gate, never all of them.

**Why tuning stalled (first 6.6 attempt):** every system added the same thing (attack / item level),
so the bot made up for a missing one with drone levels, drops or another system. Knockouts cost 0–10%
and swung ±10% with seed noise. Knobs that shipped from that attempt and stay: re-forge cap = furthest
stage + 2 × Workshop level, re-forge donors above L20, graft sockets on signature parts, ripe plants
wait, 10–15 min zone plants, each zone's first elite drops its seed, Lotus heal in `fightEstimate`,
resisted signature arm types, and the `BAL` knobs in `data.js` (`--bal` in the sim).

**The design: each system is a separate multiplier or a key, and bosses need all of them.** No level or
upgrade caps *(decided 2026-12-02)*. Bosses are sized so they're out of reach until the system for that
gate is in use; grinding can't stand in for it, because drops trail the frontier, high rarities drop
rarely, and XP and upgrade costs grow exponentially.

| Gate | Needs | Why grinding can't replace it |
|---|---|---|
| Re-forge | Workshop re-forge | Drops come `dropLag` (10) levels below their stage, boss drops +2; only re-forge lifts a part past that |
| Fusing | Recycler | Military+ still drops, but ×0.01 as often *(decided: keep them, much rarer)*. Fusing is the way up; the Recycler level sets the highest rarity you can fuse to (Refurbished, then +1 per level) |
| Gear stats | Fusing / rarity | Rarity sets the number of stat lines (1 / 1 / 2 / 3 / 4 / 5, see 6.7), so rarity adds stat axes, not just a bigger number. *(Was: Military+ rolled an extra Atk Speed line, +20 / 40 / 70%.)* |
| Retune | Workshop retune | Santa-Tron, Root Process and The Meltdown are **armoured**: anything but their weakness does ×0.05. Weakness arms still drop, but ×0.05 as often *(decided: they can drop)*. A retune always offers the frontier boss's weakness |
| Greenhouse | A graft | Root Process **self-repairs** 200% of its max HP per second; each rust stack cuts that by 10%, so a Rust Moss graft shuts it down. Without it, it can't be beaten |
| Buildings | Workshop, Recycler, Hydroponics levels | Their levels set re-forge reach, fuse rarity and troughs |
| Boss loadout | Swapping to the weak arm for bosses | Armour makes the farming arm useless on the boss |
| Signature | Optional shortcut | Signature parts are Refurbished+ (was Military+) with normal stats (`sigMult` 1, was 1.3) plus their perk: a shortcut past fusing, not past retune or the greenhouse |

The wall message, the enemy plate (🛡️ / 🔧 badges and a hint chip) and the wiki explain the armour and
the repair and point to the Workshop retune / a Rust Moss graft. Save v17 adds the Atk Speed line to
Military+ parts in old saves.

**Sim check (tools/sim.mjs):** knockouts print ✔ when the bot is stuck on every seed (48 h cap), · when
it's at least 10% slower, ✘ otherwise. Casual (no Outpost) must be stuck on every seed. The optimiser and
sig bots finish in **3–4 h** (median, active), sig at most ~30% faster.

**Result (seeds 1–16, active, defaults):** optimiser **3h02m**, sig **2h49m** (8% apart), casual stuck on
16/16. Zones (optimiser): Suburb 8m · Metro 36m · Mall 68m · Server Farm 40m · Reactor 30m.

| Knockout | Optimiser | Sig |
|---|---|---|
| upgrades | +97% (5/16 stuck) | +24% |
| re-forge | +130% | stuck 16/16 |
| retune | −7% (weakness arms drop) | stuck 15/16 |
| fusing | +74% | +21% |
| buildings | +925% (8/16 stuck) | +14% |
| greenhouse | stuck 16/16 | stuck 16/16 |
| boss loadout | +737% (3/16 stuck) | +7% |

Bot fixes along the way: the boss set now targets the boss the bot is standing on (it used to wear the
next boss's arm while farming an earlier one, escaping forever).

**Returning policy (15 min every 4 h):** optimiser 24 h (3/16 not done), sig 16 h (2/16), up from ~12 h.

### Open
- Optimiser doesn't need retune (weakness arms drop and get fused). Rarer weakness drops would fix it,
  but then it's nearly a lock.
- Sig barely needs fusing, buildings, upgrades or the boss loadout. Its signature parts carry it.
- Dead Mall is the longest zone (68 m, the stage-5 elite is a wall on most seeds).
- Returning players take 16–24 h; decide whether that's fine.
- Upgrades: a scrap sink, not a hard gate.

### 6.7 Rarity = stat lines ✅ (2026-12-02)
**Rule:** a part has its slot's main stat (Arm ATK, Chassis HP, Core Atk Speed, Sensor Crit, Utility Scrap
Gain) plus random extra lines from the other 8 stats, no repeats: Junk / Common **1** line, Refurbished
**2**, Military **3**, Prototype **4**, Precursor **5**. Extra lines are as strong as a main line
(`BAL.line` 1). This replaces the slots' fixed second stat (DEF, Regen, Loot Find, XP Gain are now
random lines) and the Military+ Atk Speed line. Tutorial parts have fixed lines (Refurbished Plating
HP + DEF, Mil-Spec Arc Welder ATK + Atk Speed + Crit). Old saves keep their parts as they are.
Re-forge scales each line by its own curve (`rescaleStats`); the Recycler preview shows the main stat
and "+ N random stat lines".

**Sim (seeds 1–16, active):**

| | Before | After |
|---|---|---|
| Optimiser | 3h02 (2h22–3h53) | 3h18 (2h06–6h43) |
| Sig | 2h49 (1h56–11h13) | 2h49 (1h51–4h29), 1/16 stuck at Root Process |
| Casual | stuck 16/16 | stuck 16/16 |
| Parity | 8% | 17% |

Medians stay in the 3–4 h target; the spread is wider (lucky / unlucky lines). Sweeping `BAL.line`
(0.8–1.25) moved results around by noise, not trend; 1 fits best.

**Knockouts (seeds 1–8, median slowdown, before → after):** optimiser: re-forge +154% → +192%,
greenhouse stuck → stuck, buildings +462% → +50%, fusing +95% → +21%, boss loadout +54% → +81%,
retune −16% → **+17%** (now needed), upgrades +56% → +7%. Sig: re-forge, retune and greenhouse still lock
it; fusing, buildings, upgrades and boss loadout don't slow it (as before, roughly). Every system but
upgrades still costs the optimiser ≥ 10%.

**Bot fixes found on the way** (no effect on the old rules' numbers): against Root Process every arm
without Rust Moss has ∞ time-to-kill, so the bot compared ∞ with ∞ and never retuned, re-forged or grafted
its weakness arm (`hardness()` now ranks those "as if rusted", behind any arm that can win), and the graft
step now considers every arm it owns, not just today's best one.

**Open:** the sig bot wears every signature part even when it's a 2-line Refurbished part next to 3–4-line
fused ones; one seed never gets past Root Process that way. `itemScore` weighs stats per point, so at high
item levels flat stats (Atk Speed, Crit, Find, Scrap, XP) count for almost nothing next to ATK / HP lines.

## Scrappy's feelings (emotes + chat bubbles) — ✅ E.1–E.3 shipped (2026-12-02)

Give Scrappy a personality: a short speech bubble above it plus an emotion animation when something
happens, starting with equipping a better part. The drone already has a face to animate: visor eye
(`.d-look`), eyelid (`.d-lid`, used for blinks), alarm light (`.d-alarm`), antenna wobble (`.d-ant`) and
spark lines (`.d-sparks`) in `droneSVG()`. Emotions are CSS classes on those parts, not new art.

### E.1 Equip reactions (first slice) ✅
- `equip()` emits `equip(item, old)`; `src/feelings.js` compares them (`itemScore`, the same weights
  as the green ▲) and shows the reaction. The sim never touches the DOM.
- Reaction scales with the upgrade:

  | Change | Emote | Example lines |
  |---|---|---|
  | Small upgrade (+5–15%) | quick nod, eye squint | "Neat." / "Ooh, shiny." |
  | Big upgrade (+50%+) | hop + spin, sparks, ^ ^ eye | "WHOA. I feel *powerful*." |
  | New rarity tier | bigger hop, seam glow flash | "Epic?! For ME?" |
  | ✦ Signature part | held pose, gold flash, longer line | one line per signature |
  | Downgrade | eyelid droops halfway, sigh | "…okay. If you say so." |
  | Swapping the same part back and forth | dizzy spiral eye | "Make up your mind!" |

- Slot flavour lines: arm "Pew pew!", chassis "Feels roomy.", core "I'm VIBRATING."
- Moods (happy, ecstatic, meh, sad) map to an emote class + line pool in `data.js`, so new moments
  are data plus one event, not new code.
- **Bubble:** small rounded bubble in `#fx`, placed over Scrappy like damage numbers; pops in, holds
  ~2 s, fades. A short beep "voice" via `audio.js` (rising = happy, falling = sad).

### E.2 Anti-annoyance rules ✅
- Cooldown: at most one bubble per ~8 s; big moments (signature part, boss) may interrupt.
  The emote still plays during the cooldown, only the bubble waits.
- Bulk actions (auto-fuse, loadout swap, bulk salvage) react once, to the best result only. Equips
  within one action are batched; a loadout swap only reacts if a part got better (no sulking at a
  boss set's swap). Auto-fuse and bulk salvage don't equip anything, so they stay quiet.
- Line pools skip the last 3 lines used.
- Lines stay 1–5 words, readable on a phone.
- Setting: Off / Emotes only / Emotes + chat (⚙️ Settings, `state.feelings`, no save bump —
  defaults fill it in); combat effects off = no emotes; reduced motion keeps the face poses (lids,
  tilts, glows) but drops hops, spins and wiggles.

### E.3 More moments ✅
- **Boss:** alarm light + "Uh oh."; win in time → happy wiggle; escaped → grumble. Not while farming
  a beaten boss (it respawns every few seconds).
- **Reboot:** eye flickers out, then "…I'm okay!"
- **Golden roller smashed:** "Jackpot!"
- **Idle a long time** (2.5 min without input): dozes, lid closed, "z z z" bubble; tap Scrappy to
  wake ("Huh? I'm up!"); any other input wakes it quietly. The drone keeps fighting while it dozes.
- **Story beats** (the Santa-Tron, Root Process and Meltdown logs, which are about SD-7): a quiet,
  puzzled "…huh." a few seconds after the log is recovered.

### Open questions
- Tone: sweet, sarcastic, or chaotic? (Shipped lines lean sweet with a little sass; easy to retune
  in `FEELINGS` in data.js.)

### Decisions
- ✔️ **Fight scene only.** *(2026-12-01)* Scrappy reacts in the fight scene, not in the outpost (no
  reactions at the Drone Dock or in the greenhouse).
- ✔️ **"Better" = raw stats** *(2026-12-02)*: `itemScore`, same as the ▲ badge, so Scrappy never
  disagrees with the cargo arrows. Matchups vs the zone can come later.
- ✔️ **Bubble sits beside Scrappy's head**, not above it: the HP plate is above the drone.

## Random events (active bonus) — EV.1 + EV.2 ✅ (Roll Rush)

Every so often a short **event** takes over the fight scene for 20–60 s: a banner, a countdown and a
twist on what's on screen. It breaks up long farming stretches (the Dead Mall alone is ~68 min) and gives
an active player something to do with their hands. The first event, **Roll Rush**, builds on the scrap
rollers (3.5): many rollers at once instead of one every minute or two.

### EV.1 Event system ✅
- **Data, not code per event:** an `EVENTS` table in data.js (id, name, icon, duration, weight, unlock,
  `ready(state)`), plus a small handler per event for start / tick / end. A new event is a row and a
  handler. The module is `src/happenings.js` (`events.js` is already the event bus).
- **Scheduler:** same rules as rollers: only after the tutorial, with the drone up and no modal open,
  page clock only (so **never offline** — it's an active bonus, principle 4). First event 4–6 min into a
  session, then every 8–15 min, weighted by `EVENTS[].weight`. One event at a time; normal rollers wait
  while one runs. Pauses with the game (tutorial "Got it" steps) and when the tab is hidden.
- **Never breaks a gate** (principle 6): payouts are scrap and parts at the current stage, like rollers.
  Scrap and drops aren't gates since 6.6, so events speed you up without skipping a system.
- **UI:** a banner across the top of the scene ("🛞 ROLL RUSH! · 25 s") with a draining bar; at the end
  a summary line in the banner and the battle log ("Roll Rush: 14 / 18 smashed · +12.3K 🔩"). Phone:
  the banner fits at 375 px and doesn't cover the objectives strip.
- **Bus events:** `eventStart(ev)` · `eventEnd(ev, result)` (added to the list in events.js), so fx.js,
  audio.js and feelings.js can react (Scrappy: "Incoming!" at the start, "Nailed it!" on a good result).
- **Statistics:** events seen, and a best result per event. `state.happenings` filled in by `migrate()`
  defaults (no save bump). `startEvent('rollRush')` in the console for testing.
- **Sim:** not modelled, like rollers (active bonus, small next to the run). Revisit if events grow.

### EV.2 Roll Rush (first event) ✅
- **25 s** of rollers: one every 0.8–1.5 s, sometimes **2–3 at once** on different lanes (heights and
  speeds), so you can't always tap them all. Zone art as today, golden chance unchanged (8%).
- **Payout:** 2 kills' worth each (a normal roller is 5, but a rush has ~15–20), plus a **combo**: every 5
  smashed in a row without a miss adds +1 kill's worth to the next ones. A miss resets the combo, no loss.
  **Rebalanced:** a rush turned out to have ~31 rollers and paid ~150 kills' worth (15–33% of an active
  run's scrap in `tools/sim.mjs --taps`), so every Rush payout is now × `RUSH.pay` = 0.25. Parts still drop.
- **Finale (optional):** a **Big One** rolls in last (the zone roller at 2× size) that takes 3 taps;
  breaking it pays like a golden roller.
- Unlocks after the first roller is smashed (so the roller tip comes first). Its first run gets a short
  coach tip ("Roll Rush! Smash as many as you can").
- Tap targets ≥ 44 px on phones; lanes spaced so stacked rollers don't overlap. Reduced motion: rollers
  slide in without spin or hop, as today.
- Sound: a rumble swell at the start, the usual crunch per smash with a rising pitch along the combo.

### EV.3 More event ideas (later)
- **Supply Drop:** a crate parachutes in; tap it 5 times before it lands to open it → a part one rarity
  above your usual drops (capped by the Recycler's fuse rarity, so it doesn't skip fusing).
- **Scrap Storm:** scrap rains for 20 s; tap the falling chunks.
- **Power Surge:** one damage type ×2 for 30 s (zone-themed: Metro flooding → ⚡ Electric). Ties into the
  *Weather* idea.
- **Seed Pod** (greenhouse open): a pod floats across; tap it for a seed of this zone's plant.
- **Elite Ambush** (opt-in, "Fight / Skip"): the next 3 enemies are elites with ×2 drops; risky, so it asks.
- **Radio call:** the *Radio* idea from Wilder ideas as an event with a choice.

### Decisions
- ✔️ **Automatic, with a countdown.** *(2026-12-02)* Every event starts on its own — no Start / Skip
  chip, Elite Ambush included when it comes. The banner announces it first: "📡 Roll Rush incoming · 10 s"
  (`EVENT_WARN`), then turns into the event's own banner. The first Roll Rush's coach tip shows during
  that countdown and holds it until "Got it".
- ✔️ **Events run while farming a boss** *(2026-12-02)*, and at the frontier too.
- Shipped notes: the banner sits on top of the centre HUD column (above the boss timer), so it never
  covers the objectives strip. Scenes under 320 px tall (phones, small windows) get 2 lanes instead of
  3 so the top lane doesn't roll through the banner. The event and its rollers pause while a modal or the
  Outpost covers the scene. Statistics shows events seen and the best Roll Rush.

## Chapters *(decided 2026-12-02)*

The five zones built so far (Suburb Ruins → Reactor) are **Chapter 1**. The game grows in chapters
rather than by tacking zones onto one run:
- **Each chapter = one new system + ~5 zones + a story arc + a finale boss.** The new system is what
  the chapter's gates need (principle 6, systems as gates).
- **Pacing is per chapter.** Phase 6's 3–4 h target is now "Chapter 1 takes 3–4 h"; each new chapter
  gets its own target in the sim instead of stretching one full run.
- **Nothing resets between chapters** (Upload stays parked). Chapter 1 gear stays useful, and the new
  system — not a higher rarity — is what keeps Chapter 2 from being trivial. ✔️ **No 7th rarity.**
- **Chapter 1 finale:** the Reactor boss's last story log closes the arc. Until Chapter 2 ships, a
  "Chapter 1 complete · Chapter 2 coming soon" screen (matches the trailer's end card).
- **UI:** "Chapter 1 · Zone 3" in the HUD, the zone map grouped by chapter, `state.chapter` in the save.
- Phases 1–6 and the random events are Chapter 1's work. The old Phase 7 (Expeditions) and Phase 8
  (Content & endgame) are folded into Achievements → Chapter 2 → Post-game below.

## Achievements (before Chapter 2) ✅

A self-contained step that rewards the Chapter 1 content that already exists.
- Shipped notes: **33 achievements** in 8 categories (`data.js ACHIEVEMENTS`, checked once a second in
  `src/achievements.js`), +0.5% each, so ~16.5% if every one is earned; 3 are hidden. HP / Attack /
  Regen get a % of the total, the percentage stats get points. Unlock = toast at the top of the page,
  a log line and Scrappy's "trophy" mood. Old saves unlock what they'd earned quietly with one summary
  line. New `state.life` counters (crits, best hit, scrap earned, best rarity, flawless boss kills) and
  `state.ach`, filled in by `migrate()` (no save bump). Sim: the active bot earns ~22 by the end of
  Chapter 1; seeds 1–48 went from ≈2h 23m to ≈2h 15m, within seed noise. `tools/sim.mjs` prints the
  count.
- **Bonus:** each achievement gives about **+0.5%** to one stat, matched to its theme (combat →
  Attack, Roll Rush → Scrap Gain, Hydroponics → Regen, bosses → Crit, loot → Loot Find). Total capped at
  roughly **+10–15%** across all stats. Noticeable on the stat sheet, never needed to break a gate.
- **Categories (~30–40 to start):** progress (each zone, each boss, Chapter 1 complete) · combat (kills,
  crits, elites, a boss with no HP lost) · loot (first part of each rarity, fusing, re-forging, a full
  set) · Outpost (building levels, every building unlocked) · Hydroponics (grafts, every hybrid, the
  seed book) · events (Roll Rush combos, the Big One, rollers smashed) · a few hidden ones.
- **Existing saves:** unlock everything already earned from saved stats on first load, so long-time
  players don't start at zero.
- **Unlock moment:** a small toast + battle-log line; `achievement(a)` on the event bus so feelings.js
  can have Scrappy react, like Roll Rush.
- Follow-up: achievements moved out of Statistics into their own **🏆 Achievements page** (a full view in the centre column like the Outpost, opened from the sidebar,
  with a badge for ones earned since it was last opened). Each has a hand-drawn gear medallion
  (`art.js achSVG`; rim bronze/silver/gold by tier, disc tinted by category), a line of flavour, and a
  progress bar for the countable ones; hidden ones stay ??? with a hint. The unlock toast uses the
  medallion too. Statistics keeps a one-line link.
- **Statistics:** the running total ("Achievements: +4.5% ⚔️ Attack, +2% 🔩 Scrap Gain…") and the list
  (hidden ones show as ??? until earned).
- **Lifetime counters:** add lifetime counters (parts salvaged, scrap earned, crits, best hit, time
  played) to the save now, so future achievements can count past play.
- **Sim:** include the bonus in the formulas and check Chapter 1 still takes 3–4 h.
- **Chapter 2 achievements ✅** (+17, shipped dark with Chapter 2: `ch: 2` in `data.js`, so 33 without it,
  55 with it). Combat: Big Game (all 5 Chapter 2 elites), Recycling Plant (100,000 kills). Progress: levels
  75 and 100. New **Expeditions** category (→ 🔍 Loot Find): Crawler runs 1 / 25 / 100, Stockpile (1,000
  materials, new `state.life.mats` counted in `addMat`; old saves start with what they hold), a module at
  level 5, all 4 contacts, 10 trades. New **Firmware** category (→ ✨ XP Gain): first patch, a stat track at
  10, all keystones, all hazard patches, every patch of one ring maxed. Hidden: Lifer (25 hours). Each has
  its own medallion. Sim (seeds 1–2, `--ch2`, active): 29 → 33 achievements by the end of Chapter 2, same
  finish time.

## Chapter 2 — Expeditions, Firmware and hazards

**The loop:** expeditions bring back materials → materials buy Firmware patches → hazard patches open
the new zones → new zones add new expedition routes.

**Order *(decided 2026-12-03)*:** the zones come first (C2.0), so expeditions, the tree and hazards have
places to point at. Chapter 2 shipped **dark** (localhost or `?ch2` only) until it was tuned. **Released 2026-12-03:** the
gate is gone and every build has 10 zones.

### C2.0 Zones 6–10 (first step)
Playable stages, enemies, elites, bosses and story. No new system yet. Hazards are written down here and
come with Firmware (C2.2/C2.3), so this step's balance is provisional.

**Story: "The Signal".** With the Reactor quiet, the Comms Tower picks up a looping Salvage Ops call from
Skyhook Station at the top of the orbital elevator: *all SD units, return for debrief*. Scrappy takes the
highway out of the city. The evacuees went *up*, not out; the Data Vault holds a decommission order for
SD-7 that was never carried out; the finale opens an empty station with one occupied drone bay (the
hook for Chapter 3).

| # | Zone | Hazard (later) | Enemies | Elite | Boss | Boss weak / resists | Gate |
|---|---|---|---|---|---|---|---|
| 6 | 🛣️ Highway Graveyard | — (dust is art only) | Crash Dummy, Tollbooth Turret, Tire Hydra | Toll Collector | 🚛 Jackknife | 📶 / ⚙️ | — |
| 7 | 🧊 Frozen Data Vault | — (cold is art only) | Frost Mite, Tape Golem, Cryo Wisp | Glacier Golem | 🗄️ The Archivist | 🔥 / ⚡ | armour |
| 8 | 🏰 Overgrown Citadel | spores → Spore Seals | Vine Strangler, Pollen Drone, Shroom Sentry | Thorn Champion | 🥀 Mother Thorn | 🧪 / 🔥 | repairs |
| 9 | ⛈️ Storm Array | static → Grounding | Arc Jelly, Relay Totem, Static Kite | Thunderhead | 📡 The Broadcaster | ⚙️ / ⚡ | armour |
| 10 | 🛗 Orbital Elevator | vacuum → Pressure Seals | Cable Crawler, Vacuum Moth, Docking Drone | Airlock Warden | 🛰️ Skyhook Sentinel (finale) | ⚡ / 📶 | armour |

- [x] Zone data: enemies, elites, bosses, loot tables (each boss favours the next boss's weakness), rollers
- [x] Two signature parts per boss, using the existing perks (no new perk code)
- [x] Story: a "signal" log when Chapter 2 opens, one per boss; the last one is the finale
- [x] Chapters in code: `CHAPTERS`, `chapterOf(z)`, `isFinale(z)` (data.js). The zone bar shows the
      chapter you're in, with a I / II tab per unlocked chapter. A chapter finale opens the next chapter
      (notice + log); old saves that already beat The Meltdown get stage 51 on load (`fitChapters`,
      state.js), and a save from a 10-zone build steps back to stage 50 in a 5-zone one. Boss goals and
      achievements for the new bosses (+5 achievements)
- [x] Chapter 1 achievements stay Chapter 1 (Elite Hunter = the 5 Chapter 1 elites)
- [x] Greenhouse: no new seeds yet (Chapter 2 zones drop none)
- [x] Art: 5 backgrounds, 15 enemies, 5 bosses, 5 rollers, 10 signature icons, 5 medallions
- [x] Sim: `--ch2` runs both chapters

**Measured (seeds 1–4, active, `--ch2`, no balance changes):** Chapter 1 is unchanged (optimiser 3h40m,
same as without `--ch2`). Chapter 2 is beatable with Chapter 1's systems alone, but long:

| | Chapter 1 | Full run (both) | Chapter 2 alone |
|---|---|---|---|
| Optimiser | 3h40m | 11h10m (9h47m–12h50m) | ~7h30m |
| Sig | 3h02m | 10h11m, 2/4 not done in 48 h | ~7h |
| Casual | stuck | stuck | — |

Optimiser zones: Highway 22m · Data Vault 2h08m · Citadel 1h06m · Storm Array 1h03m · Elevator 2h51m.
Buildings are maxed (level 5) before Chapter 2, so scrap goes to upgrades (80%) and re-forge. That's the
opening for Firmware (C2.2): Chapter 2's growth should come from it, and the hazards should become its
gates. Retune after the tree (target: Chapter 2 in 3–4 h, like Chapter 1).

### C2.1 Expeditions ✅ (shipped dark with Chapter 2; no save bump)
**Shipped:** `state.exped` (filled in by `migrate()` → `cleanExped`), data in `data.js` (MATERIALS,
MODULES, TOOLS, CONTACTS, RUN_LENGTHS), logic in `sim.js` (Expeditions section), the Bay screen in
`render.js` (`bayHTML`), the Crawler sprite and the open Bay in `outpost.js`.
- **Opens** with The Meltdown's first kill when Chapter 2 is live (`expedOpen`); the locked plot says
  "Coming in Chapter 2" otherwise. The first two contacts (Mail-Sorter Bot, Forklift Caravan) come with it.
- **One material per zone:** Copper, Coolant, Rare Earth, Data Shards, Fuel Cells, Tread Rubber, Cryo Gel,
  Spore Resin, Capacitors, Carbon Cable.
- **Runs:** Short 20 min · Medium 2 h · Long 8 h of haul (since the Chapter 2 balance pass they take half that: 10 min · 1 h · 4 h), to any zone whose boss is beaten. **60 material per haul hour**
  (10 at first; raised in C2.2 to pay for Firmware) before modules; Drill +50%. A route needs **Plating ⌊zone/2⌋**: each level short halves the haul and the
  extras, each level over adds +10%. The haul is rolled when it's back, with the modules it left with.
  Runs and trades count down online and offline (real time, uncapped); the haul unloads itself.
- **Modules** (levels 0–5, instant): Treads −8% run time/level · Plating (routes) · Scanner ×1.25 extras/level,
  a 3rd tool socket at level 3 · Cargo +20% haul/level. Level l costs 5 kills' scrap of boss 5+l and 15·l of
  one material (Treads/Scanner the even zones', Plating/Cargo the odd ones'), so each level needs a route
  the Crawler can already run.
- **Tools** (2 sockets, 3 with Scanner 3; per hour × Scanner): Drill · Cutter 0.25 caches (a Prototype part, 10% Precursor,
  part at the zone's boss level) · Sample Jars 0.4 seeds (only zones with a plant; disabled elsewhere) ·
  Signal Booster 0.15 signals (a new contact, or +25% on the next trade once all four are found).
- **Contacts:** Mail-Sorter (scrap: 2 kills of the last boss beaten → 20) · Forklift Caravan (5 spare
  parts, weakest first, never signature/grafted/in a set → 25) · Weather Station (6 sap → 30, 2 h) ·
  Lighthouse Beacon (2 seeds → 25). Each pays ×1.5 for its favourite materials; one trade per contact
  at a time; parts/sap/seeds ask first.
- **Combat drops:** bosses 0.5%, elites 1% of a cleared zone, 2–4 of its material; offline boss farming too.
- **UI:** the open Bay on the map (door up, Crawler parked, tyre tracks while it's out, ! when idle); the
  Bay screen: modules on the left, materials, the planner (route / length / tools / expected haul / Plating
  warning) or the run (the Crawler driving out and back along a dotted route), and the contact cards.
  Welcome-back lists runs, trades and dropped materials (and shows even when Scrappy couldn't fight).
  Scrappy's `crawler` mood when it's back. Statistics: runs, trades, contacts.
- **Sim:** the bot buys every module it can (Plating first) and sends Short runs while active (Long before an
  offline gap; Medium at first, changed in C2.2) with Drill + Cutter for the material it is shortest of for its
  next modules and Firmware patches, on a partial-haul route if need be. `--no-exped` turns it off.

**Measured (seeds 1–4, `--ch2`, active):** full run 10h 4m vs 10h 29m without expeditions (seed noise:
materials buy no power until C2.2). Per run: 3 Crawler runs, 96 materials from the Crawler + 56 dropped,
6 module levels. At the first try (boss 2%, elite 4%) drops gave 232, more than the Crawler, so they were
cut to a quarter. Returning: 6 runs, 211 + 26. **The amounts are for C2.2 to tune** against tree costs.

- The **Comms Tower** comes back online after the Chapter 1 finale and unlocks the **Expedition Bay**
  (the locked plot in the Outpost).
- **Not sub-drones** *(decided 2026-12-03)*: sub-drones are kept for a later companion you gear up that
  fights alongside Scrappy. Expeditions are the **Crawler** plus **Signal contacts**.
- **Materials:** each zone has its own: Copper (Suburbs), Coolant (Metro), Rare Earth, Data Shards, …
  Chapter 2 zones add theirs once cleared. They pay for Firmware patches (a hazard patch costs the
  material of the zone before it).
- The "check back in 2 hours" loop for idle players: active players push zones, idle players run
  expeditions, both feed the same tree. Runs keep going offline (unlike events).

**The Crawler (the main source).** A big, slow, tracked salvage hauler in the Expedition Bay. It's a
vehicle, not a fighter, and it doesn't take gear.
- **Timed runs to a cleared zone:** short (15–30 min, for active play) up to long (4–8 h, fits the 8 h
  offline cap). It trundles along a dotted route on the zone map; Scrappy reacts when it's back.
- **Bay modules** (levels, the new scrap + material sink now that Chapter 1 buildings are maxed):
  Treads (speed), Plating (harder routes / more of the haul gets home), Scanner (extras), Cargo (haul size).
- **Tool sockets (2–3): the choice on every run.** Drill (more of the zone's material), Cutter (opens
  sealed caches, a chance at a blueprint node), Sample Jars (seeds, including Chapter 2's new species),
  Signal Booster (a chance to pick up a new Signal contact, or a better rate on the next trade).
- **No story logs from expeditions:** story logs come only from boss kills.
- **Yield scales with the route's difficulty and the Crawler's modules,** so time sets the pace but
  strength sets the amount (principle 6). A route that's too hard for it gives a partial haul and never
  loses anything (principle 4).
- One Crawler at the start; a second one from a Firmware patch (later, see C2.2 open).
- Maybe later: a choice card on some returns ("take 40 Copper, or crack the cache for a blueprint?").

**Signal contacts (the side channel).** The Comms Tower picks up other surviving machines (a forklift
caravan, a mail-sorter bot, a weather-station AI…).
- **Send a trade, not a vehicle:** pay scrap, sap, spare parts or seeds; materials come back after a
  timer. Each contact wants different things and pays better for some — a use for Chapter 1 junk and
  spare sap, and a way to get a material you're short on.
- One or two contacts to start; more turn up through the Crawler's Signal Booster.

**Combat drops** *(decided 2026-12-03)*: bosses and elites of a cleared zone **rarely** drop its
material, like seeds do. It's a small trickle so active players are never fully blocked by a timer; the
Crawler stays the main source.

**Open:**
- ~~Yields: retune once C2.2 gives materials a use~~ → haul ×6 in C2.2. Module and tool numbers, and run
  lengths, are unchanged.

### C2.2 Firmware (Scrappy's upgrade tree) ✅ (shipped dark with Chapter 2; no save bump)
Permanent upgrades on the drone itself, not on parts: they stay whatever gear you swap. Each node is a
**patch**, each ring is a **version**.

**Shipped:** `state.fw` ({ lv, key, seen }, filled in by `migrate()` → `cleanFw`), data in `data.js`
(`FIRMWARE`, `FW_RINGS`, `patchCost`, `fwBonus`), logic in `sim.js` (Firmware section: `patchBlock`,
`installPatch`, `pickKey`), the screen in `render.js` (`showFirmware`).
- **20 patches** over 4 rings. v1.0: Combat Routines (+8% ⚔️/level ×10, Data Shards + Cryo Gel), Chassis
  Integrity (+8% ❤️ ×10, Fuel Cells + Tread Rubber), Salvage Heuristics (+5% 🔩 ×5, Copper + Coolant), Combat
  Core keystone (Overclocked Servos +20% Atk Speed / Targeting Array crits +50%), Long-Range Uplink (offline
  cap 8 → 12 h), Spore Seals. v2.0: Servo Tuning (+3% ⏱️), Self-Repair (+10% ➕), Target Lock (+1% 🎯),
  Frame Mode keystone (Glass Frame +25% ⚔️ −20% ❤️ / Bulkhead +25% ❤️ −15% ⚔️, 10% less damage), Spare
  Rack (a 4th gear set), Grounding. v3.0: Combat Routines II, Chassis Integrity II, Deep Scan (+5% 🔍),
  Damage Profile keystone (Specialist +30% `weakDmg` / Generalist: new `resistUp` perk, resisted hits
  ×0.8 instead of ×0.6), Pressure Seals. v4.0: Combat Routines III, Chassis Integrity III, Hunter Protocol
  keystone (Boss Hunter +25% `bossDmg` / Long Fuse +8 s boss timer).
- **Stats:** Firmware is its own multiplier on Max HP / Attack / Regen (×(1 + sum/100), never below ×0.1),
  points on the percentage stats; keystone perks add to the part perks.
- **Cost:** level l = 1.5 kills' scrap of the ring's boss × 1.4^(l−1) and 2 + l of each of its two materials;
  keystones 3 kills + 10, utility 2 kills + 10, hazard patches 3 kills + 15 of the ring's material.
  Materials turned out to be the real limit (see below), so they're kept small; scrap is the sink.
- **Unlock:** the Archivist's first kill logs "Firmware v1.0 installed" and shows a notice with an Open
  Firmware button; its boss log gained a line about the factory firmware image. Later rings log a line.
  Old saves past those bosses just have the rings open (they follow `mastery`).
- **UI:** 💾 Firmware in the sidebar (hidden until open, ! for a ring not seen yet); tapping Scrappy on the
  equipment doll (or its 💾 v1.0 chip) opens it. The page: Scrappy in the middle with a ring per version
  (locked rings show 🔒 nodes and the boss that opens them), nodes marked ready / part-done / maxed with a
  level arc, and the picked patch's card (now / next, scrap and materials with where to get them, Install;
  keystone options to pick and swap). The totals sit at the top. One column on phones.
- **Hazard patches** install and show their zone, but do nothing until C2.3 adds the hazards (the card says so).
- **Sim:** the bot installs hazard patches first, then the patch that eases the next gate most per scrap, and
  picks each keystone option by the gate; the Crawler goes for what modules and patches need. `--no-fw`.

**Measured (seeds 1–8, `--ch2`, active):**

| | Chapter 1 | Full run | Chapter 2 | Zones 8–10 (after Firmware) |
|---|---|---|---|---|
| Optimiser, no Firmware (`--no-fw`) | 3h23m | 10h33m (7h33m–15h10m) | ~7h10m | ~4h47m |
| Optimiser | 3h23m | **8h33m** (7h49m–11h13m) | ~5h10m | **~2h27m** |
| Sig | 3h19m | 8h24m (5h45m–43h15m) | ~5h05m | ~1h44m |

Per run (optimiser): 18 Crawler runs, ~610 materials + 50 dropped, 11 module levels, **23 patch levels**
(atk1 3, hp1 6, spd2 3, crit2 1, both keystones, Uplink, Spore Seals, Grounding); Firmware takes ~11% of
scrap. Returning (8 seeds): only 6 Crawler runs and 6 patch levels, still not done in 40 h (as before).
Tried and dropped: halving the Archivist's HP moved the wall to Mother Thorn (full run 8h53m).

**Open:**
- Chapter 2 is ~5 h, not 3–4 h: the Highway + Data Vault (before Firmware, ~2h40m) still need their pass.
- Returning players get few materials (Long runs only): look at Long-run yields or trades for them.
- Not built yet: a second Crawler, auto-equip and a 6th equipment slot (the QoL ideas below), Firmware art
  beyond emoji nodes.

**Unlock** *(decided 2026-12-03)*: beating 🗄️ **The Archivist** (zone 7, Chapter 2's second boss).
The Frozen Data Vault holds SD-7's old firmware next to its decommission order; the Archivist's boss log
introduces it (story logs stay boss-only). Notice: "Firmware v1.0 installed".

**Shape: zone rings** *(decided 2026-12-03)*. The tree grows outward one ring per boss beaten:

| Ring | Opens | Hazard patch (C2.3) | Paid with |
|---|---|---|---|
| v1.0 | beat 🗄️ The Archivist (z7) | Spore Seals → Overgrown Citadel | Cryo Gel (z7) |
| v2.0 | beat 🥀 Mother Thorn (z8) | Grounding → Storm Array | Spore Resin (z8) |
| v3.0 | beat 📡 The Broadcaster (z9) | Pressure Seals → Orbital Elevator | Capacitors (z9) |
| v4.0 | beat 🛰️ Skyhook Sentinel (finale) | — | Carbon Cable (z10); a lead-in to Chapter 3 |

Each hazard patch is paid with the material of the zone just cleared: you prepare for a zone with what
the last one gave you (no loop where a zone's own material opens it).

**Patch kinds:**
- **Stat tracks** (multi-level, e.g. Attack 0–10): **% bonuses**, applied in `calcStats` like
  achievements (flat numbers die against `1.15^L`). Chapter 2's main steady growth. v1.0 tracks cost
  Chapter 1 materials + Tread Rubber / Cryo Gel, so the old Crawler routes stay worth running.
- **Hazard patches** (one-off): see the table and C2.3.
- **Keystones:** one pick-one-of-two per ring, swappable for free. Mostly existing perks, e.g.
  Overclocked Servos (+atk speed) / Targeting Array (+crit dmg) · Glass Frame (+atk, −HP) / Bulkhead
  (the reverse) · Specialist (+`weakDmg`) / Generalist (smaller resist penalty).
- **Quality of life** (one-off): extra loadout slots, longer offline cap, auto-equip, a second Crawler;
  a 6th equipment slot as a late v3.0/v4.0 capstone.
- **Respec:** stat tracks and hazard patches are permanent; keystones swap for free.
- **Cost:** scrap (the big Chapter 2 sink, buildings are maxed) + materials, rising per level.
- **Where:** tap Scrappy → the Firmware screen (rings drawn around the drone).
- ✔️ **Replaces part retrofits** (mod slots on parts) — one system instead of two.
- Achievements stay tiny and free (a reward for what you did); Firmware is the main progression you
  choose and pay for.

**Tuning:** C2.1 hauls (~150 materials per full run) are far below several hundred per ring: raise
Crawler yields (and/or drops) in this step. Sim bot policy: hazard patch first, then the cheapest patch.
Zones 6–7 come before Firmware, so the Data Vault (2h08m) needs its own pass to reach Chapter 2 in 3–4 h.

### C2 balance pass ✅ *(2026-12-03)*: Chapter 2 in 3–4 h
Goal: Chapter 2 back to 3–4 h; try faster expeditions first, then instant building upgrades (Chapter 1
may drop to 2–3 h).
- **Expeditions take half the time:** Short 10 min · Medium 1 h · Long 4 h, same haul and extras per run
  (`RUN_LENGTHS` has `t`, the real time, and `h`, the haul hours). On its own this made the run *slower*
  (10h29m): with plenty of materials the bot poured 56% of its scrap into Firmware stat tracks instead of
  re-forge. Materials weren't the limit; the walls were.
- **Buildings upgrade instantly** (no build timer; `BUILD_TIME` and the crew HUD are gone). An old save's
  construction in progress finishes on load. This is most of Chapter 1's drop (≈3h → ≈2h30m).
- **Farm hint stays in the chapter:** `farmTarget` only sends you to a boss of the wall's chapter for the
  weakness arm, else to the latest boss beaten. For the Archivist it used to say Santa-Tron (stage 30):
  parts 40 levels low and ~130× less scrap, so the Vault took ~2 h. Now Jackknife + retune: ~20 min.
- **Sim bot fixes** (they were measuring bot mistakes, not the game):
  - Firmware patches compete with upgrades and re-forge in `spendStep` on the same "gate easier per
    scrap" scale (hazard patches still first); no more buying patches that don't help.
  - The optimiser also re-forges its best spare arm of the gate's weakness (it only re-forged the arm it
    wore, so it ground Mother Thorn for hours with a neutral arm next to a Corrosive Precursor one).
  - Retune keeps the best arm against an armoured boss between the farm target and the gate. Retuning
    the only Thermal arm for Mother Thorn left the bot looping on the Archivist on the way back up
    (escape → fall back → advance) for 6+ hours. A sig bot may retune its farm arm when it's the only
    one and the farm boss isn't armoured, and wears an ordinary arm where no signature arm can win.

**Measured (active, `--ch2`):**

| | Chapter 1 | Chapter 2 | Full run |
|---|---|---|---|
| Optimiser before (seeds 1–8) | 3h23m | ~5h | 8h25m (7h29m–10h41m) |
| **Optimiser after (seeds 1–16)** | **2h27m** (2h19m–3h23m) | **~3h20m** | **5h46m** (4h23m–7h31m) |
| Sig before (seeds 1–8) | ~3h20m | — | ~12h (5h39m–44h50m) |
| Sig after (seeds 1–8) | ~4h15m | ~3h20m | ~6h40m (5h2m–10h27m), all done |

Optimiser Chapter 2 zones (median): Highway 25m · Data Vault 15m · Citadel 51m · Storm Array 34m ·
Elevator 1h14m. Per run: 21 Crawler runs, ~820 materials, 10 module levels, 27 patch levels; Firmware
takes ~9% of scrap. Returning (seeds 1–8, 60 h): 5/8 finish (median 44 h), was none in 40 h.
- ~~Hazards (C2.3) aren't in yet~~ → measured in C2.3: full run 5h33m.

### C2.3 Hazards ✅ (shipped dark with Chapter 2; no save bump)
**Shipped:** data in `data.js` (`HAZARDS`, the `SPORE_*` / `STATIC_*` / `VACUUM_SPD` / `THIN_AIR` numbers,
`hazardOf`, `hazardPatched`; `hz: true` marks Pollen Drone and Relay Totem), logic in `sim.js` (Hazards
section: `hazardStep` from `tick()`, `hazardEstimate` in `fightEstimate`, so offline farming and the sim
bot's checks count it too), runtime state in `rt.hz` (not saved; cleared when a fight starts).
- 🍄 **Spores** (Citadel): a stack every 1.5 s of fighting, max 10, each −10% Regen; at 10 stacks 4% of Max
  HP per second. Pollen Drone hits add a stack; Mother Thorn's **Spore Burst** adds 3 every 8 s.
- ⚡ **Static** (Storm Array): the meter fills in 6 s (Relay Totem ×1.5), then an arc stuns Scrappy 2 s and
  hits for 10% of Max HP. **Grounding:** no stun, no hit, and each arc makes the next hit +150% (an ⚡ hit).
  The Broadcaster's **Overload** adds half a meter every 9 s (grounded, that's more charged hits).
- 🫧 **Vacuum** (Elevator): Attack Speed ×0.5; Skyhook Sentinel's **Airlock Purge** makes it ×0.25 for 3 s
  every 10 s. Thermal does ×0.7 on the Elevator, patched or not.
- **UI:** a chip under Scrappy's HP bar in zones 8–10 (stacks / meter / slow with a bar, pulsing when it
  bites; 🛡️ Protected / Grounded once patched; tooltip says which patch, where), the zone buttons' tooltip
  line, hazard text on the patch card (the "later update" note is gone), a Hazards section in the wiki's
  Firmware tab. Particles: spore puffs, a bolt from the sky (a crackle when grounded), air streaks on the
  purge. Scrappy coughs (full spores, Spore Burst), jolts on each arc, strains in the vacuum, and is
  relieved when a hazard patch installs (plus a 🛡️ log line). Objectives: install each hazard patch before
  its zone's boss.
- **Hazard tip:** the first fight in each hazard zone pauses on the chip (a "Hazard" coach bubble, one per zone)
  and explains the hazard and its patch; the words change once the patch is in. Saves that already beat the
  zone's boss skip it (`TIPS` hazard_*; a tip's `text` may be a function of the state).
- **Sim:** `--no-hazard-patch` (the bot never installs them), and a "time in zone" line per zone.

**Measured (seeds 1–16, `--ch2`, active, optimiser):** full run **5h33m** (4h36m–6h59m) patched vs 5h46m
(4h41m–7h36m) without hazard patches. Time in zone, patched / unpatched: Citadel 34m / 41m · Storm Array
32m / 31m · Elevator 46m / 50m. Harsher numbers (spores every 1.2 s, 6%; static 5 s, 2.5 s stun, 12%; vacuum
×0.4) didn't move it past seed noise either.
- **The 2–3× soft-gate target isn't met.** These gates are binary (Mother Thorn needs rust, the other two
  an arm of their weakness); once that's solved Scrappy overpowers the boss, which dies before the hazard
  builds (the Sentinel lived past its first Purge once in a whole run). The hazard mostly costs a few
  minutes of extra farming. Kept at moderate numbers: visible and felt by a player at the wall, without
  making unpatched play miserable. Revisit if a player test shows the patch isn't wanted.

- The zones themselves are C2.0; this step adds their environments.
- **Only zones 8–10 have a hazard** *(decided 2026-12-03)*: spores in the Overgrown Citadel, static in
  the Storm Array, vacuum on the Orbital Elevator. Highway Graveyard and Frozen Data Vault come before
  Firmware unlocks, so their dust and cold are background art only.
- Without the matching hazard patch the drone is weaker there. Old gear still works, but you need
  protection to use it. The patch sits in the ring the previous boss opens.

**Shape *(decided 2026-12-03)*: each hazard is a small visible mechanic, not a flat debuff,** and each
leans on a different stat so the two armour gates (9, 10) don't feel the same:

| Zone | Hazard | Unpatched | Patched |
|---|---|---|---|
| 🏰 Citadel (repairs) | **Spore build-up** | Stacks grow during a fight, each −Regen; a slow DoT at full stacks. Stacks clear when a stage ends, so bosses (long fights) are the real wall and early stages stay farmable. | Spore Seals: no build-up |
| ⛈️ Storm Array (armour) | **Static charge** | A meter fills, then an arc stuns Scrappy (~1.5 s) and hits it. | Grounding: no stun, and the arc charges Scrappy's next hit (electric bonus) |
| 🛗 Orbital Elevator (armour) | **Vacuum** | No cooling: Attack Speed cut. | Pressure Seals restore the speed |

- **Vacuum zone rule:** Thermal damage is weaker on the Elevator whether patched or not (fire needs
  oxygen). It's a zone rule, not part of the gate.
- **Patch bonus only on Grounding for now:** the other patches just remove the penalty. Try the
  "patch also gives a small boon" pattern on one hazard before deciding whether all of them get one
  (it adds power C2.2 tuning must count).
- **Only the patch protects:** no grafts or perks that reduce a hazard (keeps the gate clear).
- **The Crawler doesn't care:** expedition routes are gated by Plating only; hazards don't touch hauls.
- **Soft gate target:** unpatched ≈ 2–3× the zone's patched time, never impossible. The sim reports both
  per zone; bot policy stays "hazard patch first".
- **One tick:** the hazard lives in the shared `tick()`, so offline boss farming and the sim get it too.
- **Enemies (light touch):** Pollen Drones add a spore stack, Relay Totems speed the static meter, and
  each boss gets one hazard move (e.g. Mother Thorn's spore burst). Elite modifiers stay in C2.4.
- **UI:** a hazard chip in the HUD showing current strength (stacks / meter / slowed), a "🛡️ Protected"
  badge once patched, a zone-map line ("Spores · Spore Seals in Firmware v1.0"), particles that follow
  the motion setting.
- **Scrappy's feelings:** cough / sparks / strained emotes while unprotected, a relieved line when the
  patch installs.

### C2.3b Firmware gates ✅ *(2026-12-03, 0.61)*
**Why:** a player test cleared all of Chapter 2 in ~28 min with re-forge only: no Crawler, no Firmware, no
hazard patches. That save had sat ~9 h at the old stage-50 cap (Chapter 2 shipped dark), so its parts were
all Precursor signature parts with grafts and +13 upgrades. Re-forged to the frontier, they were ×74
(Jackknife), ×57 (Archivist), ×19 (Broadcaster) and ×11 (Sentinel) over what the bosses needed. Farming time
compounds into parts, so the soft gates (C2.3's "never impossible") and +80% Firmware tracks couldn't hold
it. **Decided:** Firmware is where Chapter 2's power comes from, and hazards are hard gates.
- **Hazards are hard gates:** without its patch, a hazard zone's **boss** takes no damage (`hazardShield`,
  sim.js `hitDamage`: ×0, a "🛡️ SHIELDED" number). The zone's normal stages stay playable, with the hazard.
  The boss plate chip, the wall log line, the wiki boss list and the hazard tip name the patch (`BOSS_GATE.hazard`).
  Supersedes C2.3's "unpatched ≈ 2–3×, never impossible".
- **Firmware tiers:** enemies of the zones after The Archivist's are `FW_TIERS` = ×2.5 / ×10 / ×40 tougher
  (HP and Attack; Citadel / Storm Array / Elevator) on top of normal growth (`zoneTier` in `enemyHp`/`enemyAtk`).
  The first is softer because Firmware has only just opened. `--bal '{"fwTiers":[…]}'` sweeps it.
- **Stat tracks compound** on ⚔️ / ❤️ / ➕ (`FW_COMPOUND`, `trackPct`): Attack and Max HP +15%/level (a maxed
  track ×4.05), Regen +10%/level. Keystone % bonuses multiply too. The points stats (Speed, Crit, Find, Scrap)
  still add.
- **v2.0 got Combat Routines II + Chassis Integrity II** (`atk2`/`hp2`: Spore Resin + Cryo Gel / Tread Rubber),
  so each ring has the Attack and Max HP for the zone it opens. Ring 2's tracks are renamed III, ring 3's IV (ids unchanged).
- **Materials per stat-track level:** `FW_MAT + ⌈l/2⌉` = 1 + ⌈l/2⌉ (40 of each for a maxed track, was 75).
  Materials were the limit: with free materials, Chapter 2 took ~3h45m at ×4 tiers.
- **Sim:** `--hold 50:12` keeps stage 50 as the end of the game until hour 12 (the player who waited at the
  Chapter 1 cap).

**Measured (seeds 1–8, active, 40 h cap):**

| | Chapter 2 (optimiser) | Full run | Firmware patch levels |
|---|---|---|---|
| Before (0.6) | ~3h13m | 5h46m (4h57m–6h59m) | 30 |
| Before, `--no-fw` | ~8h48m: **beatable** | 11h21m | — |
| **After (0.61)** | **~4h18m** (Citadel 48m · Storm 50m · Elevator 1h06m) | 6h51m | 65 |
| After, sig bot | — | 8h38m (+26%, parity ✔) | 67 |
| After, `--no-fw` / `--no-hazard-patch` | stuck at Mother Thorn, 8/8 | — | — |

The overfarmed save's parts, re-forged to the frontier (Workshop 5): no Firmware → shielded at 80/90/100 and the
Elevator's normal stages need ×5–10 more; all three hazard patches but no stat tracks → the Broadcaster still
falls (×5.4), the Elevator doesn't (×0.2–0.3). So no amount of Chapter 1 farming finishes Chapter 2 without Firmware.
- **Open:** Chapter 2 is ~4h20m, a bit over the 3–4 h target. The Elevator (1h06m) is the longest; trim
  `FW_TIERS[2]` or the v3.0 track materials if a player test agrees.

### C2.4 Elite modifiers
- Elites with modifiers (Shielded, Regenerating, Splitting, Reflects Thermal) on normal stages — extends
  the Phase 2 boss traits / Phase 3 mid-zone elites. Chapter 2's enemy twist.

### Later chapters
- One new system each. Candidate for Chapter 3: **a second drone frame** (different slots, e.g. two arms
  and no utility, alongside Scrappy). Side idea: **part mastery** (parts level up with use).
- ⚠️ Big numbers: check `1.19^lvl` growth with the sim before Chapter 3 (see Tech notes).

## Post-game

- **Endless zones** (after the last real chapter): procedurally mixed enemy pools and scaling, for
  pushing records. Not part of any chapter's run.
- ~~Story logs~~ — moved to Phase 3.

---

## Parked: Upload (prestige) — not now *(decided 2026-12-01)*

Kept for reference; revisit only if gear-gated pacing runs out of steam or a post-game mode needs it.
Idea was: after Zone 2, reset stage/level/scrap/parts for **Memory Chips** (passive % bonuses) and a
chip tree (starter arm, auto-equip, auto-swap arm, keep one part, extra slot), with a new drone body
per upload. Some chip-tree ideas (extra loadout slots, 6th equipment slot, longer offline cap) can
become normal unlocks instead.

## Wilder ideas (unsorted, not committed)

- **Drone companion:** a sub-drone you gear up that fights alongside you (sub-drones are kept for this, not expeditions).
- **Signal damage hacks enemies** — chance to convert a hacked enemy into a temporary ally.
- **Weather / day-night** per zone affecting damage types (rain → Electric ×1.2).
- **Daily "salvage contract"**: a seeded challenge run with fixed loadout and leaderboard via a shared seed.
- **Radio:** occasional transmissions from other surviving drones; choose to reply → small events.
- ~~**Overclock:** active ability — 10 s of double speed, then a cooldown/overheat.~~ Dropped in favour
  of scrap rollers (Phase 3.5).
- **Part affixes:** "of the Leviathan" (+% vs bosses), "Leaky" (corrosive DoT) — Diablo-lite.
- **Sound:** subtle synth bleeps for hits/crits/loot, off by default.

## Tech notes

- Keep the sim deterministic-ish and decoupled from rendering so the balance simulator and offline
  progress can reuse the same `tick()`.
- Big numbers: if endless zones arrive, `Math.pow(1.19, lvl)` overflows around lvl ~4000 —
  plan for log-space or a `break_infinity`-style lib (via CDN) before then.
- Consider a tiny test harness for formulas (upgrade cost, salvage value, drop odds).

## Suggested order

1. ~~Phase 1~~ ✅
2. ~~Phase 2: gear-gated progression & pacing~~ ✅ (step 6 — boss traits, set bonuses — open)
3. Phase 3: Early game & onboarding (~~tutorial drops, motion setting, elites, objectives, scrap rollers, story logs~~ ✅)
4. Phase 4: Outpost (Workshop retune/re-forge, Recycler fusing, building upgrades)
5. Phase 5: Hydroponics (greenhouse, grafts, mutations + seed book, Vault G)
6. **Phase 6: balance checks ✅ (6.1–6.3), 6.6 systems as gates, 3–4 h ✅** (open items in 6.6)
7. ~~Random events (EV.1 system + EV.2 Roll Rush)~~ ✅ (more events in EV.3)
8. ~~Achievements (small permanent stat bonuses)~~ ✅
9. **Chapter 2:** Zones 6–10 (C2.0, shipped dark) → expeditions → Firmware → hazards → elite
   modifiers, re-balancing with the sim after each step
10. Post-game: endless zones

## Open questions for us

- Target session pattern: check-in every few hours, or active play sessions? (Affects offline cap,
  active abilities, timer lengths — and the idle/returning pacing targets in Phase 2.)
- Full-run pacing: active is ~2 h; idle and returning targets still to decide.
- Keep emoji icons, or move to custom SVG icons for a more consistent look?
