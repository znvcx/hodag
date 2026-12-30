// Être compté parmi les utilisateurs : la question, seule à l'écran au premier lancement, puis le même choix dans « À propos ».
import { $, button, h, link, row, toast } from './dom.js';
import { renderPanel } from './nav.js';
import { info, setInfo } from './state.js';

const sent = () => h('dl', { class: 'facts' },
  h('div', {}, h('dt', {}, 'Logiciel'), h('dd', {}, `Hodag ${info.version}`)),
  h('div', {}, h('dt', {}, 'Numéro de l’installation'), h('dd', {}, 'tiré au hasard, pour ne pas te compter deux fois')));
const privacy = () => h('p', { class: 'dim small' }, 'Comme pour toute connexion, ping.zrx.one voit passer ton adresse IP. Elle n’est pas enregistrée avec ces chiffres. Les totaux sont publics : ', link('les voir', () => riz.open('chiffres')), '.');

/** Pose la question si elle ne l'a jamais été, et attend la réponse. */
export function askParticipation() {
  if (!info.participation.ask) return Promise.resolve();
  return new Promise((ok) => {
    const answer = (yes) => async () => {
      const buttons = [...page.querySelectorAll('.btn')];
      buttons.forEach((b) => { b.disabled = true; });
      try { setInfo({ participation: await riz.participate(yes) }); } catch {
        // Réponse impossible à enregistrer : elle sera redemandée la prochaine fois.
        toast('Ta réponse n’a pas pu être enregistrée. La question reviendra.');
      }
      page.remove();
      document.body.classList.remove('asking');
      ok();
    };
    const title = h('h1', { tabIndex: -1 }, 'Veux-tu être compté parmi les utilisateurs ?');
    const page = h('section', { id: 'question' }, h('article', { class: 'read' }, title,
      h('p', {}, 'Hodag est un logiciel libre : personne ne sait combien de gens s’en servent. Avec ton accord, il envoie ceci à ping.zrx.one, une fois par semaine au plus :'),
      sent(),
      h('p', {}, h('b', {}, 'Ça ne révèle pas grand-chose.'), ' Ni ton nom, ni ton bureau, ni rien sur ton PC.'),
      h('p', {}, h('b', {}, 'C’est utile à la communauté.'), ' On voit que le projet sert vraiment, et quelles versions sont encore installées.'),
      h('p', {}, h('b', {}, 'Tu peux arrêter à tout moment'), ' dans « À propos ». Ton installation est alors retirée des chiffres.'),
      row(button('Oui, participer', answer(true), 'main'), button('Non merci', answer(false))),
      privacy()));
    document.body.classList.add('asking');
    $('main').after(page);
    title.focus();
  });
}

/** Le même choix, dans « À propos ». */
export function participationSection() {
  const { available, enabled, lastSentAt } = info.participation;
  if (!available) return null;
  const change = async (e) => {
    e.currentTarget.disabled = true;
    try { setInfo({ participation: await riz.participate(!enabled) }); } catch (x) { toast(x.message); }
    renderPanel();
  };
  const last = lastSentAt ? `Dernier envoi le ${new Date(lastSentAt).toLocaleDateString('fr-FR', { dateStyle: 'long' })}.` : 'Le premier envoi n’est pas encore passé.';
  return h('section', {}, h('h2', {}, 'Participation'),
    h('p', {}, h('b', {}, enabled ? 'Tu es compté parmi les utilisateurs.' : 'Tu n’es pas compté parmi les utilisateurs.'), ` ${enabled ? last : 'Rien n’est envoyé.'}`),
    h('p', {}, enabled ? 'Voici ce qui part, une fois par semaine au plus :' : 'Si tu participes, voici ce qui partira, une fois par semaine au plus :'),
    sent(), row(button(enabled ? 'Arrêter de participer' : 'Participer', change, enabled ? '' : 'main')), privacy());
}
