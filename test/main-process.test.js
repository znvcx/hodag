// Le processus principal : fenêtre, style suivant, dessin des fonds, mises à jour et ordres reçus de la page.
// Electron, le moteur, les fichiers et Windows sont des doublures : rien n'est touché sur l'ordinateur.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { AsyncLock } from '../src/engine/lock.js';
import { normalize } from '../src/shared/model.js';

const src = path.resolve(import.meta.dirname, '..', 'src');
const mainUrl = pathToFileURL(path.join(src, 'main.js')).href;
const DATA = 'C:\\essai\\Hodag';
const at = (...p) => path.join(DATA, ...p);

// Chaque test charge son propre exemplaire de main.js, avec ses propres doublures.
const worlds = (globalThis.__mainProcessStubs = []);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const n = context.parentURL?.startsWith(`${mainUrl}?`) ? context.parentURL.slice(mainUrl.length + 1) : null;
    return n !== null && worlds[n][specifier] ? { url: `stub:${n}:${specifier}`, shortCircuit: true } : next(specifier, context);
  },
  load(url, context, next) {
    const [, n, specifier] = /^stub:(\d+):(.+)$/.exec(url) || [];
    if (!specifier) return next(url, context);
    const source = Object.keys(worlds[n][specifier]).map((k) => `export const ${k} = globalThis.__mainProcessStubs[${n}][${JSON.stringify(specifier)}].${k};`).join('\n');
    return { format: 'module', shortCircuit: true, source };
  },
});
test.after(() => hooks.deregister());

const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((ok) => { setImmediate(ok); }); };
const page = (sender) => ({ sender, senderFrame: { parent: null } });

const NORD = { name: 'Fjord', palette: 'nord' };
const NEXT = normalize({ name: 'Dune', palette: 'hodag' });

/** Charge main.js. `log` garde, dans l'ordre, tout ce qu'il demande au reste du monde. */
async function boot(t, { argv = [], self = null, packaged = false, first = true, area = { width: 1920, height: 1080 }, resume = async () => {}, state = {} } = {}) {
  const before = { argv: process.argv, self: process.env.PORTABLE_EXECUTABLE_FILE, appdata: process.env.APPDATA };
  const putBack = (k, v) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  t.after(() => { process.argv = before.argv; putBack('PORTABLE_EXECUTABLE_FILE', before.self); putBack('APPDATA', before.appdata); });
  process.argv = ['Hodag.exe', ...argv];
  putBack('PORTABLE_EXECUTABLE_FILE', self ?? undefined);

  const log = [];
  const note = (name, ...args) => { log.push([name, ...args]); };
  const w = {
    log, state, windows: [], handlers: new Map(), app: new EventEmitter(), ipc: new EventEmitter(), screen: new EventEmitter(),
    styles: { list: [], current: null, next: null }, files: new Map(), exists: () => false,
    open: { canceled: true, filePaths: [] }, save: { canceled: true, filePath: '' },
    found: null, fetchUpdate: async () => 'octets',
  };
  w.names = () => log.map(([n]) => n);
  w.of = (name) => log.filter(([n]) => n === name).map(([, ...args]) => args);
  w.win = () => w.windows.at(-1);
  w.call = (name, ...args) => w.handlers.get(name)(page(w.win().webContents), ...args);
  w.again = async (...args) => { w.app.emit('second-instance', {}, ['Hodag.exe', ...args]); await settle(); };

  Object.assign(w.app, {
    requestSingleInstanceLock: () => first, whenReady: async () => {}, getVersion: () => '2.0.0', isPackaged: packaged,
    quit: () => note('quit'), releaseSingleInstanceLock: () => note('release'),
  });
  w.ipc.handle = (name, fn) => w.handlers.set(name, fn);
  Object.assign(w.screen, {
    getPrimaryDisplay: () => ({ id: 2, workAreaSize: area }),
    getAllDisplays: () => [{ id: 1, bounds: { width: 2560, height: 1440 }, scaleFactor: 1.5 }, { id: 2, bounds: { width: 1920, height: 1080 }, scaleFactor: 1 }],
  });

  class Engine {
    constructor(options) { w.engine = this; this.options = options; this.root = DATA; this.lock = new AsyncLock(); this.screens = null; }
    get busy() { return this.lock.locked; }
    at(...p) { return at(...p); }
    exclusive(body, { wait = false } = {}) { return wait ? this.lock.acquire(body) : this.lock.tryAcquire(body); }
    resume(replace) { note('resume', replace); return resume(); }
    async state() { return { ...w.state }; }
    async saveState(patch) { note('saveState', patch, this.busy); Object.assign(w.state, patch); }
    async stop() { note('stop', this.busy); }
    async start(config) { note('start', config, this.busy); }
    async apply(config) { note('apply', config); return { warnings: [] }; }
    async repair() { note('repair'); return { warnings: [], checks: [] }; }
    async undo(options) { note('undo', options); w.state = {}; return { warnings: ['diaporama'] }; }
    async hush(on) { note('hush', on); return true; }
    async diagnose() { note('diagnose'); return []; }
  }
  class Styles {
    async keep(config) { note('keep', config); return config; }
    async after(config) { note('after', config); return w.styles.next; }
    async named(config) { note('named', config); return normalize({ ...config, name: 'Lagune' }); }
    async find() { return w.styles.current; }
    async list() { return w.styles.list; }
  }
  w.Styles = Styles.prototype;

  const openWindow = (options) => {
    const win = new EventEmitter();
    Object.assign(win, { options, webContents: new EventEmitter(), sent: [], show: () => note('show'), restore: () => note('restore'), focus: () => note('focus'), destroy: () => note('destroy', win) });
    win.webContents.send = (...args) => { win.sent.push(args); };
    w.windows.push(win);
    note('openWindow');
    return win;
  };

  const n = worlds.push({
    electron: {
      app: w.app, ipcMain: w.ipc, screen: w.screen, shell: {}, Menu: { setApplicationMenu() {} },
      dialog: {
        showMessageBox: async (...args) => note('message', ...args),
        showOpenDialog: async (...args) => { note('openDialog', ...args); return w.open; },
        showSaveDialog: async (...args) => { note('saveDialog', ...args); return w.save; },
      },
    },
    'node:fs': { existsSync: (f) => w.exists(f) },
    'node:fs/promises': { stat: async () => ({ size: 1 }), readFile: async () => '{}', writeFile: async (f, data) => { w.files.set(f, data); } },
    './engine/engine.js': { Engine },
    './engine/paths.js': { resolveEnv: () => ({ dry: true, home: 'C:\\essai\\home', local: 'C:\\essai' }) },
    './engine/styles.js': { Styles },
    './engine/telemetry.js': { hodagTelemetry: () => ({ start: () => note('telemetry'), status: () => 'à demander', set: (v) => v }) },
    './engine/tools.js': { TOOLS: {}, neededTools: () => [] },
    './engine/update.js': {
      replaced: (list) => list.find((a) => a.startsWith('--remplace='))?.slice(11) || null,
      findUpdate: async (...args) => { note('findUpdate', ...args); return w.found; },
      fetchUpdate: (...args) => { note('fetchUpdate', args[0]); return w.fetchUpdate(...args); },
      placeInstaller: async (...args) => { note('placeInstaller', ...args); return { exe: 'installation' }; },
      placePortable: async (...args) => { note('placePortable', ...args); return { exe: 'portable' }; },
      sweep: (dir) => note('sweep', dir),
      takePlace: async (...args) => note('takePlace', ...args),
    },
    './engine/windows.js': { launch: (what) => note('launch', what), processes: () => new Set() },
    './window.js': { command: (_app, ...args) => ({ exe: 'Hodag.exe', args }), openWindow },
  }) - 1;
  await import(`${mainUrl}?${n}`);
  await settle();
  return w;
}

