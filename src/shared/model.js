// Le « rice » : un objet JSON qui décrit tout le bureau.
// normalize() est la seule porte d'entrée : tout ce qui en sort est borné et sûr
// à écrire dans un fichier de configuration (les fichiers .riz importés viennent d'inconnus).
import { isHex } from './color.js';
import { EXPLORERS } from './explorers.js';
import { LOGOS, cleanMosaic } from './logos.js';
import { MONITOR_DEFAULTS, MONITOR_GRAPHS, MONITOR_SORTS } from './monitor.js';
import { PATTERNS } from './patterns.js';
import { FREE, HUES, PALETTES, derivePalette } from './palettes.js';
import { MODS, cleanKeys } from './shortcuts.js';
import { barItems, isObj } from './util.js';

export const FONTS = {
  jetbrains: { name: 'JetBrains Mono', note: 'nette, très lisible', mono: 'JetBrainsMono NF', propo: 'JetBrainsMono NFP', file: 'JetBrainsMonoNerdFont', bold: true },
  cascadia: { name: 'Cascadia Cove', note: 'ronde, celle de Microsoft', mono: 'CaskaydiaCove NF', propo: 'CaskaydiaCove NFP', file: 'CaskaydiaCoveNerdFont', bold: true },
  victor: { name: 'Victor Mono', note: 'fine et élégante', mono: 'VictorMono NF', propo: 'VictorMono NFP', file: 'VictorMonoNerdFont', bold: true },
  space: { name: 'Space Mono', note: 'géométrique, science-fiction', mono: 'SpaceMono Nerd Font', propo: 'SpaceMono Nerd Font Propo', file: 'SpaceMonoNerdFont', bold: true },
  t3270: { name: '3270', note: 'vieux terminal IBM', mono: '3270 Nerd Font', propo: '3270 Nerd Font Propo', file: '3270NerdFont', bold: false },
};

export const WALLPAPERS = {
  terraces: 'Rizières', ridges: 'Montagnes', city: 'Ville la nuit', sunset: 'Soleil synthwave',
  aurora: 'Aurore', contours: 'Carte de niveaux', waves: 'Vagues', orbits: 'Planète', flow: 'Courants',
  ...Object.fromEntries(Object.entries(PATTERNS).map(([id, p]) => [id, p.name])),
};
/** Les mêmes, rangés pour la liste de l'application. */
export const WALLPAPER_GROUPS = {
  'Paysages': ['terraces', 'ridges', 'dunes', 'nuages', 'aurora', 'neige', 'lucioles', 'petales', 'sunset', 'city'],
  'Espace': ['orbits', 'galaxie', 'nebuleuse', 'hyperespace', 'constellation'],
  'Eau et feu': ['waves', 'abysses', 'etang', 'braises', 'bulles'],
  'Lignes et motifs': ['diagonales', 'soie', 'encre', 'flow', 'contours', 'labyrinthe', 'hexagones', 'vitrail', 'houle', 'code'],
};

export const BAR_SHAPES = {
  floating: { name: 'Flottante', note: 'Un bandeau arrondi, détaché du bord' },
  pills: { name: 'Pilules', note: 'Des bulles séparées, par famille' },
  islands: { name: 'Îlots', note: 'Trois encoches accrochées au bord' },
  blocks: { name: 'Blocs', note: 'Des aplats de couleur vive' },
  solid: { name: 'Pleine', note: 'Bord à bord, sans décor' },
};

