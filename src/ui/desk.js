// L'onglet « Mon bureau » : est-ce que tout tourne, et les styles gardés de côté.
import { keepHabits, resolvePalette } from '../shared/model.js';
import { comboLabel, shortcuts } from '../shared/shortcuts.js';
import { keysEl, picture } from './controls.js';
import { ask, attempt, button, h, row, toast } from './dom.js';
import { applyStyle, goBack, installing, isUndoing, repairNow, undoAll } from './install.js';
import { at, jump, renderPanel } from './nav.js';
import { config, dress, info, put, rename, setInfo } from './state.js';

let checks = null;
let checkError = null;
let styles = null;
let stylesError = null;
let acting = null; // 'start' | 'stop' | null
let choosing = false;
const again = () => { if (at('bureau')) renderPanel(); };
const look = (c, ref) => JSON.stringify(keepHabits({ ...c, name: '' }, ref));

/** À chaque ouverture de l'onglet, et après chaque action. */
export async function loadDesk() {
  const [d, s] = await Promise.allSettled([riz.diagnose(), riz.styles()]);
  if (d.status === 'fulfilled') { checks = d.value; checkError = null; } else { checks = null; checkError = d.reason?.message || String(d.reason); }
  if (s.status === 'fulfilled') { styles = s.value; stylesError = null; } else { stylesError = s.reason?.message || String(s.reason); }
  again();
}

const control = (what, ok) => attempt(async () => {
  if (acting || isUndoing()) return;
  acting = what;
  again();
  try {
    const res = await riz[what]();
    if (res?.state) setInfo({ state: res.state });
    toast(ok);
    await loadDesk();
  } finally {
    acting = null;
    again();
  }
});

const actionBtn = (text, onclick, disabled, kind = '') => h('button', { class: `btn ${kind}`.trim(), disabled, onclick }, text);

function health() {
  const undoing = isUndoing();
  const busy = !!acting || undoing;
  if (!info.state.applied) {
    return h('div', { class: 'note' }, h('p', {}, info.state.hasBackup ? 'La dernière installation ne s’est pas terminée. Recommence, ou reviens à ton bureau d’avant.' : 'Rien n’est encore en place sur ton PC. Compose ton bureau, puis applique-le à la dernière étape.'),
      row(button('Composer', () => jump('ambiance'), 'main'), info.state.hasBackup && actionBtn(undoing ? 'Retour en arrière…' : 'Tout annuler', undoAll, busy)));
  }
  if (checkError) {
    return h('div', { class: 'note bad' },
      h('p', {}, h('b', {}, 'Impossible de vérifier l’état de ton bureau. '), checkError),
      row(actionBtn('Réessayer', loadDesk, busy, 'main'), actionBtn(undoing ? 'Retour en arrière…' : 'Tout annuler', undoAll, busy)));
  }
  if (!checks) return h('p', { class: 'dim' }, 'Vérification…');
  const paused = !!info.state.paused;
  const bad = checks.filter((c) => !c.ok).length;
  return [
    info.state.outdated && h('div', { class: 'note' }, h('p', {}, 'Hodag a été mis à jour depuis ta dernière application. Mets ton bureau à jour pour profiter des nouveautés : tes choix ne changent pas.'), row(actionBtn('Mettre mon bureau à jour', repairNow, busy, 'main'))),
    h('p', {}, paused
      ? 'En pause. «\u00a0Relancer\u00a0» remet ton bureau en route.'
      : bad ? `${bad} chose${bad > 1 ? 's ne vont' : ' ne va'} pas. «\u00a0Réparer\u00a0» remet tout en route sans changer tes choix.` : 'Tout fonctionne.'),
    h('ul', { class: 'log' }, checks.map((c) => h('li', { class: c.ok ? 'done' : 'error' }, h('span', {}, c.label), h('small', {}, c.ok ? 'OK' : c.detail)))),
    row(
      actionBtn('Réparer', repairNow, busy, !paused && bad ? 'main' : ''),
      actionBtn(acting === 'start' ? 'Relance…' : 'Relancer', control('start', 'Le bureau a redémarré.'), busy, paused ? 'main' : ''),
      actionBtn(acting === 'stop' ? 'Arrêt…' : 'Tout arrêter', control('stop', 'Tout est arrêté. «\u00a0Relancer\u00a0» le remet en route.'), busy),
      info.state.previous && actionBtn('Annuler le dernier changement', goBack, busy),
      actionBtn(undoing ? 'Retour en arrière…' : 'Tout annuler', undoAll, busy),
    ),
    info.state.previous && h('p', { class: 'dim small', style: { marginTop: '10px' } }, `«\u00a0Annuler le dernier changement\u00a0» remet ton bureau précédent, «\u00a0${info.state.previous.name}\u00a0». «\u00a0Tout annuler\u00a0» remet Windows comme avant Hodag.`),
  ];
}

