# Salvage Drone — Plan & Ideas

> Living doc for what comes after the MVP. `DESIGN.md` describes what exists; this file is where we
> ideate, prioritise and track what's next. Mark items `[x]` when shipped, strike ideas we drop.

## Where we are (MVP, Dec 2026)

Shipped: auto-combat, 5 slots, 5 damage types with weakness/resistance, 6 rarities, scrap upgrades,
drone level/XP, 5 zones × 10 stages with bosses, death → retreat, auto-advance, auto-salvage threshold,
offline progress (8 h cap), procedural zone art, combat FX, localStorage save.
Phase 1 (Dec 2026) added: versioned saves + export/import, offline loot, a headless balance simulator,
a 30 s boss timer, 3 loadouts with auto-switch, wall hints, and a phone layout.

**The gap:** a full run takes about the right time (~2¾ h active vs. a ~2 h target), but it's spent
walking forward: walls break by themselves after a few level-ups, and cleared stages and bosses are
never worth revisiting. Next step: make walls real **gates** that you break by farming the right
older content for parts (Phase 2). After that, every phase adds content or systems, and the full run
grows with them.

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

## Phase 2 — Gear-gated progression & pacing (next)

**Decided (2026-12-01):** no reset/prestige yet. Progress should stop at certain stages until the drone
is genuinely stronger, and the way to get stronger is to **go back and farm older stages and bosses for
better parts**. A full run = clearing all 5 zones.

### Why the current game doesn't do this

The simulator shows an active player clearing everything in ~2¾ h. Drone levels and cheap upgrades
carry you through; a wall only lasts until the next few level-ups. Old bosses drop parts at their own
(low) item level, so there's no reason to ever go back.

### Design

**1. Gates** — a few stages per zone where levels alone stop working.
- Every **zone boss** is a hard gate; optionally a **mid-zone elite** at stage 5 as a soft one.
- Make the drone's own level growth (`1.08`/level for HP and ATK) clearly weaker than enemy growth
  (`1.19`/stage), so most power has to come from parts. XP keeps flowing, but a level-up alone shouldn't
  break a gate.
- Gate bosses get a **stat check** that rewards the right build, not just bigger numbers:
  - weakness/resistance (already there) — the right arm is close to required;
  - optionally a boss trait (armored: needs DEF-piercing / high single hits; regenerating: needs DPS
    burst; hits hard: needs Chassis HP/DEF).

**2. Reasons to farm older bosses**
- **Boss signature parts:** each boss has 1–2 named parts it can drop (e.g. *Warlord's Blade* — arm,
  +25% damage vs bosses; *Leviathan Coil* — core, chain lightning). Percent-based perks stay useful
  later even if the base stats fall behind.
- **Set bonuses** (moved up from Phase 6): 2/3-piece bonuses for parts from the same zone's boss.
- **Better boss drops on repeat kills:** boss drops are already Refurbished+; add a "mastery" counter
  per boss (kills 1/5/10/25) that raises rarity odds and signature drop chance.
- **Item level:** loot level = stage level, so new zones still matter for raw stats. To keep signature
  parts relevant, either let **upgrades** push them further, or add a later **Re-forge** (Outpost
  Workshop) that raises a part's item level for scrap.

**3. Farming UX**
- **🔁 Farm mode** on any cleared stage or boss: repeat it instead of auto-advancing (boss gets a short
  respawn delay). Visible kill count and drop odds for that boss.
- Wall hint (1.7) points to *where* to farm: "Tunnel Leviathan drops Thermal arms — farm it for
  Santa-Tron 9000".
- Loadouts (1.6) already let a "Farm" set and a "Boss" set coexist.

**4. Offline farming** (needed by principle 4, *respect the idle player*)
- Today offline time on a boss stage farms the stage before it. With boss farming as the core loop,
  that blocks idle players. New rule: offline can farm a **cleared** boss in farm mode, but only if
  the drone would beat it inside `BOSS_TIME`; kills use the boss's time-to-kill, rewards and drops
  (incl. signature parts) at the 50% offline rate.
- The **uncleared frontier boss** still never counts offline — you beat a gate while watching.