export const WIDGETS = {
  home: { name: 'Menu', icon: '\u{f05b3}', note: 'Remplace le menu Démarrer' },
  workspaces: { name: 'Bureaux', icon: '\u{f0570}', note: 'Tes bureaux 1, 2, 3…', needsTiling: true },
  title: { name: 'Titre', icon: '\u{f05af}', note: 'Nom de la fenêtre active' },
  taskbar: { name: 'Applis ouvertes', icon: '\u{f003b}', note: 'Les icônes des fenêtres' },
  launcher: { name: 'Recherche', icon: '\u{f0349}', note: 'Tape « chrome », puis Entrée. Sans ce bouton, son raccourci ne marche pas' },
  clock: { name: 'Heure', icon: '\u{f0150}', note: 'Clic : calendrier' },
  weather: { name: 'Météo', icon: '\u{f0595}', note: 'Premier clic : choisis ta ville' },
  media: { name: 'Musique', icon: '\u{f075a}', note: 'Titre en cours et pause' },
  visualizer: { name: 'Visualiseur', icon: '\u{f0ea2}', note: 'Des barres qui dansent avec le son' },
  volume: { name: 'Volume', icon: '\u{f057e}', note: 'Molette pour régler' },
  microphone: { name: 'Micro', icon: '\u{f036c}', note: 'Rouge quand il est coupé. Clic droit pour le couper' },
  wifi: { name: 'Wi-Fi', icon: '\u{f0928}', note: 'Force du signal, et les réseaux autour de toi' },
  bluetooth: { name: 'Bluetooth', icon: '\u{f00af}', note: 'Connecte un casque ou une manette' },
  notifications: { name: 'Notifications', icon: '\u{f009a}', note: 'Leur nombre, et la liste au clic' },
  timer: { name: 'Minuteur', icon: '\u{f051b}', note: '25 minutes de travail, 5 de pause. Clic pour lancer, clic droit pour les détails' },
  todo: { name: 'Tâches', icon: '\u{f0756}', note: 'Une petite liste de choses à faire' },
  cpu: { name: 'Processeur', icon: '\u{f035b}', note: 'Charge en %' },
  memory: { name: 'Mémoire', icon: '\u{f061a}', note: 'RAM utilisée en %' },
  gpu: { name: 'Carte graphique', icon: '\u{f08ae}', note: 'Charge en %' },
  network: { name: 'Réseau', icon: '\u{f0045}', note: 'Débit descendant' },
  battery: { name: 'Batterie', icon: '\u{f007e}', note: 'Pour les portables' },
  systray: { name: 'Icônes système', icon: '\u{f0140}', note: 'Celles près de l’horloge Windows' },
  help: { name: 'Raccourcis', icon: '\u{f097b}', note: 'Affiche l’aide-mémoire des raccourcis' },
  setup: { name: 'Configurer', icon: '\u{f1542}', note: 'Rouvre Hodag pour tout changer' },
  power: { name: 'Éteindre', icon: '\u{f0425}', note: 'Arrêt, veille, redémarrage' },
};

/** Couleur propre à chaque élément de la barre. */
export const TINT = {
  home: 'main', workspaces: 'main', title: 'fg', taskbar: 'fg', launcher: 'cyan', clock: 'main', weather: 'yellow', media: 'magenta', visualizer: 'second',
  volume: 'yellow', cpu: 'blue', memory: 'magenta', gpu: 'green', network: 'cyan', battery: 'green', systray: 'dim', microphone: 'red', wifi: 'cyan', bluetooth: 'blue', notifications: 'yellow', timer: 'green', todo: 'magenta', help: 'cyan', setup: 'green', power: 'red',
};
/** Ceux-là dessinent eux-mêmes leurs boutons : ni aplat de couleur, ni réaction du bloc entier au survol. */
export const SELF_DRAWN = ['workspaces', 'title', 'taskbar', 'visualizer', 'systray'];

/** Dans la barre, ces trois-là portent leur nom : à cette taille, leurs icônes se confondent. */
export const SHORT = { cpu: 'CPU', gpu: 'GPU', memory: 'RAM' };

/** Les températures viennent de HWCTRL, à cette adresse (TemperatureServer.cs) : les lire demande des droits administrateur que ni la barre ni Hodag n'ont. */
export const HWCTRL_PORT = 8734;
export const HEATED = ['cpu', 'gpu'];

/** Une icône sans texte à côté : elle porte tout le sens, donc elle ressort plus. */
export const BARE = ['launcher', 'help', 'setup', 'microphone', 'wifi', 'bluetooth'];

