# Salvage Drone — Design Doc (v0.1)

> A lone salvage drone wakes up in a dead city. Fight the feral machines, strip them for parts,
> keep the last plants on Earth alive, and rebuild yourself stronger every time the city pushes back.

Inspiration: Super Turtle Idle (single hero, auto-combat, loot rarities, garden, garrison).

## MVP scope

Only the core loop: **auto-fight → loot parts → equip or salvage → spend scrap upgrading parts → push deeper stages.**
No garden or outpost in the MVP — those live under "Later ideas". No prestige/reset at all for now
(see *Progression*).

```
fight (auto) ──► scrap + XP + parts ──► equip best parts / salvage the rest
     ▲                                              │
     └──── stronger drone pushes deeper ◄── upgrade equipped parts with scrap
```

## Resources

| Resource | Icon | Source | Spent on |
|---|---|---|---|
| Scrap | 🔩 | kills, salvaging parts | upgrading equipped parts (+10% stats per level) |
| XP | — | kills | drone level (base stat growth) |
| Parts | — | loot drops | equipment |

## Drone

Five equipment slots — a modular body is the heart of the theme:

| Slot | Main stat (always) |
|---|---|
| 🛡️ Chassis | HP |
| 🦾 Arm (weapon) | ATK + **damage type** |
| 🔋 Core | Attack speed |
| 👁️ Sensor | Crit chance |
| 🧰 Utility | Scrap gain |

Every other line is random (see Rarity): DEF, regen, loot find, XP gain and the other slots' main stats
can turn up on any part.

### Damage types

Every arm has a type, and every enemy has one **weakness (×1.5)** and maybe one **resistance (×0.6)**.
Swapping arms for a tough stage or boss is the main tactical decision.

⚙️ Kinetic · 🔥 Thermal · ⚡ Electric · 🧪 Corrosive · 📡 Signal

### Rarity

Junk → Common → Refurbished → Military → Prototype → Precursor (stat multiplier ×1 … ×4.5).
Higher tiers drop more often in later zones and from bosses.

Rarity also sets how many **stat lines** a part has: the slot's main stat, plus random extra lines (no
repeats, any of the other 8 stats) — Junk / Common **1**, Refurbished **2**, Military **3**, Prototype **4**,
Precursor **5**. Extra lines roll as strong as a main line would (`BAL.line`), so two parts of the same
slot and rarity can play very differently. Tutorial parts have fixed lines.

## World

Five zones × 10 stages. Stages 1–9: one enemy each — destroy it to clear. Every enemy on a normal stage shares
that stage's weakness, the same in every zone: 1 ⚙️ · 2 🔥 · 3 ⚡ · 4 🧪 · 6 📶 · 7 ⚙️ · 8 🔥 · 9 ⚡ (stage 5 is the elite,
weak like the boss). An enemy's own resistance doesn't count on a stage weak to that type. Stage 10: boss (drops a part every kill, plus maybe a signature part).
Dying = reboot (3 s) and retreat one stage.

**Elites (stage 5 of every zone, ★ pip):** a tougher version of a zone enemy (×3 HP, ×1.3 attack,
×3 scrap and XP) that shares the zone boss's weakness, so beating it hints at the arm the boss needs.
The first defeat of each elite drops a guaranteed part (Refurbished or better, +2 item levels); later
kills use the normal table.

| Zone | Elite | Weak to |
|---|---|---|
| Suburb Ruins | Rat King | ⚡ Electric |
| Flooded Metro | Barnacle Tank | ⚡ Electric |
| Dead Mall | Mall-Cop Sergeant | 🔥 Thermal |
| Server Farm | Fork Bomb | 📶 Signal |
| Reactor Zone | Geiger Alpha | 📶 Signal |

**Bosses** must be killed within **30 s** or they escape and the drone retreats one stage (no reboot).
After 3 failures in a row at the frontier boss, auto-advance stops retrying it and a *Retry boss*
button appears; the scene shows a 🧱 wall hint with the boss's weakness.

