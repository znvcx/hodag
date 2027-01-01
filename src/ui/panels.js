// Le contenu des étapes de composition, de l'ambiance aux fichiers.
import { AMBIANCES, fromAmbiance } from '../shared/ambiances.js';
import { isHex, isLight, mix, onColor, rgba } from '../shared/color.js';
import { EXPLORERS } from '../shared/explorers.js';
import { LOGOS, LOGO_GROUPS } from '../shared/logos.js';
import { BAR_SHAPES, FONTS, GAUGES, HEATED, ICONS, PROMPTS, WALLPAPERS, WALLPAPER_GROUPS, WORKSPACE_STYLES, resolvePalette } from '../shared/model.js';
import { HUES, HUE_NAMES, PALETTES, PALETTE_GROUPS, calculated, derivePalette, palettesFromPixels, recolor } from '../shared/palettes.js';
import { MONITOR_BOXES, MONITOR_COLORS, MONITOR_DEFAULTS, MONITOR_GRAPHS, MONITOR_MODELS, MONITOR_SORTS, monitorColors } from '../shared/monitor.js';
import { MODS, comboLabel, shortcuts } from '../shared/shortcuts.js';
import { barItems } from '../shared/util.js';
import { mainBarEditor, sideBarEditor } from './bar-editor.js';
import { choice, further, keysEl, picture, scroller, segment, slider, toggle } from './controls.js';
import { attempt, button, h, link, toast } from './dom.js';
import { logoThumb, mosaicOf } from './logo-view.js';
import { monitorView } from './monitor-view.js';
import { renderPanel } from './nav.js';
import { files as filesView } from './preview-apps.js';
import { rulesEditor } from './rules.js';
import { lookAt, preview } from './stage.js';
import { config, decode, dress, imageOf, info, palette, set, useImage } from './state.js';

export const ambiance = () => [
  h('h1', {}, 'Choisis un point de départ'),
  h('p', {}, 'Chaque ambiance est un bureau complet. Prends celle qui te plaît le plus : tu pourras tout changer ensuite, et rien n’est installé avant la dernière étape.'),
  h('div', { class: 'cards' }, AMBIANCES.map((a) => {
    const c = dress(fromAmbiance(a));
    return h('button', { class: 'card', ariaPressed: String(JSON.stringify({ ...config, name: '' }) === JSON.stringify({ ...c, name: '' })), onclick: () => set(c, { replace: true }) },
      picture(`amb-${a.id}`, c, resolvePalette(c)), h('b', {}, a.name), h('small', {}, a.note));
  })),
  h('p', { class: 'dim small', style: { marginTop: '22px' } }, 'Ce que tu fais là s’appelle du « ricing ». Pour chercher des idées, ', link('r/unixporn', () => riz.open('unixporn')), ' rassemble les bureaux les plus fous.'),
];

const SWATCHES = [['bg', 'Fond'], ['fg', 'Texte'], ['accent', 'Accent'], ['surface', 'Surface'], ['raised', 'Relief'], ['dim', 'Texte discret'], ...HUES.map((k) => [k, HUE_NAMES[k]])];
const swatch = ([key, name]) => h('label', { class: 'swatch', title: `Changer : ${name}` },
  h('input', { type: 'color', value: palette[key === 'accent' ? 'main' : key], ariaLabel: name, oninput: (e) => isHex(e.target.value) && set(recolor(config, palette, key, e.target.value), { panel: false }), onchange: () => renderPanel() }), name);

const stripes = (list) => `linear-gradient(to right, ${list.map((c, i) => `${c} ${(i / list.length) * 100}% ${((i + 1) / list.length) * 100}%`).join(', ')})`;

