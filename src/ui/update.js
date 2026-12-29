// Proposer la mise à jour : une question la première fois, puis un simple bouton en haut de la fenêtre.
import { $, ask, attempt, button, h, link, toast } from './dom.js';
import { load, store } from './state.js';

let update = null;
let running = false;

const show = (text) => { const b = button(text, offer, 'main'); b.disabled = running; $('#update').replaceChildren(b); };
const idle = () => show(`Mettre à jour : ${update.version}`);

async function offer() {
  const yes = await ask(`Hodag ${update.version} est disponible`, [
    update.changes.length > 0 && h('ul', { class: 'plain' }, update.changes.map((c) => h('li', {}, c))),
    `Tu utilises la ${update.current}. La nouvelle version se télécharge (${Math.ceil(update.size / 1e6)} Mo) et s’installe toute seule. L’application se ferme, puis se rouvre en moins d’une minute.`,
    'Ton bureau, tes réglages et le rice en préparation sont conservés. Le fond animé disparaît quelques secondes.',
    link('Tout lire sur GitHub', () => riz.open('nouveautes')),
  ], 'Mettre à jour', 'Plus tard');
  if (yes) return start();
  store('later', update.version); // déjà refusée : le bouton suffit, plus de question au lancement
  return undefined;
}

async function start() {
  running = true;
  show('Téléchargement…');
  try { await riz.update(); show('Installation…'); } catch (e) {
    running = false;
    idle();
    toast(e.message);
  }
}

riz.onUpdateProgress((pct) => { if (running) show(pct < 100 ? `Téléchargement : ${pct} %` : 'Installation…'); });

/** Hors ligne ou GitHub muet : on n'en parle pas, ce n'est pas ce que l'utilisateur est venu faire. */
export async function lookForUpdate() {
  update = await riz.findUpdate().catch(() => null);
  if (!update) return;
  idle();
  if (load('later') !== update.version && !$('#ask').open) await attempt(offer)();
}