/** Ouvert, prêt, et le journal vide : ce qui suit ne vient que du test. */
async function opened(t, options) {
  const w = await boot(t, options);
  w.log.length = 0;
  return w;
}

// ------------------------------------------------------------------ fenêtre

test('fenêtre : taille bornée, montrée seulement une fois prête', async (t) => {
  const w = await boot(t);
  assert.equal(w.windows.length, 1);
  const { options } = w.win();
  assert.deepEqual([options.width, options.height, options.minWidth, options.minHeight], [1560, 960, 480, 400]);
  assert.equal(options.title, 'Hodag - Personnalisation');
  assert.equal(options.show, false);
  assert.equal(options.page, path.join(src, 'ui', 'index.html'));
  assert.equal(options.preload, path.join(src, 'preload.cjs'));
  assert.equal(w.of('show').length, 0);
  w.win().emit('ready-to-show');
  assert.equal(w.of('show').length, 1);
});

test('fenêtre : sur un petit écran, une marge de 60 reste libre', async (t) => {
  const w = await boot(t, { area: { width: 1366, height: 728 } });
  assert.deepEqual([w.win().options.width, w.win().options.height], [1306, 668]);
});

test('fermeture : refusée et expliquée pendant une opération, libre sinon', async (t) => {
  const w = await opened(t);
  let prevented = 0;
  const event = { preventDefault: () => { prevented++; } };
  w.win().emit('close', event);
  assert.equal(prevented, 0);
  assert.deepEqual(w.log, []);

  let finish;
  const work = w.engine.exclusive(() => new Promise((ok) => { finish = ok; }));
  await settle();
  w.win().emit('close', event);
  assert.equal(prevented, 1);
  const [[parent, box]] = w.of('message');
  assert.equal(parent, w.win());
  assert.equal(box.type, 'info');
  assert.equal(box.message, 'Une opération est en cours.');
  assert.match(box.detail, /Attends la fin/);

  finish();
  await work;
  w.win().emit('close', event);
  assert.equal(prevented, 1);
  assert.equal(w.of('message').length, 1);
});

