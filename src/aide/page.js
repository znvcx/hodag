import { inkOn, readable } from '../shared/color.js';
import { EXPLORERS } from '../shared/explorers.js';
import { resolvePalette } from '../shared/model.js';
import { comboLabel, gestures, shortcuts } from '../shared/shortcuts.js';

const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const config = await aide.config();
const p = resolvePalette(config);
for (const [k, v] of Object.entries({ bg: p.bg, surface: p.surface, raised: p.raised, fg: p.fg, dim: readable(p.dim, p.bg, 4.5), main: p.main, ink: inkOn(p.main, p), r: config.windows.corners === 'square' ? '0' : '14px' })) document.documentElement.style.setProperty(`--${k}`, v);

// Seulement ce qui marche vraiment : ni les raccourcis retirés, ni ceux dont les touches sont prises.
const list = [...shortcuts(config).filter((s) => s.binds.length).map((s) => ({ ...s, keys: comboLabel(s) })), ...gestures(config),
  ...EXPLORERS[config.explorer].keys.map((k) => ({ ...k, group: `Dans ${EXPLORERS[config.explorer].name}` }))];
const line = (s) => el('div', { className: 'line' }, el('span', {}, s.label), el('span', { className: 'keys' }, ...s.keys.map((k) => el('kbd', {}, k))));
document.querySelector('#sheet').append(
  el('header', {}, el('h1', {}, 'Raccourcis'), el('button', { onclick: () => aide.edit() }, 'Changer les touches')),
  el('div', { id: 'groups' }, ...[...new Set(list.map((s) => s.group))].map((g) => el('section', {}, el('h2', {}, g), ...list.filter((s) => s.group === g).map(line)))),
  el('p', {}, list.length ? 'Échap ou un clic à côté pour fermer.' : 'Aucun raccourci pour l’instant : le rangement automatique est désactivé.'),
);
addEventListener('keydown', (e) => { if (e.key === 'Escape') aide.close(); });
addEventListener('mousedown', (e) => { if (!e.target.closest('#sheet')) aide.close(); });
await document.fonts.ready;
aide.ready();
