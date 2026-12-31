// Sigma, l'explorateur en fenêtre : ses couleurs et ses premiers réglages, dans les fichiers qu'il tient lui-même.
import { inkOn, isLight, toHsl } from '../../shared/color.js';
import { SIGMA_DATA } from '../../shared/explorers.js';
import { normalize, resolvePalette } from '../../shared/model.js';
import { isObj } from '../../shared/util.js';

const ID = 'hodag.couleurs';
const THEME = `extension:${ID}:hodag`;
export const SIGMA_SETTINGS = `${SIGMA_DATA}/user-data/user-settings.json`;
export const SIGMA_EXTENSIONS = `${SIGMA_DATA}/user-data/user-extensions.json`;

/** Seulement au premier passage : ce que l'utilisateur change ensuite dans Sigma reste. Les mises à jour passent par Hodag, qui vérifie l'empreinte. */
const FIRST = {
  __schemaVersion: 29, language: { name: 'Français', locale: 'fr', isHumanReviewed: false, isRtl: false },
  'appUpdates.autoCheck': false, 'appUpdates.autoDownload': false, 'changelog.showOnUpdate': false,
  // Sinon, il reste ouvert près de l'horloge et parcourt tous les disques en arrière-plan.
  windowCloseBehavior: 'quitApp', 'globalSearch.autoReindexWhenIdle': false, 'globalSearch.watchUserFolders': false,
  startupPage: 'navigator',
};

const css = (hex) => {
  const [h, s, l] = toHsl(hex);
  return `${Math.round(h)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%`;
};

export function sigmaTheme(config) {
  const p = resolvePalette(normalize(config));
  const colors = {
    background: p.bg, 'background-2': p.surface, 'background-3': p.bg, 'window-toolbar': p.surface, icon: p.dim, 'active-pane-glow': p.main,
    foreground: p.fg, muted: p.surface, 'muted-foreground': p.dim, popover: p.surface, 'popover-foreground': p.fg, card: p.surface, 'card-foreground': p.fg,
    border: p.raised, input: p.raised, primary: p.main, 'primary-foreground': inkOn(p.main, p), secondary: p.raised, 'secondary-foreground': p.fg,
    destructive: p.red, 'destructive-foreground': inkOn(p.red, p), ring: p.main, success: p.green, dangerous: p.red, warning: p.yellow,
    'drive-progress-color-green': p.green, 'drive-progress-color-red': p.red,
  };
  return { id: 'hodag', title: 'Hodag', baseTheme: isLight(p.bg) ? 'light' : 'dark', variables: Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--${k}`, css(v)])) };
}

/** `before` : le contenu actuel de ces fichiers, par leur chemin. Le reste de ce qu'ils contiennent est gardé. */
export function sigmaFiles(config, before = {}) {
  const settings = isObj(before[SIGMA_SETTINGS]) ? before[SIGMA_SETTINGS] : {};
  const extensions = isObj(before[SIGMA_EXTENSIONS]) ? before[SIGMA_EXTENSIONS] : {};
  const manifest = {
    id: ID, name: 'Hodag', version: '1.0.0', description: 'Les couleurs de ton bureau Hodag', extensionType: 'api', repository: 'https://github.com/znvcx/hodag',
    publisher: { name: 'Hodag' }, license: 'MIT', categories: ['Appearance'], permissions: [], engines: { sigmaFileManager: '>=2.0.0' }, contributes: { themes: [sigmaTheme(config)] },
  };
  const own = { version: '1.0.0', enabled: true, autoUpdate: false, installedAt: 1, manifest, settings: { scopedDirectories: [], customSettings: {} }, isLocal: true };
  return {
    [SIGMA_SETTINGS]: { ...('__schemaVersion' in settings ? {} : FIRST), ...settings, theme: THEME },
    [SIGMA_EXTENSIONS]: { ...extensions, installedExtensions: { ...(isObj(extensions.installedExtensions) ? extensions.installedExtensions : {}), [ID]: own } },
  };
}