let family = 'all'; // les thèmes montrés
export const style = () => {
  const custom = config.palette === 'custom';
  // Un seul élément à bandes : avec plus de cent thèmes, un par couleur en ferait plus de mille.
  const dots = (p) => h('span', { class: 'dots', style: { background: stripes([p.bg, p.raised, p.fg, ...HUES.map((k) => p[k])]) } });
  return [
    h('h1', {}, 'Donne-lui des couleurs'),
    h('p', {}, 'La palette s’applique partout à la fois : fond, barre, terminal, bordures, et même Windows.'),
    h('h2', {}, 'Tes couleurs'),
    h('div', { class: 'swatches' }, SWATCHES.map(swatch)),
    h('p', { class: 'dim small' }, custom ? 'Clique sur une couleur pour la changer. Si un texte devient illisible, il est corrigé tout seul.' : 'Clique sur une couleur pour la changer. Le thème d’origine reste dans la liste, et ta version devient « La mienne ».'),
    h('div', { class: 'row' }, button('Prendre les couleurs d’une image', fromImage), custom && Object.keys(config.custom.colors).length > 0 && button('Recalculer les teintes', () => set({ accent: null, custom: { colors: calculated() } }))),
    imageColors(dots),
    h('h2', {}, 'Thèmes'),
    h('div', { class: 'seg', role: 'group', ariaLabel: 'Thèmes à montrer', style: { marginBottom: '10px' } }, Object.entries(PALETTE_GROUPS).map(([id, g]) => h('button', { ariaPressed: String(family === id), onclick: () => { family = id; renderPanel(); } }, g.name))),
    scroller(`pals-${family}`, 'choices pals', Object.entries(PALETTES).filter(([id]) => PALETTE_GROUPS[family].has(id)).map(([id, p]) => h('button', { class: 'choice', ariaPressed: String(config.palette === id), onclick: () => set({ palette: id, accent: null }) }, h('b', {}, p.name), dots(p)))),
    h('div', { class: 'choices', style: { marginTop: '8px' } }, h('button', { class: 'choice', ariaPressed: String(custom), onclick: () => set({ palette: 'custom' }) }, h('b', {}, 'La mienne'), dots(custom ? palette : derivePalette(config.custom)))),
    h('h2', {}, 'Couleur dominante'),
    h('div', { class: 'hues' }, HUES.map((k) => h('button', { class: 'hue', title: HUE_NAMES[k], ariaLabel: HUE_NAMES[k], ariaPressed: String(palette.main === palette[k]), style: { background: palette[k] }, onclick: () => set({ accent: k }) }))),
    h('h2', {}, 'Police de la barre et du terminal'),
    h('div', { class: 'choices' }, Object.entries(FONTS).map(([id, f]) => choice(config.font === id, () => set({ font: id }), f.name, f.note, h('span', { style: { font: `400 17px '${f.mono}'` } }, '0O 1l => {riz}')))),
  ];
};

const others = () => (info.displays.length > 2 ? 'Autres écrans' : 'Autre écran');
/** Deux boutons : l'écran principal, ou les autres. */
const which = (on) => h('div', { class: 'seg', role: 'group', ariaLabel: 'Écran à régler', style: { marginBottom: '16px' } },
  [[false, 'Écran principal'], [true, others()]].map(([v, name]) => h('button', { ariaPressed: String(on === v), onclick: () => { lookAt(!v); renderPanel(); } }, name)));

