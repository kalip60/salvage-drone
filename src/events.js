// Minimal event bus. The simulation emits, FX / log / render subscribe.
//
// Events: spawn(e) · hit({ type, dmg, tag }) · hurt(dmg) · kill(e) · escape(e) · death() · revive()
//         levelUp() · loot(item) · newItem(item) · salvage(n) · travel() · loadout(i) · mastery(zone, tier)
//         objective(goal, reward) · equip(item, old) · story(id)
//         feel({ mood, line, voice }) — feelings.js, after Scrappy reacts (audio.js plays the voice)
//         rollerSpawn(golden) · rollerSmash({ el, x, y, scrap, golden, combo }) · rollerHit({ x, y }) · rollerMiss() — rollers.js
//         eventWarn(ev) · eventStart(ev) · eventEnd(ev, { score, text, good }) — happenings.js (random events)
//         achievement(a) — achievements.js (a newly earned ACHIEVEMENTS row)
//         log(html, cls)

const handlers = {};

export function on(name, fn) {
  (handlers[name] ||= []).push(fn);
  return () => { handlers[name] = handlers[name].filter(f => f !== fn); };
}

export function emit(name, ...args) {
  const list = handlers[name];
  if (list) for (const fn of list) fn(...args);
}
