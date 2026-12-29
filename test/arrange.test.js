import assert from 'node:assert/strict';
import test from 'node:test';
import { Arranger, leaves } from '../src/shared/arrange.js';
import { needsCompanion, keepHabits, normalize } from '../src/shared/model.js';
import { Wm } from '../src/ui/wm.js';
import { Glaze } from './glaze.js';

const fill = (g, n) => Array.from({ length: n }, () => g.open());
const grid = (g) => { const a = new Arranger(g.ask); a.setGrid(true); return a; };

test('quatre fenêtres en ligne deviennent deux en haut, deux en bas', async () => {
  const g = new Glaze();
  fill(g, 4);
  await grid(g).run();
  assert.deepEqual(g.lanes, [['w1', 'w2'], ['w3', 'w4']]);
  assert.ok(g.ws.children.every((c) => c.tilingDirection === 'vertical'));
});

test('ouvertes une par une, les fenêtres se répartissent au fur et à mesure', async () => {
  const g = new Glaze();
  const a = grid(g);
  const seen = [];
  for (let i = 0; i < 6; i++) { g.open(); await a.run(); seen.push(g.lanes.map((l) => l.length).join('+')); }
  assert.deepEqual(seen, ['1', '1+1', '1+2', '2+2', '2+1+2', '2+2+2'], 'la cinquième s’ouvre à côté de la fenêtre active');
  assert.equal(g.focus, 'w6', 'la dernière ouverte reste active');
});

test('un écran en hauteur se remplit rangée par rangée', async () => {
  const g = new Glaze({ wide: false });
  fill(g, 4);
  await grid(g).run();
  assert.equal(g.ws.tilingDirection, 'vertical');
  assert.ok(g.ws.children.length === 2 && g.ws.children.every((c) => c.tilingDirection === 'horizontal'));
});

test('ce qu’on déplace à la main reste en place jusqu’à la prochaine fenêtre', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 3); await a.run();
  g.move(g.find('w3'), 'right');
  const mine = JSON.stringify(g.lanes);
  const n = g.sent.length;
  await a.run();
  assert.equal(JSON.stringify(g.lanes), mine);
  assert.equal(g.sent.length, n, 'aucune commande envoyée');
});

test('revenir à une ligne remet tout côte à côte, une seule fois', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 5); await a.run();
  a.setGrid(false); await a.run();
  assert.deepEqual(g.lanes.map((l) => l.length), [1, 1, 1, 1, 1]);
  g.turn(g.find('w2'), 'vertical'); g.focus = 'w2'; g.open(); await a.run();
  assert.ok(g.lanes.some((l) => l.length === 2), 'Alt + V reste libre');
});

test('en pause, on n’insiste pas ; au réveil, on range', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 4); g.paused = true; await a.run();
  assert.ok(g.sent.length < 5);
  g.paused = false; await a.run();
  assert.deepEqual(g.lanes.map((l) => l.length), [2, 2]);
});

test('un plein écran suspend le rangement', async () => {
  const g = new Glaze();
  fill(g, 4); g.find('w2').state.type = 'fullscreen';
  await grid(g).run();
  assert.equal(g.sent.length, 0);
});

test('quoi qu’on fasse, la grille se reforme et aucune fenêtre ne part sur l’autre écran', async () => {
  let s = 11;
  const r = (n) => (s = (s * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    const g = new Glaze({ wide: round % 2 === 0 });
    const a = grid(g);
    for (let i = 0; i < 40; i++) {
      const wins = leaves(g.ws);
      if (wins.length) {
        g.focus = wins[r(wins.length)].id;
        const w = g.find(g.focus);
        for (let k = r(4); k > 0; k--) { if (r(2)) g.turn(w, r(2) ? 'vertical' : 'horizontal'); else g.move(w, ['left', 'right', 'up', 'down'][r(4)]); }
      }
      if (wins.length < 9 && r(5) < 3) g.open(); else if (wins.length) g.close(g.focus);
      const [focus, count] = [g.focus, leaves(g.ws).length];
      g.escaped = 0;
      await a.run();
      assert.equal(g.escaped, 0);
      assert.equal(g.focus, focus);
      assert.equal(leaves(g.ws).length, count);
      assert.equal(g.lanes.length, Math.max(Math.min(count, 2), Math.ceil(count / 2)), JSON.stringify(g.lanes));
      assert.ok(g.lanes.every((l) => l.length <= 2));
    }
  }
});

test('l’aperçu montre la même grille', () => {
  const rect = { x: 0, y: 0, w: 1010, h: 510 };
  const wm = new Wm({ grid: true });
  const wins = [1, 2, 3, 4].map(() => wm.open('terminal'));
  for (const q of wm.layout(rect, 10).values()) assert.deepEqual([q.w, q.h], [500, 250]);
  wm.close(); wm.close();
  assert.deepEqual([...wm.layout(rect, 10).values()].map((q) => q.h), [510, 510]);
  assert.equal(wm.tiled().length, 2); assert.ok(wins.includes(wm.focused));
  wm.open('web'); wm.open('web'); wm.setGrid(false);
  assert.equal(wm.space.root.children.length, 4);
  wm.toggleSplit(); wm.open('web');
  assert.equal(wm.space.root.children.length, 4, 'sur une ligne, on empile encore à la main');
});

test('la disposition est un réglage sûr, gardé d’un style à l’autre', () => {
  assert.equal(normalize({ windows: { layout: 'x' } }).windows.layout, 'row');
  const c = normalize({ windows: { layout: 'grid', drag: false }, wallpaper: { animate: false }, system: { games: false } });
  assert.ok(needsCompanion(c));
  assert.ok(!needsCompanion(normalize({ ...c, windows: { layout: 'row', drag: false } })));
  assert.equal(keepHabits(normalize({}), c).windows.layout, 'grid');
});
