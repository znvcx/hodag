import { app, dialog, ipcMain, Menu, screen, shell } from 'electron';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Engine } from './engine/engine.js';
import { AsyncLock } from './engine/lock.js';
import { resolveEnv } from './engine/paths.js';
import { Styles } from './engine/styles.js';
import { hodagTelemetry } from './engine/telemetry.js';
import { TOOLS, neededTools } from './engine/tools.js';
import { fetchUpdate, findUpdate, placeInstaller, placePortable, replaced, sweep, takePlace } from './engine/update.js';
import { launch, processes } from './engine/windows.js';
import { isHex } from './shared/color.js';
import { APP_TITLE, normalize, withoutLocalImages } from './shared/model.js';
import { command, openWindow } from './window.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Dans le paquet, les polices sont hors de l'archive : PowerShell doit pouvoir les copier.
const assets = path.join(here, '..', 'assets').replace('app.asar', 'app.asar.unpacked');
// « npm run essai » : tout se passe dans un dossier à part, Windows n'est pas touché.
const env = resolveEnv();
// Version portable : le fichier lancé par l'utilisateur. Juste après une mise à jour, c'est encore l'ancien.
const self = process.env.PORTABLE_EXECUTABLE_FILE;
const old = self ? replaced(process.argv) : null;
const portable = old || self;
if (old) process.env.PORTABLE_EXECUTABLE_FILE = old; // les raccourcis doivent viser ce fichier-là, pas le provisoire
const engine = new Engine({ assets, version: app.getVersion(), app: command(app), player: command(app, '--fond'), ...(env.dry ? { home: env.home, local: env.local, system: false } : {}) });
const LINKS = {
  nouveautes: 'https://github.com/znvcx/hodag/releases/latest', projet: 'https://github.com/znvcx/hodag', souci: 'https://github.com/znvcx/hodag/issues/new', licence: 'https://github.com/znvcx/hodag/blob/main/LICENSE',
  glazewm: 'https://github.com/glzr-io/glazewm', yasb: 'https://github.com/amnweb/yasb',
  fastfetch: 'https://github.com/fastfetch-cli/fastfetch', btop: 'https://github.com/aristocratos/btop4win', yazi: 'https://github.com/sxyazi/yazi', superfile: 'https://github.com/yorukot/superfile', sigma: 'https://github.com/aleksey-hoffman/sigma-file-manager',
  unixporn: 'https://www.reddit.com/r/unixporn/top/?t=all', chiffres: 'https://ping.zrx.one/', terminal: 'ms-windows-store://pdp/?ProductId=9N0DX20HK701',
};
const styles = new Styles(engine.at('styles.json'));
const telemetry = hodagTelemetry({ root: engine.root, version: app.getVersion(), live: app.isPackaged && !env.dry });
let win;
let ghost; // page sans fenêtre, quand on change de style application fermée
/** « --style=suivant » : le raccourci clavier qui passe d'un style enregistré à l'autre. */
const switching = (argv) => argv.includes('--style=suivant');
/** « --etape=raccourcis » : l'aide-mémoire ouvre l'application directement au bon endroit. */
const wanted = (argv) => argv.find((a) => a.startsWith('--etape='))?.slice(8) || null;