const keep = attempt(async (name) => {
  const c = { ...config, name: name.trim() || config.name };
  const same = (styles || []).find((s) => s.config.name.toLowerCase() === c.name.toLowerCase());
  if (same && look(same.config, c) !== look(c, c)) {
    if (!(await ask(`Remplacer «\u00a0${same.config.name}\u00a0» ?`, ['Un style porte déjà ce nom avec une autre apparence. Le remplacer efface l’ancien.'], 'Remplacer', 'Annuler'))) return;
  }
  styles = await riz.saveStyle(c);
  stylesError = null;
  rename(c.name);
  toast(`«\u00a0${c.name}\u00a0» est enregistré.`);
  again();
});
const drop = attempt(async (s) => {
  if (!(await ask(`Supprimer «\u00a0${s.config.name}\u00a0» ?`, ['Ce style disparaît de ta liste. Le bureau en place ne change pas.'], 'Supprimer', 'Garder'))) return;
  styles = await riz.removeStyle(s.id);
  again();
});
const LAST = 10;
/** Ce que le ménage peut retirer : les styles enregistrés tout seuls, sauf celui en place. */
const loose = () => (styles || []).filter((s) => s.auto && !s.current);
const tidy = attempt(async () => {
  const n = loose().length;
  const many = n > LAST;
  const body = [`${n} styles ont été enregistrés tout seuls, à chaque application. Le style en place et ceux que tu as enregistrés sous un nom restent.`, 'Un style supprimé ne peut pas être récupéré.'];
  // Trois réponses quand il y en a beaucoup : true garde les derniers, false retire tout, null ne fait rien.
  const answer = many
    ? await ask('Faire le ménage dans tes styles ?', body, `Garder les ${LAST} derniers`, 'Tout supprimer', 'Annuler')
    : (await ask('Supprimer les anciens styles ?', body, 'Tout supprimer')) ? false : null;
  if (answer === null) return;
  const before = styles.length;
  styles = await riz.tidyStyles(answer ? LAST : 0);
  const gone = before - styles.length;
  toast(`${gone} style${gone > 1 ? 's supprimés' : ' supprimé'}.`);
  again();
});
const choose = (fn) => attempt(async (...args) => {
  if (choosing || installing()) return;
  choosing = true;
  try { again(); await fn(...args); } finally { choosing = false; again(); }
});

const wear = choose(async (s) => {
  await put(dress(s.config));
  toast(`«\u00a0${s.config.name}\u00a0» est chargé. Ctrl + Z pour revenir à ta composition.`);
});
const apply = choose((s) => applyStyle(dress(s.config)));

function gallery() {
  const next = shortcuts(config).find((s) => s.id === 'next');
  const name = h('input', { type: 'text', value: config.name, maxLength: 40, ariaLabel: 'Nom du style', onkeydown: (e) => { if (e.key === 'Enter') keep(name.value); } });
  return [
    h('h2', {}, 'Mes styles'),
    h('p', {}, 'Chaque style que tu appliques est enregistré ici. Tes touches, tes règles et tes options de Windows ne changent pas.'),
    next?.binds.length > 0 && h('p', {}, keysEl(comboLabel(next)), ' passe au style suivant, à tout moment.'),
    h('div', { class: 'rule save' }, name, button('Enregistrer sous ce nom', () => keep(name.value))),
    stylesError && h('div', { class: 'note bad' }, h('p', {}, h('b', {}, 'Impossible de lire tes styles. '), stylesError), row(button('Réessayer', loadDesk))),
    loose().length > 1 && h('div', { class: 'row tidy' }, h('span', { class: 'dim small' }, `${styles.length} styles`), button('Supprimer les anciens…', tidy)),
    styles?.length === 1 && h('p', { class: 'dim small' }, 'Applique un deuxième style pour pouvoir alterner.'),
    h('div', { class: 'cards' }, (styles || []).map((s) => h('div', { class: 'style' },
      h('button', { class: 'card', title: 'Voir dans l’aperçu', disabled: choosing, onclick: () => wear(s) }, picture(`style-${JSON.stringify(s.config)}`, s.config, resolvePalette(s.config)), h('b', {}, s.config.name)),
      s.current ? row(h('span', { class: 'dim small' }, 'En place')) : row(actionBtn('Appliquer', () => apply(s), choosing), h('button', { class: 'btn flat', ariaLabel: `Supprimer ${s.config.name}`, onclick: () => drop(s) }, 'Supprimer'))))),
    h('h2', {}, 'Partager'),
    row(button('Exporter en fichier .riz', saveRice), actionBtn('Ouvrir un fichier .riz', openRice, choosing)),
    h('p', { class: 'dim small', style: { marginTop: '10px' } }, 'Un fichier .riz contient l’apparence de ton bureau. Envoie-le à quelqu’un, ou ouvre celui d’un ami.'),
  ];
}

const saveRice = attempt(async () => { const n = await riz.exportRice(config); if (n) toast(`${n} est enregistré.`); });
const openRice = choose(async () => { const c = await riz.importRice(); if (c) { await put(dress(c)); toast(`«\u00a0${c.name}\u00a0» est chargé. Regarde l’aperçu.`); } });

export function deskPanel() {
  return [h('h1', {}, 'Mon bureau'), health(), gallery()];
}
