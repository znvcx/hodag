// Où se range une fenêtre lâchée : prévision, puis pose dans un faux GlazeWM écrit à part.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DropPlanner } from '../src/fond/drop.js';
import { leaves } from '../src/shared/arrange.js';
import { fromGlaze, layout, look, placesFor, transfer } from '../src/shared/tiling.js';
import { Glaze } from './glaze.js';

const GAP = 20;
const RIM = 7; // le bord invisible de Windows
const HANDLES = new Map();
const handleOf = (id) => { if (!HANDLES.has(id)) HANDLES.set(id, HANDLES.size + 1); return HANDLES.get(id); };

/** Un ou deux écrans côte à côte. `real` : où sont vraiment les fenêtres. */
function desk(counts) {
  const spaces = counts.map((n, i) => {
    const g = new Glaze();
    Object.assign(g.ws, { id: `ws${i}`, name: String(i + 1), isDisplayed: true, x: 3440 * i + 40, y: 40, width: 3360, height: 1360 });
    for (let k = 0; k < n; k++) g.open();
    const rename = (x) => { x.id = `${i}${x.id}`; x.children?.forEach(rename); };
    g.ws.children.forEach(rename);
    g.recent = leaves(g.ws).map((w) => w.id);
    return g;
  });
  const d = { spaces, real: new Map(), sent: [], stuck: false, paused: false };
  const dto = (g) => {
    const copy = structuredClone(g.ws);
    const order = (n) => { if (n.children) { n.childFocusOrder = g.byFocus(n).map((c) => c.id); n.children.forEach(order); } };
    order(copy);
    const sizes = (n) => n.children.forEach((c) => { c.tilingSize = 1 / n.children.length; if (c.children) sizes(c); });
    sizes(copy);
    const rects = layout(fromGlaze(copy), copy, GAP);
    for (const w of leaves(copy)) { const { x, y, width, height } = rects.get(w.id); Object.assign(w, { x, y, width, height, handle: handleOf(w.id) }); }
    return copy;
  };
  d.screens = () => spaces.map((g, i) => ({ type: 'monitor', x: 3440 * i, y: 0, width: 3440, height: 1440, scaleFactor: 1, children: [dto(g)] }));
  d.settle = () => d.screens().flatMap((m) => leaves(m.children[0])).forEach((w) => d.real.set(w.handle, { x: w.x - RIM, y: w.y, width: w.width + 2 * RIM, height: w.height + RIM }));
  d.ask = async (text) => {
    if (d.stuck) return new Promise(() => {});
    if (text === 'query monitors') return { success: true, data: { monitors: d.screens() } };
    d.sent.push(text);
    if (d.paused) return { success: true };
    if (text === 'command wm-redraw') { d.settle(); return { success: true }; }
    if (text.includes('focus')) return { success: true };
    const id = text.split(' ')[2];
    const from = spaces.find((g) => g.find(id));
    const to = text.match(/move --workspace (\d)/)?.[1];
    if (!to) return from.ask(text);
    const w = from.find(id);
    from.close(id);
    const g = spaces[to - 1];
    g.ws.children.push(w);
    g.focus = id;
    return { success: true };
  };
  d.planner = new DropPlanner({
    patience: 200, ask: d.ask, gap: () => GAP, place: (h, r) => d.real.set(h, r),
    rectOf: (h) => { const r = d.real.get(h); return { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height }; },
  });
  d.settle();
  d.drop = async (id, p) => {
    spaces.find((g) => g.find(id)).focus = id; // tirer une fenêtre l'active
    const plan = await d.planner.begin(handleOf(id));
    await plan.ready;
    const spot = d.planner.aim(plan, p);
    d.planner.show(plan, spot);
    const shown = new Map(d.real);
    const done = await d.planner.finish(plan, spot);
    return { plan, spot, shown, done };
  };
  return d;
}
const seen = (g) => look(fromGlaze(g.ws));

test('où qu’on lâche, la fenêtre se range à l’endroit montré', async () => {
  let seed = 7;
  const roll = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (const counts of [[1], [2], [3], [5], [8], [3, 2], [1, 0], [2, 4]]) {
    const d = desk(counts);
    const total = counts.reduce((a, b) => a + b);
    for (let i = 0; i < 20; i++) {
      const all = d.spaces.flatMap((g) => leaves(g.ws)).map((w) => w.id);
      const id = all[roll(all.length)];
      const p = { x: roll(3440 * counts.length + 400) - 200, y: roll(1840) - 200 };
      const { spot, done } = await d.drop(id, p);
      assert.ok(done, `${counts} : ${id} en ${p.x},${p.y} vers ${spot.key}`);
      const g = d.spaces.find((x) => x.ws.id === spot.screen.space.id);
      assert.equal(seen(g), spot.goal);
      assert.equal(d.spaces.flatMap((x) => leaves(x.ws)).length, total, 'aucune fenêtre perdue');
    }
  }
});

