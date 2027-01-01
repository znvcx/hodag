// Régression : updatePan ne doit pas envoyer d'IPC à une fenêtre détruite, et restart/leave doivent arrêter follower.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { Glaze } from './glaze.js';

const root = path.resolve(import.meta.dirname, '..');
const fondMainUrl = pathToFileURL(path.join(root, 'src', 'fond', 'main.js')).href;

async function setupFond(t, { realGlaze = false } = {}) {
  t.mock.method(globalThis, 'setInterval', () => ({ unref() {} }));

  const glaze = realGlaze ? new Glaze() : null;
  if (glaze) {
    glaze.open();
    glaze.open();
    glaze.open();
  }

  const state = {
    destroyed: false,
    renderGone: null,
    onMonitors: null,
    followerStarts: 0,
    followerStops: 0,
    wsConnections: 0,
    refreshesDone: 0,
    glaze,
    sentPan: [],
    watchCb: null,
    order: {
      run: true,
      config: {
        mod: 'alt',
        wallpaper: { animate: true, kind: 'shader' },
        windows: { tiling: true, layout: 'grid', gap: 8, corners: 8, drag: true },
        bar: { enabled: false, autohide: false },
        system: { oled: false },
        terminal: { opacity: 100 },
      },
    },
    blockRestartWait: false,
    releaseRestartWait: null,
    blockFadeWait: false,
    releaseFadeWait: null,
    exited: [],
  };

  const stubs = {
    electron: () => ({
      app: {
        setPath() {},
        commandLine: { appendSwitch() {} },
        on() {},
        requestSingleInstanceLock: () => true,
        whenReady: async () => {},
        getVersion: () => '1.0.0',
        isPackaged: false,
        relaunch() {},
        exit(code) { state.exited.push(code); },
      },
      ipcMain: { on() {} },
      powerMonitor: { on() {}, onBatteryPower: false },
      screen: {
        getAllDisplays: () => [{ id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }],
        getPrimaryDisplay: () => ({ id: 1 }),
        dipToScreenRect: (_w, r) => r,
        on() {},
      },
    }),
    'node:fs': () => ({
      watch(_dir, cb) { state.watchCb = cb; return { on() {}, close() {} }; },
    }),
    'node:fs/promises': () => ({
      stat: async () => ({ size: 0 }),
      writeFile: async () => {},
      readFile: async () => Buffer.alloc(0),
      rm: async () => {},
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'files.js')).href]: () => ({
      readJson: async () => state.order,
      wait: (ms) => {
        if (ms >= 2500 && state.blockRestartWait) return new Promise((ok) => { state.releaseRestartWait = ok; });
        if (ms === 16 && state.blockFadeWait) {
          state.blockFadeWait = false;
          return new Promise((ok) => { state.releaseFadeWait = ok; });
        }
        return Promise.resolve();
      },
      write: async () => {},
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'paths.js')).href]: () => ({
      resolveEnv: () => ({ root: path.join(root, '.tmp-test'), dry: true }),
      hodagPaths: () => ({ root: path.join(root, '.tmp-test'), log: 'log', order: 'fond.json', companion: 'comp.json', at: (x) => x }),
    }),
    [pathToFileURL(path.join(root, 'src', 'engine', 'telemetry.js')).href]: () => ({
      hodagTelemetry: () => ({ start() {} }),
    }),
    [pathToFileURL(path.join(root, 'src', 'shared', 'model.js')).href]: () => ({
      needsCompanion: (c) => Boolean(c?.wallpaper?.animate),
      normalize: (c) => c,
      resolvePalette: () => ({ accent: '#ffffff' }),
      wallpaperFor: (w) => w,
    }),
    [pathToFileURL(path.join(root, 'src', 'window.js')).href]: () => ({
      openWindow: () => ({
        isDestroyed: () => state.destroyed,
        showInactive() {},
        destroy() { state.destroyed = true; },
        webContents: {
          on(ev, fn) { if (ev === 'render-process-gone') state.renderGone = fn; },
          send(ch, val) {
            if (state.destroyed) throw new TypeError('Object has been destroyed');
            if (ch === 'pan') state.sentPan.push(val);
          },
        },
      }),
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'desktop.js')).href]: () => ({
      alive: () => !state.destroyed,
      covered: () => [false],
      embed() {},
      front: () => [],
      ghost() {},
      handleOf: () => 1,
      mouseApi: { rectOf: () => ({}), place() {} },
      opaque: () => [],
      setAlpha() {},
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'drag.js')).href]: () => ({
      WindowDrag: class { start() {} },
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'drop.js')).href]: () => ({
      DropPlanner: class {},
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'game-controller.js')).href]: () => ({
      GameController: class {
        on = false;
        async setGame() {}
        refreshKnown() {}
        tick() {}
        reset() {}
      },
    }),
    ...(realGlaze ? {} : {
      [pathToFileURL(path.join(root, 'src', 'fond', 'glazewm.js')).href]: () => ({
        followWorkspaces: ({ onMonitors }) => {
          state.followerStarts++;
          state.onMonitors = onMonitors;
          return {
            refresh() {},
            hold() {},
            ask: async () => ({ success: false }),
            stop() { state.followerStops++; },
          };
        },
      }),
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'oled.js')).href]: () => ({
      Oled: class { tick() {} release() {} },
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'view.js')).href]: () => ({
      exposed: () => 1,
      paceFor: () => 1,
    }),
    [pathToFileURL(path.join(root, 'src', 'fond', 'zone.js')).href]: () => ({
      Zone: class {},
    }),
  };

  if (realGlaze) {
    const PrevWS = globalThis.WebSocket;
    class FakeWebSocket {
      static OPEN = 1;
      readyState = 1;
      constructor() {
        state.wsConnections++;
        queueMicrotask(() => this.onopen?.());
      }
      send(text) {
        if (text.startsWith('sub -e ')) {
          queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ messageType: 'client_response', success: true }) }));
          return;
        }
        glaze.ask(text).then((res) => {
          if (this.readyState !== 1) return;
          this.onmessage?.({ data: JSON.stringify({ messageType: 'client_response', ...res }) });
        });
      }
      close() {
        if (this.readyState === 3) return;
        this.readyState = 3;
        queueMicrotask(() => this.onclose?.());
      }
    }
    globalThis.WebSocket = FakeWebSocket;
    t.after(() => { globalThis.WebSocket = PrevWS; });
  }

  const tag = `${Date.now()}-${Math.random()}`;
  globalThis.__fondPanTestStubs ??= {};
  globalThis.__fondPanTestStubs[tag] = stubs;
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (!context.parentURL?.startsWith(fondMainUrl)) return nextResolve(specifier, context);
      if (specifier === 'electron' || specifier === 'node:fs' || specifier === 'node:fs/promises') {
        return { url: `fond-stub:///${tag}/${specifier}`, shortCircuit: true };
      }
      const resolved = nextResolve(specifier, context);
      if (stubs[resolved.url]) return { url: `fond-stub:///${tag}/${encodeURIComponent(resolved.url)}`, shortCircuit: true };
      return resolved;
    },
    load(url, context, nextLoad) {
      if (url.startsWith(`fond-stub:///${tag}/`)) {
        const key = decodeURIComponent(url.slice(`fond-stub:///${tag}/`.length));
        const keys = Object.keys(stubs[key]());
        return {
          format: 'module',
          source: `const m = globalThis.__fondPanTestStubs[${JSON.stringify(tag)}][${JSON.stringify(key)}]();\n` +
            keys.map((k) => `export const ${k} = m[${JSON.stringify(k)}];`).join('\n'),
          shortCircuit: true,
        };
      }
      return nextLoad(url, context);
    },
  });

  t.after(() => {
    hook.deregister();
    delete globalThis.__fondPanTestStubs[tag];
  });

  await import(`${fondMainUrl}?t=${tag}`);
  if (realGlaze) {
    for (let i = 0; i < 40 && state.glaze.lanes.length !== 2; i++) await new Promise((r) => { setTimeout(r, 10); });
  } else {
    for (let i = 0; i < 20 && !state.onMonitors; i++) await new Promise((r) => { setTimeout(r, 10); });
    assert.ok(state.onMonitors, 'followWorkspaces doit être démarré');
  }
  assert.ok(state.renderGone, 'le gestionnaire render-process-gone doit être enregistré');
  return state;
}