/** Un aplat de couleur ne s'accorde qu'avec des icônes de sa couleur ; ailleurs, elles sont sobres sauf demande contraire. */
export const vivid = (bar) => bar.icons === 'color' || bar.shape === 'blocks';
/** Les icônes suivent la hauteur de la barre, sans écraser le texte. */
export const iconSize = (bar) => Math.round(Math.max(bar.fontSize + 3, Math.min(bar.height * 0.4, bar.fontSize * 1.45)));

const FAMILY = {
  volume: 'son', microphone: 'son', wifi: 'liens', bluetooth: 'liens', notifications: 'liens', timer: 'temps', todo: 'temps',
  cpu: 'mesures', cpu_temp: 'mesures', gpu: 'mesures', gpu_temp: 'mesures', memory: 'mesures', network: 'mesures', launcher: 'outils', help: 'outils', setup: 'outils', systray: 'outils', power: 'outils',
};
/** Les pilules d'une zone : les voisins d'une même famille partagent la leur. */
export function pills(ids) {
  const out = [];
  for (const id of ids) {
    const last = out.at(-1);
    if (last && FAMILY[id] && FAMILY[last[0]] === FAMILY[id]) last.push(id); else out.push([id]);
  }
  return out;
}

/** Distance réelle au bord : ces deux formes le touchent toujours. */
export const barEdge = (bar) => (['solid', 'islands'].includes(bar.shape) ? 0 : bar.margin);

/** La barre allégée des autres écrans : bureaux, heure et volume, s'ils sont dans la grande. */
export function lightZones(bar) {
  const only = (id) => barItems(bar).filter((x) => x === id);
  return { left: only('workspaces'), center: only('clock'), right: only('volume') };
}

/** La barre d'un écran : la grande, ou celle prévue pour les autres. Null s'il n'en a pas. */
export function barFor(bar, primary) {
  if (!bar.enabled) return null;
  if (primary || bar.others === 'same') return bar;
  return { light: { ...bar, ...lightZones(bar) }, own: { ...bar, ...bar.side } }[bar.others] || null;
}
/** Le fond d'un écran : les autres peuvent avoir le leur. */
export const wallpaperFor = (w, primary) => (primary || !w.side ? w : { ...w, ...w.side });

/** Ce qu'une règle fait d'une application ; « 1 » à « 9 » : l'ouvrir sur ce bureau. */
export const RULES = {
  float: 'Toujours détachée', leave: 'Laisser tranquille', game: 'C’est un jeu',
  ...Object.fromEntries([...'123456789'].map((n) => [n, `Sur le bureau ${n}`])),
};

/** Faut-il un compagnon en arrière-plan ? C'est lui qui anime le fond, repère les jeux, protège l'écran, répartit les fenêtres sur deux lignes et les déplace à la souris. */
export const needsCompanion = (c) => c.wallpaper.animate || c.system.games || (c.system.oled && c.bar.enabled) || (c.windows.tiling && (c.windows.layout === 'grid' || c.windows.drag));

/** Changer de décor ne change pas les habitudes : touches, règles, disposition des fenêtres, explorateur, températures et options de Windows restent. Du moniteur, seules les couleurs suivent. */
export const keepHabits = (next, now) => ({ ...next, mod: now.mod, keys: now.keys, windows: { ...next.windows, rules: now.windows.rules, layout: now.windows.layout, drag: now.windows.drag }, system: now.system, bar: { ...next.bar, temps: now.bar.temps }, explorer: now.explorer, monitor: { ...now.monitor, colors: next.monitor?.colors || MONITOR_DEFAULTS.colors } });

