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
by better parts, not levels. Next: named parts (Phase 3), then the Outpost (Phase 4).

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
- **Boss drops are +6 item levels** above the boss stage (`BOSS_ILVL`). Without this, parts from the
  previous boss were 10 levels behind the next gate (1.19¹⁰ ≈ 5.7× HP) and gates held for hours.
- Signature parts never get auto-salvaged: with full cargo they replace the weakest ordinary part
  (online and offline).
- Save v2 → v3: adds `farm` and `mastery`; bosses the save has already beaten start at 1 kill.

### 2.2 Farm mode + farm hints ✅

- **🔁 Farm** button on any cleared stage or beaten boss: the drone repeats it instead of
  advancing. A farmed boss respawns after 3 s (`BOSS_RESPAWN`); if it escapes there's no retreat.
  Dying stops farming. Travelling elsewhere stops farming.
- `farmTarget(wall)` picks the most recent beaten boss whose drops are ≥ 10% arms of the type the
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
- `BOSS_ILVL = 6` (swept 5/6/7; 6 centres the active run on ~2 h).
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

- Boss traits (armored / regenerating / hits hard), mid-zone elites at stage 5, set bonuses.
- Re-forge to raise an old part's item level — now part of Phase 3 (named parts).

### Decisions

- ✔️ Signature parts are **fixed named items** with fixed perks (not random affixes). *(2026-12-01)*
- ✔️ Signature parts stay relevant via upgrades for now; Re-forge comes with the Outpost. *(2026-12-01)*

## Phase 3 — Named parts: fewer drops, each one memorable

**Decided (2026-12-01).** Gear should be memorable: getting a part should feel like an event. To
balance far fewer drops, drone levels come faster and matter more. Inspired by Super Turtle Idle, where
gear pieces are fixed named items that you level up and register in an Armory for permanent bonuses.

### Why

Measured with `tools/sim.mjs` (active, seed 1): a full ~2h10m run **keeps 515 parts, 144 of them
Precursor** (the top tier) plus 103 boss signature parts, and equips only ~20. Rarity, item level and
stats are all rolled, and better rarities get likelier every zone, so a Precursor is just the baseline
and almost every drop is scrap waiting to happen.

### The part

About **40 hand-made parts**: 1–2 per normal enemy, 2–3 per boss. A part is the same item every time
it drops, except for its affix rolls.

| Layer | Fixed or rolled | Job |
|---|---|---|
| Name + flavor line | Fixed | Makes it memorable |
| Tier | Fixed | How special it is (replaces the rarity roll) |
| Base stats (by slot) | Fixed, scale with item level | The slot's role (arm = ATK, chassis = HP/DEF…) |
| Signature effect | Fixed, grows with stars | The reason you want *this* part |
| Affixes | Rolled per copy, 1–3, **all different on one part** | Your copy vs. another copy |

Power split: base stats ~60%, affixes ~40%. A great roll is noticeable but never beats the right part.

Example:

> **Leviathan Coil** · 🔋 Core · Precursor — *"Static builds in the deep."*
> Effect: every 5 s, discharge for 150% ATK as ⚡ Electric (every 3.5 s at ★5)
> +12% Atk Speed · +3 Regen *(fixed)*
> ▸ +18% damage vs bosses · ▸ Crits deal +40% damage *(rolled)*

More example parts (one per kind of effect):
- **Gnawed Wire** (Rust Rat, Salvaged sensor). *"Still sparks. Sometimes."* 5% on hit: stun 0.5 s.
- **Rotary Deck** (Lawnmower Warlord, chassis). *"It never stopped mowing."* Each hit you take adds a
  Shred stack to the attacker (+3% damage taken, max 10).
- **Clearance Tag** (Mall-Cop Bot, utility). *"Everything must go."* +25% scrap; first kill each stage pays double.
- **Naughty List** (Santa-Tron, utility). *"He checked it twice."* A boss that escaped you takes +20% next time.
- **sudo Shell** (Root Process, chassis). *"Permission denied."* Blocks the first hit of every fight.
- **Half-Life Lens** (The Meltdown, sensor). *"It decays. So do they."* Crits apply Decay: 2% of max HP/s for 3 s.

### Tiers (fixed per part)

| Tier | Color | Count | Source | Affix cap | Effect style |
|---|---|---|---|---|---|
| Salvaged | Gray | ~16 | Normal enemies, often | 1 | Simple proc ("5% stun") |
| Mil-Spec | Blue | ~12 | Normal enemies (rarely), bosses | 2 | Stacks and statuses |
| Prototype | Purple | ~8 | Bosses | 3 | Combos ("Shocked enemies take…") |
| Precursor | Gold | ~5, one per boss | Its boss only, 1–3% | 3 + one from a Precursor-only pool | Breaks a rule |

