// Tirer une fenêtre à la souris, avec un faux Windows.
import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { WindowDrag } from '../src/fond/drag.js';
import { Arranger } from '../src/shared/arrange.js';
import { DEFAULTS, keepHabits, needsCompanion, normalize } from '../src/shared/model.js';
import { gestures } from '../src/shared/shortcuts.js';

const DOWN = 0x201;
const UP = 0x202;
const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Attend ce qui doit arriver plutôt qu'un délai fixe : sur un PC chargé, les minuteurs prennent du retard.
const until = async (ok, what) => {
  for (const end = Date.now() + 5000; !ok() && Date.now() < end;) await pause(5);
  assert.ok(ok(), what);
};
// Un test qui échoue bouton enfoncé laisserait la fenêtre suivre la souris sans fin, et la suite ne s'arrêterait jamais.
const desks = [];
afterEach(() => { for (const w of desks.splice(0)) w.drag.drag = null; });

function desk() {
  const log = [];
  const w = { log, held: true, hooked: 0, at: { x: 0, y: 0 }, big: false, ready: true, plan: {} };
  w.drag = new WindowDrag({
    api: {
      holds: () => w.held, hookMouse: () => { w.hooked++; return () => { w.hooked--; }; }, windowAt: (x) => (x < 500 ? 7 : 8), isMaximized: () => w.big,
      rectOf: () => ({ left: 100, top: 50 }), cursor: () => w.at, activate: (h) => log.push(`devant ${h}`), calm: () => {},
      moveTo: (h, x, y) => log.push(`${h} en ${x},${y}`),
    },
    planner: {
      begin: async () => w.plan, show: (_p, spot) => log.push(`place pour ${spot.key}`), finish: async (_p, spot) => { log.push(`ranger ${spot.key}`); },
      aim: (_p, at) => ({ key: at.x < 280 ? 'gauche' : 'droite', rect: at.x < 280 ? 'zone gauche' : 'zone droite' }),
    },
    zone: { show: (r) => log.push(r), hide: () => log.push('zone cachée') },
    ready: () => w.ready, mods: () => ['alt'], owns: (h) => h === 7, onHold: (on) => log.push(on ? 'retenir' : 'rendre'),
  });
  desks.push(w);
  return w;
}

test('tirer une fenêtre l’amène sous la souris, montre la destination, puis l’y range', async () => {
  const w = desk();
  assert.equal(w.drag.mouse(DOWN, 200, 200), true, 'l’application ne reçoit pas le clic');
  w.at = { x: 260, y: 230 };
  await until(() => w.log.includes('zone gauche'), 'la destination se voit pendant le geste');
  w.at = { x: 300, y: 240 };
  assert.equal(w.drag.mouse(UP, 300, 240), true);
  await until(() => w.log.at(-1) === 'rendre', 'le geste finit');
  assert.deepEqual(w.log.slice(0, 2), ['devant 7', 'retenir']);
  assert.deepEqual(w.log.slice(-6), ['7 en 200,90', 'place pour droite', 'zone droite', 'ranger droite', 'zone cachée', 'rendre']);
});

test('lâchée avant que GlazeWM ait répondu, la fenêtre se range quand même', async () => {
  const w = desk();
  w.drag.mouse(DOWN, 200, 200);
  w.at = { x: 300, y: 240 };
  w.drag.mouse(UP, 300, 240);
  await until(() => w.log.includes('ranger droite'), 'la fenêtre est rangée');
});

test('si GlazeWM ne répond pas, la fenêtre revient à sa place ; une flottante reste où on la pose', async () => {
  for (const [plan, last] of [[null, '7 en 100,50'], [{ free: true }, '7 en 200,90']]) {
    const w = Object.assign(desk(), { plan });
    w.drag.mouse(DOWN, 200, 200);
    w.at = { x: 300, y: 240 };
    await until(() => w.log.includes('retenir'), 'le geste commence');
    w.drag.mouse(UP, 300, 240);
    await until(() => w.log.at(-1) === 'rendre', 'le geste finit');
    assert.deepEqual(w.log.slice(-3), [last, 'zone cachée', 'rendre']);
  }
});

