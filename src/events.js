// Minimal event bus. The simulation emits, FX / log / render subscribe.
//
// Events: spawn(e) · hit({ type, dmg, tag }) · hurt(dmg) · kill(e) · death() · revive()
//         levelUp() · loot(item) · salvage(n) · travel() · log(html, cls)

const handlers = {};

export function on(name, fn) {
  (handlers[name] ||= []).push(fn);
  return () => { handlers[name] = handlers[name].filter(f => f !== fn); };
}

export function emit(name, ...args) {
  const list = handlers[name];
  if (list) for (const fn of list) fn(...args);
}