test('seconde ouverture : ramène la fenêtre, va à l’étape demandée, rouvre si elle est fermée', async (t) => {
  const w = await opened(t);
  const win = w.win();
  await w.again();
  assert.deepEqual(w.names(), ['restore', 'focus']);
  assert.deepEqual(win.sent, []);

  await w.again('--etape=raccourcis');
  assert.deepEqual(w.names(), ['restore', 'focus', 'restore', 'focus']);
  assert.deepEqual(win.sent, [['go', 'raccourcis']]);
  assert.equal(w.windows.length, 1);

  win.emit('closed');
  w.log.length = 0;
  await w.again();
  assert.deepEqual(w.names(), ['openWindow']);
  assert.equal(w.windows.length, 2);
});

test('déjà ouvert ailleurs : se ferme sans rien démarrer', async (t) => {
  const w = await boot(t, { first: false, packaged: true });
  assert.deepEqual(w.names(), ['quit']);
});

// ---------------------------------------------------------------- démarrage

test('démarrage : tout changement d’écran périme ce que le moteur en savait', async (t) => {
  const w = await opened(t);
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    w.engine.screens = Promise.resolve({ monitors: [] });
    w.screen.emit(event);
    assert.equal(w.engine.screens, null, event);
  }
});

test('démarrage : range les restes de mise à jour seulement dans le programme installé', async (t) => {
  const packaged = await boot(t, { packaged: true });
  assert.deepEqual(packaged.of('sweep'), [[at('maj')]]);
  assert.equal(packaged.of('resume')[0][0], null);
  assert.equal(packaged.of('telemetry').length, 1);
  const source = await boot(t);
  assert.equal(source.of('sweep').length, 0);
});

test('démarrage après mise à jour portable : prend la place de l’ancien fichier', async (t) => {
  const w = await boot(t, { packaged: true, self: 'C:\\tmp\\neuf.exe', argv: ['--remplace=D:\\Hodag.exe'] });
  assert.equal(process.env.PORTABLE_EXECUTABLE_FILE, 'D:\\Hodag.exe');
  assert.equal(w.of('sweep').length, 0, 'le fichier en cours vient de ce dossier');
  await w.of('resume')[0][0]();
  assert.deepEqual(w.of('takePlace'), [['C:\\tmp\\neuf.exe', 'D:\\Hodag.exe']]);
});

test('démarrage : une reprise ratée n’est signalée qu’après une mise à jour, et l’application s’ouvre', async (t) => {
  const resume = async () => { throw new Error('remplacement impossible'); };
  const updated = await boot(t, { resume, self: 'C:\\tmp\\neuf.exe', argv: ['--remplace=D:\\Hodag.exe'] });
  assert.deepEqual(updated.of('message'), [[{ type: 'warning', message: 'remplacement impossible' }]]);
  assert.equal(updated.windows.length, 1);
  const plain = await boot(t, { resume });
  assert.equal(plain.of('message').length, 0);
  assert.equal(plain.windows.length, 1);
});

// ------------------------------------------------------------- style suivant

test('style suivant, application fermée : attend la reprise et la page, applique, puis se ferme', async (t) => {
  let resumed;
  const w = await boot(t, { argv: ['--style=suivant'], state: { applied: true, config: NORD }, resume: () => new Promise((ok) => { resumed = ok; }) });
  w.styles.next = NEXT;
  assert.equal(w.of('keep').length, 0, 'la reprise n’est pas finie');
  assert.equal(w.windows.length, 0);
  resumed();
  await settle();

  assert.equal(w.windows.length, 1);
  const ghost = w.win();
  assert.equal(ghost.options.show, false);
  assert.equal(ghost.options.page, path.join(src, 'rendu', 'index.html'));
  assert.equal(ghost.options.preload, path.join(src, 'preload.cjs'));
  assert.equal(w.of('apply').length, 0, 'la page n’est pas encore chargée');

  ghost.webContents.emit('did-finish-load');
  await settle();
  assert.deepEqual(w.names().filter((n) => n !== 'resume' && n !== 'telemetry'), ['keep', 'after', 'openWindow', 'apply', 'destroy', 'quit']);
  assert.deepEqual(w.of('keep'), [[NORD]]);
  assert.deepEqual(w.of('after'), [[normalize(NORD)]]);
  assert.deepEqual(w.of('apply'), [[NEXT]]);
  assert.equal(w.of('destroy')[0][0], ghost);
});

