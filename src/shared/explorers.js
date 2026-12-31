// Les explorateurs de fichiers proposés, et ce que l'aperçu, l'aide-mémoire et les fichiers écrits ont en commun.

/** Les gestes à connaître. Ils ne dépendent pas des touches choisies dans Hodag. */
const YAZI_KEYS = [
  { keys: ['↑', '↓'], label: 'Parcourir la liste' }, { keys: ['→'], label: 'Entrer dans le dossier' }, { keys: ['←'], label: 'Remonter au dossier parent' },
  { keys: ['Entrée'], label: 'Ouvrir le fichier ou le dossier' }, { keys: ['Espace'], label: 'Sélectionner' },
  { keys: ['Y'], label: 'Copier' }, { keys: ['X'], label: 'Couper' }, { keys: ['P'], label: 'Coller' },
  { keys: ['F2'], label: 'Renommer' }, { keys: ['A'], label: 'Créer un fichier, ou un dossier si le nom finit par /' }, { keys: ['Suppr'], label: 'Mettre à la corbeille' },
  { keys: ['F'], label: 'Filtrer la liste' }, { keys: ['F1'], label: 'Voir toutes les touches (en anglais)' }, { keys: ['Q'], label: 'Fermer' },
  { keys: ['Clic'], label: 'Choisir un fichier' }, { keys: ['Clic droit'], label: 'Ouvrir le fichier' }, { keys: ['Molette'], label: 'Parcourir la liste' },
];
const SUPERFILE_KEYS = [
  { keys: ['↑', '↓'], label: 'Parcourir la liste' }, { keys: ['←'], label: 'Remonter au dossier parent' }, { keys: ['Entrée'], label: 'Ouvrir le fichier ou le dossier' },
  { keys: ['S'], label: 'Aller aux dossiers et aux disques, à gauche' }, { keys: ['N'], label: 'Ouvrir un autre panneau' }, { keys: ['Tab'], label: 'Passer au panneau suivant' },
  { keys: ['V'], label: 'Sélectionner plusieurs fichiers, avec Entrée' },
  { keys: ['Y'], label: 'Copier' }, { keys: ['X'], label: 'Couper' }, { keys: ['P'], label: 'Coller' },
  { keys: ['F2'], label: 'Renommer' }, { keys: ['A'], label: 'Créer un fichier, ou un dossier si le nom finit par /' }, { keys: ['Suppr'], label: 'Mettre à la corbeille' },
  { keys: ['F'], label: 'Filtrer la liste' }, { keys: ['F1'], label: 'Voir toutes les touches (en anglais)' }, { keys: ['Q'], label: 'Fermer' }, { keys: ['Molette'], label: 'Parcourir la liste (les clics ne font rien)' },
];
const SIGMA_KEYS = [
  { keys: ['Double clic'], label: 'Ouvrir le fichier ou le dossier' }, { keys: ['Clic droit'], label: 'Voir tout ce qu’on peut faire' }, { keys: ['Espace'], label: 'Aperçu rapide' },
  { keys: ['Ctrl', 'C'], label: 'Copier' }, { keys: ['Ctrl', 'X'], label: 'Couper' }, { keys: ['Ctrl', 'V'], label: 'Coller' }, { keys: ['F2'], label: 'Renommer' }, { keys: ['Suppr'], label: 'Mettre à la corbeille' },
  { keys: ['Ctrl', 'T'], label: 'Ouvrir un onglet' }, { keys: ['Ctrl', 'S'], label: 'Afficher deux dossiers côte à côte' }, { keys: ['Ctrl', 'F'], label: 'Filtrer la liste' },
];

/** `tool` : le logiciel à télécharger, s'il en faut un, et son poids en Mo. `launcher` : pour ceux du terminal, le fichier qui l'ouvre avec nos réglages. `program` : pour les autres, le programme lui-même. */
export const EXPLORERS = {
  windows: { name: 'Explorateur Windows', hand: 'À la souris', note: 'Celui que tu connais, rien à installer', tool: null, keys: [] },
  yazi: { name: 'Yazi', hand: 'Au clavier, et un peu à la souris', note: 'En colonnes, à tes couleurs, avec l’aperçu des images', tool: 'yazi', size: 17, launcher: 'yazi.cmd', keys: YAZI_KEYS },
  superfile: { name: 'superfile', hand: 'Au clavier et à la molette, sans les clics', note: 'En panneaux, avec tes disques à gauche. En anglais, images en gros pixels', tool: 'superfile', size: 15, launcher: 'superfile.cmd', keys: SUPERFILE_KEYS },
  sigma: { name: 'Sigma', hand: 'À la souris et au clavier', note: 'Une vraie application en français, avec onglets et aperçus', tool: 'sigma', size: 20, program: 'apps\\sigma\\Sigma File Manager.exe', keys: SIGMA_KEYS },
};

/** Où Sigma range tout ce qu'il retient, dans le dossier de Hodag. */
export const SIGMA_DATA = 'apps/sigma/sigma-file-manager-data';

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
