// Deux menus : les étapes de la composition, en colonne à gauche et toujours là ; les autres pages, en haut.
import { $, button, h, refill } from './dom.js';
import { load, store } from './state.js';

const TABS = [
  { id: 'bureau', name: 'Mon bureau' }, { id: 'raccourcis', name: 'Raccourcis' },
  // `page` : de la lecture, sans l'aperçu à côté.
  { id: 'nouveautes', name: 'Nouveautés', page: true }, { id: 'apropos', name: 'À propos', page: true },
];
const STEPS = [
  { id: 'ambiance', name: 'Ambiance' }, { id: 'style', name: 'Couleurs' }, { id: 'fond', name: 'Fond' }, { id: 'fenetres', name: 'Fenêtres' },
  { id: 'barre', name: 'Barre' }, { id: 'terminal', name: 'Terminal' }, { id: 'moniteur', name: 'Moniteur' }, { id: 'fichiers', name: 'Fichiers' }, { id: 'installer', name: 'Installer' },
];
/** Remplis par app.js : le contenu de chaque onglet et de chaque étape, et ce qui peut retenir ou accompagner un déplacement. */
export const panels = {};
export const hooks = { busy: () => false, leave: () => {}, enter: () => {} };

let tab = null; // null : on compose
let step = 0;
let seen = Math.max(0, load('seen') || 0);
const here = () => (tab ?? STEPS[step].id);
export const at = (id) => here() === id;

/** Va à un onglet ou à une étape, par son nom. */
export function jump(id) {
  const i = STEPS.findIndex((s) => s.id === id);
  if (hooks.busy() || (i < 0 && !TABS.some((t) => t.id === id))) return;
  const from = here();
  if (i >= 0) { tab = null; step = i; seen = Math.max(seen, i); store('seen', seen); } else tab = id;
  hooks.leave(from !== here());
  hooks.enter(here());
  renderAll();
  $('#body').scrollTop = 0;
}
/** La n-ième étape de la composition. */
export const go = (i) => STEPS[i] && jump(STEPS[i].id);

function renderTop() {
  const busy = hooks.busy();
  document.body.classList.toggle('reading', !!TABS.find((t) => t.id === tab)?.page);
  refill($('#tabs'), ...TABS.map((t) => h('button', { ariaCurrent: t.id === tab ? 'page' : null, disabled: busy, onclick: () => jump(t.id) }, t.name)));
  refill($('#steps'), h('b', {}, 'Composer'), ...STEPS.map((s, i) => h('button', { ariaCurrent: !tab && i === step ? 'step' : null, disabled: busy, class: i <= seen ? 'seen' : '', ariaLabel: `${i + 1}. ${s.name}`, onclick: () => go(i) }, h('i', {}, String(i + 1)), h('span', {}, s.name))));
}

export function renderPanel() {
  const body = $('#body');
  const y = body.scrollTop;
  // Garde le focus clavier au même endroit quand le panneau se redessine.
  const list = () => [...body.querySelectorAll('button, input, select, summary')];
  const focused = body.contains(document.activeElement) ? list().indexOf(document.activeElement) : -1;
  body.replaceChildren(...[panels[here()]()].flat(4).filter(Boolean));
  if (y) body.scrollTop = y;
  if (focused >= 0) list()[focused]?.focus({ preventScroll: true });
}

function renderFoot() {
  const foot = $('#foot');
  const focused = foot.contains(document.activeElement);
  foot.hidden = !!tab;
  refill(foot, h('button', { class: 'btn flat', disabled: step === 0 || hooks.busy(), onclick: () => go(step - 1) }, 'Retour'),
    ...(step < STEPS.length - 1 ? [button(`Suivant : ${STEPS[step + 1].name.toLowerCase()}`, () => go(step + 1), 'main')] : []));
  // Au bout du parcours, le bouton utilisé n'existe plus ou ne sert plus : le focus passe à l'étape ouverte, et la colonne défile jusqu'à elle.
  if (focused && !foot.contains(document.activeElement)) $('#steps [aria-current]')?.focus();
}

export function renderAll() { renderTop(); renderPanel(); renderFoot(); }