**5. Simulator**
- New bot behaviour: when it hits a wall, pick the best farm target (previous boss with useful drops),
  farm until a gear score goal is met, then retry.
- Report per gate: how long it held the player, and what broke it (levels, upgrades, or new parts).
  **Success = gates are broken by parts, not by levels.**
- The idle and returning bots use farm mode too, so offline boss farming is measured.

### Pacing targets

| Full run (all 5 zones) | Target | Measured today |
|---|---|---|
| Active player (checks every ~30 s while playing) | **~2 h** *(decided 2026-12-01)* | 2¾ h |
| Checks in every ~4 h, tab open | to decide | 36 h+ |
| Plays 15 min every ~4 h, tab closed | to decide | 12–20 h |
| Longest single gate | ≤ ~25% of total run time | 4 h (idle) |

So the **length** of an active run is about right already — Phase 2 changes *how* that time is spent:
less "level up and walk through", more "hit a gate → farm the right boss → come back stronger".
Farming loops add time, so the retune has to keep the active total near 2 h. These targets grow as
new zones and systems are added.

### Steps

1. Boss signature parts + mastery counter (data + drop logic + tooltip). Save migration v2 → v3.
2. Farm mode (repeat stage/boss) + wall hint that names a farm target.
3. Offline farming of cleared bosses.
4. Sim: farming bot (all policies), gate report.
5. Retune growth curves so levels can't break gates while keeping the active run near 2 h; tune
   `BOSS_TIME`. Iterate with the sim until the targets above are met.
6. Optional: boss traits, mid-zone elites, set bonuses.

### Open questions

- Targets for idle and returning players (active is ~2 h).
- Signature parts: fixed named items per boss, or random parts with a boss "affix"?
- Keep signature parts relevant via upgrades only, or add Re-forge with the Outpost?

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

- **Workshop → Re-forge:** raise an older part's item level for scrap (keeps boss signature parts useful).

## Phase 4 — Hydroponics (the heart of the theme)

"Keep the last plants on Earth alive." Slow, permanent progress — the long-term emotional anchor.

- A small grid of plots (start 2×2, expand with scrap or rare drops). Plant seeds, they grow in real time (minutes →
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

- **Zones 6+:** Orbital Elevator, Frozen Data Vault, Overgrown Citadel, … — each new zone extends the
  full run and needs its own gates and boss signature parts.
- **Endless zones** (optional, after the last real zone): procedurally mixed enemy pools and scaling.
  Not part of the "full run" — it's a post-game mode for pushing records.
- **Elite enemies** with modifiers (Shielded, Regenerating, Splitting, Reflects Thermal) — extends the
  Phase 2 boss traits / mid-zone elites to normal stages.
- **Story logs:** terminal entries per zone telling what happened to the city — drop on first
  boss kill. Cheap, adds a lot of atmosphere.
- **Achievements** with tiny permanent bonuses.

---

## Parked: Upload (prestige) — not now *(decided 2026-12-01)*

Kept for reference; revisit only if gear-gated pacing runs out of steam or a post-game mode needs it.
Idea was: after Zone 2, reset stage/level/scrap/parts for **Memory Chips** (passive % bonuses) and a
chip tree (starter arm, auto-equip, auto-swap arm, keep one part, extra slot), with a new drone body
per upload. Some chip-tree ideas (extra loadout slots, 6th equipment slot, longer offline cap) can
become normal unlocks instead.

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
- Consider a tiny test harness for formulas (upgrade cost, salvage value, drop odds).

## Suggested order

1. ~~Phase 1~~ ✅
2. Phase 2: gear-gated progression & pacing (boss signature parts, farm mode, retune with the sim)
3. Phase 3: Outpost (3–4 buildings, incl. Workshop re-forge)
4. Phase 4: Hydroponics
5. Re-balance with the sim after each phase, then Phase 5/6 content

## Open questions for us

- Target session pattern: check-in every few hours, or active play sessions? (Affects offline cap,
  active abilities, timer lengths — and the idle/returning pacing targets in Phase 2.)
- Full-run pacing: active is ~2 h; idle and returning targets still to decide.
- Keep emoji icons, or move to custom SVG icons for a more consistent look?
