// Le compagnon : il anime le fond, met le bureau en retrait pendant un jeu, et protège les écrans OLED.
// Lancé par « Hodag.exe --fond », il obéit à %LOCALAPPDATA%\Hodag\fond.json : l'application y écrit le rice, ou { run: false } pour qu'il s'éteigne.
import { app, ipcMain, powerMonitor, screen } from 'electron';
import * as fs from 'node:fs/promises';
import { watch as watchDir } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, wait } from '../engine/files.js';
import { run } from '../engine/windows.js';
import { needsCompanion, normalize, wallpaperFor } from '../shared/model.js';
import { openWindow } from '../window.js';
import { alive, covered, embed, front, ghost, handleOf, setAlpha } from './desktop.js';
import { GameMode, isGame, knownGames } from './games.js';
import { Oled } from './oled.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(process.env.LOCALAPPDATA, 'Hodag');
const order = path.join(root, 'fond.json');
const log = path.join(root, 'fond.log');
/** Le journal repart de zéro au-delà de 100 Ko. */
const note = async (text) => {
  const { size } = await fs.stat(log).catch(() => ({ size: 0 }));
  await fs.writeFile(log, `${new Date().toISOString()} ${text}\n`, { flag: size > 100000 ? 'w' : 'a' }).catch(() => {});
};

app.setPath('userData', path.join(root, 'fond'));
// Une fenêtre logée dans le bureau passe pour cachée aux yeux de Chromium : c'est nous qui décidons des pauses.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.on('window-all-closed', () => {});

let views = [];
let scene = null;
let leaving = false;
let locked = false;

const read = async () => { const o = await readJson(order, null); return o?.run ? normalize(o.config) : null; };

async function load(config) {
  const picture = async (primary) => {
    const wallpaper = wallpaperFor(config.wallpaper, primary);
    return { config: { ...config, wallpaper }, image: wallpaper.kind === 'image' ? await fs.readFile(wallpaper.image).catch(() => null) : null };
  };
  scene = { config, main: await picture(true), others: await picture(false) };
}
const sceneOf = (view) => (view.primary ? scene.main : scene.others);
const play = () => views.forEach((v) => !v.win.isDestroyed() && v.win.webContents.send('scene', sceneOf(v)));

/** Ouvre ou ferme les fenêtres du fond, selon que le rice est animé ou non. */
async function stage() {
  if (scene.config.wallpaper.animate) {
    if (views.length) { play(); return; }
    views = screen.getAllDisplays().map(open);
    await Promise.race([Promise.all(views.map((v) => v.painted)), wait(15000)]);
    await fade(1);
  } else if (views.length) {
    await fade(0);
    const old = views;
    views = [];
    old.forEach((v) => v.win.destroy());
  }
}

async function leave() {
  if (leaving) return;
  leaving = true;
  oled.release();
  await setGame(false);
  await fade(0);
  // Un nouvel ordre a pu arriver pendant le fondu (« Relancer » juste après « Pause »).
  const next = await read();
  if (next) { leaving = false; await load(next); await stage(); await fade(1); return; }
  app.exit(0);
}

async function fade(to) {
  const from = views[0]?.alpha ?? 0;
  for (let i = 1; i <= 45 && views.length; i++) {
    const k = i / 45;
    views.forEach((v) => { v.alpha = from + (to - from) * k * k * (3 - 2 * k); if (alive(v.handle)) setAlpha(v.handle, v.alpha); });
    await wait(16);
  }
}

function open(display) {
  const b = screen.dipToScreenRect(null, display.bounds);
  const win = openWindow({
    ...display.bounds, show: false, frame: false, thickFrame: false, skipTaskbar: true, focusable: false, resizable: false, enableLargerThanScreen: true, hasShadow: false, roundedCorners: false,
    backgroundColor: '#000000', title: 'Hodag',
    preload: path.join(here, 'preload.cjs'), page: path.join(here, 'index.html'), webPreferences: { backgroundThrottling: false },
  });
  const view = { win, bounds: b, primary: display.id === screen.getPrimaryDisplay().id, handle: handleOf(win), alpha: 0, paused: false, pan: null };
  view.painted = new Promise((ok) => { view.done = ok; });
  ghost(view.handle);
  win.showInactive();
  embed(view.handle, b);
  win.webContents.on('render-process-gone', () => restart('la page s’est arrêtée'));
  return view;
}

const viewOf = (e) => views.find((v) => v.win.webContents === e.sender);
ipcMain.on('ready', (e) => { const v = viewOf(e); if (!v) return; if (v.pan !== null) e.sender.send('pan', v.pan); e.sender.send('scene', sceneOf(v)); });
ipcMain.on('painted', (e) => viewOf(e)?.done());
ipcMain.on('failed', async (_e, message) => { await note(message); app.exit(1); }); // l'image fixe reste dessous

const startedAt = Date.now();
async function restart(why) {
  if (leaving) return;
  leaving = true;
  await note(`Relance : ${why}`);
  oled.release();
  await setGame(false);
  // Pas de boucle folle si le problème revient aussitôt.
  await wait(Date.now() - startedAt < 60000 ? 15000 : 2500);
  app.relaunch();
  app.exit(0);
}

// ------------------------------------------------- suivre les bureaux de GlazeWM

