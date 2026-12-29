// Les réglages de base : chacun lit et modifie une valeur du rice, désignée par son chemin.
import { h } from './dom.js';
import { config, set } from './state.js';
import { thumbnail } from './thumbnail.js';

const get = (path) => path.split('.').reduce((o, k) => o[k], config);
const patchOf = (path, v) => path.split('.').reverse().reduce((acc, k) => ({ [k]: acc }), v);

export function slider(path, label, min, max, unit = '', { hint, step: st = 1, scale = 1 } = {}) {
  const v = Math.round(get(path) * scale);
  const out = h('output', {}, `${v}${unit}`);
  const input = h('input', { type: 'range', min, max, step: st, value: v, ariaLabel: label, style: { '--pos': `${((v - min) / (max - min)) * 100}%` }, oninput: () => {
    out.textContent = `${input.value}${unit}`;
    input.style.setProperty('--pos', `${((input.value - min) / (max - min)) * 100}%`);
    set(patchOf(path, input.value / scale), { panel: false });
  } });
  return h('label', { class: 'field', style: { display: 'block' } }, h('span', { class: 'lab' }, label, out), input, hint && h('small', {}, hint));
}

export function toggle(path, label, hint, invert = false) {
  const on = get(path) !== invert;
  return h('button', { class: 'switch', role: 'switch', ariaChecked: String(on), onclick: () => set(patchOf(path, !get(path))) }, h('span', {}, label, hint && h('small', {}, hint)), h('i'));
}

export function segment(path, label, options, { hint, glyph } = {}) {
  return h('div', { class: 'field', role: 'group', ariaLabel: label }, h('div', { class: 'lab' }, label),
    h('div', { class: 'seg' }, options.map(([v, name, title]) => h('button', { class: glyph ? 'glyph' : '', title, ariaLabel: title, ariaPressed: String(get(path) === v), onclick: () => set(patchOf(path, v)) }, name))), hint && h('small', {}, hint));
}

export const choice = (on, onclick, title, note, end, style) => h('button', { class: 'choice', ariaPressed: String(on), onclick }, h('span', {}, h('b', { style: style || {} }, title), note && h('small', {}, note)), end && h('span', { class: 'end' }, end));

let deeper = false; // « Aller plus loin » reste ouvert d'une étape à l'autre
export function further(...kids) {
  return h('details', { open: deeper, ontoggle: (e) => { deeper = e.target.open; } }, h('summary', {}, 'Aller plus loin'), ...kids);
}

const places = new Map();
/** Une longue liste dans son propre cadre. Elle reste où on l'a laissée quand le panneau est refait. */
export function scroller(key, cls, kids) {
  const el = h('div', { class: `scroller ${cls}`, tabIndex: 0, onscroll: () => places.set(key, el.scrollTop) }, kids);
  requestAnimationFrame(() => { el.scrollTop = places.get(key) || 0; });
  return el;
}

export const keysEl = (labels) => h('span', { class: 'keys' }, labels.map((k) => h('kbd', { 'data-k': k }, k)));

/** Vignettes déjà dessinées ; les nouvelles arrivent une par une, sans retenir l'affichage du panneau. */
const thumbs = new Map();
const waiting = [];
export function picture(key, wallpaperOf, p, full = true) {
  if (!thumbs.has(key)) {
    if (thumbs.size > 120) thumbs.clear();
    const c = h('canvas', { width: 384, height: 216, class: 'wait' });
    thumbs.set(key, c);
    if (waiting.push([key, c, wallpaperOf, p, full]) === 1) setTimeout(develop);
  }
  return h('span', { class: 'pic' }, thumbs.get(key));
}
function develop() {
  const [key, c, cfg, p, full] = waiting[0];
  // Le panneau a changé entre-temps : on ne dessine que ce qui se voit.
  if (c.isConnected) { thumbnail(c, cfg, p, full); c.classList.remove('wait'); } else if (thumbs.get(key) === c) thumbs.delete(key);
  waiting.shift();
  if (waiting.length) setTimeout(develop);
}