export const fond = () => {
  const main = config.wallpaper;
  const many = info.displays.length > 1;
  const aside = many && !preview.display?.primary;
  const w = aside && main.side ? { ...main, ...main.side } : main;
  const paint = (patch) => set({ wallpaper: aside ? { side: patch } : patch });
  const look = JSON.stringify(palette);
  const shared = [
    w.kind === 'image' && slider('wallpaper.tint', 'Teinter avec ma palette', 0, 100, ' %', { scale: 100, hint: 'À fond, n’importe quelle photo s’accorde au reste.' }),
    !isLight(palette.bg) && toggle('wallpaper.deep', 'Noirs profonds', 'Fait pour les écrans OLED : le plus sombre devient un vrai noir, pixels éteints.'),
    slider('wallpaper.dim', 'Atténuer', 0, 80, ' %', { scale: 100, hint: 'Utile si le fond distrait ou gêne la lecture.' }),
  ].filter(Boolean);
  return [
    h('h1', {}, 'Dessine ton fond d’écran'),
    h('p', {}, 'Ces fonds sont dessinés avec ta palette, à la taille exacte de chacun de tes écrans.'),
    many && which(aside),
    aside && h('button', { class: 'switch', role: 'switch', ariaChecked: String(!!main.side), onclick: () => set({ wallpaper: { side: main.side ? null : { kind: main.kind, seed: main.seed + 1, image: main.image } } }) }, h('span', {}, 'Un fond différent ici', h('small', {}, 'Sinon, le même que sur l’écran principal.')), h('i')),
    aside && !main.side ? null : [
    toggle('wallpaper.animate', 'Fond animé', 'Brume, pluie, étoiles, eau qui brille. Le décor glisse quand tu changes de bureau, et se met en pause pendant les jeux.'),
    w.animate && slider('wallpaper.speed', 'Vitesse', 25, 200, ' %', { step: 25 }),
    scroller('walls', 'walls', Object.entries(WALLPAPER_GROUPS).flatMap(([group, kinds]) => [h('h3', {}, group), h('div', { class: 'cards three' }, kinds.map((kind) => h('button', { class: 'card', ariaPressed: String(w.kind === kind), onclick: () => paint({ kind }) },
      picture(`${kind}-${w.seed}-${look}`, { ...config, wallpaper: { kind, seed: w.seed, tint: 0, dim: 0 } }, palette, false), h('b', {}, WALLPAPERS[kind]))))])),
    h('div', { class: 'row', style: { margin: '16px 0 22px' } },
      w.kind !== 'image' && button('Redessiner autrement', () => paint({ seed: Math.floor(Math.random() * 99999) })),
      button(w.kind === 'image' ? 'Changer d’image' : 'Utiliser mon image', () => ownImage(paint)),
      w.kind === 'image' && button('Accorder les couleurs à cette image', () => matchImage(w.image))),
    ],
    shared.length > 0 && [many && h('h2', {}, 'Pour tous les écrans'), shared],
  ];
};

export const fenetres = () => [
  h('h1', {}, 'Range tes fenêtres'),
  h('p', {}, 'C’est ce qui change tout. Tu n’empiles plus les fenêtres : elles se partagent l’écran toutes seules, et tu les déplaces au clavier.'),
  toggle('windows.tiling', 'Ranger les fenêtres automatiquement', 'Désactivé, tu gardes les fenêtres classiques et seulement le décor.'),
  toggle('system.games', 'Mode jeu', 'Quand un jeu passe en plein écran, les raccourcis, la barre et le fond se mettent en pause. Tout revient quand tu en sors.'),
  config.windows.tiling && [
    segment('windows.layout', 'Disposition', [['row', 'Une ligne'], ['grid', 'Deux lignes']], { hint: config.windows.layout === 'grid'
      ? 'À partir de trois fenêtres, elles se rangent par deux, l’une au-dessus de l’autre. Quatre fenêtres font une grille de deux sur deux. Tu peux toujours les déplacer à la main.'
      : 'Chaque nouvelle fenêtre se met à côté des autres. Si tu en ouvres beaucoup, choisis deux lignes : elles resteront plus larges.' }),
    toggle('windows.drag', 'Déplacer les fenêtres à la souris', `Garde ${MODS[config.mod]} enfoncé, clique n’importe où dans une fenêtre et tire-la : les autres s’écartent et une zone colorée montre où elle va se ranger.`),
    slider('windows.gap', 'Écart entre les fenêtres', 0, 60, ' px'),
    slider('windows.outer', 'Écart avec le bord de l’écran', 0, 80, ' px'),
    segment('windows.corners', 'Coins', [['rounded', 'Ronds'], ['small_rounded', 'Adoucis'], ['square', 'Carrés']]),
    toggle('windows.border', 'Entourer la fenêtre active', 'Un liseré coloré montre où tu écris.'),
    rulesEditor(),
    further(
      slider('windows.opacity', 'Opacité des fenêtres en retrait', 50, 100, ' %', { hint: 'En dessous de 100 %, le fond se devine derrière elles.' }),
      toggle('windows.follow', 'Activer la fenêtre sous la souris', 'Plus besoin de cliquer pour changer de fenêtre.'),
      toggle('windows.hideTitle', 'Cacher les barres de titre', 'Très épuré, mais quelques applis s’affichent mal. À essayer en dernier.'),
    ),
  ],
];

