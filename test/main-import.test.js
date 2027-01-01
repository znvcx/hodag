// Vérifie l'importation et la validation des fichiers .riz dans le processus principal.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');

test('importation d’un rice : valide les données, rejette les fichiers invalides ou trop gros', async (t) => {
  const handlers = new Map();
  const webContents = { on() {}, once() {}, send() {} };
  const fakeWin = {
    webContents,
    on() {},
    once() {},
    show() {},
    restore() {},
    focus() {},
    setTitleBarOverlay() {},
    setBackgroundColor() {},
  };
  const state = {
    dialogResult: { canceled: true, filePaths: [] },
    statSize: 100,
    fileContent: '{}',
  };
  const listeners = new Map();

  const stubs = {
    electron: () => ({
      app: {
        requestSingleInstanceLock: () => true,
        on(ev, fn) { listeners.set(ev, fn); },
        whenReady: () => new Promise(() => {}),
        getVersion: () => '1.0.0',
        isPackaged: false,
        quit() {},
        releaseSingleInstanceLock() {},
        getPath: () => root,
      },
      dialog: {
        showOpenDialog: async () => state.dialogResult,
        showSaveDialog: async () => ({ canceled: true }),
        showMessageBox: async () => {},
      },
      ipcMain: {
        handle(ch, fn) { handlers.set(ch, fn); },
        on(ev, fn) { listeners.set(ev, fn); },
        off() {},
      },
      Menu: { setApplicationMenu() {} },
      screen: {
        getPrimaryDisplay: () => ({ id: 1, workAreaSize: { width: 1920, height: 1080 } }),
        getAllDisplays: () => [{ id: 1, bounds: { width: 1920, height: 1080 }, scaleFactor: 1 }],
        on(ev, fn) { listeners.set(ev, fn); },
      },
      shell: { openExternal() {}, openPath() {} },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'windows.js')).href]: () => ({
      BIN: {},
      launch() {},
      processes: () => new Set(),
      run: async () => ({}),
    }),
    'node:fs/promises': () => ({
      stat: async () => ({ size: state.statSize }),
      readFile: async () => state.fileContent,
      writeFile: async () => {},
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'paths.js')).href]: () => ({
      resolveEnv: () => ({ dry: true, home: path.join(root, '.tmp-home'), local: path.join(root, '.tmp-local') }),
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'engine.js')).href]: () => ({
      Engine: class {
        constructor() { this.busy = false; this.root = root; }
        at(...p) { return path.join(root, ...p); }
        outside() { return { glazewm: path.join(root, 'g.yaml'), yasb: path.join(root, 'y.yaml') }; }
        async resume() {}
        async state() { return {}; }
      },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'styles.js')).href]: () => ({
      Styles: class { async list() { return []; } },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'telemetry.js')).href]: () => ({
      hodagTelemetry: () => ({ start() {}, status: () => null, set: () => {} }),
    }),
    [pathToFileURL(path.join(root, 'src', 'window.js')).href]: () => ({
      command: () => ({ exe: 'R.exe', args: [] }),
      openWindow: () => fakeWin,
    }),
  };

  const reg = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'electron') return { url: 'stub:electron', shortCircuit: true };
      if (specifier === 'node:fs/promises') {
        const u = specifier;
        if (stubs[u]) return { url: `stub:${u}`, shortCircuit: true };
      }
      const next = nextResolve(specifier, context);
      if (stubs[next.url]) return { url: `stub:${next.url}`, shortCircuit: true };
      return next;
    },
    load(url, context, nextLoad) {
      if (url.startsWith('stub:')) {
        const key = url.slice(5);
        const mod = stubs[key]();
        const names = Object.keys(mod);
        globalThis.__mainTestStubs = globalThis.__mainTestStubs || {};
        globalThis.__mainTestStubs[key] = mod;
        return {
          format: 'module',
          shortCircuit: true,
          source: names.map((n) => `export const ${n} = globalThis.__mainTestStubs[${JSON.stringify(key)}][${JSON.stringify(n)}];`).join('\n'),
        };
      }
      return nextLoad(url, context);
    },
  });
  t.after(() => reg.deregister());

  await import(pathToFileURL(path.join(root, 'src', 'main.js')).href);
  listeners.get('second-instance')?.(null, []);

  const importHandler = handlers.get('import');
  assert.ok(importHandler, 'le gestionnaire import est enregistré');
  const event = { sender: webContents, senderFrame: { parent: null } };

  // Appel non autorisé
  assert.deepEqual(await importHandler({ sender: {}, senderFrame: { parent: null } }), { error: 'Demande refusée.' });

  // Dialogue annulé
  state.dialogResult = { canceled: true, filePaths: [] };
  assert.deepEqual(await importHandler(event), { value: null });

  // Fichier trop gros
  state.dialogResult = { canceled: false, filePaths: ['C:\\fake\\big.riz'] };
  state.statSize = 100001;
  assert.deepEqual(await importHandler(event), { error: 'Ce fichier n’est pas un rice lisible.' });

  // JSON invalide
  state.statSize = 100;
  state.fileContent = '{invalide';
  assert.deepEqual(await importHandler(event), { error: 'Ce fichier n’est pas un rice lisible.' });

  // Types invalides ou palette manquante/vide
  for (const bad of ['null', 'false', '123', '"texte"', '[]', '{}', '{"palette":123}', '{"palette":""}', '{"palette":"   "}']) {
    state.fileContent = bad;
    assert.deepEqual(await importHandler(event), { error: 'Ce fichier n’est pas un rice.' }, `doit rejeter ${bad}`);
  }

  // Rice valide : normalisé
  state.fileContent = JSON.stringify({ palette: 'nord', windows: { gap: 12 } });
  const ok = await importHandler(event);
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.palette, 'nord');
  assert.equal(ok.value.windows.gap, 12);
});
