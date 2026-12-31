// Noms partagés entre les fichiers de configuration et Windows.
export const APP_DIR = 'Hodag';
export const APP = `%LOCALAPPDATA%\\${APP_DIR}`;
export const APP_HOME = `~\\AppData\\Local\\${APP_DIR}`;
/** Raccourcis du menu Démarrer créés et retirés par system.ps1. */
export const STARTUP_LINK = 'Hodag.lnk';
export const STARTUP_FOND_LINK = 'Hodag fond.lnk';
export const ACTIONS_DIR = 'Hodag - actions';
/** Raccourci vers l'application, réécrit à chaque application : son adresse à lui ne change jamais. */
export const SETUP = 'Configurer.lnk';
export const HELP = 'Raccourcis.lnk';
export const NEXT = 'Suivant.lnk';
/** Actions trouvées par la barre magique : des raccourcis du menu Démarrer. Rien d'irréversible ; « Éteindre » demande de confirmer. */
export const ACTIONS = [
  { name: 'Verrouiller le PC', exe: '%SystemRoot%\\System32\\rundll32.exe', args: 'user32.dll,LockWorkStation' },
  { name: 'Éteindre le PC', exe: '%SystemRoot%\\System32\\SlideToShutDown.exe', args: '' },
  { name: 'Capture d’écran', exe: '%SystemRoot%\\explorer.exe', args: 'ms-screenclip:' },
  { name: 'Téléchargements', exe: '%SystemRoot%\\explorer.exe', args: 'shell:Downloads' },
  { name: 'Corbeille', exe: '%SystemRoot%\\explorer.exe', args: 'shell:RecycleBinFolder' },
  { name: 'Réglages du son', exe: '%SystemRoot%\\explorer.exe', args: 'ms-settings:sound' },
  { name: 'Réglages Bluetooth', exe: '%SystemRoot%\\explorer.exe', args: 'ms-settings:bluetooth' },
  { name: 'Réglages Wi-Fi', exe: '%SystemRoot%\\explorer.exe', args: 'ms-settings:network-wifi' },
  { name: 'Réglages de l’écran', exe: '%SystemRoot%\\explorer.exe', args: 'ms-settings:display' },
  { name: 'Raccourcis clavier', exe: '%SystemRoot%\\explorer.exe', args: `${APP}\\${HELP}` },
  { name: 'Configurer mon bureau', exe: '%SystemRoot%\\explorer.exe', args: `${APP}\\${SETUP}` },
  { name: 'Style suivant', exe: '%SystemRoot%\\explorer.exe', args: `${APP}\\${NEXT}` },
];
export const PROFILE = 'Hodag';
export const PROFILE_MONITOR = 'Hodag moniteur';
export const PROFILE_FILES = 'Hodag fichiers';
/** L'explorateur choisi, trouvé par la barre magique. */
export const actionFiles = ({ name, program }) => ({ name: `Mes fichiers avec ${name}`, ...(program ? { exe: `${APP}\\${program}`, args: '' } : { exe: '%LOCALAPPDATA%\\Microsoft\\WindowsApps\\wt.exe', args: `-p "${PROFILE_FILES}"` }) });
