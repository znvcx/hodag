import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const mocks = {
  barWindows: () => [],
  rectOf: () => null,
  moveTo: () => {},
  idleTime: 0,
  created: [],
  createWindowError: null,
};
globalThis.__hodagOledMocks = mocks;

const loader = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'electron') return { shortCircuit: true, url: 'hodag-mock:electron' };
  if (specifier === './desktop.js' && context.parentURL.endsWith('/src/fond/oled.js')) {
    return { shortCircuit: true, url: 'hodag-mock:desktop' };
  }
  if (specifier === '../engine/files.js' && context.parentURL.endsWith('/src/fond/oled.js')) {
    return { shortCircuit: true, url: 'hodag-mock:files' };
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url === 'hodag-mock:electron') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        const m = globalThis.__hodagOledMocks;
        export class BrowserWindow {
          constructor(opts) {
            if (m.createWindowError) throw m.createWindowError;
            this.opts = opts;
            this.destroyed = false;
            this.opacity = opts.opacity ?? 1;
            m.created.push(this);
          }
          setAlwaysOnTop() {}
          setIgnoreMouseEvents() {}
          showInactive() {}
          isDestroyed() { return this.destroyed; }
          setOpacity(v) { this.opacity = v; }
          destroy() { this.destroyed = true; }
        }
        export const powerMonitor = { getSystemIdleTime: () => m.idleTime };
        export const screen = { screenToDipRect: (_w, r) => r, getDisplayMatching: () => ({ workArea: { y: 0 }, bounds: { y: 0 } }) };
      \`,
    };
  }
  if (url === 'hodag-mock:desktop') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        const m = globalThis.__hodagOledMocks;
        export const barWindows = () => m.barWindows();
        export const rectOf = (h) => m.rectOf(h);
        export const moveTo = (h, x, y) => m.moveTo(h, x, y);
      \`,
    };
  }
  if (url === 'hodag-mock:files') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`export const wait = () => Promise.resolve();\`,
    };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`);
const { Oled } = await import('../src/fond/oled.js');

function resetMocks() {
  mocks.barWindows = () => [];
  mocks.rectOf = () => null;
  mocks.moveTo = () => {};
  mocks.idleTime = 0;
  mocks.created = [];
  mocks.createWindowError = null;
}

test('Oled.cover ignore les barres dont rectOf renvoie null sans fuiter de BrowserWindow', async () => {
  resetMocks();
  const rects = new Map([
    [101, { left: 0, top: 0, right: 1920, bottom: 40 }],
    [102, null],
    [103, { left: 1920, top: 0, right: 3840, bottom: 40 }],
  ]);
  mocks.barWindows = () => [101, 102, 103];
  mocks.rectOf = (h) => rects.get(h) ?? null;

  const oled = new Oled();
  await oled.cover();

  assert.equal(mocks.created.length, 2);
  assert.equal(oled.veils.length, 2);
  oled.lift();
  assert.equal(oled.veils.length, 0);
  assert.equal(mocks.created.every((w) => w.destroyed), true);
});

test('Oled.tick rattache un .catch() à cover() pour éviter une promesse rejetée non gérée', async () => {
  resetMocks();
  mocks.idleTime = 300;
  mocks.barWindows = () => [101];
  mocks.rectOf = () => ({ left: 0, top: 0, right: 1920, bottom: 40 });
  mocks.createWindowError = new Error('échec création fenêtre');

  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);
  try {
    const oled = new Oled();
    oled.tick({ enabled: true, autohide: false, quiet: false });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(unhandled.length, 0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});