test('style suivant, application fermée : la page cachée dessine le fond', async (t) => {
  const w = await boot(t, { state: { applied: true, config: NORD } });
  w.win().emit('closed');
  w.styles.next = NEXT;
  let images;
  w.engine.apply = async (config, draw) => { images = await draw([{ id: 'A', w: 10, h: 20, primary: true }], config); };
  await w.again('--style=suivant');
  const ghost = w.win();
  ghost.webContents.emit('did-finish-load');
  await settle();
  assert.deepEqual(ghost.sent, [['render', { config: NEXT, monitors: [{ id: 'A', w: 10, h: 20, primary: true }] }]]);
  w.ipc.emit('rendered', page(ghost.webContents), { images: [{ id: 'A', data: new Uint8Array([7]) }] });
  await settle();
  assert.deepEqual(images, [{ id: 'A', data: Buffer.from([7]) }]);
  assert.deepEqual(w.of('message'), []);
  assert.equal(w.of('quit').length, 1);

  // La page détruite a été oubliée : le changement suivant en ouvre une neuve.
  await w.again('--style=suivant');
  assert.notEqual(w.win(), ghost);
});

test('style suivant, application ouverte : dessine dans la fenêtre, la prévient et la laisse ouverte', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD, appliedVersion: '2.0.0' } });
  w.styles.next = NEXT;
  w.engine.apply = async (config, draw) => {
    const images = draw([{ id: 'A', w: 1, h: 1, primary: true }], config);
    w.ipc.emit('rendered', page(w.win().webContents), { images: [] });
    await images;
    w.state.config = config;
  };
  await w.again('--style=suivant');
  assert.equal(w.windows.length, 1);
  assert.deepEqual(w.win().sent.map(([n]) => n), ['render', 'state']);
  assert.deepEqual(w.win().sent[1][1], { applied: true, paused: false, config: NEXT, previous: null, hasBackup: false, outdated: false });
  assert.deepEqual(w.names(), ['keep', 'after']);
});

test('style suivant : ignoré pendant une opération', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.styles.next = NEXT;
  w.win().emit('closed');
  let finish;
  const work = w.engine.exclusive(() => new Promise((ok) => { finish = ok; }));
  await w.again('--style=suivant');
  assert.deepEqual(w.log, []);
  finish();
  await work;
});

test('style suivant sans autre style, fenêtre ouverte : montre « Mon bureau »', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  await w.again('--style=suivant');
  assert.deepEqual(w.names(), ['keep', 'after', 'restore', 'focus']);
  assert.deepEqual(w.win().sent, [['go', 'bureau']]);
});

test('style suivant sans bureau en place : ouvre l’application sur « Mon bureau »', async (t) => {
  for (const state of [{}, { applied: false, config: NORD }, { applied: true, config: null }]) {
    const w = await boot(t, { argv: ['--style=suivant'], state });
    w.styles.next = NEXT;
    for (const name of ['keep', 'after', 'apply', 'quit', 'message']) assert.equal(w.of(name).length, 0, name);
    assert.equal(w.windows.length, 1);
    assert.equal(w.win().options.page, path.join(src, 'ui', 'index.html'));
    assert.equal((await w.call('start-info')).value.step, 'bureau');
  }
});

test('style suivant : un échec est expliqué, et la fenêtre ouverte reste utilisable', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.styles.next = NEXT;
  w.engine.apply = async () => { throw new Error('disque plein'); };
  await w.again('--style=suivant');
  assert.deepEqual(w.of('message'), [[{ type: 'warning', title: 'Hodag', message: 'Le style n’a pas pu être changé.', detail: 'disque plein' }]]);
  assert.equal(w.of('quit').length, 0);
  assert.deepEqual(w.win().sent, []);
});

test('style suivant : un échec, application fermée, ne laisse pas de page cachée', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.win().emit('closed');
  w.styles.next = NEXT;
  w.engine.apply = async () => { throw new Error('disque plein'); };
  await w.again('--style=suivant');
  w.win().webContents.emit('did-finish-load');
  await settle();
  assert.equal(w.of('message')[0][0].detail, 'disque plein');
  assert.deepEqual(w.of('destroy'), [[w.win()]]);
});

test('style suivant : ne remplace pas un bureau qui n’a pas pu être gardé', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.styles.next = NEXT;
  w.Styles.keep = async () => { throw new Error('liste pleine'); };
  await w.again('--style=suivant');
  assert.equal(w.of('apply').length, 0);
  assert.equal(w.of('message')[0][0].detail, 'liste pleine');
});

// ------------------------------------------------------------ droits et état

test('ordres : seule la page principale d’une de nos fenêtres est écoutée', async (t) => {
  const w = await opened(t);
  const { webContents } = w.win();
  const ask = w.handlers.get('undo');
  for (const event of [page({}), { sender: webContents, senderFrame: { parent: {} } }, { sender: webContents, senderFrame: null }, { sender: webContents }]) {
    assert.deepEqual(await ask(event, true), { error: 'Demande refusée.' });
  }
  w.win().emit('closed');
  assert.deepEqual(await ask(page(webContents), true), { error: 'Demande refusée.' });
  assert.deepEqual(w.log, []);
});