/** Une couleur de fond : celle du thème, quelques nuances qui s'accordent avec lui, ou n'importe laquelle. */
const tone = (key, label) => {
  const now = config.bar[key];
  const shades = [['Noir', '#000000'], ['Surface', palette.surface], ['Relief', palette.raised], ...[['main', 'Accent'], ['second', 'Seconde couleur']].flatMap(([k, name]) => [[`${name}, discret`, mix(palette.bg, palette[k], 0.22)], [`${name}, vif`, palette[k]]])];
  const pickTone = (v) => set({ bar: { [key]: v } });
  return h('div', { class: 'field', role: 'group', ariaLabel: label }, h('div', { class: 'lab' }, label), h('div', { class: 'tones' },
    [['Comme le thème', null], ...shades].map(([name, v]) => h('button', { class: 'tone', title: name, ariaLabel: name, ariaPressed: String(now === v), style: { background: v || palette.bg }, onclick: () => pickTone(v) }, v ? '' : 'Thème')),
    h('label', { class: 'tone any', title: 'Choisir une autre couleur' }, h('input', { type: 'color', value: now || palette.bg, ariaLabel: `${label} : autre couleur`, oninput: (e) => isHex(e.target.value) && set({ bar: { [key]: e.target.value } }, { panel: false }), onchange: () => renderPanel() }), 'Autre')));
};

/** Un menu ouvert, posé sur le vrai fond : on voit la couleur et la transparence avant d'appliquer. */
const menuSample = () => {
  const m = onColor(palette, config.bar.menuColor);
  const line = (icon, name, on) => h('span', { style: on ? { background: rgba(m.raised, 0.65), color: m.main } : {} }, h('i', {}, icon), name);
  return h('div', { class: 'menusample' }, picture(`menu-${JSON.stringify([config.wallpaper, palette])}`, config, palette, false),
    h('div', { style: { background: rgba(m.bg, config.bar.menuOpacity / 100), color: m.fg, borderRadius: config.windows.corners === 'square' ? 0 : '8px' } }, line('\uf1de', 'Configurer mon bureau', true), line('\uf11c', 'Raccourcis clavier'), line('\uf07b', 'Mes fichiers')));
};

