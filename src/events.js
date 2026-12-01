// Minimal event bus. The simulation emits, FX / log / render subscribe.
//
// Events: spawn(e) · hit({ type, dmg, tag }) · hurt(dmg) · kill(e) · escape(e) · death() · revive()
//         levelUp() · loot(item, kind) · newPart(id, quiet) · salvage(n: coins for recycled copies) · travel() · loadout(i) · mastery(zone, tier)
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