test('ordres : une erreur arrive à la page sous forme de message', async (t) => {
  const w = await opened(t);
  assert.deepEqual(await w.call('diagnose'), { value: [] });
  w.engine.diagnose = async () => { throw new Error('illisible'); };
  assert.deepEqual(await w.call('diagnose'), { error: 'illisible' });
  w.engine.diagnose = () => { throw new Error('tout de suite'); };
  assert.deepEqual(await w.call('diagnose'), { error: 'tout de suite' });
});

test('start-info : écrans, étape, version, participation et état', async (t) => {
  const w = await opened(t, { argv: ['--etape=fond'] });
  process.env.APPDATA = 'C:\\essai\\roaming';
  const asked = [];
  w.exists = (f) => { asked.push(f); return true; };
  assert.deepEqual(await w.call('start-info'), { value: {
    displays: [{ w: 2560, h: 1440, scale: 1.5, primary: false }, { w: 1920, h: 1080, scale: 1, primary: true }],
    state: { applied: false, paused: false, config: null, previous: null, hasBackup: false, outdated: false },
    step: 'fond', version: '2.0.0', participation: 'à demander', hwctrl: true,
  } });
  assert.deepEqual(asked, [path.join('C:\\essai\\roaming', 'HWCTRL')]);

  w.exists = () => false;
  assert.equal((await w.call('start-info')).value.hwctrl, false);
  delete process.env.APPDATA;
  w.exists = () => true;
  assert.equal((await w.call('start-info')).value.hwctrl, false);
});

test('start-info : sans étape demandée, la page n’en reçoit pas', async (t) => {
  const w = await opened(t);
  assert.equal((await w.call('start-info')).value.step, null);
});

test('état public : réglages remis au propre, précédent et version selon le bureau en place', async (t) => {
  const w = await opened(t);
  const read = async (state) => { w.state = state; return (await w.call('start-info')).value.state; };
  const previous = { name: 'Avant', palette: 'hodag' };
  assert.deepEqual(await read({ applied: true, paused: true, config: NORD, previous, backup: { files: {} }, appliedVersion: '1.9.0' }),
    { applied: true, paused: true, config: normalize(NORD), previous: normalize(previous), hasBackup: true, outdated: true });
  assert.deepEqual(await read({ applied: true, config: NORD, appliedVersion: '2.0.0' }),
    { applied: true, paused: false, config: normalize(NORD), previous: null, hasBackup: false, outdated: false });
  // Bureau d'origine remis : les réglages restent, rien à rejouer ni à mettre à jour.
  assert.deepEqual(await read({ applied: false, config: NORD, previous, appliedVersion: '1.9.0' }),
    { applied: false, paused: false, config: normalize(NORD), previous: null, hasBackup: false, outdated: false });
});

// ------------------------------------------------------- raccourcis suspendus

test('hush : n’agit qu’au changement, et seulement sur un vrai « oui »', async (t) => {
  const w = await opened(t);
  await w.call('hush', false);
  await w.call('hush', 'oui');
  assert.deepEqual(w.of('hush'), []);
  await w.call('hush', true);
  await w.call('hush', true);
  assert.deepEqual(w.of('hush'), [[true]]);
  await w.call('hush', false);
  await w.call('hush', false);
  assert.deepEqual(w.of('hush'), [[true], [false]]);
  await w.call('hush', true);
  assert.deepEqual(w.of('hush'), [[true], [false], [true]]);
});

test('hush : une pause refusée ou ratée n’est pas tenue pour faite', async (t) => {
  const w = await opened(t);
  const asked = [];
  w.engine.hush = async (on) => { asked.push(on); return false; };
  await w.call('hush', true);
  await w.call('hush', false);
  assert.deepEqual(asked, [true], 'rien à relancer');
  w.engine.hush = async (on) => { asked.push(on); throw new Error('muet'); };
  assert.deepEqual(await w.call('hush', true), { value: undefined });
  w.engine.hush = async (on) => { asked.push(on); return true; };
  await w.call('hush', true);
  assert.deepEqual(asked, [true, true, true]);
});

test('hush : les demandes se suivent sans se croiser', async (t) => {
  const w = await opened(t);
  const seen = [];
  let release;
  w.engine.hush = async (on) => { seen.push(on); if (on) await new Promise((ok) => { release = ok; }); return true; };
  const on = w.call('hush', true);
  const off = w.call('hush', false);
  await settle();
  assert.deepEqual(seen, [true]);
  release();
  await Promise.all([on, off]);
  assert.deepEqual(seen, [true, false]);
});

test('dernière fenêtre fermée : rend la main à GlazeWM avant de quitter', async (t) => {
  const w = await opened(t);
  await w.call('hush', true);
  w.app.emit('window-all-closed');
  await settle();
  assert.deepEqual(w.log, [['hush', true], ['hush', false], ['quit']]);
});

// ------------------------------------------------------------- mises à jour

