// Les raccourcis clavier : ce qu'ils font, leurs touches, et ce qui se passe quand deux d'entre eux se disputent les mêmes.
import { barItems, isObj } from './util.js';

/** Touches utilisables. Le nom est celui de GlazeWM ; `vk` est le code Windows, le même que `keyCode` dans une page : il suit la disposition du clavier. */
export const KEYS = {
  ...Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((k) => [k, { vk: k.toUpperCase().charCodeAt(0), label: k.toUpperCase() }])),
  ...Object.fromEntries([...'0123456789'].map((k) => [k, { vk: k.charCodeAt(0), label: k }])),
  ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`f${i + 1}`, { vk: 112 + i, label: `F${i + 1}` }])),
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`numpad${i}`, { vk: 96 + i, label: `Pavé ${i}` }])),
  space: { vk: 32, label: 'Espace' }, enter: { vk: 13, label: 'Entrée' }, tab: { vk: 9, label: 'Tab' }, backspace: { vk: 8, label: 'Retour' },
  delete: { vk: 46, label: 'Suppr' }, insert: { vk: 45, label: 'Inser' }, home: { vk: 36, label: 'Début' }, end: { vk: 35, label: 'Fin' },
  page_up: { vk: 33, label: 'Page haut' }, page_down: { vk: 34, label: 'Page bas' },
  left: { vk: 37, label: '←' }, up: { vk: 38, label: '↑' }, right: { vk: 39, label: '→' }, down: { vk: 40, label: '↓' },
};
const MODIFIERS = { lwin: 'Win', ctrl: 'Ctrl', alt: 'Alt', shift: 'Maj' }; // dans l'ordre où on les écrit
const FAMILIES = { arrows: 'Flèches', digits: '1–9' };
const ARROWS = { left: 'h', right: 'l', up: 'k', down: 'j' }; // et leur double, comme dans vim
export const MODS = { alt: 'Alt', 'ctrl+alt': 'Ctrl + Alt', 'lwin+alt': 'Windows + Alt' };

/** `family` : un geste qui vaut pour les quatre flèches, ou pour les chiffres 1 à 9. */
const SHORTCUTS = [
  { id: 'terminal', key: 'enter', label: 'Ouvrir un terminal', group: 'Ouvrir' },
  { id: 'launcher', key: 'space', label: 'Barre magique : lancer une appli, une action, un calcul', group: 'Ouvrir' },
  { id: 'files', key: 'e', label: 'Ouvrir l’explorateur de fichiers', group: 'Ouvrir' },
  { id: 'web', key: 'b', label: 'Ouvrir le navigateur', group: 'Ouvrir' },
  { id: 'btop', key: 'g', label: 'Ouvrir le moniteur système', group: 'Ouvrir' },
  { id: 'help', key: 'f1', label: 'Afficher cet aide-mémoire', group: 'Ouvrir' },
  { id: 'setup', key: 'c', shift: true, label: 'Configurer : rouvrir Hodag', group: 'Ouvrir' },
  { id: 'next', key: 'n', shift: true, label: 'Passer à mon style suivant', group: 'Ouvrir' },
  { id: 'focus', family: 'arrows', label: 'Passer d’une fenêtre à l’autre', group: 'Fenêtres' },
  { id: 'move', family: 'arrows', shift: true, label: 'Déplacer la fenêtre', group: 'Fenêtres' },
  { id: 'close', key: 'q', shift: true, label: 'Fermer la fenêtre', group: 'Fenêtres' },
  { id: 'fullscreen', key: 'f', label: 'Plein écran', group: 'Fenêtres' },
  { id: 'float', key: 't', label: 'Détacher ou rattacher la fenêtre', group: 'Fenêtres' },
  { id: 'split', key: 'v', label: 'Changer le sens : côte à côte ou empilé', group: 'Fenêtres' },
  { id: 'resize', key: 'r', label: 'Mode taille : flèches, puis Échap', group: 'Fenêtres' },
  { id: 'workspace', family: 'digits', label: 'Aller au bureau 1 à 9', group: 'Bureaux' },
  { id: 'send', family: 'digits', shift: true, label: 'Envoyer la fenêtre sur un bureau', group: 'Bureaux' },
  { id: 'pause', key: 'p', shift: true, label: 'Mettre les raccourcis en pause (pour jouer)', group: 'Secours' },
  { id: 'reload', key: 'r', shift: true, label: 'Relire les réglages', group: 'Secours' },
  { id: 'exit', key: 'e', shift: true, label: 'Tout arrêter, retrouver des fenêtres normales', group: 'Secours', vital: true },
];

