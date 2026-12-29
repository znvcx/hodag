// L'onglet Nouveautés : version par version, tirées de changelog.json.
import { h } from './dom.js';
import { at, jump, renderPanel } from './nav.js';
import { info, load, store } from './state.js';

const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
let releases = null;
let fresh = false; // l'utilisateur vient de changer de version : on le lui dit

export function newsPanel() {
  if (!releases) riz.changelog().then((list) => { releases = list; if (at('nouveautes')) renderPanel(); }, () => {});
  return h('article', { class: 'read' },
    h('h1', {}, fresh ? `Hodag est à jour : version ${info.version}` : 'Nouveautés'),
    h('p', { class: 'dim' }, `Ce qui a changé, version par version. Tu utilises la ${info.version}.`),
    (releases || []).map((r) => h('section', {},
      h('h2', {}, r.version ? `Version ${r.version}` : 'En préparation', h('time', { dateTime: r.date }, day(r.date))),
      h('ul', { class: 'plain' }, r.changes.map((c) => h('li', {}, c))))));
}

/** Après un changement de version, l'application s'ouvre une fois sur les nouveautés. */
export function announce() {
  const last = load('version');
  store('version', info.version);
  // Une toute première ouverture n'a pas de « avant » : rien à annoncer.
  if (last ? last === info.version : !info.state.applied) return;
  fresh = true;
  jump('nouveautes');
}