const UPDATE = { name: 'Hodag 2.1.0', version: '2.1.0', size: 42, changes: ['Mieux'], sha256: 'a'.repeat(64), url: 'https://exemple.invalid/h.exe' };

test('mise à jour : rien à chercher hors du programme installé', async (t) => {
  const w = await opened(t);
  w.found = UPDATE;
  assert.deepEqual(await w.call('find-update'), { value: null });
  assert.deepEqual(await w.call('update'), { error: 'Aucune mise à jour à installer.' });
  assert.deepEqual(w.log, []);
});

test('mise à jour installée : télécharge, pose, rend la main, puis relance, dans cet ordre', async (t) => {
  const w = await opened(t, { packaged: true });
  w.found = UPDATE;
  assert.deepEqual(await w.call('find-update'), { value: { version: '2.1.0', size: 42, changes: ['Mieux'], current: '2.0.0' } });
  assert.deepEqual(w.of('findUpdate'), [['2.0.0', false]]);
  await w.call('hush', true);
  w.log.length = 0;
  w.fetchUpdate = async (_u, progress) => { progress(50); return 'octets'; };
  assert.equal((await w.call('update', { url: 'https://ailleurs.invalid' })).error, undefined);
  assert.deepEqual(w.log, [['fetchUpdate', UPDATE], ['placeInstaller', 'octets', at('maj')], ['hush', false], ['release'], ['launch', { exe: 'installation' }], ['quit']]);
  assert.deepEqual(w.win().sent, [['update-progress', 50]]);
});

test('mise à jour portable : vise le fichier lancé par l’utilisateur', async (t) => {
  const w = await opened(t, { packaged: true, self: 'D:\\Hodag.exe' });
  w.found = UPDATE;
  await w.call('find-update');
  assert.deepEqual(w.of('findUpdate'), [['2.0.0', true]]);
  await w.call('update');
  assert.deepEqual(w.of('placePortable'), [['octets', at('maj'), 'D:\\Hodag.exe']]);
  assert.equal(w.of('placeInstaller').length, 0);
  assert.deepEqual(w.of('launch'), [[{ exe: 'portable' }]]);
});

test('mise à jour : un téléchargement raté laisse l’application ouverte', async (t) => {
  const w = await opened(t, { packaged: true });
  w.found = UPDATE;
  await w.call('find-update');
  w.fetchUpdate = async () => { throw new Error('empreinte différente'); };
  assert.deepEqual(await w.call('update'), { error: 'empreinte différente' });
  assert.deepEqual(w.names(), ['findUpdate', 'fetchUpdate']);
});

test('mise à jour : attend la fin de l’opération en cours au lieu d’échouer', async (t) => {
  const w = await opened(t, { packaged: true });
  w.found = UPDATE;
  await w.call('find-update');
  let finish;
  const work = w.engine.exclusive(() => new Promise((ok) => { finish = ok; }));
  const updating = w.call('update');
  await settle();
  assert.deepEqual(w.names(), ['findUpdate', 'fetchUpdate']);
  finish();
  await work;
  assert.equal((await updating).error, undefined);
  assert.deepEqual(w.names().slice(2), ['placeInstaller', 'release', 'launch', 'quit']);
});

test('mise à jour : une recherche sans résultat oublie la précédente', async (t) => {
  const w = await opened(t, { packaged: true });
  w.found = UPDATE;
  await w.call('find-update');
  w.found = null;
  assert.deepEqual(await w.call('find-update'), { value: null });
  assert.deepEqual(await w.call('update'), { error: 'Aucune mise à jour à installer.' });
  assert.equal(w.of('fetchUpdate').length, 0);
});

// ---------------------------------------------------------- dessin des fonds

/** Lance « apply » jusqu'à la demande de dessin. `result` : ce que le moteur a reçu, image ou erreur. */
async function drawing(t) {
  const w = await opened(t);
  const box = { w };
  w.engine.apply = async (config, draw) => {
    box.result = await draw([{ id: 'A', x: 5, y: 6, w: 10, h: 20, primary: true, secret: 1 }, { id: 'B', w: 30, h: 40, primary: false }], config);
    return { warnings: [] };
  };
  box.answer = w.call('apply', NORD);
  await settle();
  return box;
}

test('dessin : demande l’essentiel à la page et rend ses images au moteur', async (t) => {
  const d = await drawing(t);
  const { w } = d;
  assert.deepEqual(w.win().sent, [['render', { config: normalize({ ...NORD, name: 'Lagune' }), monitors: [{ id: 'A', w: 10, h: 20, primary: true }, { id: 'B', w: 30, h: 40, primary: false }] }]]);
  w.ipc.emit('rendered', page({}), { error: 'intrus' });
  w.ipc.emit('rendered', { sender: w.win().webContents, senderFrame: { parent: {} } }, { images: [] });
  await settle();
  assert.equal(d.result, undefined);
  assert.equal(w.ipc.listenerCount('rendered'), 1);

  w.ipc.emit('rendered', page(w.win().webContents), { images: [{ id: 'A', data: new Uint8Array([1, 2]), extra: 1 }, { id: 'B', data: new Uint8Array([3]) }] });
  assert.equal((await d.answer).error, undefined);
  assert.deepEqual(d.result, [{ id: 'A', data: Buffer.from([1, 2]) }, { id: 'B', data: Buffer.from([3]) }]);
  assert.ok(Buffer.isBuffer(d.result[0].data));
  assert.equal(w.ipc.listenerCount('rendered'), 0);
});

