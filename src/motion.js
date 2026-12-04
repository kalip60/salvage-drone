// Motion setting: Full / Reduced / Follow system. Sets `html.reduce-motion`, which style.css uses
// to stop looping and large animations; fx.js and the parallax camera check reducedMotion().
// Also the Graphics setting (below), for slow computers.

import { state } from './state.js';
import { emit } from './events.js';

export const MOTION_MODES = [
  { id: 'full', name: 'Full' },
  { id: 'reduced', name: 'Reduced' },
  { id: 'system', name: 'Follow system' },
];

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const systemReducesMotion = () => !!(mq && mq.matches);
export const reducedMotion = () => document.documentElement.classList.contains('reduce-motion');

export function applyMotion() {
  const reduce = state.motion === 'reduced' || (state.motion !== 'full' && systemReducesMotion());
  document.documentElement.classList.toggle('reduce-motion', reduce);
}

if (mq) mq.addEventListener('change', applyMotion);

// Graphics setting: Auto / Full / Light. Light sets `html.lite-fx`, which style.css uses to stop the looping
// animations inside the SVG art: they can't run on the GPU, so on a slow computer they eat most of each frame.
// Auto starts Full and switches to Light for the rest of the session once frames run slow (noteFrame).
export const GFX_MODES = [
  { id: 'auto', name: 'Auto' },
  { id: 'full', name: 'Full' },
  { id: 'light', name: 'Light' },
];
let autoLite = false;
export const liteFx = () => state.gfx === 'light' || (state.gfx === 'auto' && autoLite);
export const autoLiteOn = () => autoLite;
export function applyGfx() {
  document.documentElement.classList.toggle('lite-fx', liteFx());
}

// Auto: judged over 5-second stretches of visible play. If over a third of the frames took longer than
// 25 ms (under ~40 fps), the computer is struggling. A single long pause (a tab switch, a save) is skipped.
let span = 0, frames = 0, slow = 0;
export function noteFrame(ms) {
  if (state.gfx !== 'auto' || autoLite || document.hidden || ms > 250) return;
  span += ms; frames++;
  if (ms > 25) slow++;
  if (span < 5000) return;
  if (slow > frames / 3) {
    autoLite = true;
    applyGfx();
    emit('log', '🎞️ Lighter graphics switched on to keep the game smooth — change it in ⚙️ Settings.');
  }
  span = frames = slow = 0;
}
