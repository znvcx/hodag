// L'onglet À propos : à quoi sert Hodag, ce qu'il installe, ce qu'il fait et ne fait pas.
import { h, link } from './dom.js';
import { participationSection } from './participation.js';
import { info } from './state.js';

const tools = [
  ['glazewm', 'GlazeWM', 'range les fenêtres côte à côte'], ['yasb', 'YASB', 'affiche la barre et la barre magique'],
  ['fastfetch', 'fastfetch', 'montre la fiche du PC à l’ouverture du terminal'], ['btop', 'btop', 'surveille le processeur, la mémoire et le réseau'],
  ['yazi', 'Yazi', 'montre tes fichiers dans le terminal, si tu le choisis'],
  ['superfile', 'superfile', 'fait de même, en panneaux, si tu le préfères'],
  ['sigma', 'Sigma', 'montre tes fichiers dans une vraie fenêtre, à la souris, si tu le choisis'],
];

export const aboutPanel = () => h('article', { class: 'read' },
  h('h1', {}, 'À propos de Hodag'),
  h('p', { class: 'lead' }, 'Hodag transforme ton bureau Windows 11 : des fenêtres qui se rangent toutes seules, une barre à ton goût, un fond animé et des couleurs accordées partout. Tu choisis en images, sans écrire une ligne de configuration.'),
  h('p', {}, 'Un bureau entièrement personnalisé s’appelle un « rice ». D’habitude, il faut des heures et des fichiers de réglages obscurs. Ici, tu composes le tien sur un aperçu fidèle, puis tu l’appliques en un clic.'),
  h('section', {}, h('h2', {}, 'Ce qu’il installe'),
    h('p', {}, 'Des logiciels libres, que Hodag télécharge, vérifie et règle pour toi :'),
    h('ul', { class: 'plain' }, tools.map(([id, name, role]) => h('li', {}, link(name, () => riz.open(id)), ` ${role}.`)))),
  h('section', {}, h('h2', {}, 'Ce qu’il change, et comment revenir'),
    h('ul', { class: 'plain' },
      h('li', {}, 'Rien ne bouge sur ton PC avant « Appliquer à mon PC ».'),
      h('li', {}, 'Ton bureau d’origine est sauvegardé avant la première modification. « Tout annuler », dans « Mon bureau », le remet en place.'),
      h('li', {}, 'Aucun droit administrateur, aucun fichier système modifié. Tout tient dans ', link('un seul dossier', () => riz.open('root')), ', plus les réglages des logiciels ci-dessus.'))),
  h('section', {}, h('h2', {}, 'Tes données'),
    h('p', {}, 'Hodag n’a ni compte, ni publicité, ni traceur. Il se connecte à GitHub pour télécharger ces logiciels et chercher ses mises à jour. Si tu l’as accepté, il signale aussi qu’il est utilisé (voir « Participation »). La recherche web de la barre magique et la météo passent par leurs propres services, seulement si tu t’en sers.'),
    h('p', {}, 'Le mode jeu lit le nom du programme en plein écran, jamais le contenu du jeu.')),
  participationSection(),
  h('section', {}, h('h2', {}, 'Le projet'),
    h('p', {}, `Version ${info.version}. Logiciel libre et gratuit, sous `, link('licence MIT', () => riz.open('licence')), '. ',
      link('Voir le code sur GitHub', () => riz.open('projet')), ' ou ', link('signaler un problème', () => riz.open('souci')), '.')));