test('dessin : l’erreur de la page arrête l’application du style', async (t) => {
  const d = await drawing(t);
  d.w.ipc.emit('rendered', page(d.w.win().webContents), { error: 'WebGL absent' });
  assert.deepEqual(await d.answer, { error: 'WebGL absent' });
  assert.equal(d.w.ipc.listenerCount('rendered'), 0);
  assert.equal(d.w.of('keep').length, 0);
});

test('dessin : abandonne au bout de 90 secondes, pas avant', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const d = await drawing(t);
  t.mock.timers.tick(89999);
  await settle();
  assert.equal(d.w.ipc.listenerCount('rendered'), 1);
  t.mock.timers.tick(1);
  assert.deepEqual(await d.answer, { error: 'Le dessin du fond d’écran a pris trop de temps.' });
  assert.equal(d.w.ipc.listenerCount('rendered'), 0);
});

test('dessin : une fois rendu, le délai ne court plus', async (t) => {
  const timers = new Set();
  const { setTimeout: set, clearTimeout: clear } = globalThis;
  t.mock.method(globalThis, 'setTimeout', (fn, ms, ...args) => { const id = set(fn, ms, ...args); if (ms === 90000) timers.add(id); return id; });
  t.mock.method(globalThis, 'clearTimeout', (id) => { timers.delete(id); clear(id); });
  const d = await drawing(t);
  assert.equal(timers.size, 1);
  d.w.ipc.emit('rendered', page(d.w.win().webContents), { images: [] });
  await d.answer;
  assert.equal(timers.size, 0);
});

// ---------------------------------------------------- appliquer, annuler, etc.

test('appliquer : nomme, applique, enregistre, et suit la progression', async (t) => {
  const w = await opened(t);
  const named = normalize({ ...NORD, name: 'Lagune' });
  w.engine.apply = async (config, _draw, progress) => {
    w.log.push(['apply', config]);
    progress({ id: 'config', status: 'run' });
    w.state = { applied: true, config, appliedVersion: '2.0.0' };
    return { warnings: ['police'] };
  };
  assert.deepEqual(await w.call('apply', NORD), { value: { warnings: ['police'], name: 'Lagune', state: { applied: true, paused: false, config: named, previous: null, hasBackup: false, outdated: false } } });
  assert.deepEqual(w.log, [['named', NORD], ['apply', named], ['keep', named]]);
  assert.deepEqual(w.win().sent, [['progress', { id: 'config', status: 'run' }]]);
});

test('appliquer : un style impossible à enregistrer donne un avertissement, pas un échec', async (t) => {
  const w = await opened(t);
  w.engine.apply = async () => ({ warnings: ['police'] });
  w.Styles.keep = async () => { throw new Error('liste pleine'); };
  const { value } = await w.call('apply', NORD);
  assert.deepEqual(value.warnings, ['police', 'liste pleine']);
  assert.equal(value.name, null);
});

test('appliquer : un échec n’enregistre pas le style', async (t) => {
  const w = await opened(t);
  w.engine.apply = async () => { throw new Error('réseau coupé'); };
  assert.deepEqual(await w.call('apply', NORD), { error: 'réseau coupé' });
  assert.equal(w.of('keep').length, 0);
});

test('réparer : rend le bilan avec l’état, et suit la progression', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD, appliedVersion: '2.0.0' } });
  w.engine.repair = async (draw, progress) => {
    const images = draw([], NORD);
    w.ipc.emit('rendered', page(w.win().webContents), { images: [] });
    await images;
    progress({ id: 'start', status: 'done' });
    return { warnings: ['w'], checks: [{ id: 'yasb', ok: true }] };
  };
  const { value } = await w.call('repair');
  assert.deepEqual(value.warnings, ['w']);
  assert.deepEqual(value.checks, [{ id: 'yasb', ok: true }]);
  assert.equal(value.state.applied, true);
  assert.deepEqual(w.win().sent.at(-1), ['progress', { id: 'start', status: 'done' }]);
});

test('annuler : ne retire les outils que sur un vrai « oui », et rend l’état d’après', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD, backup: {} } });
  const { value } = await w.call('undo', true);
  assert.deepEqual(value.warnings, ['diaporama']);
  assert.equal(value.state.applied, false);
  assert.equal(value.state.hasBackup, false);
  for (const v of [false, undefined, 'true', 1]) await w.call('undo', v);
  assert.deepEqual(w.of('undo').map(([o]) => o), [{ removeTools: true }, ...Array(4).fill({ removeTools: false })]);
});

