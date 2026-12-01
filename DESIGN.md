# Salvage Drone — Design Doc (v0.1)

> A lone salvage drone wakes up in a dead city. Fight the feral machines, strip them for parts,
> keep the last plants on Earth alive, and when this body hits its limits — upload into a new one.

Inspiration: Super Turtle Idle (single hero, auto-combat, loot rarities, garden, garrison, prestige).

## MVP scope

Only the core loop: **auto-fight → loot parts → equip or salvage → spend scrap upgrading parts → push deeper stages.**
No garden, outpost or prestige in the MVP — those live under "Later ideas".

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

### Rarity

Junk → Common → Refurbished → Military → Prototype → Precursor (stat multiplier ×1 … ×4.5).
Higher tiers drop more often in later zones and from bosses.

## World

Five zones × 10 stages. Stages 1–9: kill 8 enemies to clear. Stage 10: boss.
Dying = reboot (3 s) and retreat one stage.

**Bosses** must be killed within **30 s** or they escape and the drone retreats one stage (no reboot).
After 3 failures in a row at the frontier boss, auto-advance stops retrying it and a *Retry boss*
button appears; the scene shows a 🧱 wall hint with the boss's weakness.

## Loadouts

Three named sets of equipped parts (stored as item ids). Click to equip a set; each set can
auto-switch on *normal* or *boss* stages, so a "Boss" set with the right arm swaps in by itself.
Parts used by a set are protected from bulk salvage.

## Offline & saves

Offline time (8 h cap) farms the current stage — or the one before a boss — at 50% efficiency:
scrap, XP and parts (best ones kept, the rest salvaged). No stage progress offline.
Saves are versioned (`v`) with migrations, and can be exported/imported as an `SD1:…` string.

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
- **Upload (prestige):** after Zone 2, reset for Memory Chips (+10% ATK/HP/Scrap each).
- **Chip tree:** spend chips on perks (start with a Military arm, auto-equip upgrades, extra slot).
- **Expeditions:** send scavenger sub-drones on timed runs for crafting materials (the "jobs" system).
- **Crafting:** combine 3 parts of a rarity into 1 of the next, or reroll a part's damage type.
- **Mutations:** cross-plant adjacent plots for hybrid seeds.
- **Story logs:** short terminal entries found in each zone about what happened to the city.
- **Endless zones** after the Reactor, scaling forever, for long-term prestige pushing.