test('updatePan ignore une fenêtre détruite et restart arrête follower dès son entrée', async (t) => {
  const state = await setupFond(t);

  // La fenêtre est détruite et render-process-gone déclenche restart().
  state.destroyed = true;
  state.blockRestartWait = true;
  state.renderGone();
  await new Promise((r) => { setTimeout(r, 10); });

  // Même si GlazeWM émet un changement de bureau pendant l'attente, updatePan ne doit pas planter.
  assert.doesNotThrow(() => {
    state.onMonitors([{
      x: 0,
      y: 0,
      children: [{ type: 'workspace', name: '1', isDisplayed: true }],
    }]);
  }, 'updatePan ne doit pas envoyer d’IPC à une fenêtre détruite');
  assert.deepEqual(state.sentPan, []);
  assert.equal(state.followerStops, 1, 'restart() doit arrêter follower dès son entrée');

  state.releaseRestartWait?.();
  await new Promise((r) => { setTimeout(r, 10); });
});

test('leave arrête follower dès son entrée et le recrée si un nouvel ordre arrive pendant le fondu', async (t) => {
  const state = await setupFond(t);
  const savedOrder = state.order;

  // Un ordre { run: false } déclenche leave().
  state.order = { run: false };
  state.blockFadeWait = true;
  state.watchCb('change', 'fond.json');
  for (let i = 0; i < 20 && !state.releaseFadeWait; i++) await new Promise((r) => { setTimeout(r, 10); });

  assert.equal(state.followerStops, 1, 'leave() doit arrêter follower dès son entrée');

  // Un nouvel ordre arrive pendant le fondu : leave() repart et doit recréer follower.
  state.order = savedOrder;
  state.releaseFadeWait();
  for (let i = 0; i < 20 && state.followerStarts < 2; i++) await new Promise((r) => { setTimeout(r, 10); });
  assert.equal(state.followerStarts, 2, 'follow() doit recréer follower après leave()');
});