test('pause : arrête, puis retient la pause, sous verrou', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  const { value } = await w.call('stop');
  assert.deepEqual(w.log, [['stop', true], ['saveState', { paused: true }, true]]);
  assert.equal(value.state.paused, true);
  assert.equal(w.engine.busy, false);
});

test('pause : un arrêt raté n’est pas retenu', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.engine.stop = async () => { throw new Error('bloqué'); };
  assert.deepEqual(await w.call('stop'), { error: 'bloqué' });
  assert.equal(w.state.paused, undefined);
});

test('reprise : repart proprement avec les réglages en place, sous verrou', async (t) => {
  const w = await opened(t, { state: { applied: true, paused: true, config: NORD } });
  const { value } = await w.call('start');
  assert.deepEqual(w.log, [['stop', true], ['start', normalize(NORD), true], ['saveState', { paused: false }, true]]);
  assert.equal(value.state.paused, false);

  w.state.paused = true;
  w.engine.start = async () => { throw new Error('introuvable'); };
  assert.deepEqual(await w.call('start'), { error: 'introuvable' });
  assert.equal(w.state.paused, true);
});

test('reprise : refusée sans bureau en place', async (t) => {
  const w = await opened(t, { state: { applied: false, config: NORD } });
  assert.deepEqual(await w.call('start'), { error: 'Applique d’abord un rice.' });
  assert.deepEqual(w.log, []);
});

test('pause et reprise : refusées pendant une autre opération', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  let finish;
  const work = w.engine.exclusive(() => new Promise((ok) => { finish = ok; }));
  for (const name of ['stop', 'start']) assert.match((await w.call(name)).error, /déjà en cours/);
  assert.deepEqual(w.log, []);
  finish();
  await work;
});

// ------------------------------------------------------------ styles, fichiers

test('styles : garde le bureau en place et marque lui seul', async (t) => {
  const w = await opened(t, { state: { applied: true, config: NORD } });
  w.styles.list = [{ id: 'a', config: NORD }, { id: 'b', config: NEXT }];
  w.styles.current = { id: 'b' };
  const marked = [{ id: 'a', config: NORD, current: false }, { id: 'b', config: NEXT, current: true }];
  assert.deepEqual(await w.call('styles'), { value: marked });
  assert.deepEqual(w.log, [['keep', NORD]]);

  w.Styles.keep = async () => { throw new Error('liste pleine'); };
  assert.deepEqual(await w.call('styles'), { value: marked });
});

test('styles : sans bureau en place, rien n’est gardé ni marqué', async (t) => {
  const w = await opened(t, { state: { applied: false, config: NORD } });
  w.styles.list = [{ id: 'a', config: NORD }];
  w.styles.current = { id: 'a' };
  assert.deepEqual(await w.call('styles'), { value: [{ id: 'a', config: NORD, current: false }] });
  assert.deepEqual(w.log, []);
});

test('choisir une image : rend le fichier choisi, ou rien', async (t) => {
  const w = await opened(t);
  w.open = { canceled: true, filePaths: ['C:\\ignore.png'] };
  assert.deepEqual(await w.call('pick-image'), { value: null });
  w.open = { canceled: false, filePaths: ['C:\\photos\\mer.png'] };
  assert.deepEqual(await w.call('pick-image'), { value: 'C:\\photos\\mer.png' });
  const [parent, options] = w.of('openDialog')[0];
  assert.equal(parent, w.win());
  assert.deepEqual(options.properties, ['openFile']);
  assert.deepEqual(options.filters.map((f) => f.extensions), [['png', 'jpg', 'jpeg', 'webp', 'bmp']]);
});

test('exporter : écrit un rice sans chemin personnel et rend le nom du fichier', async (t) => {
  const w = await opened(t);
  const config = { ...NORD, wallpaper: { kind: 'image', image: 'C:\\Users\\moi\\mer.png' } };
  w.save = { canceled: true, filePath: 'C:\\ignore.riz' };
  assert.deepEqual(await w.call('export', config), { value: null });
  assert.equal(w.files.size, 0);

  w.save = { canceled: false, filePath: 'C:\\partage\\essai.riz' };
  assert.deepEqual(await w.call('export', config), { value: 'essai.riz' });
  assert.deepEqual([...w.files.keys()], ['C:\\partage\\essai.riz']);
  const written = JSON.parse(w.files.get('C:\\partage\\essai.riz'));
  assert.equal(written.wallpaper.image, null);
  assert.deepEqual(written, normalize({ ...NORD, wallpaper: { kind: 'terraces' } }));
  const [parent, options] = w.of('saveDialog')[0];
  assert.equal(parent, w.win());
  assert.equal(options.defaultPath, 'Fjord.riz');
  assert.deepEqual(options.filters.map((f) => f.extensions), [['riz']]);
});
