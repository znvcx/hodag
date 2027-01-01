// La dernière étape : vérifier, appliquer, suivre l'avancement, revenir en arrière.
import { comboLabel, shortcuts } from '../shared/shortcuts.js';
import { renderScreens } from '../shared/render.js';
import { further, keysEl, toggle } from './controls.js';
import { ask, attempt, button, h, link, row, toast } from './dom.js';
import { at, hooks, jump, renderAll, renderPanel } from './nav.js';
import { pointers } from './pointers.js';
import { config, info, palette, put, rename, setInfo } from './state.js';

let job = null; // installation en cours ou terminée
let checks = null; // ce que le PC a déjà, et ce qui gênerait
let checkError = null;
let checking = false;
let undoing = false;

export const isUndoing = () => undoing;
export const installing = () => undoing || (!!job && !job.done && !job.error);
/** L'étape est quittée : au retour, tout sera vérifié à nouveau. */
export const forget = () => { checks = null; checkError = null; checking = false; job = null; };

/** Un encadré ; `actions` : ses boutons. */
const note = (text, actions = [], bad = false) => h('div', { class: bad ? 'note bad' : 'note' }, h('p', {}, text), actions.length > 0 && row(...actions));
const trouble = (what, text, ...actions) => note([h('b', {}, what), ` ${text}`], [...actions, button('Vérifier à nouveau', recheck)], true);
const keysOf = (id) => keysEl(comboLabel(shortcuts(config).find((s) => s.id === id)));

export function installPanel() {
  if (job) return jobPanel();
  if (!checks && !checkError && !checking) check();
  const blocked = checks && checks.build < 22000;
  return [
    h('h1', {}, info.state.applied ? 'Applique tes changements' : 'Transforme ton bureau'),
    current(),
    checkError && trouble('La vérification a échoué.', checkError),
    checks && obstacles(checks),
    blocked && note('Hodag demande Windows 11. Tu peux composer un rice ici, mais pas l’appliquer.', [], true),
    toggle('system.accent', 'Accorder Windows à ma palette', 'Mode clair ou sombre, et couleur des menus.'),
    toggle('system.cursor', 'Pointeur de souris à mes couleurs', 'Passe la souris sur l’aperçu pour l’essayer.'),
    config.system.cursor && pointers(palette),
    toggle('system.lock', 'Écran de verrouillage assorti', 'Il montre le fond de ton écran principal, sans l’animation.'),
    toggle('system.hideTaskbar', 'Cacher la barre des tâches', 'Elle reste là : pousse la souris tout en bas pour la voir.'),
    toggle('system.hideIcons', 'Cacher les icônes du bureau', 'Tes fichiers ne bougent pas, ils restent dans le dossier Bureau.'),
    toggle('system.autostart', 'Démarrer avec Windows'),
    h('h2', {}, 'Ce qui va se passer'),
    h('ul', { class: 'plain small' },
      h('li', {}, 'Ton bureau actuel est sauvegardé. « Tout annuler » le remet en place.'),
      checks && h('li', {}, downloads(checks)),
      h('li', {}, 'Aucun mot de passe administrateur n’est demandé.'),
      config.windows.tiling && h('li', {}, 'Tes fenêtres ouvertes se rangent toutes en même temps. C’est surprenant la première fois, et rien ne se ferme.')),
    config.windows.tiling && note([h('b', {}, 'Si tu es perdu : '), keysOf('exit'), ' arrête tout et te rend des fenêtres normales.']),
    h('button', { class: 'btn main big', disabled: !checks || blocked || undoing, onclick: applyNow }, undoing ? 'Retour en arrière…' : checks ? 'Appliquer à mon PC' : checkError ? 'Vérification impossible' : 'Vérification…'),
    further(
      h('p', { class: 'small' }, 'Envie de modifier les réglages à la main ? Les fichiers sont lisibles et commentés : ',
        link('fenêtres', () => riz.open('config-glazewm')), ' et ', link('barre', () => riz.open('config-yasb')), '.')),
  ];
}

async function check() {
  checking = true;
  checkError = null;
  try {
    checks = { ...(await riz.preflight()), tools: await riz.tools(config) };
  } catch (e) {
    checkError = e.message;
  } finally {
    checking = false;
    if (at('installer')) renderPanel();
  }
}

/** Ce qui est déjà en place. Pour l'arrêter, le relancer ou l'enlever : l'onglet « Mon bureau ». */
const current = () => (info.state.applied
  ? note('Un rice est déjà en place. L’appliquer à nouveau ne fait que mettre à jour ce que tu as changé.')
  : info.state.hasBackup && note('La dernière installation ne s’est pas terminée. Recommence, ou reviens à ton bureau d’avant.', [h('button', { class: 'btn', disabled: undoing, onclick: undoAll }, undoing ? 'Retour en arrière…' : 'Tout annuler')]));

const obstacles = ({ liveWallpaper, rivals, terminal }) => [
  liveWallpaper.length > 0 && trouble(`${liveWallpaper.join(' et ')} est ouvert.`, 'Il dessine par-dessus le fond d’écran et cacherait le tien. Ferme-le depuis son icône près de l’horloge.'),
  rivals.length > 0 && trouble(`${rivals.join(' et ')} est ouvert.`, 'Il ferait le même travail en double. Ferme-le avant de continuer.'),
  !terminal && trouble('Windows Terminal est introuvable.', 'Le reste fonctionnera, mais pas le terminal décoré. Il est gratuit.', button('Ouvrir le Store', () => riz.open('terminal'))),
];