Tier also sets the power budget and how many copies stars need (Precursor needs half as many).

**Showing the tier**
- Drop: a light beam in the tier's color rises from the wreck, plus a sound sting per tier. Precursor
  adds a short fanfare, a moment of slow motion and a screen flash.
- First-ever drop of any part: a **reveal card** (art, flavor line, effect) before you equip it.
- Card frames by tier; Precursor gets an animated gold border. Equipped slots show a tier gem.
- Prototype and Precursor parts change the drone's art (glowing core, arm particle trail).
- Precursor parts get a longer lore entry (a terminal log about what the part was before the fall).

### Stars (copies)

- The first drop of a part is always a reveal, never a copy. Later drops are copies.
- Copies per star: ★2/★3/★4/★5 take **1/2/3/4** (10 for ★5); Precursor needs half.
- Stars raise the effect's strength (not just stats) and unlock affix slots: a fresh drop has **1 affix**,
  ★3 unlocks the 2nd, ★5 the 3rd (up to the tier's cap). A new slot rolls immediately and the result
  arrives as a crate, so you can keep the part as it was.
- Copies after ★5 become scrap, with a small chance of a reroll token.

### Crates (undecided copies)

A copy is a decision: keep your current affixes or take the new ones. Either way the other copy adds a star.
- **Watching:** a swap card shows the two side by side.
- **Idle or offline:** the copy goes to the **Unopened crates shelf (5 slots)**. Crates wait forever.
- A copy whose rolls are all worse than yours skips the shelf and just adds a star.
- Shelf full: keep whichever copy has the higher average roll quality, star the other, log it.
- Offline progress fills the shelf, then applies the full-shelf rule. Welcome-back shows "3 crates waiting".

### Affixes

- Every affix shows a **roll-quality bar** (where it landed in its range); top-range rolls get a gold sparkle.
- Common affixes are flat (+ATK, +HP…). Rarer ones change fights: +30% vs enemies above 80% HP,
  +2% ATK per second in a fight, on crit gain a 1 s shield, first hit on a boss stuns 1 s,
  +X% per damage type across your loadouts.
- **Zone-themed affix pools:** Metro rolls ⚡/water affixes, Mall rolls "sale" ones (+scrap, +loot),
  Server Farm rolls proc/glitch ones.
- **Lock and reroll:** scrap + one copy rerolls one affix, keeping the rest.

### Item level and re-forge

- Item level is fixed by the part's source: its stage, or boss stage +6 (`BOSS_ILVL`).
- **Re-forge** raises a part's item level for scrap. Caps: never above your highest cleared boss
  level, and raising a part past its own zone needs ★3. (Moves Re-forge here from the Outpost.)

### Collection

- A parts collection with one entry per part; it replaces the cargo hold.
- Parts you don't own show as silhouettes in their tier frame with a hint:
  *"??? · Precursor · something deep in the Flooded Metro."*
- Completion per zone and per tier ("Precursor 1/5").
- Small permanent bonus for owning each part and for taking it to ★5; a bigger one for a full zone set.

### Drops, scrap and levels

- Target: **one part drop every 3–5 min of active play** (~30–40 part moments in a full run instead of 515),
  with bad-luck protection. Precursor: 1–3% per kill of its boss, guaranteed by 40 kills.
- Mastery tiers raise the Precursor chance (replaces raising boss rarity odds).
- No more salvaging most drops, so kills give **×2–3 scrap**. The sim checks this against upgrade + re-forge costs.
- **Faster, stronger levels:** starting points to tune with the sim are drone growth `1.05` → ~`1.10`
  per level and `xpNeeded` ×1.2 → ~×1.12 per level, so a level-up arrives every minute or two.
- Gates stay gear-gated by **what parts do**, not stat totals: a boss resists everything but one damage
  type, or needs a chain or boss-timer effect. Levels get you to the gate; the right part gets you through.

### Effects in combat

Today's perks are passive percentages. Signature effects and conditional affixes need a small effect
system in `sim.js`: hooks for on-hit, on-crit, on-hurt, fight-start and a timed pulse, plus stacks and
statuses. First statuses: **Shock, Burn, Corrode, Stun** (Jam and Decay later). Enemies don't get
effects yet (that's step 6's boss traits). After this, a new part is just data in `data.js`.

### Removed

Random rarity rolls, the 6-rarity table (→ 4 fixed tiers), the 30-slot cargo hold, auto-salvage,
"Salvage below", the cargo-full alert, `itemScore`'s ▲ hint (replaced by the swap card). Loadouts stay.

### Migration

Hard reset (save v4) — the game isn't public yet. Boss signature parts become each boss's Prototype and
Precursor parts.

### Build order

1. ✅ Effect system in `sim.js` (hooks, statuses) with the existing signature perks moved onto it.
   - `EFFECTS` (data.js) replaces `PERKS`. Hooks: `stats`, `dealMult`, `takenMult`, `onHit`, `onCrit`,
     `onHurt`, `fightStart`, `pulse`, plus `est` so `fightEstimate` (offline, farm checks, sim bot)
     counts them. Same-effect values from several parts add up, then the hooks run once.
   - `STATUSES`: Shock (+20% damage taken, 3s), Burn (DoT, 3s, strongest wins), Corrode (−6% enemy
     attack per stack, max 5, 6s), Stun (no enemy attacks; half as long on bosses).
   - Status effects ready for parts: `shockOnHit`, `burnOnHit`, `stunOnCrit`, `corrodeOnHurt`, `discharge` (pulse).
   - Parts can carry `fx: [{ id, v }]`; signature parts keep their effect via `SIGNATURES[key].effect`.
   - Enemy plate shows status chips with a timer underline; Burn ticks and discharges float numbers.
   - `npm test` (tools/test-effects.mjs): 20 checks on statuses, hooks, stacking and estimates.
   - Simulator results for all three policies are identical to before (no balance change).
2. ✅ *(draft, for editing)* Part catalog in `src/parts.js`: tiers, parts, affixes and affix pools.
   - **45 parts**, by tier 17 Salvaged / 17 Mil-Spec / 6 Prototype / 5 Precursor. Each enemy drops 2;
     each boss 3 (one Precursor). Prototype and Precursor only drop from bosses.
   - The 10 old signature parts are kept as boss parts (Mower Deck → Rotary Deck, Root Shell → sudo Shell);
     Abyssal Lens, Naughty List, Kernel Spike and Meltdown Core keep their effects.
   - Every boss's weakness is on an earlier non-Precursor arm (checked by `npm test`).
   - Item level by source: enemy parts = the zone's stage 8, boss parts = boss stage + 6.
   - Tier stat multipliers 1.2 / 1.8 / 2.5 / 3.4 (vs. 1.0–4.5 for the old rarities) — tune in step 7.
   - 24 affixes + 4 elite (Precursor-only) affixes; per-zone theme weights on top of a shared pool.
   - New effects: `critAdd spdAdd scrapAdd findAdd xpAdd regenPct freshDmg executeDmg rampAtk stunOnHit
     corrodeOnHit burnOnCrit statusDur shockPulse thorns repairPulse firstBlock lastStand allWeak thirdCrit`.
     New hooks: `incoming` (block) and `lethal` (last stand); fight state on the enemy (`age`, `fight`).
   - Not used by the game yet — step 3 swaps drops over.
3. ✅ Drops: one table per enemy/boss, first-drop reveal, stars, bad-luck protection; remove cargo and salvage.
   - Save **v4**, hard reset: older saves are backed up and ignored (no migration). `state.parts`
     (id → stars, copies, up), `state.equipped` / loadouts hold part ids, `state.dry`, `state.pity`.
   - Drops (parts.js): normal 1.5% × Loot Find, guaranteed after 120 dry kills (Salvaged 3 : Mil-Spec 1);
     bosses 12% × Loot Find (Mil-Spec 2 : Prototype 1) + Precursor 1–3% by mastery, guaranteed by kill 40.
   - Stars: +15% effect per star; copies past ★5 → 3× kill scrap.
   - **Level curve moved up from step 7** — with rare drops the run took 5½ h+ or didn't finish:
     drone HP/ATK growth `1.05` → `1.10`, `xpNeeded` ×1.2 → ×1.12.
   - Measured (seed 1, 48 h cap): active **2h31m** (seeds 2–3: 2h05m, 1h52m), one drop per 2½–4 min,
     31–43 drops, 14–20 of 45 parts found; idle **9h51m** (was: not in 48 h); returning **12h08m**
     (was 16–20 h). 1–3 gates per run are now broken by levels alone — revisit in step 7.
   - UI: Parts panel (owned parts, ✔ equipped, ★), reveal card for first drops (queued; offline finds
     go to the welcome-back list), loot table per enemy with ??? for unfound parts and both
     bad-luck counters, farm hint names the arm to hunt. `npm test`: 45 checks.
4. Affixes with roll quality, crates shelf and swap card, offline crate handling.
5. Collection screen with silhouettes and bonuses; tier presentation (beams, stings, frames, drone art).
6. Re-forge and lock/reroll.
7. Retune with the sim: drop pacing, scrap income, level curve, gates still broken by parts.

### Later

- **Overclocked copies** (~2%): one extra strong affix plus a drawback, name turns red.
- Jam and Decay statuses; enemy statuses with boss traits.

### Decisions

- ✔️ Parts are **fixed named items** with a fixed tier, base stats and effect, plus **rolled affixes**
  (unique per part). Replaces Phase 2's "fixed perks, no random affixes". *(2026-12-01)*
- ✔️ Tiers are fixed per part; no rarity roll. 4 tiers. *(2026-12-01)*
- ✔️ Option B: fixed item level by source + capped re-forge (not stats scaling with drone level). *(2026-12-01)*
- ✔️ Idle copies go to a 5-slot Unopened crates shelf. *(2026-12-01)*
- ✔️ The open-question defaults above are accepted as listed. *(2026-12-01)*

## Phase 4 — Outpost (scrap sink)

Late-game scrap piles up with nothing to buy. Buildings fix that.

| Building | Effect | Notes |
|---|---|---|
| Weapon Bench | +ATK% | |
| Armor Bay | +HP% / +DEF% | |
| Generator | +Atk speed | |
| Scrap Magnet | +Scrap% & passive scrap/sec | makes offline feel better |
| Recycler | ~~salvage gives more; crafting 3 → 1 of next rarity~~ — superseded by Phase 3 (no salvage, fixed tiers); rethink | |
| Workshop | home for Phase 3's re-forge and lock/reroll | |
| Comms Tower | unlocks Expeditions (Phase 6) | |

- Re-forge moved to Phase 3 (named parts); the Workshop can house it later.

## Phase 5 — Hydroponics (the heart of the theme)

"Keep the last plants on Earth alive." Slow, permanent progress — the long-term emotional anchor.

- A small grid of plots (start 2×2, expand with scrap or rare drops). Plant seeds, they grow in real time (minutes →
  hours), harvest for permanent % bonuses.
- Seeds drop rarely from enemies; each zone drops its own species (Rust Moss, Sewer Lotus, Mall Fern,
  Server Ivy, Glow Bloom…).
- **Mutations:** adjacent plots of different species have a chance to cross into a hybrid seed.
  Collectible "seed book" with silhouettes for undiscovered ones — great completionist hook.
- Plants need **water/power** produced by the outpost → ties Phase 4 and 5 together.

## Phase 6 — Expeditions & crafting materials

- Send sub-drones (built from spare parts! — another use for junk) on timed runs to cleared zones.
- Return with materials: Copper, Coolant, Rare Earth, Data Shards, Seeds.
- Materials feed crafting at the Recycler/Workshop and outpost upgrades.
- Good "check back in 2 hours" loop for idle players.

## Phase 7 — Content & endgame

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
- ~~**Part affixes:** "of the Leviathan" (+% vs bosses), "Leaky" (corrosive DoT) — Diablo-lite.~~ → Phase 3.
- **Sound:** subtle synth bleeps for hits/crits/loot, off by default.

## Tech notes

- Keep the sim deterministic-ish and decoupled from rendering so the balance simulator and offline
  progress can reuse the same `tick()`.
- Big numbers: if endless zones arrive, `Math.pow(1.19, lvl)` overflows around lvl ~4000 —
  plan for log-space or a `break_infinity`-style lib (via CDN) before then.
- Consider a tiny test harness for formulas (upgrade cost, salvage value, drop odds).

## Suggested order

1. ~~Phase 1~~ ✅
2. ~~Phase 2: gear-gated progression & pacing~~ ✅ (step 6 — boss traits, elites, set bonuses — open)
3. Phase 3: Named parts (fewer, memorable drops; faster levels)
4. Phase 4: Outpost (3–4 buildings)
5. Phase 5: Hydroponics
6. Re-balance with the sim after each phase, then Phase 6/7 content

## Open questions for us

- Target session pattern: check-in every few hours, or active play sessions? (Affects offline cap,
  active abilities, timer lengths — and the idle/returning pacing targets in Phase 2.)
- Full-run pacing: active is ~2 h; idle and returning targets still to decide.
- Keep emoji icons, or move to custom SVG icons for a more consistent look?
