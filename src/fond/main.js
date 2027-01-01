// Le compagnon : il anime le fond, met le bureau en retrait pendant un jeu, et protège les écrans OLED.
// Lancé par « Hodag.exe --fond », il obéit à %LOCALAPPDATA%\Hodag\fond.json : l'application y écrit le rice, ou { run: false } pour qu'il s'éteigne.
import { app, ipcMain, powerMonitor, screen } from 'electron';
import * as fs from 'node:fs/promises';
import { watch as watchDir } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, wait, write } from '../engine/files.js';
import { hodagPaths, resolveEnv } from '../engine/paths.js';
import { hodagTelemetry } from '../engine/telemetry.js';
import { needsCompanion, normalize, resolvePalette, wallpaperFor } from '../shared/model.js';
import { openWindow } from '../window.js';
import { alive, covered, embed, front, ghost, handleOf, mouseApi, opaque, setAlpha } from './desktop.js';
import { WindowDrag } from './drag.js';
import { DropPlanner } from './drop.js';
import { GameController } from './game-controller.js';
import { followWorkspaces } from './glazewm.js';
import { Oled } from './oled.js';
import { exposed, paceFor } from './view.js';
import { Zone } from './zone.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const env = resolveEnv();
const paths = hodagPaths(env.root);
/** Le journal repart de zéro au-delà de 100 Ko. */
const note = async (text) => {
  const { size } = await fs.stat(paths.log).catch(() => ({ size: 0 }));
  await fs.writeFile(paths.log, `${new Date().toISOString()} ${text}\n`, { flag: size > 100000 ? 'w' : 'a' }).catch(() => {});
};

app.setPath('userData', paths.at('fond'));
// Une fenêtre logée dans le bureau passe pour cachée aux yeux de Chromium : c'est nous qui décidons des pauses.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.on('window-all-closed', () => {});

let views = [];
let scene = null;
let leaving = false;
let locked = false;

const read = async () => { const o = await readJson(paths.order, null).catch(() => null); return o?.run ? normalize(o.config) : null; };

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

const beat = () => write(paths.companion, JSON.stringify({ pid: process.pid, beat: Date.now() })).catch(() => {});

async function leave() {
  if (leaving) return;
  leaving = true;
  unfollow();
  oled.release();
  await games.setGame(false);
  await fade(0);
  // Un nouvel ordre a pu arriver pendant le fondu (« Relancer » juste après « Pause »).
  const next = await read();
  if (next) { leaving = false; games.reset(); await load(next); await stage(); await fade(1); follow(); return; }
  await fs.rm(paths.companion, { force: true }).catch(() => {});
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
  const view = { win, bounds: b, primary: display.id === screen.getPrimaryDisplay().id, handle: handleOf(win), alpha: 0, pace: 1, pan: null };
  view.painted = new Promise((ok) => { view.done = ok; });
  ghost(view.handle);
  win.showInactive();
  embed(view.handle, b);
  win.webContents.on('render-process-gone', () => restart('la page s’est arrêtée'));
  return view;
}

const viewOf = (e) => views.find((v) => v.win.webContents === e.sender);
ipcMain.on('ready', (e) => { const v = viewOf(e); if (!v) return; if (v.pan !== null) e.sender.send('pan', v.pan); e.sender.send('pace', v.pace); e.sender.send('scene', sceneOf(v)); });
ipcMain.on('painted', (e) => viewOf(e)?.done());
ipcMain.on('failed', async (_e, message) => { await note(message); app.exit(1); }); // l'image fixe reste dessous

const startedAt = Date.now();
async function restart(why) {
  if (leaving) return;
  leaving = true;
  unfollow();
  await note(`Relance : ${why}`);
  oled.release();
  await games.setGame(false);
  // Pas de boucle folle si le problème revient aussitôt.
  await wait(Date.now() - startedAt < 60000 ? 15000 : 2500);
  app.relaunch();
  app.exit(0);
}

// ------------------------------------------------- suivre les bureaux de GlazeWM

function updatePan(monitors) {
  for (const mon of monitors) {
    const v = views.find((x) => Math.abs(x.bounds.x - mon.x) < 4 && Math.abs(x.bounds.y - mon.y) < 4);
    const list = (mon.children || []).filter((c) => c.type === 'workspace').sort((a, b) => +a.name - +b.name);
    const at = list.findIndex((c) => c.isDisplayed);
    if (!v || at < 0) continue;
    const pan = (at / Math.max(3, list.length - 1)) * 2 - 1;
    if (pan !== v.pan && !v.win.isDestroyed()) { v.pan = pan; v.win.webContents.send('pan', pan); }
  }
}

