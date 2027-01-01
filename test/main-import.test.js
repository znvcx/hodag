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
  const calls = { tidy: [], remove: [], add: [], telemetry: [], openExternal: [], openPath: [], overlay: [], bg: [] };
  const fakeWin = {
    webContents,
    on() {},
    once() {},
    show() {},
    restore() {},
    focus() {},
    setTitleBarOverlay(v) { calls.overlay.push(v); },
    setBackgroundColor(v) { calls.bg.push(v); },
  };
  const state = {
    dialogResult: { canceled: true, filePaths: [] },
    saveResult: { canceled: true, filePath: '' },
    statSize: 100,
    fileContent: '{}',
    readThrows: false,
    engineState: {},
    stylesList: [],
    currentStyleId: null,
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
        showSaveDialog: async () => state.saveResult,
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
      shell: {
        openExternal(u) { calls.openExternal.push(u); },
        openPath(p) { calls.openPath.push(p); },
      },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'windows.js')).href]: () => ({
      BIN: {},
      launch() {},
      processes: () => new Set(),
      run: async () => ({}),
    }),
    'node:fs/promises': () => ({
      stat: async () => ({ size: state.statSize }),
      readFile: async () => { if (state.readThrows) throw new Error('ENOENT'); return state.fileContent; },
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
        async state() { return state.engineState; }
      },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'styles.js')).href]: () => ({
      Styles: class {
        async list() { return state.stylesList; }
        async keep() {}
        async find() { return state.currentStyleId ? { id: state.currentStyleId } : null; }
        async add(c) { calls.add.push(c); }
        async remove(id) { calls.remove.push(id); }
        async tidy(last, keepId) { calls.tidy.push({ last, keepId }); }
      },
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'telemetry.js')).href]: () => ({
      hodagTelemetry: () => ({ start() {}, status: () => null, set: (v) => { calls.telemetry.push(v); return v; } }),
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

  await t.test('tidy-styles : valide le nombre et transmet le style actif', async () => {
    const tidyHandler = handlers.get('tidy-styles');
    assert.ok(tidyHandler);
    assert.deepEqual(await tidyHandler({ sender: {}, senderFrame: { parent: null } }, 1), { error: 'Demande refusée.' });

    for (const bad of [-1, -10, 1.5, NaN, Infinity, '2', null, undefined, {}]) {
      assert.deepEqual(await tidyHandler(event, bad), { error: 'Demande refusée.' }, `doit rejeter ${String(bad)}`);
    }
    assert.equal(calls.tidy.length, 0);

    // Sans style courant
    state.engineState = {};
    state.stylesList = [{ id: 's1', name: 'Un' }, { id: 's2', name: 'Deux' }];
    state.currentStyleId = null;
    const r0 = await tidyHandler(event, 0);
    assert.deepEqual(calls.tidy.at(-1), { last: 0, keepId: undefined });
    assert.deepEqual(r0.value.map((s) => s.current), [false, false]);

    // Avec un style courant
    state.engineState = { applied: true, config: { palette: 'nord' } };
    state.currentStyleId = 's1';
    const r2 = await tidyHandler(event, 2);
    assert.deepEqual(calls.tidy.at(-1), { last: 2, keepId: 's1' });
    assert.deepEqual(r2.value.map((s) => s.current), [true, false]);

    // remove-style refuse de supprimer le style courant, mais accepte les autres
    const removeHandler = handlers.get('remove-style');
    assert.match((await removeHandler(event, 's1')).error, /en place/);
    assert.equal(calls.remove.length, 0);
    await removeHandler(event, 's2');
    assert.deepEqual(calls.remove, ['s2']);
  });

  await t.test('participate, read-image, open et chrome valident leurs entrées', async () => {
    const participate = handlers.get('participate');
    for (const bad of ['true', 1, 0, null, undefined]) {
      assert.deepEqual(await participate(event, bad), { error: 'Demande refusée.' });
    }
    assert.deepEqual(await participate(event, true), { value: true });
    assert.deepEqual(await participate(event, false), { value: false });
    assert.deepEqual(calls.telemetry, [true, false]);

    const readImage = handlers.get('read-image');
    for (const bad of ['', null, 'http://exemple.com/a.png', 'C:\\fake\\doc.txt']) {
      assert.match((await readImage(event, bad)).error, /ne peut pas être utilisée/);
    }
    state.statSize = 80e6 + 1;
    assert.match((await readImage(event, 'C:\\fake\\photo.png')).error, /trop lourde/);
    state.statSize = 100;
    state.readThrows = true;
    assert.match((await readImage(event, 'C:\\fake\\photo.png')).error, /introuvable/);
    state.readThrows = false;
    state.fileContent = Buffer.from('png');
    assert.deepEqual(await readImage(event, 'C:\\fake\\photo.webp'), { value: { data: Buffer.from('png'), type: 'image/webp' } });

    const openHandler = handlers.get('open');
    await openHandler(event, 'projet');
    assert.equal(calls.openExternal.length, 1);
    await openHandler(event, 'root');
    assert.deepEqual(calls.openPath, [root]);
    assert.deepEqual(await openHandler(event, 'inconnu'), { value: null });

    const chrome = listeners.get('chrome');
    chrome({ sender: {}, senderFrame: { parent: null } }, { bg: '#000000', fg: '#ffffff' });
    chrome(event, { bg: 'rouge', fg: '#ffffff' });
    assert.equal(calls.overlay.length, 0);
    chrome(event, { bg: '#10252b', fg: '#e3eedd' });
    assert.deepEqual(calls.overlay, [{ color: '#10252b', symbolColor: '#e3eedd', height: 52 }]);
    assert.deepEqual(calls.bg, ['#10252b']);
  });
});