function open() {
  const area = screen.getPrimaryDisplay().workAreaSize;
  win = openWindow({
    // Petit minimum : rangée par GlazeWM dans une case étroite, elle ne doit pas déborder sur les autres.
    title: APP_TITLE, width: Math.min(1560, area.width - 60), height: Math.min(960, area.height - 60), minWidth: 480, minHeight: 400,
    backgroundColor: '#10252b', show: false, titleBarStyle: 'hidden', titleBarOverlay: { color: '#10252b', symbolColor: '#e3eedd', height: 52 },
    icon: path.join(here, '..', 'assets', 'icon.png'),
    preload: path.join(here, 'preload.cjs'), page: path.join(here, 'ui', 'index.html'),
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.on('close', (e) => {
    if (!engine.busy) return;
    e.preventDefault();
    dialog.showMessageBox(win, { type: 'info', message: 'Une opération est en cours.', detail: 'Attends la fin pour ne pas laisser ton bureau à moitié changé.' });
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => {
    if (switching(argv)) { nextStyle(); return; }
    if (!win) { open(); return; }
    win.restore(); win.focus();
    if (wanted(argv)) win.webContents.send('go', wanted(argv));
  });
  Menu.setApplicationMenu(null);
  const resumed = engine.resume(old && (() => takePlace(self, old))).catch((e) => { if (old) app.whenReady().then(() => dialog.showMessageBox({ type: 'warning', message: e.message })); });
  app.whenReady().then(() => {
    // Écran branché ou débranché : ce que le moteur savait des écrans est périmé.
    for (const e of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(e, () => { engine.screens = null; });
    return switching(process.argv) ? resumed.then(nextStyle) : open();
  });
  if (app.isPackaged && !old) sweep(engine.at('maj'));
  telemetry.start(); // n'envoie rien sans accord
  app.on('window-all-closed', async () => { await hush(false); app.quit(); });
}

/** Met en place le style suivant. Sans autre style enregistré, ouvre l'application au bon endroit. */
async function nextStyle() {
  if (engine.busy) return; // touche répétée : un changement est déjà en cours
  try {
    const { applied, config } = await engine.state();
    // Le bureau en place d'abord : passer au suivant ne doit jamais le perdre.
    if (applied && config) await styles.keep(config);
    const next = applied && config ? await styles.after(normalize(config)) : null;
    if (!next) {
      if (win) { win.restore(); win.focus(); win.webContents.send('go', 'bureau'); } else { process.argv.push('--etape=bureau'); open(); }
      return;
    }
    if (!win && !ghost) {
      ghost = openWindow({ show: false, preload: path.join(here, 'preload.cjs'), page: path.join(here, 'rendu', 'index.html') });
      await new Promise((ok) => { ghost.webContents.once('did-finish-load', ok); });
    }
    await engine.apply(next, drawIn(win || ghost));
    win?.webContents.send('state', await publicState());
  } catch (e) {
    dialog.showMessageBox({ type: 'warning', title: 'Hodag', message: 'Le style n’a pas pu être changé.', detail: e.message });
  } finally {
    ghost?.destroy();
    ghost = null;
    if (!win) app.quit();
  }
}

/** Seule la page de l'application a le droit de donner des ordres. */
const ours = (e) => [win, ghost].some((w) => w && e.sender === w.webContents) && e.senderFrame?.parent === null;
// Une erreur attendue doit arriver lisible dans l'interface, pas en trace technique.
const handle = (name, fn) => ipcMain.handle(name, async (e, ...args) => {
  if (!ours(e)) return { error: 'Demande refusée.' };
  try { return { value: await fn(...args) }; } catch (x) { return { error: x.message }; }
});

handle('start-info', async () => ({
  displays: screen.getAllDisplays().map((d) => ({ w: d.bounds.width, h: d.bounds.height, scale: d.scaleFactor, primary: d.id === screen.getPrimaryDisplay().id })),
  state: await publicState(),
  step: wanted(process.argv),
  version: app.getVersion(),
  participation: telemetry.status(),
  hwctrl: !!process.env.APPDATA && existsSync(path.join(process.env.APPDATA, 'HWCTRL')),
}));

async function publicState() {
  const s = await engine.state();
  return { applied: !!s.applied, paused: !!s.paused, config: s.config ? normalize(s.config) : null, previous: s.applied && s.previous ? normalize(s.previous) : null, hasBackup: !!s.backup, outdated: !!s.applied && s.appliedVersion !== app.getVersion() };
}

// Fermer la fenêtre ou passer à autre chose pendant la saisie d'une touche ne doit pas laisser GlazeWM en pause.
let hushed = false;
const hushLock = new AsyncLock();
const hush = (on) => hushLock.acquire(async () => {
  if (on ? hushed : !hushed) return;
  const did = await engine.hush(on);
  hushed = on && did;
}).catch(() => {});
handle('hush', (on) => hush(on === true));

handle('participate', (yes) => {
  if (typeof yes !== 'boolean') throw new Error('Demande refusée.');
  return telemetry.set(yes);
});

handle('changelog', async () => JSON.parse(await fs.readFile(path.join(here, 'changelog.json'), 'utf8')));

// Le numéro et l'empreinte à installer restent ici : la page peut dire « oui », pas choisir quoi.
let update = null;
handle('find-update', async () => {
  update = app.isPackaged ? await findUpdate(app.getVersion(), !!portable) : null;
  return update && { version: update.version, size: update.size, changes: update.changes, current: app.getVersion() };
});
handle('update', async () => {
  if (!update) throw new Error('Aucune mise à jour à installer.');
  const data = await fetchUpdate(update, (pct) => win?.webContents.send('update-progress', pct));
  const next = await engine.exclusive(() => (portable ? placePortable(data, engine.at('maj'), portable) : placeInstaller(data, engine.at('maj'))), { wait: true });
  await hush(false);
  app.releaseSingleInstanceLock(); // la nouvelle version doit pouvoir s'ouvrir pendant que celle-ci se ferme
  launch(next);
  app.quit();
});

handle('preflight', () => engine.preflight());
handle('tools', (config) => neededTools(normalize(config)).map((id) => ({ id, name: TOOLS[id].name, role: TOOLS[id].role, size: TOOLS[id].size })));

/** Fait dessiner les fonds par une de nos pages : il faut un navigateur pour cela. */
const drawIn = (page) => (monitors, config) => new Promise((ok, no) => {
  const done = (e, res) => {
    if (!ours(e)) return;
    stop();
    if (res.error) no(new Error(res.error));
    else ok(res.images.map((i) => ({ id: i.id, data: Buffer.from(i.data) })));
  };
  const timer = setTimeout(() => { stop(); no(new Error('Le dessin du fond d’écran a pris trop de temps.')); }, 90000);
  const stop = () => { clearTimeout(timer); ipcMain.off('rendered', done); };
  ipcMain.on('rendered', done);
  page.webContents.send('render', { config, monitors: monitors.map(({ id, w, h, primary }) => ({ id, w, h, primary })) });
});
const progress = (p) => win?.webContents.send('progress', p);

handle('apply', async (input) => {
  const config = await styles.named(input);
  const { warnings } = await engine.apply(config, drawIn(win), progress);
  // Un style appliqué est un style enregistré.
  const name = await styles.keep(config).then((c) => c.name, (e) => { warnings.push(e.message); return null; });
  return { warnings, name, state: await publicState() };
});
handle('repair', async () => ({ ...(await engine.repair(drawIn(win), progress)), state: await publicState() }));
handle('diagnose', () => engine.diagnose());

/** Tous les styles ; `current` marque celui du bureau en place, toujours présent. */
async function allStyles() {
  const { applied, config } = await engine.state();
  if (applied && config) await styles.keep(config).catch(() => {}); // liste pleine : rien à ajouter
  const now = applied && config ? await styles.find(config) : null;
  return (await styles.list()).map((s) => ({ ...s, current: s.id === now?.id }));
}
handle('styles', allStyles);
handle('save-style', async (config) => { await styles.add(config); return allStyles(); });
handle('remove-style', async (id) => {
  if ((await allStyles()).some((s) => s.id === id && s.current)) throw new Error('Ce style est en place. Applique-en un autre avant de le supprimer.');
  await styles.remove(id);
  return allStyles();
});

handle('tidy-styles', async (last) => {
  if (!Number.isInteger(last) || last < 0) throw new Error('Demande refusée.');
  await styles.tidy(last, (await allStyles()).find((s) => s.current)?.id);
  return allStyles();
});

// Pour choisir une application dans une liste plutôt que de deviner son nom.
const SYSTEM_APPS = /^(\[|system$|registry$|svchost|conhost|csrss|smss|lsass|lsaiso|winlogon|wininit|services|fontdrvhost|dwm$|sihost|taskhostw|ctfmon|runtimebroker|dllhost|wudfhost|audiodg|spoolsv|searchindexer|searchhost|startmenu|shellexperience|textinput|securityhealth|msmpeng|nissrv|wmiprvse|hodag|yasb|glazewm|crashpad|unsecapp|memory compression|secure system|ngciso|applicationframehost|systemsettings|lockapp|useroobe|smartscreen|backgroundtask|widgets|explorer$)/i;
handle('running-apps', () => [...processes()].map((n) => n.replace(/\.exe$/i, '')).filter((n) => !SYSTEM_APPS.test(n)).sort((a, b) => a.localeCompare(b)));

handle('undo', async (removeTools) => {
  const res = await engine.undo({ removeTools: removeTools === true });
  return { ...res, state: await publicState() };
});
handle('stop', () => engine.exclusive(async () => {
  await engine.stop();
  await engine.saveState({ paused: true });
  return { state: await publicState() };
}));
handle('start', async () => {
  const s = await engine.state();
  if (!s.applied) throw new Error('Applique d’abord un rice.');
  return engine.exclusive(async () => {
    await engine.stop();
    await engine.start(normalize(s.config));
    await engine.saveState({ paused: false });
    return { state: await publicState() };
  });
});

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.bmp': 'image/bmp' };
handle('pick-image', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choisir une image', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }] });
  return r.canceled ? null : r.filePaths[0];
});
handle('read-image', async (file) => {
  const clean = normalize({ wallpaper: { kind: 'image', image: file } }).wallpaper.image;
  if (!clean) throw new Error('Cette image ne peut pas être utilisée. Choisis un fichier PNG, JPG ou WebP rangé sur ce PC.');
  const { size } = await fs.stat(clean).catch(() => ({ size: 0 }));
  if (size > 80e6) throw new Error('Cette image est trop lourde. Choisis-en une de moins de 80 Mo.');
  try { return { data: await fs.readFile(clean), type: MIME[path.extname(clean).toLowerCase()] }; } catch { throw new Error('L’image est introuvable. Elle a peut-être été déplacée : choisis-la à nouveau.'); }
});

handle('export', async (config) => {
  const c = withoutLocalImages(config);
  const r = await dialog.showSaveDialog(win, { title: 'Enregistrer ce rice', defaultPath: `${c.name}.riz`, filters: [{ name: 'Rice', extensions: ['riz'] }] });
  if (r.canceled) return null;
  await fs.writeFile(r.filePath, JSON.stringify(c, null, 2));
  return path.basename(r.filePath);
});
handle('import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Ouvrir un rice', properties: ['openFile'], filters: [{ name: 'Rice', extensions: ['riz', 'json'] }] });
  if (r.canceled) return null;
  let data;
  try {
    if ((await fs.stat(r.filePaths[0])).size > 100000) throw new Error(); // un vrai rice pèse 2 Ko
    data = JSON.parse(await fs.readFile(r.filePaths[0], 'utf8'));
  } catch { throw new Error('Ce fichier n’est pas un rice lisible.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.palette !== 'string' || !data.palette.trim()) throw new Error('Ce fichier n’est pas un rice.');
  return normalize(data);
});

handle('open', async (what) => {
  if (Object.hasOwn(LINKS, what)) return shell.openExternal(LINKS[what]);
  const out = engine.outside();
  const dirs = { 'config-glazewm': path.dirname(out.glazewm), 'config-yasb': path.dirname(out.yasb), root: engine.root };
  if (Object.hasOwn(dirs, what)) return shell.openPath(dirs[what]);
  return null;
});
ipcMain.on('chrome', (e, { bg, fg }) => {
  if (ours(e) && isHex(bg) && isHex(fg)) { win.setTitleBarOverlay({ color: bg, symbolColor: fg, height: 52 }); win.setBackgroundColor(bg); }
});