// Les fenêtres rangées par GlazeWM : les seules qu'on tire à la souris.
let owned = new Set();
const handles = (n) => (n.type === 'window' ? [Number(n.handle)] : (n.children || []).flatMap(handles));

let follower = null;
let arrangeMemory = null;
const unfollow = () => {
  if (!follower) return;
  arrangeMemory = follower.stop() ?? null;
  follower = null;
};
let second; // GlazeWM annonce le changement avant d'avoir fini de montrer les fenêtres : on regarde deux fois
function follow() {
  if (!scene.config.windows.tiling) { arrangeMemory = null; return; }
  follower ??= followWorkspaces({
    onMonitors: (monitors) => { owned = new Set(monitors.flatMap(handles)); updatePan(monitors); look(); clearTimeout(second); second = setTimeout(() => look(), 150); }, isTiling: () => scene.config.windows.tiling, isGrid: () => scene.config.windows.tiling && scene.config.windows.layout === 'grid',
    onClosed: () => { follower = null; leave(); },
    memory: arrangeMemory,
  });
  arrangeMemory = null;
  follower.refresh();
}

// ------------------------------------------------------------------ mode jeu

const oled = new Oled();
const games = new GameController({ paths, getConfig: () => scene.config, onNote: note });

const planner = new DropPlanner({
  ask: (text) => follower?.ask(text) ?? Promise.resolve({ success: false }), gap: () => scene.config.windows.gap, rectOf: mouseApi.rectOf, place: mouseApi.place,
});
const zone = new Zone(() => ({ color: resolvePalette(scene.config).accent, corners: scene.config.windows.corners }));
const drag = new WindowDrag({
  planner, zone, onError: (e) => note(e.stack || e.message),
  api: mouseApi, mods: () => scene.config.mod.split('+'), owns: (h) => owned.has(h), onHold: (on) => follower?.hold(on),
  ready: () => !leaving && !locked && !games.on && scene.config.windows.tiling && scene.config.windows.drag,
});

function watch() {
  if (leaving) return;
  const { bar, system } = scene.config;
  const ahead = front(views.length ? views.map((v) => v.bounds) : screen.getAllDisplays().map((d) => screen.dipToScreenRect(null, d.bounds)));
  games.tick(ahead);
  oled.tick({ enabled: system.oled && bar.enabled, autohide: bar.autohide, quiet: games.on });
  if (views.some((v) => !alive(v.handle))) { restart('l’explorateur a redémarré'); return; }
  look(ahead);
}

// Un terminal très transparent laisse voir le fond, sans que Windows le sache.
const seeThrough = (cls) => cls === 'CASCADIA_HOSTING_WINDOW_CLASS' && scene.config.terminal.opacity < 75;

/** Règle le rythme de chaque écran sur ce qu'on y voit du fond. Aussi à chaque geste dans GlazeWM : un bureau qui se découvre s'anime aussitôt. */
function look(ahead = null) {
  if (leaving || !views.length) return;
  const rest = locked || games.on || powerMonitor.onBatteryPower;
  const hidden = rest || covered(ahead || front(views.map((v) => v.bounds)));
  const windows = rest ? [] : opaque(seeThrough);
  views.forEach((v, i) => {
    const pace = rest || hidden[i] ? 0 : paceFor(exposed(v.bounds, windows));
    if (pace !== v.pace && !v.win.isDestroyed()) { v.pace = pace; v.win.webContents.send('pace', pace); }
  });
}

async function main() {
  // L'instance précédente finit peut-être son fondu de sortie.
  for (let i = 0; !app.requestSingleInstanceLock(); i++) { if (i > 12) return app.exit(0); await wait(400); }
  await app.whenReady();
  const config = await read();
  if (!config || !needsCompanion(config)) return app.exit(0);
  await beat(); // « Réparer » vérifie qu'il est vivant (PID et battement daté)
  await load(config);
  await games.setGame(false); // un arrêt brutal en plein jeu a pu laisser la barre cachée
  games.refreshKnown();
  await stage();
  follow();
  drag.start();
  setInterval(watch, 1000);
  setInterval(beat, 30_000).unref();
  // Un bureau en place sert tous les jours, même si l'application n'est plus ouverte. N'envoie rien sans accord.
  hodagTelemetry({ root: env.root, version: app.getVersion(), live: app.isPackaged && !env.dry }).start();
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
    follow();
    return stage();
  };
  let soon;
  watchDir(paths.root, (_e, name) => { if (name === path.basename(paths.order)) { clearTimeout(soon); soon = setTimeout(obey, 60); } }).on('error', () => {});
  await obey(); // l'ordre a pu changer pendant le démarrage
  return undefined;
}
main().catch(async (e) => { await note(e.stack || e.message); app.exit(1); });