export const barre = () => {
  const b = config.bar;
  return [
    h('h1', {}, 'Compose ta barre'),
    h('p', {}, 'Elle remplace la barre des tâches. Glisse les éléments d’une zone à l’autre, ou clique dessus.'),
    toggle('bar.enabled', 'Afficher la barre'),
    b.enabled && [
      h('div', { class: 'choices', style: { marginBottom: '18px' } }, Object.entries(BAR_SHAPES).map(([id, s]) => choice(b.shape === id, () => set({ bar: { shape: id } }), s.name, s.note))),
      segment('bar.position', 'Place', [['top', 'En haut'], ['bottom', 'En bas']]),
      h('h2', {}, 'Couleur et transparence'),
      tone('color', 'Fond de la barre'),
      slider('bar.opacity', 'Opacité de la barre', 0, 100, ' %', { hint: b.color ? null : 'À 0 %, il ne reste que le texte et les icônes, posés sur le fond d’écran.' }),
      tone('menuColor', 'Fond des menus'),
      slider('bar.menuOpacity', 'Opacité des menus', 40, 100, ' %', { hint: 'Les fenêtres qui s’ouvrent depuis la barre : menu, calendrier, son, recherche.' }),
      menuSample(),
      h('h2', {}, 'Éléments'),
      mainBarEditor(),
      info.displays.length > 1 && [
        h('h2', {}, others()),
        segment('bar.others', 'Barre', [['light', 'Allégée'], ['same', 'Identique'], ['own', 'Sur mesure'], ['none', 'Aucune']]),
        b.others === 'own' && [segment('bar.side.position', 'Place', [['top', 'En haut'], ['bottom', 'En bas']]), sideBarEditor()],
        b.others !== 'none' && link('Voir cet écran dans l’aperçu', () => lookAt(false)),
        h('h2', {}, 'Détails'),
      ],
      segment('bar.workspaces', 'Style des bureaux', Object.entries(WORKSPACE_STYLES).map(([id, s]) => [id, s.labels ? s.labels.slice(0, 3).join(' ') : '\uf111 \uf10c \uf10c', s.name]), { glyph: true }),
      b.shape !== 'blocks' && segment('bar.icons', 'Icônes', Object.entries(ICONS), { hint: 'Sobres : la couleur d’accent ne sert qu’à l’essentiel. Colorées : chaque élément a la sienne.' }),
      segment('bar.gauges', 'Processeur, mémoire, carte graphique', Object.entries(GAUGES)),
      (info.hwctrl || b.temps) && barItems(b).some((id) => HEATED.includes(id)) && toggle('bar.temps', 'Afficher les températures', 'À côté du processeur et de la carte graphique. Elles viennent de HWCTRL, qui doit être ouvert.'),
      segment('bar.font', 'Texte de la barre', [['ui', 'Police de Windows'], ['rice', FONTS[config.font].name]]),
      toggle('system.oled', 'Protéger un écran OLED', 'La barre se décale d’un pixel chaque minute, et s’éteint après 5 minutes sans clavier ni souris.'),
      further(
        toggle('bar.autohide', 'Cacher la barre quand elle ne sert pas', 'Elle revient quand la souris touche le bord.'),
        slider('bar.height', 'Hauteur', 24, 60, ' px'), slider('bar.fontSize', 'Taille du texte', 10, 20, ' px'),
        !['solid', 'islands'].includes(b.shape) && slider('bar.margin', 'Distance au bord', 0, 40, ' px'),
        ['floating', 'pills'].includes(b.shape) && slider('bar.radius', 'Arrondi', 0, 30, ' px'),
        ['floating', 'solid'].includes(b.shape) && toggle('bar.blur', 'Flouter derrière la barre', 'Effet verre dépoli, visible si l’opacité est basse.'),
      ),
    ],
  ];
};

const logoCard = (id, name, onclick = () => set({ terminal: { logo: id } })) => h('button', { class: 'logo', title: name, ariaPressed: String(config.terminal.logo === id), onclick },
  h('span', {}, id === 'image' && !config.terminal.mosaic ? h('i', { class: 'g' }, '\uf03e') : logoThumb({ ...config.terminal, logo: id }, palette, FONTS[config.font].mono)), h('small', {}, name));

const logoPicker = () => [
  h('div', { class: 'lab' }, 'Dessin'),
  scroller('logos', 'logolist', [
    ...Object.entries(LOGO_GROUPS).flatMap(([group, title]) => [h('h3', {}, title), h('div', { class: `logos${['texte', 'relief'].includes(group) ? ' wide' : ''}` }, Object.entries(LOGOS).filter(([, l]) => l.group === group).map(([id, l]) => logoCard(id, l.name)))]),
  ]),
  h('div', { class: 'row', style: { margin: '10px 0 22px' } },
    config.terminal.mosaic && logoCard('image', 'Mon image'),
    button(config.terminal.mosaic ? 'Changer d’image' : 'Utiliser mon image', logoFromImage),
    h('small', { class: 'dim', style: { flex: '1 1 12em' } }, 'Elle devient une mosaïque de pixels. Un logo ou un personnage simple rend mieux qu’une photo.')),
];