test('un simple clic passe la fenêtre devant, sans la bouger', async () => {
  const w = desk();
  w.at = { x: 200, y: 200 };
  w.drag.mouse(DOWN, 200, 200);
  w.at = { x: 202, y: 201 };
  await until(() => w.log.includes('devant 7'), 'la fenêtre passe devant');
  w.drag.mouse(UP, 202, 201);
  await until(() => w.log.includes('zone cachée'), 'le clic finit');
  assert.deepEqual(w.log, ['devant 7', 'zone cachée']);
});

test('tout le reste garde son clic', () => {
  for (const change of [{ held: false }, { ready: false }, { big: true }]) {
    const w = Object.assign(desk(), change);
    assert.equal(w.drag.mouse(DOWN, 200, 200), false, JSON.stringify(change));
    assert.equal(w.drag.mouse(UP, 200, 200), false);
  }
  const w = desk();
  assert.equal(w.drag.mouse(DOWN, 900, 200), false, 'fenêtre que GlazeWM ne range pas');
});

test('la souris n’est écoutée que touche tenue, et jusqu’au relâchement du clic', async () => {
  const w = desk();
  w.held = false; w.drag.peek(); assert.equal(w.hooked, 0);
  w.held = true; w.drag.peek(); w.drag.peek(); assert.equal(w.hooked, 1);
  w.drag.mouse(DOWN, 200, 200);
  w.held = false; w.drag.peek(); assert.equal(w.hooked, 1, 'le bouton est encore enfoncé');
  w.drag.mouse(UP, 200, 200); w.drag.peek(); assert.equal(w.hooked, 0);
  await pause(20);
});

test('le réglage est une habitude, réveille le compagnon et figure dans l’aide-mémoire', () => {
  const calm = { wallpaper: { animate: false }, system: { games: false } };
  assert.ok(needsCompanion(normalize(calm)));
  const off = normalize({ ...calm, windows: { drag: false }, mod: 'ctrl+alt' });
  assert.ok(!needsCompanion(off));
  assert.equal(keepHabits(normalize({}), off).windows.drag, false);
  assert.deepEqual(gestures(off), []);
  assert.deepEqual(gestures(normalize({ mod: 'ctrl+alt' }))[0].keys, ['Ctrl', 'Alt', 'Clic', 'Glisser']);
  assert.equal(DEFAULTS.windows.drag, true);
});

test('sur deux lignes, ce qu’on vient de poser à la souris n’est pas rerangé', async () => {
  const win = (id) => ({ id, type: 'window', state: { type: 'tiling' } });
  const space = { id: 'ws', type: 'workspace', tilingDirection: 'horizontal', width: 3440, height: 1440, children: [win('a'), win('b'), win('c')] };
  const sent = [];
  const arranger = new Arranger(async (text) => {
    if (text !== 'query monitors') sent.push(text);
    return { success: true, data: { monitors: [{ children: [space] }] } };
  });
  arranger.setGrid(true);
  await arranger.accept();
  await arranger.run();
  assert.deepEqual(sent, []);
  space.children.push(win('d'));
  await arranger.run();
  assert.ok(sent.length > 0, 'une nouvelle fenêtre, elle, se range');
});

test('la fenêtre suit chaque mouvement, sans attendre un minuteur', async () => {
  const w = desk();
  w.drag.mouse(DOWN, 200, 200);
  await until(() => w.log.includes('devant 7'), 'le geste commence');
  w.log.length = 0;
  w.at = { x: 260, y: 230 };
  await pause(5);
  assert.equal(w.drag.mouse(0x200, 260, 230), false, 'le pointeur, lui, avance toujours');
  await new Promise((r) => { setImmediate(r); });
  assert.ok(w.log.includes('7 en 160,80'));
  w.drag.mouse(UP, 260, 230);
  await until(() => w.log.at(-1) === 'rendre', 'le geste finit');
});
