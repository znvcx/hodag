import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const mocks = {
  FindWindowExW: () => 0,
  SendMessageTimeoutW: () => 1,
  GetWindowLongPtrW: () => 0,
  SetWindowLongPtrW: () => 0,
  SetParent: () => 1,
  GetWindowRect: () => false,
  SetWindowPos: () => true,
};
globalThis.__hodagDesktopMocks = mocks;

const loader = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'koffi') return { shortCircuit: true, url: 'hodag-mock:koffi' };
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url === 'hodag-mock:koffi') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        const m = globalThis.__hodagDesktopMocks;
        const makeLib = () => ({
          func(sigOrName) {
            const name = arguments.length === 1
              ? sigOrName.match(/\\\\b([A-Za-z0-9_]+)\\\\s*\\\\(/)?.[1]
              : sigOrName;
            return (...args) => m[name] ? m[name](...args) : 0;
          },
        });
        export default {
          load: () => makeLib(),
          struct: () => ({}),
          proto: () => ({}),
          out: (t) => t,
          pointer: (t) => t,
        };
      \`,
    };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`);
const { embed } = await import('../src/fond/desktop.js');

function resetMocks() {
  mocks.FindWindowExW = () => 0;
  mocks.SendMessageTimeoutW = () => 1;
  mocks.GetWindowLongPtrW = () => 0;
  mocks.SetWindowLongPtrW = () => 0;
  mocks.SetParent = () => 1;
  mocks.GetWindowRect = () => false;
  mocks.SetWindowPos = () => true;
}

test('embed lève une erreur explicite si le parent disparaît avant GetWindowRect', () => {
  resetMocks();
  const posCalls = [];
  mocks.FindWindowExW = (parent, _after, cls) => {
    if (parent === 0 && cls === 'Progman') return 100;
    if (parent === 100 && cls === 'SHELLDLL_DefView') return 200;
    return 0;
  };
  mocks.SetParent = () => 1;
  mocks.GetWindowRect = () => false;
  mocks.SetWindowPos = (...args) => { posCalls.push(args); return true; };

  assert.throws(
    () => embed(555, { x: 100, y: 50, width: 1920, height: 1080 }),
    /Le bureau de Windows a disparu/,
  );
  assert.equal(posCalls.length, 0);
});

test('embed positionne la fenêtre par rapport au parent quand GetWindowRect réussit', () => {
  resetMocks();
  const posCalls = [];
  mocks.FindWindowExW = (parent, _after, cls) => {
    if (parent === 0 && cls === 'Progman') return 100;
    if (parent === 100 && cls === 'SHELLDLL_DefView') return 200;
    return 0;
  };
  mocks.SetParent = () => 1;
  mocks.GetWindowRect = (_h, r) => {
    Object.assign(r, { left: -1920, top: 0, right: 1920, bottom: 1080 });
    return true;
  };
  mocks.SetWindowPos = (...args) => { posCalls.push(args); return true; };

  embed(555, { x: 0, y: 0, width: 1920, height: 1080 });
  assert.equal(posCalls.length, 1);
  assert.deepEqual(posCalls[0].slice(0, 6), [555, 200, 1920, 0, 1920, 1080]);
});
