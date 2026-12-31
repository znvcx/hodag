// Les explorateurs de fichiers proposés, et ce que l'aperçu, l'aide-mémoire et les fichiers écrits ont en commun.

/** `tool` : le logiciel à télécharger, s'il en faut un. */
export const EXPLORERS = {
  windows: { name: 'Explorateur Windows', hand: 'À la souris', note: 'Celui que tu connais, rien à installer', tool: null },
  yazi: { name: 'Yazi', hand: 'Au clavier', note: 'En colonnes, à tes couleurs, avec l’aperçu des images', tool: 'yazi' },
};

export const FOLDER = { icon: '\uf07b', color: 'main' };
/** Familles de fichiers : une icône et une couleur de la palette chacune. */
export const KINDS = {
  image: { icon: '\uf1c5', color: 'magenta', exts: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico', 'avif', 'heic', 'tif', 'tiff', 'psd'] },
  audio: { icon: '\uf1c7', color: 'cyan', exts: ['mp3', 'flac', 'wav', 'ogg', 'm4a', 'aac', 'opus', 'wma'] },
  video: { icon: '\uf1c8', color: 'cyan', exts: ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'm4v'] },
  archive: { icon: '\uf1c6', color: 'yellow', exts: ['zip', 'rar', '7z', 'tar', 'gz', 'xz', 'zst', 'iso', 'cab'] },
  pdf: { icon: '\uf1c1', color: 'red', exts: ['pdf'] },
  text: { icon: '\uf15c', color: 'blue', exts: ['txt', 'md', 'log', 'doc', 'docx', 'odt', 'rtf', 'xls', 'xlsx', 'ods', 'csv', 'ppt', 'pptx', 'odp'] },
  code: { icon: '\uf1c9', color: 'second', exts: ['js', 'ts', 'py', 'json', 'yaml', 'yml', 'toml', 'html', 'css', 'xml', 'c', 'cpp', 'h', 'cs', 'rs', 'go', 'java', 'lua', 'ps1', 'bat', 'cmd', 'sh', 'ini'] },
  program: { icon: '\uf085', color: 'green', exts: ['exe', 'msi', 'lnk'] },
};
export const OTHER = { icon: '\uf15b', color: 'fg' };

/** Les gestes de Yazi à connaître. Ils ne dépendent pas des touches choisies dans Hodag. */
export const YAZI_KEYS = [
  { keys: ['↑', '↓'], label: 'Parcourir la liste' }, { keys: ['→'], label: 'Entrer dans le dossier' }, { keys: ['←'], label: 'Remonter au dossier parent' },
  { keys: ['Entrée'], label: 'Ouvrir le fichier ou le dossier' }, { keys: ['Espace'], label: 'Sélectionner' },
  { keys: ['Y'], label: 'Copier' }, { keys: ['X'], label: 'Couper' }, { keys: ['P'], label: 'Coller' },
  { keys: ['F2'], label: 'Renommer' }, { keys: ['A'], label: 'Créer un fichier, ou un dossier si le nom finit par /' }, { keys: ['Suppr'], label: 'Mettre à la corbeille' },
  { keys: ['F'], label: 'Filtrer la liste' }, { keys: ['F1'], label: 'Voir toutes les touches (en anglais)' }, { keys: ['Q'], label: 'Fermer' },
];
