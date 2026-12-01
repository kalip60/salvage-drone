// Motion setting: Full / Reduced / Follow system. Sets `html.reduce-motion`, which style.css uses
// to stop looping and large animations; fx.js and the parallax camera check reducedMotion().

import { state } from './state.js';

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
