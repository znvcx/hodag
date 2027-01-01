// L'étape Raccourcis : s'entraîner sur le faux bureau, et choisir ses propres touches.
import { normalize } from '../shared/model.js';
import { KEYS, MODS, combo, comboLabel, gestures, refusal, shortcuts } from '../shared/shortcuts.js';
import { merge } from '../shared/util.js';
import { keysEl, segment } from './controls.js';
import { $, button, h, link, row, toast } from './dom.js';
import { at, go, renderPanel } from './nav.js';
import { isWide, preview, refresh, wide } from './stage.js';
import { back, config, set } from './state.js';

let mission = 0; // l'exercice en cours

export function shortcutsPanel() {
  const list = shortcuts(config);
  const groups = [...new Set(list.map((s) => s.group))];
  return [
    h('h1', {}, 'Apprends les gestes'),
    !config.windows.tiling
      ? h('p', {}, 'Le rangement automatique est désactivé, il n’y a donc presque rien à retenir. Réactive-le dans « Composer », à l’étape Fenêtres pour profiter des raccourcis.')
      : [h('p', {}, 'Entraîne-toi sur le faux bureau, il réagit comme le vrai. Deux minutes suffisent.'), trainer()],
    list.length > 0 && [
      segment('mod', 'Touche principale', Object.entries(MODS), { hint: { alt: 'La plus rapide. Mais si un autre outil utilise déjà Alt, prends-en une autre : tous les raccourcis suivent.', 'ctrl+alt': 'Les touches de gauche. AltGr continue d’écrire @, # et €.', 'lwin+alt': 'Deux doigts côte à côte, et presque aucun conflit avec tes logiciels.' }[config.mod] }),
      h('p', { class: 'small dim' }, 'Clique sur un raccourci pour lui donner tes propres touches. Rien ne change sur ton PC avant « Appliquer à mon PC », à la dernière étape de « Composer ».'),
      Object.keys(config.keys).length > 0 && button('Remettre toutes les touches d’origine', () => set({ keys: Object.fromEntries(Object.keys(config.keys).map((k) => [k, null])) })),
    ],
    groups.map((g) => [h('h2', {}, g), list.filter((s) => s.group === g).map(shortcutRow), gestures(config).filter((s) => s.group === g).map((s) => h('div', { class: 'short' }, h('div', {}, s.label), keysEl(s.keys)))]),
  ];
}

// ---------------------------------------------------------- entraînement

const MISSIONS = [
  { id: 'terminal', act: 'open', title: 'Ouvre un terminal', text: 'Il se range tout seul à côté des autres.', key: 'terminal' },
  { id: 'focus', act: 'focus', title: 'Change de fenêtre', text: 'Le liseré suit la fenêtre active. Essaie les quatre flèches.', key: 'focus' },
  { id: 'move', act: 'move', title: 'Déplace la fenêtre', text: 'Même geste, avec Maj en plus.', key: 'move' },
  { id: 'fullscreen', act: 'full', title: 'Passe en plein écran', text: 'Refais le même raccourci pour en sortir.', key: 'fullscreen' },
  { id: 'send', act: 'send', title: 'Envoie-la sur un autre bureau', text: 'Prends un chiffre, le 2 par exemple. Un bureau, c’est un écran de rechange.', key: 'send' },
  { id: 'workspace', act: 'goto', title: 'Reviens au premier bureau', text: 'Tes fenêtres t’y attendent, exactement où tu les avais laissées.', key: 'workspace', keys: ['1'] },
  { id: 'close', act: 'close', title: 'Ferme une fenêtre', text: 'Les autres reprennent la place libérée.', key: 'close' },
];

function trainer() {
  if (mission === MISSIONS.length) return h('div', { class: 'mission' }, h('h3', {}, 'Tu sais tout faire'), h('p', {}, 'Ces sept gestes couvrent presque tout. Continue à jouer, ou passe à la suite.'), button('Recommencer', () => { mission = 0; preview.reset(); refresh(); renderPanel(); }));
  const m = MISSIONS[mission];
  const keys = comboLabel(shortcuts(config).find((s) => s.id === m.key));
  if (m.keys && keys.length) keys.splice(-1, 1, ...m.keys);
  return h('div', {}, h('div', { class: 'mission' }, h('h3', {}, m.title), h('div', {}, m.text), keys.length ? keysEl(keys) : link('Tu as retiré ce raccourci : passer', () => { mission++; renderPanel(); })),
    h('div', { class: 'bar', role: 'img', ariaLabel: `Exercice ${mission + 1} sur ${MISSIONS.length}` }, MISSIONS.map((_, i) => h('i', { class: i < mission ? 'ok' : '' }))));
}

function did(act) {
  if (!at('raccourcis') || MISSIONS[mission]?.act !== act) return;
  if (act === 'goto' && preview.wm.current !== 0) return;
  mission++;
  // Laisse voir l'effet et les touches allumées avant de passer à la suite.
  setTimeout(() => at('raccourcis') && renderPanel(), 260);
}

