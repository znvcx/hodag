// L'aide-mémoire : une fenêtre par-dessus tout, qui liste les raccourcis en place. Lancée par « Hodag.exe --raccourcis ».
import { app, ipcMain, screen } from 'electron';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../shared/model.js';
import { command, openWindow } from '../window.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.HODAG_ESSAI ? path.join(process.env.HODAG_ESSAI, 'local', 'Hodag') : path.join(process.env.LOCALAPPDATA, 'Hodag');
app.setPath('userData', path.join(root, 'aide'));
app.disableHardwareAcceleration(); // une page de texte : sans carte graphique, elle s'ouvre plus vite

let config;

// Le même raccourci ouvre et referme.
if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  app.on('second-instance', () => app.quit());
  ipcMain.on('close', () => app.quit());
  ipcMain.on('edit', () => {
    const { exe, args } = command(app, '--etape=raccourcis');
    app.relaunch({ execPath: exe, args });
    app.exit(0);
  });
  config = fs.readFile(path.join(root, 'state.json'), 'utf8').then((t) => normalize(JSON.parse(t).config), () => normalize({}));
  ipcMain.handle('config', () => config);
  // Pas d'attente ici : Electron ne démarre qu'une fois ce module entièrement lu.
  app.whenReady().then(open);
}

function open() {
  const { bounds } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  // Tout l'écran, et transparente : un clic à côté la ferme, et le focus qui suit la souris ne la quitte pas.
  const win = openWindow({
    ...bounds, title: 'Hodag', show: false, frame: false, transparent: true, thickFrame: false, hasShadow: false, resizable: false, movable: false, skipTaskbar: true, enableLargerThanScreen: true,
    preload: path.join(here, 'preload.cjs'), page: path.join(here, 'index.html'),
  });
  win.setAlwaysOnTop(true, 'pop-up-menu');
  ipcMain.once('ready', () => { win.setBounds(bounds); win.show(); win.focus(); });
  win.on('blur', async () => { if (!(await config).windows.follow) app.quit(); });
}
