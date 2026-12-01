# Salvage Drone — Design Doc (v0.1)

> A lone salvage drone wakes up in a dead city. Fight the feral machines, strip them for parts,
> keep the last plants on Earth alive, and rebuild yourself stronger every time the city pushes back.

Inspiration: Super Turtle Idle (single hero, auto-combat, loot rarities, garden, garrison).

## MVP scope

Only the core loop: **auto-fight → find named parts → equip, collect stars → spend scrap upgrading parts → push deeper stages.**
No garden or outpost in the MVP — those live under "Later ideas". No prestige/reset at all for now
(see *Progression*).

```
fight (auto) ──► scrap + XP + rare named parts ──► equip / copies add stars
     ▲                                                  │
     └──── stronger drone pushes deeper ◄──── upgrade equipped parts with scrap
```

## Resources

| Resource | Icon | Source | Spent on |
|---|---|---|---|
| Scrap | 🔩 | kills, copies of ★5 parts | upgrading equipped parts (+10% stats per level) |
| XP | — | kills | drone level (base stat growth, +10% HP/ATK per level) |
| Parts | — | rare drops (one every few minutes) | equipment; copies add stars |

## Drone

Five equipment slots — a modular body is the heart of the theme:

| Slot | Main stats |
|---|---|
| 🛡️ Chassis | HP, DEF |
| 🦾 Arm (weapon) | ATK + **damage type** |
| 🔋 Core | Attack speed, HP regen |
| 👁️ Sensor | Crit chance, Loot find |
| 🧰 Utility | Scrap gain, XP gain |

### Damage types

Every arm has a type, and every enemy has one **weakness (×1.5)** and maybe one **resistance (×0.6)**.
Swapping arms for a tough stage or boss is the main tactical decision.

⚙️ Kinetic · 🔥 Thermal · ⚡ Electric · 🧪 Corrosive · 📡 Signal

### Named parts (`src/parts.js`)

45 hand-made parts plus the starter arm. Each is the same item every time it drops: fixed name,
flavor line, slot, tier, item level (its source's stage 8, or boss stage + 6) and **effect** (see
`EFFECTS` in data.js — statuses, procs, pulses, blocks, rule-breakers). Each enemy drops 2 parts, each
boss 3 (one Precursor).

**Tiers** (fixed per part, no rarity roll): Salvaged ×1.2 · Mil-Spec ×1.8 · Prototype ×2.5 ·
Precursor ×3.4 stats. Prototype and Precursor parts only come from bosses.

**Drops:** 1.5% per normal kill (× Loot Find), guaranteed after 120 dry kills; bosses 12% (× Loot
Find) for a Mil-Spec/Prototype part plus a separate Precursor roll (1% → 3% with mastery, guaranteed
by the 40th kill since the last one). The first drop of a part shows a **reveal card**.

**Stars:** a copy adds toward the next star — ★2/★3/★4/★5 take 1/2/3/4 copies (Precursor: half).
Each star past ★1 adds +15% to the part's effect. Copies past ★5 become scrap. No cargo hold, no
salvage: you own one of each part. Affixes, crates and re-forge are Phase 3 build steps 4–6.

## World

Five zones × 10 stages. Stages 1–9: one enemy each — destroy it to clear. Stage 10: boss (drops a part every kill, plus maybe a signature part).
Dying = reboot (3 s) and retreat one stage.

**Bosses** must be killed within **30 s** or they escape and the drone retreats one stage (no reboot).
After 3 failures in a row at the frontier boss, auto-advance stops retrying it and a *Retry boss*
button appears; the scene shows a 🧱 wall hint with the boss's weakness.

## Progression

- **Gear-gated, no resets.** Some stages — every zone boss, at minimum — can't be passed by drone
  levels alone. Getting past them means better parts: farm older stages and bosses, equip the right
  damage type, upgrade. There is no prestige/reset loop for now.
- **Full run = all current content.** The goal is clearing every zone that exists; that run gets
  longer as zones and systems are added.
- **Boss parts** are +6 item levels above the boss stage. Every boss's weakness is on an earlier,
  non-Precursor arm, so there is always a way through a gate.
- **Mastery:** kills per boss; tiers at 1/5/10/25 kills raise that boss's Precursor chance.
- **Levels carry steady progress** (+10% HP/ATK per level, XP curve ×1.12); parts come rarely and
  make the big jumps.
- **🔁 Farm mode:** repeat any cleared stage or beaten boss (3 s boss respawn, no retreat on escape).
  At a boss wall without an arm of its weakness, the hint names where to farm one.
- Pacing: a full run of today's content is **~2–2½ h of active play** (sim, seeds 1–3), ~10 h for a
  tab-open idle player and ~12 h for a 15-min-every-4-h player.

## Loadouts

Three named sets of equipped parts (stored as item ids). Click to equip a set; each set can
auto-switch on *normal* or *boss* stages, so a "Boss" set with the right arm swaps in by itself.
Sets store part ids.

## Offline & saves

Offline time (8 h cap) farms at 50% efficiency: a beaten boss in farm mode (if the drone beats it
inside the timer — incl. Precursor rolls and mastery), otherwise the current stage or the one before a boss:
scrap, XP and parts (every kill rolls drops; new parts, stars and copies are listed on return). No
stage progress offline. Saves are versioned (`v`) and can be exported/imported as an `SD1:…` string.
Saves from before named parts (v < 4) are not migrated: the game starts fresh.

| # | Zone | Enemies | Boss |
|---|---|---|---|
| 1 | Suburb Ruins | Rust Rat, Feral Roomba, Lawn Drone | Lawnmower Warlord |
| 2 | Flooded Metro | Sewer Eel, Barnacle Bot, Turnstile Mimic | Tunnel Leviathan |
| 3 | Dead Mall | Mannequin, Escalator Wurm, Mall-Cop Bot | Santa-Tron 9000 |
| 4 | Server Farm | Daemon, Cable Spider, Fan Swarm | Root Process |
| 5 | Reactor Zone | Glow Slime, Hazmat Husk, Geiger Hound | The Meltdown |

## Later ideas (post-MVP)

- **Outpost:** buildings bought with scrap (Weapon Bench +ATK%, Armor Bay +HP%, Generator +speed, Scrap Magnet).
- **Hydroponics:** grow the last plants on Earth for slow, permanent % bonuses; mutations.
- **Set bonuses, boss traits, mid-zone elites** (Phase 2 step 6).
- **Expeditions:** send scavenger sub-drones on timed runs for crafting materials (the "jobs" system).
- **Mutations:** cross-plant adjacent plots for hybrid seeds.
- **Story logs:** short terminal entries found in each zone about what happened to the city.
- **Endless zones** after the Reactor, scaling forever.
- *Parked:* **Upload (prestige)** — reset for Memory Chips and a perk tree. Not planned for now.