## Progression

- **Gear-gated, no resets.** Some stages — every zone boss, at minimum — can't be passed by drone
  levels alone. Getting past them means better parts: farm older stages and bosses, equip the right
  damage type, upgrade. There is no prestige/reset loop for now.
- **Full run = all current content.** The goal is clearing every zone that exists; that run gets
  longer as zones and systems are added.
- **Boss signature parts:** each boss can drop two named parts with a perk (e.g. *Warlord's Blade* —
  ⚡ arm, +25% damage vs bosses). They're an extra drop (10–33% per kill), at least Military.
- **Mastery:** kills per boss; tiers at 1/5/10/25 kills raise boss rarity odds and signature chance.
- **Boss drops are +5 item levels** above the boss stage, so the previous boss is the place to gear
  up for the next gate. Drone levels add little (+5% HP/ATK per level); parts carry the power.
- **🔁 Farm mode:** repeat any cleared stage or beaten boss (3 s boss respawn, no retreat on escape).
  The wall hint names a farm target (the latest boss of the chapter that drops the arm type the wall is
  weak to, else the latest boss beaten).
- Pacing: a full run of today's content is **~2 h of active play** (idle targets still to be set).

## Tutorial

New games get two fixed drops instead of random rolls: a Refurbished chassis on the first clear of
stage 1-2 and a Military ⚡ Electric arm as the Rat King's (1-5 elite) first-defeat drop (the Lawnmower
Warlord resists the Kinetic starter arm). A guided tour of eight steps spotlights what to look at, with
a bubble pointing at it: the enemy, its weakness, equipping the chassis, upgrading, the elite, the boss
and its weakness, equipping the Electric arm, and the boss timer. Explanation steps pause the game until "Got it"; action steps
follow you into the item menu. The tour can be skipped; the drops still happen. Saves from before the
tutorial skip it.

## Story logs

Six short terminal entries (📼 Logs in the sidebar): a boot log shown at the very first start, and
one recovered on the first kill of each zone boss. Unread entries get a badge; locked ones show as
encrypted with the boss that unlocks them. They tell what happened to the city and end on the seed
vault under the reactor.

## Wiki

📖 Wiki in the sidebar opens its own page in the centre column (like Achievements; the drone keeps
fighting), in tabs: Basics, Parts, Matchups, Bosses, Outpost, Greenhouse, Expeditions, Firmware, Extras.
Each tab has a screenshot of the real screen (`img/wiki/*.webp`, made by `npm run wiki:shots` from
`tools/wiki/`; Chapter 1 screens are shot with Chapter 2 off) and short sections whose numbers come from
data.js. Tabs for systems not open yet show only what unlocks them; Expeditions and Firmware hide while
Chapter 2 ships dark. Matchups is the damage table: every enemy, elite and boss of each zone you've
reached, one column per damage type, ×1.5 on its weakness and ×0.6 on its resistance, the equipped arm's
column highlighted, zones not reached shown as unscanned. Bosses lists reached bosses with their gates
and signature parts. Content lives in `src/wiki.js`.

## Loadouts

Three named sets of equipped parts (stored as item ids). Click to equip a set; each set can
auto-switch on *normal* or *boss* stages, so a "Boss" set with the right arm swaps in by itself.
Parts used by a set are protected from bulk salvage.

## Scrap rollers (active bonus)

After the tutorial, every 60–120 s of play (first one 35–50 s in) a piece of the zone's junk rolls in
from the right toward the drone over 7 s: Runaway Tire (Suburb), Loose Manhole Cover (Metro), Runaway
Cart (Mall), Data Tape Reel (Server Farm), Waste Drum (Reactor). Tap it to smash it for 5 kills' worth
of scrap at the current stage (Scrap Gain applies). 8% are **golden**: 25 kills' worth plus a part
(Refurbished or better). A missed roller bounces off the drone, no loss. Online only — offline progress
and the balance simulator ignore them. With reduced motion it still slides in from the right, without
spinning or hopping. The first roller a player meets stops once it's fully on screen while a coach tip
("rollers" in TIPS) explains it, then rolls on after "Got it".
Art is hand-drawn SVG (`rollerSVG` in art.js); `src/rollers.js` runs them; Statistics counts them.