let joined = false;
function follow() {
  const ws = new WebSocket('ws://127.0.0.1:6123');
  ws.onopen = () => {
    joined = true;
    ws.send('sub -e workspace_activated');
    ws.send('query monitors');
  };
  ws.onmessage = ({ data }) => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.messageType === 'event_subscription') { ws.send('query monitors'); return; }
    for (const mon of m.data?.monitors || []) {
      const v = views.find((x) => Math.abs(x.bounds.x - mon.x) < 4 && Math.abs(x.bounds.y - mon.y) < 4);
      const list = (mon.children || []).filter((c) => c.type === 'workspace').sort((a, b) => +a.name - +b.name);
      const at = list.findIndex((c) => c.isDisplayed);
      if (!v || at < 0) continue;
      const pan = (at / Math.max(3, list.length - 1)) * 2 - 1;
      if (pan !== v.pan) { v.pan = pan; v.win.webContents.send('pan', pan); }
    }
  };
  ws.onerror = () => {};
  ws.onclose = async () => {
    await wait(2500);
    // « Tout arrêter » au clavier ferme GlazeWM : le fond redevient fixe avec lui.
    if (joined && scene.config.windows.tiling && !(await reachable())) return leave();
    return follow();
  };
}
const reachable = () => new Promise((ok) => { const s = new WebSocket('ws://127.0.0.1:6123'); s.onopen = () => { s.close(); ok(true); }; s.onerror = () => ok(false); });

// ------------------------------------------------------------------ mode jeu

const games = new GameMode();
const oled = new Oled();
let known = new Set();
let unknown = null; // le dernier programme en plein écran que Windows ne connaissait pas
const gameFile = path.join(root, 'jeu.json');
const tool = (...p) => path.join(root, 'apps', ...p);
const glaze = async (...args) => (await run(tool('glazewm', 'cli', 'glazewm.exe'), args, { windowsHide: true, timeout: 6000 })).stdout;
const paused = async () => JSON.parse(await glaze('query', 'paused')).data === true;
const showBar = (on) => run(tool('yasb', 'yasbc.exe'), [on ? 'show-bar' : 'hide-bar'], { windowsHide: true, timeout: 10000 });

/**
 * Pendant un jeu : raccourcis et rangement en pause, barres cachées. Ce qu'on a changé est noté dans un fichier,
 * pour pouvoir le défaire même si le compagnon s'arrête brutalement entre-temps.
 */
let turning = Promise.resolve();
function setGame(on) {
  turning = turning.then(async () => {
    const did = await readJson(gameFile, null);
    if (on && !did) {
      const { windows, bar } = scene.config;
      const next = { paused: windows.tiling && !(await paused()), bar: bar.enabled };
      await fs.writeFile(gameFile, JSON.stringify(next));
      if (next.paused) await glaze('command', 'wm-toggle-pause');
      if (next.bar) await showBar(false);
    } else if (!on && did) {
      await fs.rm(gameFile, { force: true });
      if (did.bar) await showBar(true).catch(() => {});
      if (did.paused && (await paused())) await glaze('command', 'wm-toggle-pause');
    }
  }).catch((e) => note(`Mode jeu : ${e.message}`));
  return turning;
}

function watchGame(ahead) {
  const { system, windows } = scene.config;
  if (ahead.full && ahead.path && ahead.path !== unknown && !known.has(ahead.path.toLowerCase())) {
    unknown = ahead.path; // un jeu tout juste installé : Windows vient peut-être de l'apprendre
    knownGames().then((list) => { known = list; });
  }
  if (games.tick(system.games && isGame(ahead, known, windows.rules))) setGame(games.on);
}

function watch() {
  if (leaving) return;
  const { bar, system } = scene.config;
  const ahead = front(views.length ? views.map((v) => v.bounds) : screen.getAllDisplays().map((d) => screen.dipToScreenRect(null, d.bounds)));
  watchGame(ahead);
  oled.tick({ enabled: system.oled && bar.enabled, autohide: bar.autohide, quiet: games.on });
  if (views.some((v) => !alive(v.handle))) { restart('l’explorateur a redémarré'); return; }
  const hidden = covered(ahead);
  const rest = locked || games.on || powerMonitor.onBatteryPower;
  views.forEach((v, i) => {
    const still = rest || hidden[i];
    if (still !== v.paused) { v.paused = still; v.win.webContents.send('pause', still); }
  });
}

async function main() {
  // L'instance précédente finit peut-être son fondu de sortie.
  for (let i = 0; !app.requestSingleInstanceLock(); i++) { if (i > 12) return app.exit(0); await wait(400); }
  await app.whenReady();
  const config = await read();
  if (!config || !needsCompanion(config)) return app.exit(0);
  await fs.writeFile(path.join(root, 'compagnon.json'), JSON.stringify({ pid: process.pid })); // « Réparer » vérifie qu'il est vivant
  await load(config);
  await setGame(false); // un arrêt brutal en plein jeu a pu laisser la barre cachée
  knownGames().then((list) => { known = list; });
  await stage();
  if (config.windows.tiling) follow();
  setInterval(watch, 1000);
  powerMonitor.on('lock-screen', () => { locked = true; watch(); });
  powerMonitor.on('unlock-screen', () => { locked = false; watch(); });
  let timer;
  const moved = () => { clearTimeout(timer); timer = setTimeout(() => restart('les écrans ont changé'), 1500); };
  screen.on('display-added', moved);
  screen.on('display-removed', moved);
  screen.on('display-metrics-changed', (_e, _d, what) => { if (what.some((x) => x !== 'workArea')) moved(); });
  const obey = async () => {
    const next = await read();
    if (!next || !needsCompanion(next)) return leave();
    if (JSON.stringify(next) === JSON.stringify(scene.config)) return undefined;
    await load(next);
    return stage();
  };
  let soon;
  watchDir(root, (_e, name) => { if (name === path.basename(order)) { clearTimeout(soon); soon = setTimeout(obey, 60); } }).on('error', () => {});
  await obey(); // l'ordre a pu changer pendant le démarrage
  return undefined;
}
main().catch(async (e) => { await note(e.stack || e.message); app.exit(1); });