export const terminal = () => [
  h('h1', {}, 'Habille le terminal'),
  h('p', {}, 'La fenêtre où l’on tape des commandes, celle de toutes les captures d’écran. Même sans rien y connaître, elle s’ouvre sur une fiche de ton PC.'),
  toggle('terminal.fetch', 'Montrer la fiche du PC à l’ouverture'),
  config.terminal.fetch && logoPicker(),
  h('div', { class: 'field' }, h('div', { class: 'lab' }, 'Ligne de commande'), h('div', { class: 'choices' }, Object.entries(PROMPTS).map(([id, p]) => choice(config.terminal.prompt === id, () => set({ terminal: { prompt: id } }), p.name, p.note)))),
  slider('terminal.opacity', 'Opacité', 30, 100, ' %', { hint: 'Vers 85 %, le fond d’écran se devine sans gêner.' }),
  toggle('terminal.retro', 'Écran cathodique', 'Lignes de balayage et halo, comme sur un vieux moniteur.'),
  further(
    slider('terminal.fontSize', 'Taille du texte', 8, 24, ' pt'), slider('terminal.padding', 'Marge intérieure', 0, 60, ' px'),
    segment('terminal.cursor', 'Curseur', [['bar', 'Barre'], ['filledBox', 'Bloc'], ['underscore', 'Trait'], ['vintage', 'Rétro']]),
    toggle('terminal.frameless', 'Sans barre de titre', 'Le terminal n’est plus qu’un rectangle de texte.'),
  ),
];

/** Le moniteur en miniature, dans un modèle. */
const monitorPicture = (patch) => h('span', { class: 'pic mini', ariaHidden: 'true' }, h('span', { style: { background: palette.bg, color: palette.fg, fontFamily: `'${FONTS[config.font].mono}'` } }, monitorView({ p: palette, config: { ...config, monitor: { ...config.monitor, ...patch } } })));

const monitorBox = ([id, name]) => {
  const { boxes } = config.monitor;
  const on = boxes.includes(id);
  return h('button', { class: 'switch', role: 'switch', ariaChecked: String(on), onclick: () => (on && boxes.length === 1 ? toast('Garde au moins un cadre.') : set({ monitor: { boxes: on ? boxes.filter((b) => b !== id) : [...boxes, id] } })) }, h('span', {}, name), h('i'));
};

const MONITOR_NAMES = { cpu: 'Processeur', mem: 'Mémoire', net: 'Réseau', proc: 'Programmes', low: 'Calme', mid: 'Occupé', high: 'À fond' };
const monitorSwatch = (k) => h('label', { class: 'swatch', title: `Changer : ${MONITOR_NAMES[k]}` },
  h('input', { type: 'color', value: monitorColors(config.monitor, palette)[k], ariaLabel: MONITOR_NAMES[k], oninput: (e) => isHex(e.target.value) && set({ monitor: { colors: { [k]: e.target.value } } }, { panel: false }), onchange: () => renderPanel() }), MONITOR_NAMES[k]);

