// Le moniteur système (btop) : ce qu'on peut y montrer, et les modèles tout prêts.
export const MONITOR_BOXES = { cpu: 'Processeur', mem: 'Mémoire', net: 'Réseau', proc: 'Programmes en cours' };
export const MONITOR_GRAPHS = { braille: 'Points fins', block: 'Blocs', tty: 'Gros pixels' };
export const MONITOR_SORTS = { cpu: 'Processeur', memory: 'Mémoire', name: 'Nom' };
/** Sans couleur choisie : celle-ci, dans la palette. */
export const MONITOR_COLORS = { cpu: 'blue', mem: 'magenta', net: 'cyan', proc: 'raised', low: 'green', mid: 'yellow', high: 'red' };

/** Ceux de btop à son installation : tant qu'on n'y touche pas, rien ne change. */
export const MONITOR_DEFAULTS = {
  boxes: ['cpu', 'mem', 'net', 'proc'], disks: true, cpuBottom: false, procLeft: false, memBelow: false,
  graph: 'tty', rounded: false, clock: true, speed: 1000, sort: 'cpu', tree: false,
  colors: Object.fromEntries(Object.keys(MONITOR_COLORS).map((k) => [k, null])),
};

export const MONITOR_MODELS = {
  full: { name: 'Complet', note: 'Tout, en un coup d’œil', set: { boxes: ['cpu', 'mem', 'net', 'proc'], disks: true } },
  graphs: { name: 'Graphiques', note: 'Des courbes, sans la liste des programmes', set: { boxes: ['cpu', 'mem', 'net'], disks: false } },
  programs: { name: 'Programmes', note: 'Qui occupe ton processeur', set: { boxes: ['cpu', 'proc'], disks: true } },
  light: { name: 'Essentiel', note: 'Processeur et mémoire, pour une petite fenêtre', set: { boxes: ['cpu', 'mem'], disks: false } },
};

export const monitorColors = ({ colors }, palette) => Object.fromEntries(Object.entries(MONITOR_COLORS).map(([k, from]) => [k, colors[k] || palette[from]]));
