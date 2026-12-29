// Une fenêtre qui n'affiche que nos propres pages : ni navigation, ni fenêtre fille, ni accès au micro, à la position, etc.
import { BrowserWindow } from 'electron';

export function openWindow({ preload, page, webPreferences, ...options }) {
  const win = new BrowserWindow({ ...options, webPreferences: { ...webPreferences, preload, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const { webContents } = win;
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  webContents.on('will-navigate', (e) => e.preventDefault());
  webContents.on('will-attach-webview', (e) => e.preventDefault());
  webContents.session.setPermissionRequestHandler((_w, _permission, reply) => reply(false));
  webContents.session.setPermissionCheckHandler(() => false);
  win.loadFile(page);
  return win;
}

/** La commande qui relance ce programme. Version portable : l'exécutable en cours vit dans un dossier temporaire, c'est l'original qu'il faut viser. */
export const command = (app, ...args) => ({ exe: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: [...(app.isPackaged ? [] : [app.getAppPath()]), ...args] });
