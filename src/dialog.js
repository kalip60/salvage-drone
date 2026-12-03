// In-game replacements for the browser's confirm() and prompt().
// Both return a Promise and sit above every other layer (including the modal),
// so they can be opened from Settings or any menu. Text is set with textContent,
// so part and loadout names never need escaping.

import { $ } from './util.js';

let current = null;   // { resolve, value(), cancelValue, lastFocus }

function close(result) {
  if (!current) return;
  const { resolve, lastFocus } = current;
  current = null;
  $('dialog').hidden = true;
  if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  resolve(result);
}

function open({ title, text, ok = 'OK', cancel = 'Cancel', danger = false, input = null }) {
  if (current) close(current.cancelValue);   // never stack two dialogs
  const box = $('dialog');
  $('dialogTitle').textContent = title || '';
  $('dialogTitle').hidden = !title;
  $('dialogText').textContent = text || '';
  $('dialogText').hidden = !text;
  // Long text (e.g. a list of 200 part names) gets a wider box so it stays short enough to reach the buttons.
  box.querySelector('.dialog-box').classList.toggle('wide', (text || '').length > 240);
  const field = $('dialogInput');
  field.hidden = !input;
  if (input) {
    field.value = input.value ?? '';
    field.maxLength = input.maxLength ?? 64;
    field.placeholder = input.placeholder ?? '';
  }
  const okBtn = $('dialogOk'), cancelBtn = $('dialogCancel');
  okBtn.textContent = ok;
  okBtn.className = danger ? 'danger' : 'primary';
  cancelBtn.textContent = cancel || '';
  cancelBtn.hidden = !cancel;   // cancel: null → a notice with just the one button
  box.setAttribute('role', input ? 'dialog' : 'alertdialog');
  box.hidden = false;

  return new Promise(resolve => {
    current = {
      resolve,
      value: () => (input ? field.value : true),
      cancelValue: input ? null : false,
      lastFocus: document.activeElement,
    };
    // Destructive asks start on Cancel, so a stray Enter doesn't wipe anything.
    if (input) { field.focus(); field.select(); }
    else (danger ? cancelBtn : okBtn).focus();
  });
}

/** Yes/no question. Resolves true when confirmed. */
export const askConfirm = opts => open(opts);

/** A message with a single button. Resolves when dismissed. */
export const showNotice = opts => open({ ok: 'OK', ...opts, cancel: null });

/** Single-line text question. Resolves the typed text, or null when cancelled. */
export const askText = opts => open({ ...opts, input: opts.input || {} });

export const dialogOpen = () => !!current;

// ---- Wiring (runs once; the markup lives in index.html) ----
$('dialogOk').addEventListener('click', () => close(current?.value()));
$('dialogCancel').addEventListener('click', () => close(current?.cancelValue));
// Backdrop click cancels; press and release must both be on the backdrop (not a drag out of the box).
let backdropPress = false;
$('dialog').addEventListener('pointerdown', ev => { backdropPress = ev.target === $('dialog'); });
$('dialog').addEventListener('click', ev => {
  if (backdropPress && ev.target === $('dialog')) close(current?.cancelValue);
  backdropPress = false;
});

// Capture phase on window, so the game's own Escape / Enter / M shortcuts never see these keys.
addEventListener('keydown', ev => {
  if (!current) return;
  ev.stopPropagation();
  if (ev.key === 'Escape') { ev.preventDefault(); close(current.cancelValue); return; }
  if (ev.key === 'Enter' && ev.target === $('dialogInput')) { ev.preventDefault(); close(current.value()); return; }
  if (ev.key === 'Tab') {
    // Keep focus inside the dialog.
    const items = [...$('dialog').querySelectorAll('input:not([hidden]), button')];
    const i = items.indexOf(document.activeElement);
    const next = ev.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
    ev.preventDefault();
    items[next].focus();
  }
}, true);