## Scrappy's feelings

In the fight scene, Scrappy reacts with an emote (CSS classes on its eyelid, eye, alarm light, antenna
and sparks) and a short speech bubble beside its head, plus a few robot beeps (rising = happy, falling
= sad). Equipping a part: a nod for a small upgrade, a hop and spin for +50%, a bigger hop and a glow for
a new rarity, a proud gold pose and its own line for each signature part, a droopy lid for a downgrade,
a dizzy eye for swapping the same parts back and forth. Also: boss incoming ("Uh oh."), boss beaten,
boss escaped, reboot, golden roller ("Jackpot!"), dozing after 2.5 min idle (tap Scrappy to wake), and a
puzzled "…huh." at story logs about SD-7. One bubble per 8 s (big moments may interrupt), a loadout
swap reacts once to its best part, lines don't repeat within 3. ⚙️ Settings: Off / Emotes only /
Emotes + chat. Moods and lines live in `FEELINGS` (data.js); `src/feelings.js` runs them.

## Outpost: Workshop & Recycler

Opens after the first boss (🏚️ in the sidebar, or 🛠️ Workshop… in a part's menu). Scrap buys choices
about parts, never raw stats.

- **City view:** the Outpost replaces the scene and cargo in the centre column with a top-down map of
  the compound (the drone keeps fighting; a chip shows where, and 🧭 goes back). Fixed plots inside a
  scrap wall: Workshop, Recycler, the Drone Dock with Scrappy in its current parts (tap = back to
  Explore), the Cargo Depot, Hydroponics (locked until the Tunnel Leviathan falls) and a locked Expedition Bay for a later phase. Level badges:
  green ring = can upgrade now (upgrades are instant; the old construction look, amber dashes plus
  scaffolding and a crane, only shows for a moment on a save that had one under way); an
  alert shows a waiting retune offer, full fusion sets, or a full cargo hold. Tapping a building opens its screen (picture,
  building card, tools); Esc or the ribbon goes back to the map. Art: `src/outpost.js`, in the Suburb
  dusk palette with the drone's shading.

- **Retune** (arms only): pay, then pick one of 2 random damage types (never the current one) or keep
  the current type. Each retune of the same part costs ×1.5 more. Offers show matchups in the
  frontier zone. A paid offer waits (and survives reloads) until picked.
- **Re-forge:** raise a part's item level to the best one already reachable (furthest stage, or a
  beaten boss's drop level). Rarity, upgrades and perks stay.

- **Recycler:** fuse 3 cargo parts of one slot and rarity into 1 of the next rarity, at the best item level
  of the three (arms take one of the inputs' damage types). Not signature or Precursor parts. Auto-fuse
  per rarity fuses the 3 weakest of a full set as parts land, offline too, never loadout parts.
  "Fuse all" (shown with 2+ sets) fuses every full set once, highest rarity first so results don't
  chain; it skips loadout parts and asks first.

- **Hydroponics** (plan 5): keep the last plants alive. Opens with the Tunnel Leviathan's first kill,
  which always drops a 🪷 Sewer Lotus seed. Its screen is a side-on greenhouse (`src/greenhouse.js`):
  four salvaged troughs (2×2) under grow-lights, a drip line, a shelf of sap jars, Scrappy misting the
  tapped trough. Plant a seed; it grows in real time (Lotus 40 min), offline too and uncapped. Plates
  show a bar and READY; the countdown is in the tray. Harvest: 3–5 sap, the seed back, 25% a spare.
  A ripe plant left for 2× its grow time goes to seed: +1 seed and it starts again — nothing dies.
  Dig up returns the seed. Each zone's foes drop that zone's seed once the greenhouse is open (rarely;
  more from the elite and the boss, and offline too): Rust Moss, Sewer Lotus, Mall Fern, Server Ivy,
  Glow Bloom.
- **Graft** (Workshop, plan 5.2): 5 sap puts a plant's perk into a part's one socket — rust (+% damage
  per hit, stacking), heal on kill, Loot Find, attack speed after a crit, or crit damage. Strength runs
  from half at item level 1 to full at your best item level (re-forging restores it); the same plant on
  two parts counts once. A new graft replaces the old; signature parts have no socket; grafted parts
  can't be fused or bulk-salvaged. The plant grows on the drone where that part sits. The same perk
  from two grafts counts once (the strongest).
- **Mutations + seed book** (plan 5.3): harvesting a plant rolls 12% per planted neighbour of another
  species (pollen arcs show the pairs) for one hybrid seed. Ten hybrids, one per pair; they grow 2.5×
  both parents' time, can't cross again, and graft both parents' perks at 60%. The 📗 seed book lists
  every plant and hybrid (silhouettes with hints until found) and gives +0.3% Scrap Gain per entry.

- **Cargo Depot:** the one building that buys raw room, not choices: cargo holds 30 parts, +34 per Depot
  level, 200 at level 5 (`cargoMax` in data.js). Crates pile up beside the shed as it levels.

- **Buildings:** the Workshop, Recycler and Cargo Depot level up (1–5) for scrap, instantly, up to
  the number of bosses beaten. Workshop: −10% tool costs per level, 3 retune offers from level 4.
  Recycler: fused parts +1 item level per level (never past your best), 4% per level to keep an input.

## Offline & saves

Offline time (8 h cap) farms at 50% efficiency: a beaten boss in farm mode (if the drone beats it
inside the timer — incl. signature parts and mastery), otherwise the current stage or the one before a boss:
scrap, XP and parts (best ones kept, the rest salvaged). No stage progress offline.
Saves are versioned (`v`) with migrations, and can be exported/imported as an `SD1:…` string.

Every save also carries balance tracking (`track`, src/track.js): first-clear time, drone level and
failures per stage, the kit at each first boss kill, scrap earned by source and spent by sink, play
sessions with offline time, and a progression curve. A player's exported string is a play report:
`npm run track -- save.txt` (a file holding the string, or pipe it in) prints it in the shape of `npm run sim` (add `--stages`, `--csv curve.csv`).
Saves from before tracking start it at load, flagged as started mid-run.

| # | Zone | Enemies | Boss |
|---|---|---|---|
| 1 | Suburb Ruins | Rust Rat, Feral Roomba, Lawn Drone | Lawnmower Warlord |
| 2 | Flooded Metro | Sewer Eel, Barnacle Bot, Turnstile Mimic | Tunnel Leviathan |
| 3 | Dead Mall | Mannequin, Escalator Wurm, Mall-Cop Bot | Santa-Tron 9000 |
| 4 | Server Farm | Daemon, Cable Spider, Fan Swarm | Root Process |
| 5 | Reactor Zone | Glow Slime, Hazmat Husk, Geiger Hound | The Meltdown |

## Later ideas (post-MVP)

- **Hydroponics:** greenhouse (5.1), grafting (5.2), mutations and the seed book (5.3) shipped; next: building levels, nutrients, Vault G (plan Phase 5).
- **Set bonuses, boss traits** (Phase 2 step 6); **elite modifiers** (Shielded, Regenerating…).
- **Expeditions:** send scavenger sub-drones on timed runs for crafting materials (the "jobs" system).
- **Crafting:** combine 3 parts of a rarity into 1 of the next, or reroll a part's damage type.
- **Mutations:** cross-plant adjacent plots for hybrid seeds.
- **Story logs:** short terminal entries found in each zone about what happened to the city (plan Phase 3).
- **Endless zones** after the Reactor, scaling forever.
- *Parked:* **Upload (prestige)** — reset for Memory Chips and a perk tree. Not planned for now.
