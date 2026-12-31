// Le côté droit : l'aperçu, ses boutons, et les couleurs du rice portées par toute l'interface.
import { randomize } from '../shared/ambiances.js';
import { inkOn, readable } from '../shared/color.js';
import { FONTS } from '../shared/model.js';
import { $, button, h, stale } from './dom.js';
import { renderPanel } from './nav.js';
import { dressPointer } from './pointers.js';
import { Preview } from './preview.js';
import { back, canUndo, config, dress, imageOf, info, palette, set } from './state.js';

export const preview = new Preview($('#desk'), $('#screen'), $('#screenbox'));

let queued = false;
export function refresh() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; preview.render(config, palette, imageOf); });
}

const worn = {};
export function skin() {
  const p = palette;
  dressPointer($('#screen'), config.system.cursor ? p : null);
  const r = { square: 0, small_rounded: 8, rounded: 14 }[config.windows.corners];
  const vars = {
    bg: p.bg, surface: p.surface, raised: p.raised, fg: p.fg, dim: readable(p.dim, p.surface, 4.5), main: p.main, second: p.second, ink: inkOn(p.main, p), red: p.red, green: p.green,
    edge: config.windows.border ? p.main : p.raised, r: `${r}px`, rs: `${Math.round(r * 0.6)}px`, gap: `${Math.min(22, Math.max(6, config.windows.gap))}px`,
    mono: `'${FONTS[config.font].mono}'`, propo: `'${FONTS[config.font].propo}'`,
  };
  // Toucher une variable fait recalculer toute la page : seulement celles qui changent.
  for (const [k, v] of Object.entries(vars)) if (worn[k] !== v) document.documentElement.style.setProperty(`--${k}`, worn[k] = v);
  if (stale(document.body, p.bg + p.fg)) riz.chrome({ bg: p.bg, fg: p.fg });
}

/** À l'étape Fichiers, l'explorateur choisi est ouvert dans l'aperçu. */
export function showFiles(on) {
  if (preview.filesFirst === on) return;
  preview.filesFirst = on;
  preview.reset();
  refresh();
}

export const isWide = () => document.body.classList.contains('wide');
export function wide(on) { document.body.classList.toggle('wide', on); renderUnder(); }

/** Montre l'écran principal, ou le premier des autres. */
export function lookAt(primary) {
  const d = info.displays.find((x) => x.primary === primary);
  if (d && d !== preview.display) { preview.setDisplay(d); refresh(); renderUnder(); }
}

export function renderUnder() {
  const el = $('#under');
  if (!stale(el, [isWide(), canUndo(), preview.zoom, info.displays.length, info.displays.indexOf(preview.display)].join())) return;
  const many = info.displays.length > 1;
  el.replaceChildren(...[
    button('Surprends-moi', () => set(dress(randomize()), { replace: true })),
    h('button', { class: 'btn', disabled: !canUndo(), title: 'Ctrl + Z', onclick: back }, 'Annuler le dernier choix'),
    many && h('div', { class: 'seg push', role: 'group', ariaLabel: 'Écran affiché' }, info.displays.map((d, i) => h('button', { ariaPressed: String(preview.display === d), onclick: () => { preview.setDisplay(d); refresh(); renderUnder(); renderPanel(); } }, d.primary ? 'Écran principal' : `Écran ${i + 1}`))),
    h('button', { class: `btn${many ? '' : ' push'}`, title: 'Montre l’aperçu plus gros que nature', ariaPressed: String(preview.zoom), onclick: () => { preview.zoom = !preview.zoom; refresh(); renderUnder(); } }, preview.zoom ? 'Voir en taille réelle' : 'Voir en plus gros'),
    button(isWide() ? 'Réduire l’aperçu' : 'Agrandir l’aperçu', () => wide(!isWide())),
  ].filter(Boolean));
}