/** Remet une combinaison dans l'ordre habituel. */
export const combo = (mods, key) => [...Object.keys(MODIFIERS).filter((m) => mods.includes(m)), key].join('+');

/** Pourquoi cette combinaison ne convient pas, ou null si elle convient. */
export function refusal(value, family = null) {
  const parts = String(value).split('+');
  const key = parts.pop();
  if (parts.some((m) => !Object.hasOwn(MODIFIERS, m)) || combo(parts, key) !== value) return 'Cette combinaison n’est pas lisible.';
  if (family ? key !== family : !Object.hasOwn(KEYS, key)) return family ? `Ce geste se fait avec ${family === 'arrows' ? 'les flèches' : 'les chiffres'} : garde tes touches enfoncées et appuie sur ${family === 'arrows' ? 'une flèche' : 'un chiffre'}.` : 'Cette touche ne peut pas servir. Prends une lettre, un chiffre ou une touche F1 à F12.';
  if (['alt+tab', 'alt+f4', 'lwin+l', 'ctrl+alt+delete', 'lwin+tab', 'alt+shift+tab'].includes(value)) return 'Windows se réserve cette combinaison.';
  if (/^f\d/.test(key)) return null;
  if (!parts.some((m) => m !== 'shift')) return 'Ajoute Ctrl, Alt ou Windows, sinon tu ne pourrais plus écrire normalement.';
  if (parts.join() === 'ctrl') return 'Ctrl seul sert déjà partout : copier, coller, enregistrer… Ajoute Alt, Maj ou Windows.';
  return null;
}

/** Ne garde que des touches lisibles et permises. */
export function cleanKeys(input) {
  const out = {};
  for (const s of SHORTCUTS) {
    const v = isObj(input) && Object.hasOwn(input, s.id) ? input[s.id] : null;
    if (typeof v !== 'string' || (v === '' ? s.vital : refusal(v, s.family))) continue;
    out[s.id] = v; // '' : raccourci retiré
  }
  return out;
}

/**
 * Les raccourcis, source unique : config GlazeWM et YASB, aide-mémoire et entraînement.
 * `binds` : ce qui sera vraiment branché. `clash` : le nom de celui qui a déjà pris ces touches.
 */
export function shortcuts(config) {
  const magic = config.bar.enabled && barItems(config.bar).includes('launcher');
  const list = SHORTCUTS.filter((s) => (s.id === 'launcher' ? magic : config.windows.tiling && (s.id !== 'btop' || config.system.monitor)))
    .map((s) => {
      const own = config.keys[s.id];
      return { ...s, custom: own !== undefined, combo: own ?? combo([...config.mod.split('+'), ...(s.shift ? ['shift'] : [])], s.family || s.key), clash: null, binds: [] };
    });
  const owner = new Map();
  // La sortie de secours d'abord, puis les choix de l'utilisateur : ce sont les touches d'origine qui cèdent.
  const rank = (s) => (s.vital ? 0 : s.custom ? 1 : 2);
  const mods = (s) => s.combo.split('+').slice(0, -1);
  for (const s of [...list].sort((a, b) => rank(a) - rank(b))) {
    if (!s.combo) continue;
    const args = s.family === 'arrows' ? Object.keys(ARROWS) : s.family === 'digits' ? [...'123456789'] : [null];
    for (const arg of args) {
      const c = arg ? combo(mods(s), arg) : s.combo;
      if (owner.has(c)) { s.clash = owner.get(c).label; continue; }
      owner.set(c, s);
      s.binds.push({ arg, combos: [c] });
    }
  }
  // Les doubles H J K L ne prennent que des touches restées libres.
  for (const s of list) {
    if (s.family !== 'arrows') continue;
    for (const b of s.binds) {
      const c = combo(mods(s), ARROWS[b.arg]);
      if (!owner.has(c)) { owner.set(c, s); b.combos.push(c); }
    }
  }
  return list;
}

/** Les gestes de souris, pour l'aide-mémoire : ils suivent la touche principale. */
export const gestures = (config) => (config.windows.tiling && config.windows.drag
  ? [{ id: 'drag', label: 'Déplacer une fenêtre à la souris', group: 'Fenêtres', keys: [...config.mod.split('+').map((k) => MODIFIERS[k]), 'Clic', 'Glisser'] }] : []);

/** Une combinaison, touche par touche, telle qu'on la lit sur le clavier. */
export const comboLabel = (s) => (s.combo ? s.combo.split('+').map((k) => MODIFIERS[k] || FAMILIES[k] || KEYS[k].label) : []);