export const moniteur = () => {
  const m = config.monitor;
  const open = shortcuts(config).find((s) => s.id === 'btop');
  const same = (patch) => JSON.stringify({ ...m, ...patch }) === JSON.stringify(m);
  return [
    h('h1', {}, 'Compose ton moniteur'),
    h('p', {}, 'Une fenêtre qui montre en direct ce que fait ton PC. Elle s’appelle btop, et prend la police et la transparence de ton terminal.'),
    toggle('system.monitor', 'Installer le moniteur système'),
    config.system.monitor && [
      open?.binds.length > 0 && h('div', { class: 'short' }, h('div', {}, open.label), keysEl(comboLabel(open))),
      h('h2', {}, 'Modèles'),
      h('div', { class: 'cards' }, Object.values(MONITOR_MODELS).map((x) => h('button', { class: 'card', ariaPressed: String(same(x.set)), onclick: () => set({ monitor: x.set }) }, monitorPicture(x.set), h('b', {}, x.name), h('small', {}, x.note)))),
      h('h2', {}, 'Ce qui s’affiche'),
      Object.entries(MONITOR_BOXES).flatMap((b) => [monitorBox(b), b[0] === 'mem' && m.boxes.includes('mem') && toggle('monitor.disks', 'Disques', 'À côté de la mémoire.')]),
      h('h2', {}, 'Disposition'),
      m.boxes.includes('cpu') && m.boxes.length > 1 && segment('monitor.cpuBottom', 'Processeur', [[false, 'En haut'], [true, 'En bas']]),
      m.boxes.includes('proc') && (m.boxes.includes('mem') || m.boxes.includes('net')) && segment('monitor.procLeft', 'Programmes', [[true, 'À gauche'], [false, 'À droite']]),
      m.boxes.includes('mem') && m.boxes.includes('net') && segment('monitor.memBelow', 'Mémoire', [[false, 'Au-dessus du réseau'], [true, 'En dessous']]),
      segment('monitor.graph', 'Graphiques', Object.entries(MONITOR_GRAPHS)),
      segment('monitor.rounded', 'Coins', [[false, 'Carrés'], [true, 'Ronds']]),
      h('h2', {}, 'Couleurs'),
      h('p', { class: 'small dim' }, 'Elles suivent ta palette. Clique pour en choisir une autre : les cadres d’abord, puis les graphiques, du calme au plus chargé.'),
      h('div', { class: 'swatches' }, Object.keys(MONITOR_COLORS).map(monitorSwatch)),
      Object.values(m.colors).some(Boolean) && h('div', { class: 'row' }, button('Revenir à ma palette', () => set({ monitor: { colors: MONITOR_DEFAULTS.colors } }))),
      m.boxes.includes('proc') && [
        h('h2', {}, 'Liste des programmes'),
        segment('monitor.sort', 'Classée par', Object.entries(MONITOR_SORTS)),
        toggle('monitor.tree', 'En arbre', 'Chaque programme avec ceux qu’il a lancés.'),
      ],
      h('div', { style: { marginTop: '22px' } }, further(
        m.boxes.includes('cpu') && toggle('monitor.clock', 'Afficher l’heure'),
        slider('monitor.speed', 'Mise à jour toutes les', 500, 5000, ' ms', { step: 250, hint: 'Plus c’est lent, moins le moniteur travaille.' }),
        h('p', { class: 'small dim' }, 'btop a aussi son propre menu, avec la touche Échap. Les réglages de cette étape passent avant, les autres restent comme tu les as mis.'),
      )),
    ],
  ];
};

/** L'explorateur en miniature, avec la palette et la police du moment. */
const explorerPicture = (id) => {
  const c = { ...config, explorer: id };
  const mono = !!EXPLORERS[id].launcher;
  return h('span', { class: 'pic mini', ariaHidden: 'true' }, h('span', { style: { background: palette.bg, color: palette.fg, fontFamily: mono ? `'${FONTS[config.font].mono}'` : 'Segoe UI' } }, filesView({ p: palette, config: c })));
};

export const fichiers = () => {
  const open = shortcuts(config).find((s) => s.id === 'files');
  const chosen = EXPLORERS[config.explorer];
  return [
    h('h1', {}, 'Choisis ton explorateur de fichiers'),
    h('p', {}, 'Celui que ton raccourci ouvrira. L’explorateur de Windows reste toujours là, et les fenêtres «\u00a0Ouvrir\u00a0» et «\u00a0Enregistrer\u00a0» ne changent pas.'),
    h('div', { class: 'cards' }, Object.entries(EXPLORERS).map(([id, e]) => h('button', { class: 'card', ariaPressed: String(config.explorer === id), onclick: () => set({ explorer: id }) },
      explorerPicture(id), h('b', {}, e.name), h('small', {}, `${e.hand}. ${e.note}`)))),
    open?.binds.length > 0 && h('div', { class: 'short', style: { marginTop: '18px' } }, h('div', {}, open.label), keysEl(comboLabel(open))),
    chosen.tool && [
      !open?.binds.length && h('p', { class: 'small dim', style: { marginTop: '18px' } }, 'Tu n’as pas de raccourci pour l’ouvrir. Tu le trouveras dans la barre magique.' + (chosen.launcher ? ' Il est aussi dans la liste des profils du terminal, sous le nom « Hodag fichiers ».' : '')),
      h('p', { class: 'small dim' }, `Téléchargé seulement quand tu appliques (${chosen.size} Mo). ${chosen.launcher ? 'Il prend les couleurs, la police et la transparence de ton terminal.' : 'Il prend tes couleurs. S’il est ouvert quand tu appliques, il se ferme et se rouvre.'}`),
      h('h2', {}, 'Les touches à connaître'),
      chosen.keys.map((k) => h('div', { class: 'short' }, h('div', {}, k.label), keysEl(k.keys))),
    ],
  ];
};