export const WORKSPACE_STYLES = {
  numbers: { name: 'Chiffres', labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  dots: { name: 'Points', labels: null },
  roman: { name: 'Romains', labels: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'] },
  kanji: { name: 'Kanji', labels: ['一', '二', '三', '四', '五', '六', '七', '八', '九'] },
  icons: { name: 'Icônes', labels: ['\u{f018d}', '\u{f059f}', '\u{f0174}', '\u{f0256}', '\u{f075a}', '\u{f0eb7}', '\u{f0e0c}', '\u{f01f0}', '\u{f04d2}'] },
};

export const GAUGES = { both: 'Les deux', ring: 'Anneau', number: 'Chiffre' };

export const ICONS = { plain: 'Sobres', color: 'Colorées' };

export const PROMPTS = {
  arrow: { name: 'Flèche', note: 'Une ligne, rien de plus' },
  blocks: { name: 'Rubans', note: 'Dossier et branche git sur fond coloré' },
  twoline: { name: 'Deux lignes', note: 'Le chemin au-dessus, la commande en dessous' },
};

/** Le titre de la fenêtre de l'application, et d'elle seule : GlazeWM la reconnaît à lui. Le même que dans ui/index.html. */
export const APP_TITLE = 'Hodag - Personnalisation';

export const DEFAULTS = {
  v: 5,
  name: 'Mon rice',
  palette: 'hodag',
  custom: { bg: '#10252b', fg: '#e3eedd', accent: '#f0cf65', colors: {} }, // `colors` : celles fixées une par une
  accent: null,
  font: 'jetbrains',
  wallpaper: { kind: 'terraces', seed: 7, image: null, tint: 0.35, dim: 0, animate: true, speed: 100, deep: false, side: null },
  windows: {
    tiling: true, layout: 'row', gap: 14, outer: 14, border: true, corners: 'rounded', opacity: 100,
    follow: false, drag: true, hideTitle: false, rules: [],
  },
  bar: {
    enabled: true, position: 'top', shape: 'floating', height: 38, margin: 10, radius: 14, opacity: 86,
    color: null, menuColor: null, menuOpacity: 92, // sans couleur : celle du thème
    blur: false, fontSize: 13, workspaces: 'numbers', others: 'light', font: 'ui', gauges: 'both', temps: false, icons: 'plain', autohide: false,
    left: ['home', 'workspaces', 'title'], center: ['clock'],
    right: ['visualizer', 'cpu', 'memory', 'volume', 'launcher', 'help', 'setup', 'power'],
    side: { position: 'top', left: ['workspaces'], center: ['clock'], right: ['volume'] }, // les autres écrans, si `others` vaut « own »
  },
  terminal: { opacity: 88, fontSize: 12, prompt: 'twoline', fetch: true, logo: 'bowl', mosaic: null, padding: 18, cursor: 'bar', retro: false, frameless: true },
  system: { accent: true, hideTaskbar: true, hideIcons: true, autostart: true, monitor: true, games: true, oled: false, cursor: false, lock: false },
  monitor: MONITOR_DEFAULTS,
  explorer: 'windows',
  mod: 'alt',
  keys: {}, // seulement ce qui s'écarte des touches d'origine
};

// Chaque réglage n'accepte que son type : un objet piégé ne doit même pas être converti en texte.
const text = (v, def = '') => (['string', 'number'].includes(typeof v) ? String(v) : def);
const real = (v) => (text(v).trim() === '' ? NaN : +v);
const num = (v, lo, hi, def) => (Number.isFinite(real(v)) ? Math.min(hi, Math.max(lo, Math.round(real(v)))) : def);
const frac = (v, def) => (Number.isFinite(real(v)) ? Math.min(1, Math.max(0, real(v))) : def);
const pick = (v, options, def) => (typeof v === 'string' && Object.hasOwn(options, v) ? v : def);
const oneOf = (v, list, def) => (list.includes(v) ? v : def);
const ink = (v) => (isHex(v) ? v.toLowerCase() : null);
const bool = (v, def) => (typeof v === 'boolean' ? v : def);

function cleanMonitor(input) {
  const d = MONITOR_DEFAULTS;
  const m = isObj(input) ? input : {};
  const colors = isObj(m.colors) ? m.colors : {};
  const boxes = Array.isArray(m.boxes) ? d.boxes.filter((b) => m.boxes.includes(b)) : [];
  return {
    boxes: boxes.length ? boxes : [...d.boxes], // btop refuse de s'ouvrir vide
    ...Object.fromEntries(['disks', 'cpuBottom', 'procLeft', 'memBelow', 'rounded', 'clock', 'tree'].map((k) => [k, bool(m[k], d[k])])),
    graph: pick(m.graph, MONITOR_GRAPHS, d.graph), sort: pick(m.sort, MONITOR_SORTS, d.sort), speed: num(m.speed, 500, 5000, d.speed),
    colors: Object.fromEntries(Object.keys(d.colors).map((k) => [k, ink(colors[k])])),
  };
}

export function normalize(input) {
  const d = DEFAULTS;
  const c = isObj(input) ? input : {};
  const [w, win, bar, term, sys, cust] = ['wallpaper', 'windows', 'bar', 'terminal', 'system', 'custom'].map((k) => (isObj(c[k]) ? c[k] : {}));
  const readZones = (from, def, seen = new Set()) => Object.fromEntries(['left', 'center', 'right'].map((k) => [k, (Array.isArray(from[k]) ? from[k] : def[k])
    .filter((id) => typeof id === 'string' && Object.hasOwn(WIDGETS, id) && !seen.has(id) && seen.add(id))]));
  const seen = new Set();
  const zones = readZones(bar, d.bar, seen);
  // Boutons apparus après coup : un rice plus ancien les reçoit une fois. Retirés ensuite, ils ne reviennent pas.
  for (const [id, since, next] of [['setup', 2, 'power'], ['launcher', 3, 'setup'], ['help', 4, 'setup']]) {
    if (real(c.v) >= since || seen.has(id)) continue;
    const z = Object.values(zones).find((list) => list.includes(next));
    if (z) z.splice(z.indexOf(next), 0, id); else zones.right.push(id);
  }
  // Une image n'est acceptée que comme chemin local (jamais un partage réseau distant).
  const scene = (o) => {
    const image = typeof o.image === 'string' && /^[a-z]:[\\/][^"<>|?*\r\n]+\.(png|jpe?g|webp|bmp)$/i.test(o.image) ? o.image : null;
    return { kind: o.kind === 'image' && image ? 'image' : pick(o.kind, WALLPAPERS, d.wallpaper.kind), seed: num(o.seed, 0, 99999, d.wallpaper.seed), image };
  };
  const appName = (s) => text(s).replace(/\.exe$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60).trim();
  // Avant la version 5, une simple liste d'applis à ignorer.
  const rules = (Array.isArray(win.rules) ? win.rules : (Array.isArray(win.ignore) ? win.ignore : []).map((app) => ({ app, do: 'leave' })))
    .filter(isObj).map((r) => ({ app: appName(r.app), do: pick(r.do, RULES, 'leave') }))
    .filter((r, i, list) => r.app && list.findIndex((x) => x.app.toLowerCase() === r.app.toLowerCase()) === i).slice(0, 40);
  const colors = isObj(cust.colors) ? cust.colors : {};
  const mosaic = cleanMosaic(term.mosaic);
  const side = isObj(bar.side) ? bar.side : {};
  return {
    v: 5,
    name: text(c.name, d.name).replace(/[^\p{L}\p{N} '’_-]/gu, '').trim().slice(0, 40) || d.name,
    palette: c.palette === 'custom' ? 'custom' : pick(c.palette, PALETTES, d.palette),
    custom: {
      ...Object.fromEntries(['bg', 'fg', 'accent'].map((k) => [k, isHex(cust[k]) ? cust[k].toLowerCase() : d.custom[k]])),
      colors: Object.fromEntries(FREE.filter((k) => isHex(colors[k])).map((k) => [k, colors[k].toLowerCase()])),
    },
    accent: oneOf(c.accent, HUES, null),
    font: pick(c.font, FONTS, d.font),
    wallpaper: {
      ...scene(w), tint: frac(w.tint, d.wallpaper.tint), dim: Math.min(0.8, frac(w.dim, 0)),
      animate: bool(w.animate, true), speed: num(w.speed, 25, 200, d.wallpaper.speed), deep: bool(w.deep, false),
      side: isObj(w.side) ? scene(w.side) : null,
    },
    windows: {
      tiling: bool(win.tiling, true), layout: oneOf(win.layout, ['row', 'grid'], 'row'), gap: num(win.gap, 0, 60, d.windows.gap), outer: num(win.outer, 0, 80, d.windows.outer),
      border: bool(win.border, true), corners: oneOf(win.corners, ['rounded', 'small_rounded', 'square'], 'rounded'),
      opacity: num(win.opacity, 50, 100, 100), follow: bool(win.follow, false), drag: bool(win.drag, true), hideTitle: bool(win.hideTitle, false), rules,
    },
    bar: {
      enabled: bool(bar.enabled, true), position: oneOf(bar.position, ['top', 'bottom'], 'top'), shape: pick(bar.shape, BAR_SHAPES, d.bar.shape),
      height: num(bar.height, 24, 60, d.bar.height), margin: num(bar.margin, 0, 40, d.bar.margin), radius: num(bar.radius, 0, 30, d.bar.radius),
      opacity: num(bar.opacity, 0, 100, d.bar.opacity), blur: bool(bar.blur, false), fontSize: num(bar.fontSize, 10, 20, d.bar.fontSize),
      color: ink(bar.color), menuColor: ink(bar.menuColor), menuOpacity: num(bar.menuOpacity, 40, 100, d.bar.menuOpacity),
      workspaces: pick(bar.workspaces, WORKSPACE_STYLES, 'numbers'), others: oneOf(bar.others, ['same', 'light', 'own', 'none'], 'light'),
      font: oneOf(bar.font, ['ui', 'rice'], 'ui'), gauges: pick(bar.gauges, GAUGES, 'both'), temps: bool(bar.temps, false), icons: pick(bar.icons, ICONS, 'plain'), autohide: bool(bar.autohide, false),
      ...zones, side: { position: oneOf(side.position, ['top', 'bottom'], 'top'), ...readZones(side, d.bar.side) },
    },
    terminal: {
      opacity: num(term.opacity, 30, 100, d.terminal.opacity), fontSize: num(term.fontSize, 8, 24, d.terminal.fontSize),
      prompt: pick(term.prompt, PROMPTS, d.terminal.prompt), fetch: bool(term.fetch, true), logo: term.logo === 'image' && mosaic ? 'image' : pick(term.logo, LOGOS, d.terminal.logo), mosaic,
      padding: num(term.padding, 0, 60, d.terminal.padding), cursor: oneOf(term.cursor, ['bar', 'filledBox', 'underscore', 'vintage'], 'bar'),
      retro: bool(term.retro, false), frameless: bool(term.frameless, true),
    },
    system: Object.fromEntries(Object.entries(d.system).map(([k, v]) => [k, bool(sys[k], v)])),
    monitor: cleanMonitor(c.monitor),
    explorer: pick(c.explorer, EXPLORERS, d.explorer),
    mod: pick(c.mod, MODS, 'alt'),
    keys: cleanKeys(c.keys),
  };
}

/** Retire les chemins d'images locales avant export : inutiles ailleurs, et ils contiennent le nom d'utilisateur. */
export function withoutLocalImages(config) {
  const c = normalize(config);
  for (const w of [c.wallpaper, c.wallpaper.side]) {
    if (!w) continue;
    w.image = null;
    if (w.kind === 'image') w.kind = 'terraces';
  }
  return normalize(c);
}

/** Palette finale : couleurs + `main`, la couleur d'accent retenue. */
export function resolvePalette(config) {
  const pal = config.palette === 'custom' ? derivePalette(config.custom) : { ...PALETTES[config.palette] };
  pal.main = config.accent ? pal[config.accent] : pal[pal.accent];
  // Une seconde couleur qui tranche, pour les dégradés et les détails.
  pal.second = [pal.magenta, pal.cyan, pal.blue, pal.yellow].find((c) => c !== pal.main);
  return pal;
}