const held = new Set();
function light() {
  document.querySelectorAll('#panel kbd').forEach((k) => {
    const label = k.dataset.k;
    k.classList.toggle('down', held.has(label) || (label === 'Flèches' && held.has('arrow')) || (label === '1–9' && held.has('digit')));
  });
}
const keyOf = (e) => Object.keys(KEYS).find((k) => KEYS[k].vk === e.keyCode);
const isMod = (e) => ['Alt', 'Shift', 'Meta', 'Control', 'AltGraph'].includes(e.key);
const modsOf = (e) => [e.metaKey && 'lwin', e.ctrlKey && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift'].filter(Boolean);
const labelOf = (e) => {
  if (isMod(e)) return [{ Alt: 'Alt', Shift: 'Maj', Meta: 'Win', Control: 'Ctrl' }[e.key]];
  const k = keyOf(e);
  return [KEYS[k]?.label, /^(left|right|up|down)$/.test(k) && 'arrow', /^[1-9]$/.test(k) && 'digit'].filter(Boolean);
};

// Choisir ses touches : un clic sur un raccourci, puis la nouvelle combinaison.
let recording = null;
function record(id) {
  recording = id;
  riz.hush(!!id).catch(() => {}); // GlazeWM se tait pendant la saisie, sinon il prendrait la touche avant nous
}
/** Abandonne la saisie en cours, s'il y en a une. */
export const stopRecording = () => { if (recording) record(null); };
const edit = (id) => { record(id); renderPanel(); };
const assign = (id, value) => { record(null); set({ keys: { [id]: value } }); renderPanel(); };

function capture(e) {
  e.preventDefault();
  if (e.key === 'Escape') return edit(null);
  if (isMod(e) || e.repeat) return undefined;
  if (e.getModifierState('AltGraph')) return toast('AltGr sert à écrire @, # ou €. Prends Ctrl et Alt de gauche.');
  const s = shortcuts(config).find((x) => x.id === recording);
  let key = keyOf(e) || '?';
  if (s.family === 'arrows' && /^(left|right|up|down)$/.test(key)) key = 'arrows';
  if (s.family === 'digits' && /^[1-9]$/.test(key)) key = 'digits';
  const value = combo(modsOf(e), key);
  const no = refusal(value, s.family);
  if (no) return toast(no);
  // Essai à blanc : les touches demandées ne doivent en priver aucun autre raccourci.
  const lost = (c) => shortcuts(c).filter((x) => x.clash);
  const before = new Set(lost(config).map((x) => x.id));
  const after = lost(normalize(merge(config, { keys: { [s.id]: value } }))).find((x) => x.id === s.id || !before.has(x.id));
  if (after) return toast(`Déjà pris par « ${after.id === s.id ? after.clash : after.label} ». Essaie d’autres touches, ou change d’abord celui-là.`);
  return assign(s.id, value);
}

function shortcutRow(s) {
  if (recording === s.id) {
    return h('div', { class: 'short rec' }, h('div', {}, h('b', {}, s.label), h('small', {}, s.family ? `Appuie sur tes touches avec ${s.family === 'arrows' ? 'une flèche' : 'un chiffre'}. Échap pour annuler.` : 'Appuie sur les nouvelles touches. Échap pour annuler.'), h('small', {}, 'Rien ne se passe ? Un autre logiciel utilise déjà ces touches.')),
      row(s.custom && button('D’origine', () => assign(s.id, null)), !s.vital && s.combo && button('Retirer', () => assign(s.id, '')), button('Annuler', () => edit(null))));
  }
  return h('div', { class: 'short' }, h('div', {}, s.label, s.clash && h('small', { class: 'bad' }, `Touches déjà prises par « ${s.clash} ». Choisis-en d’autres.`)),
    h('button', { class: `edit${s.custom ? ' own' : ''}`, title: 'Changer les touches', ariaLabel: `${s.label} : ${comboLabel(s).join(' + ') || 'aucune touche'}. Changer les touches`, onclick: () => edit(s.id) }, s.combo ? keysEl(comboLabel(s)) : h('span', { class: 'dim small' }, 'Aucune touche')));
}

window.addEventListener('keydown', (e) => {
  if (recording) return capture(e);
  labelOf(e).forEach((l) => held.add(l));
  light();
  if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'z' && !/^(text)$/.test(e.target.type || '')) { e.preventDefault(); return back(); }
  if (e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && /^Digit[1-9]$/.test(e.code) && !$('#ask').open) { e.preventDefault(); return go(+e.code.at(-1) - 1); }
  if (e.key === 'Escape' && !$('#ask').open) { if (isWide()) wide(false); return undefined; }
  if (!config.windows.tiling || $('#ask').open || e.getModifierState('AltGraph')) return undefined;
  if (e.key === 'Alt') { e.preventDefault(); return undefined; }
  const key = keyOf(e);
  if (isMod(e) || !key) return undefined;
  const pressed = combo(modsOf(e), key);
  let arg = null;
  const s = shortcuts(config).find((x) => x.binds.some((b) => b.combos.includes(pressed) && ((arg = b.arg), true)));
  if (!s) return undefined;
  const { wm } = preview;
  const openApp = (app) => { if (wm.windows().length >= 8) { toast('Huit fenêtres sur un bureau, c’est déjà beaucoup. Fermes-en une.'); return null; } wm.open(app); return 'open'; };
  const act = {
    terminal: () => openApp('terminal'), files: () => openApp('files') && 'files', web: () => openApp('web') && 'web', btop: () => openApp('btop') && 'btop',
    focus: () => wm.focus(arg) && 'focus', move: () => wm.move(arg) && 'move', close: () => wm.close() && 'close', fullscreen: () => wm.toggleFull() && 'full',
    float: () => wm.toggleFloat() && 'float', split: () => wm.toggleSplit() && 'split', workspace: () => wm.goto(arg - 1) && 'goto', send: () => wm.send(arg - 1) && 'send',
  }[s.id]?.();
  e.preventDefault();
  if (act) { refresh(); did(act); }
  return undefined;
});
window.addEventListener('keyup', (e) => { labelOf(e).forEach((l) => held.delete(l)); if (e.key === 'Alt') { e.preventDefault(); held.clear(); } light(); });
window.addEventListener('blur', () => { held.clear(); light(); if (recording) edit(null); });