// ------------------------------------------------------------- images

/** Les accords trouvés dans une image, montrés à l'étape des couleurs : { file, list }. */
let found = null;
const readColors = (file, bmp) => {
  const c = new OffscreenCanvas(160, 100).getContext('2d', { willReadFrequently: true });
  c.drawImage(bmp, 0, 0, 160, 100);
  found = { file, list: palettesFromPixels(c.getImageData(0, 0, 160, 100).data) };
};
const wearing = ({ name, ...mine }) => ({ palette: 'custom', accent: null, custom: { ...mine, colors: { ...calculated(), ...mine.colors } } });
const worn = ({ name, ...mine }) => config.palette === 'custom' && !config.accent && ['bg', 'fg', 'accent'].every((k) => config.custom[k] === mine[k]);

const fromImage = attempt(async () => {
  const file = await riz.pickImage();
  if (!file) return;
  const bmp = await decode(file);
  try { readColors(file, bmp); } catch (e) { bmp.close(); throw e; }
  useImage(file, bmp);
  set(wearing(found.list[0]));
  renderPanel();
});

/** Le fond est déjà une image : le reste du bureau prend ses couleurs. */
const matchImage = attempt(async (file) => {
  const bmp = await decode(file);
  try { readColors(file, bmp); } finally { bmp.close(); }
  set({ ...wearing(found.list[0]), wallpaper: { tint: 0 } });
  toast('Tes couleurs viennent de ton image. L’étape « Couleurs » en propose d’autres accords.');
});

const useColorsImage = attempt(async (file) => {
  const wallpaper = { kind: 'image', image: file, tint: 0 };
  if (!imageOf(wallpaper)) {
    const before = config.wallpaper;
    const bmp = await decode(file);
    if (config.wallpaper.kind !== before.kind || config.wallpaper.image !== before.image) { bmp.close(); return; }
    useImage(file, bmp);
  }
  set({ wallpaper });
});

const imageColors = (dots) => found && [
  h('div', { class: 'lab', style: { margin: '16px 0 8px' } }, 'Trouvées dans ton image'),
  h('div', { class: 'choices pals' }, found.list.map((p) => h('button', { class: 'choice', ariaPressed: String(worn(p)), onclick: () => set(wearing(p)) }, h('b', {}, p.name), dots(resolvePalette({ ...config, ...wearing(p), custom: p }))))),
  config.wallpaper.image !== found.file && h('div', { class: 'row', style: { marginTop: '8px' } }, button('En faire aussi mon fond d’écran', () => useColorsImage(found.file))),
];

const logoFromImage = attempt(async () => {
  const file = await riz.pickImage();
  if (!file) return;
  const bmp = await decode(file);
  try { set({ terminal: { logo: 'image', mosaic: mosaicOf(bmp) } }); } finally { bmp.close(); }
});

const ownImage = attempt(async (paint) => {
  const file = await riz.pickImage();
  if (!file) return;
  useImage(file, await decode(file));
  paint({ kind: 'image', image: file });
  if (![config.wallpaper, config.wallpaper.side].some((w) => w?.image === file)) toast('Cette image doit être rangée sur ce PC, avec un nom simple.');
});