test('les autres font de la place pendant le geste, sans chevaucher la destination', async () => {
  const d = desk([3]);
  const plan = await d.planner.begin(handleOf('0w3'));
  const spot = d.planner.aim(plan, { x: 1000, y: 300 });
  d.planner.show(plan, spot);
  assert.deepEqual(d.sent, [], 'GlazeWM ne sait encore rien');
  const z = spot.rect;
  for (const id of ['0w1', '0w2']) {
    const r = d.real.get(handleOf(id));
    const apart = r.x + r.width - RIM <= z.x || r.x + RIM >= z.x + z.width || r.y + r.height - RIM <= z.y || r.y >= z.y + z.height;
    assert.ok(apart, id);
  }
  assert.ok(z.x <= 1000 && z.x + z.width >= 1000 && z.y <= 300 && z.y + z.height >= 300, 'la destination est sous le curseur');
  d.planner.show(plan, d.planner.aim(plan, { x: 2860, y: 720 }));
  assert.equal(d.real.get(handleOf('0w1')).width, plan.homes.get('0w1').width + 2 * RIM, 'de retour chez elle, tout redevient comme avant');
});

test('près d’un bord, la fenêtre prend tout ce côté', async () => {
  const d = desk([4]);
  const { spot } = await d.drop('0w2', { x: 1700, y: 1430 });
  assert.deepEqual([spot.rect.x, spot.rect.width], [40, 3360]);
  assert.equal(d.spaces[0].ws.tilingDirection, 'vertical');
});

test('sur un écran vide, elle prend toute la place', async () => {
  const d = desk([2, 0]);
  const { spot, done } = await d.drop('0w1', { x: 5000, y: 700 });
  assert.ok(done);
  assert.deepEqual([spot.rect.x, spot.rect.width, spot.rect.height], [3480, 3360, 1360]);
  assert.equal(leaves(d.spaces[1].ws).length, 1);
});

test('GlazeWM en pause : chaque fenêtre retrouve sa place', async () => {
  const d = desk([3]);
  const before = new Map(d.real);
  d.paused = true;
  const { done } = await d.drop('0w3', { x: 300, y: 700 });
  assert.equal(done, false);
  assert.deepEqual(d.real, before);
});

test('GlazeWM bloqué : pas de geste, pas d’attente sans fin', async () => {
  const d = desk([2]);
  d.stuck = true;
  assert.equal(await d.planner.begin(handleOf('0w1')), null);
  d.stuck = false;
  const plan = await d.planner.begin(handleOf('0w1'));
  const spot = d.planner.aim(plan, { x: 3300, y: 700 });
  d.stuck = true;
  d.planner.show(plan, spot);
  assert.equal(await d.planner.finish(plan, spot), false);
});

test('une fenêtre flottante reste libre', async () => {
  const d = desk([2]);
  d.spaces[0].ws.children[0].state = { type: 'floating' };
  d.spaces[0].ws.children[0].handle = handleOf('0w1');
  assert.deepEqual(await d.planner.begin(handleOf('0w1')), { free: true });
});

test('la fenêtre tirée revient au pixel près, même si elle avait déjà bougé quand GlazeWM a répondu', async () => {
  const d = desk([3]);
  const h = handleOf('0w3');
  const home = d.real.get(h);
  const start = d.planner.rectOf(h);
  d.real.set(h, { ...home, x: home.x - 90, y: home.y + 60 });
  d.paused = true;
  const plan = await d.planner.begin(h, start);
  await d.planner.finish(plan, d.planner.aim(plan, { x: 300, y: 700 }));
  assert.deepEqual(d.real.get(h), home);
});

test('détacher ou redimensionner avec une fenêtre restante à taille minimale ne produit pas de NaN', () => {
  const box = { x: 0, y: 0, width: 1000, height: 800 };
  const from = fromGlaze({
    id: 'ws1', type: 'workspace', tilingDirection: 'horizontal',
    children: [
      { id: 'w1', type: 'window', tilingSize: 0.99 },
      { id: 'w2', type: 'window', tilingSize: 0.01 },
    ],
  });
  const to = fromGlaze({
    id: 'ws2', type: 'workspace', tilingDirection: 'horizontal',
    children: [{ id: 'w3', type: 'window', tilingSize: 1 }],
  });
  const { left } = transfer(from, to, 'w1');
  const rectLeft = layout(left, box, 10).get('w2');
  assert.ok(Number.isFinite(rectLeft.width) && Number.isFinite(rectLeft.height), 'detach() garde des dimensions finies');
  for (const { tree } of placesFor(from, 'w1').values()) {
    for (const r of layout(tree, box, 10).values()) {
      assert.ok(Number.isFinite(r.width) && Number.isFinite(r.height), 'resize() garde des dimensions finies');
    }
  }
});

test('détacher d’un conteneur avec une taille inférieure à LEAST conserve la répartition existante', () => {
  const from = fromGlaze({
    id: 'ws1', type: 'workspace', tilingDirection: 'horizontal',
    children: [
      { id: 'w1', type: 'window', tilingSize: 0.985 },
      { id: 'w2', type: 'window', tilingSize: 0.01 },
      { id: 'w3', type: 'window', tilingSize: 0.005 },
    ],
  });
  const to = fromGlaze({
    id: 'ws2', type: 'workspace', tilingDirection: 'horizontal',
    children: [{ id: 'w4', type: 'window', tilingSize: 1 }],
  });
  const { left } = transfer(from, to, 'w1');
  assert.ok(Math.abs(left.kids[0].size - 0.01) < 1e-9, `attendu 0.01, reçu ${left.kids[0].size}`);
  assert.ok(Math.abs(left.kids[1].size - 0.99) < 1e-9, `attendu 0.99, reçu ${left.kids[1].size}`);
});
