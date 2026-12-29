// Composer une barre : glisser, déplacer, ajouter et retirer ses éléments.
import { WIDGETS } from '../shared/model.js';
import { button, h } from './dom.js';
import { renderPanel } from './nav.js';
import { config, set } from './state.js';

const ZONES = { left: 'Gauche', center: 'Centre', right: 'Droite' };
const ORDER = Object.keys(ZONES);

/** `read` rend la barre, `save` y change des zones. Chaque éditeur garde sa propre sélection. */
function editor(read, save) {
  let chosen = null;
  const zoneOf = (id) => ORDER.find((z) => read()[z].includes(id));

  function place(id, zone, before = null) {
    const zones = Object.fromEntries(ORDER.map((z) => [z, read()[z].filter((x) => x !== id)]));
    if (zone) zones[zone].splice(before && zones[zone].includes(before) ? zones[zone].indexOf(before) : zones[zone].length, 0, id);
    save(zones);
  }

  function shift(id, by) {
    const z = zoneOf(id);
    const list = [...read()[z]];
    const from = list.indexOf(id);
    const next = from + by;
    if (next >= 0 && next < list.length) {
      [list[from], list[next]] = [list[next], list[from]];
      return save({ [z]: list });
    }
    const to = ORDER[ORDER.indexOf(z) + by];
    return to && place(id, to, by > 0 ? read()[to][0] : null);
  }

  const dropped = (e) => { const id = e.dataTransfer.getData('text/plain'); return Object.hasOwn(WIDGETS, id) ? id : null; };
  const chip = (id, on) => h('button', {
    class: `chip${on ? '' : ' off'}`, draggable: true, title: WIDGETS[id].note, ariaPressed: String(chosen === id),
    ondragstart: (e) => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; },
    ondragover: (e) => on && e.preventDefault(),
    ondrop: (e) => { if (!on) return; e.preventDefault(); e.stopPropagation(); const d = dropped(e); if (d && d !== id) place(d, zoneOf(id), id); },
    onclick: () => { if (on) { chosen = chosen === id ? null : id; renderPanel(); } else { chosen = id; place(id, 'right'); } },
  }, h('i', { ariaHidden: 'true' }, WIDGETS[id].icon), WIDGETS[id].name);
  const zone = (z) => {
    const el = h('div', {
      class: 'zone', ondragover: (e) => { e.preventDefault(); el.classList.add('over'); }, ondragleave: () => el.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); const d = dropped(e); if (d) place(d, z); },
    }, h('span', {}, ZONES[z]), h('div', { class: 'chips' }, read()[z].map((id) => chip(id, true))));
    return el;
  };

  return () => {
    const free = Object.keys(WIDGETS).filter((id) => !zoneOf(id));
    const sel = chosen && zoneOf(chosen) ? chosen : null;
    return h('div', { class: 'field' }, h('div', { class: 'zones' }, ORDER.map(zone)),
      h('div', { class: 'tools' }, sel
        ? [button('Vers la gauche', () => shift(sel, -1)), button('Vers la droite', () => shift(sel, 1)), button('Retirer', () => { chosen = null; place(sel, null); })]
        : h('span', { class: 'dim small' }, 'Clique sur un élément pour le déplacer ou le retirer.')),
      sel && h('p', { class: 'dim small' }, `${WIDGETS[sel].name} : ${WIDGETS[sel].note.toLowerCase()}.`),
      free.length > 0 && [h('div', { class: 'lab', style: { margin: '14px 0 8px' } }, 'À ajouter'), h('div', { class: 'chips' }, free.map((id) => chip(id, false)))]);
  };
}

export const mainBarEditor = editor(() => config.bar, (patch) => set({ bar: patch }));
export const sideBarEditor = editor(() => config.bar.side, (patch) => set({ bar: { side: patch } }));