test('reprendre pendant le fondu conserve la mémoire du placement manuel en mode Deux lignes', async (t) => {
  const state = await setupFond(t, { realGlaze: true });
  const savedOrder = state.order;
  const g = state.glaze;

  // Rangement initial en mode Deux lignes : 3 fenêtres donnent deux colonnes (une empilée).
  assert.equal(g.lanes.length, 2, 'le rangement initial doit empiler deux fenêtres');

  // L'utilisateur place manuellement les trois fenêtres côte à côte.
  const stacked = g.lanes.find((l) => l.length === 2);
  g.move(g.find(stacked[1]), 'right');
  assert.deepEqual(g.lanes.map((l) => l.length), [1, 1, 1], 'les trois fenêtres doivent être côte à côte');

  // Un ordre { run: false } déclenche leave() avec fondu.
  state.order = { run: false };
  state.blockFadeWait = true;
  state.watchCb('change', 'fond.json');
  for (let i = 0; i < 20 && !state.releaseFadeWait; i++) await new Promise((r) => { setTimeout(r, 10); });

  // Le même ordre est rétabli pendant le fondu.
  state.order = savedOrder;
  state.releaseFadeWait();
  for (let i = 0; i < 40 && state.wsConnections < 2; i++) await new Promise((r) => { setTimeout(r, 10); });
  await new Promise((r) => { setTimeout(r, 50); });

  // À la reconnexion, les trois fenêtres doivent rester côte à côte.
  assert.deepEqual(g.lanes.map((l) => l.length), [1, 1, 1], 'les trois fenêtres doivent rester côte à côte après la reconnexion');
});