function downloads({ tools, installed }) {
  const todo = tools.filter((t) => !installed[t.id]);
  if (!todo.length) return 'Rien à télécharger, tout est déjà là.';
  const mo = Math.ceil(todo.reduce((sum, t) => sum + t.size, 0) / 1e6);
  return [`Téléchargement de ${mo} Mo depuis GitHub : `, todo.map((t, i) => [i ? ', ' : '', link(t.name, () => riz.open(t.id), t.role)]), '. Logiciels libres, versions vérifiées.'];
}

function recheck() { checks = null; checkError = null; checking = false; renderPanel(); }

function jobPanel() {
  const { repair } = job;
  const leave = () => { job = null; if (repair) jump('bureau'); else { recheck(); renderAll(); } };
  const leaveTo = () => { job = null; jump('bureau'); };
  const big = (id) => h('p', { style: { zoom: 1.4 } }, keysOf(id));
  return [
    h('h1', {}, job.done ? (repair ? 'Ton bureau est à jour' : 'Ton bureau est prêt') : job.error ? 'L’installation s’est arrêtée' : repair ? 'Remise en route' : 'Transformation en cours'),
    h('ul', { class: 'log' }, [...job.steps.values()].map((s) => h('li', { class: s.status }, h('span', {}, s.label), h('small', {}, s.status === 'run' && s.pct ? `${s.pct} %` : s.detail || '')))),
    job.error && [
      h('p', {}, 'Tu peux réessayer. Pour revenir en arrière, « Tout annuler » remet ton bureau d’avant.'),
      row(button('Réessayer', repair ? repairNow : applyNow, 'main'), info.state.hasBackup && button('Tout annuler', undoAll), button('Retour aux réglages', leave, 'flat')),
    ],
    job.done && [
      job.warnings.length > 0 && h('div', { class: 'note bad' }, h('p', {}, h('b', {}, 'Presque tout est en place, sauf :')), h('ul', { class: 'plain small' }, job.warnings.map((w) => h('li', {}, w)))),
      !repair && config.windows.tiling && [h('p', {}, 'Commence par ouvrir un terminal :'), big('terminal'), h('p', {}, 'Et si tu veux souffler, ceci arrête tout :'), big('exit')],
      job.name && h('p', {}, `Ce style est enregistré sous le nom « ${job.name} ». Tu le retrouves dans `, link('Mon bureau', leaveTo), '.'),
      h('p', { class: 'dim small' }, 'Les applis déjà ouvertes ne prennent parfois les nouvelles couleurs qu’à leur prochain démarrage.'),
      row(button(repair ? 'Retour à mon bureau' : 'Continuer à personnaliser', leave, 'main'), !repair && (info.state.previous ? button('Revenir au bureau précédent', goBack) : button('Tout annuler', undoAll))),
    ],
  ];
}

async function run(work, repair) {
  if (installing()) return;
  job = null;
  jump('installer');
  job = { steps: new Map(), done: false, error: null, warnings: [], repair };
  renderAll();
  try {
    const res = await work();
    setInfo({ state: res.state });
    job.done = true;
    job.warnings = res.warnings;
    if (res.name) { job.name = res.name; rename(res.name); }
  } catch (e) {
    job.error = e.message;
    const latest = await riz.startInfo().catch(() => null);
    if (latest) setInfo({ state: latest.state });
    if (![...job.steps.values()].some((s) => s.status === 'error')) job.steps.set('x', { label: 'Erreur', status: 'error', detail: e.message });
  } finally {
    checks = null;
    renderAll();
  }
}

/** Applique le rice affiché. */
export const applyNow = () => run(() => riz.apply(config), false);
/** Charge un style et ses images pendant que l'installation est réservée. */
export const applyStyle = (style) => run(async () => { await put(style); return riz.apply(config); }, false);
/** Remet en route le rice déjà en place, sans tenir compte de celui qu'on compose. */
export const repairNow = () => run(() => riz.repair(), true);

/** Annule la dernière application : le bureau d'avant revient, et celui-ci devient à son tour le précédent. */
export const goBack = attempt(async () => {
  const { previous } = info.state;
  if (previous) await applyStyle(previous);
});

export const undoAll = attempt(async () => {
  if (undoing) return;
  if (!(await ask('Revenir à ton bureau d’avant ?', ['Fond d’écran, couleurs, barre des tâches et réglages redeviennent ce qu’ils étaient avant Hodag. Tes choix restent enregistrés ici.'], 'Tout annuler', 'Garder mon rice'))) return;
  job = null;
  undoing = true;
  renderAll();
  let res;
  try {
    res = await riz.undo(false);
    setInfo({ state: res.state });
    checks = null;
    checkError = null;
  } finally {
    undoing = false;
    renderAll();
  }
  hooks.enter(at('bureau') ? 'bureau' : 'installer');
  // Sauvegarde toujours là : le moteur s'est arrêté en route, ce n'est pas un simple conseil.
  if (res.warnings.length && res.state.hasBackup) await ask('Le retour en arrière n’est pas terminé', ['Une partie de ton bureau d’avant n’a pas pu être remise. Ta sauvegarde est gardée : relance « Tout annuler » pour réessayer. Ce qui a bloqué :', ...res.warnings], 'Compris', 'Fermer');
  else if (res.warnings.length) await ask('À vérifier', res.warnings, 'Compris', 'Fermer');
  else toast('Ton bureau d’avant est de retour.');
});

riz.onProgress((p) => { if (!job) return; job.steps.set(p.id, p); if (at('installer')) renderPanel(); });
riz.onRender((todo) => renderScreens(todo, riz.readImage));
