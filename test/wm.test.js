import assert from 'node:assert/strict';
import test from 'node:test';
import { Wm } from '../src/ui/wm.js';

const rect = { x: 0, y: 0, w: 1000, h: 500 };
const huge = { x: 0, y: 0, w: 6000, h: 6000 };
function sane(wm) {
  const total = wm.spaces.map((s, i) => {
    const wins = wm.windows(i);
    assert.equal(new Set(wins).size, wins.length);
    if (wins.length) assert.ok(wins.includes(s.focus), 'le focus est sur une fenêtre du bureau');
    else assert.equal(s.focus, null);
    const check = (n) => n.children?.forEach((c) => { assert.equal(c.parent, n); check(c); });
    check(s.root);
    for (const r of wm.layout(huge, 10, i).values()) assert.ok(r.w > 0 && r.h > 0);
    return wins.length;
  });
  return total.reduce((a, b) => a + b);
}

test('deux fenêtres se partagent l’écran', () => {
  const wm = new Wm();
  const [a, b] = [wm.open('a'), wm.open('b')];
  const l = wm.layout(rect, 10);
  assert.deepEqual([l.get(a.id).w, l.get(b.id).x], [495, 505]);
  assert.ok(wm.focus('left')); assert.equal(wm.focused, a);
  assert.ok(wm.move('right')); assert.equal(wm.tiled()[1], a);
  assert.ok(wm.move('up'), 'on peut passer au-dessus'); assert.equal(wm.layout(rect, 10).get(a.id).w, 1000);
});

test('des milliers de touches au hasard ne cassent rien', () => {
  let s = 7;
  const r = (n) => (s = (s * 48271) % 2147483647) % n;
  const dirs = ['left', 'right', 'up', 'down'];
  const wm = new Wm();
  let n = 0;
  for (let i = 0; i < 20000; i++) {
    const k = r(9);
    if (k === 0 && n < 8) { wm.open('x'); n++; }
    if (k === 1 && wm.close()) n--;
    if (k === 2) wm.focus(dirs[r(4)]);
    if (k === 3 || k === 4) wm.move(dirs[r(4)]);
    if (k === 5) wm.toggleSplit();
    if (k === 6) wm.toggleFloat();
    if (k === 7) wm.goto(r(3));
    if (k === 8) wm.send(r(3));
    if (i % 500 === 0) wm.setGrid(!wm.grid);
    assert.equal(sane(wm), n);
  }
});
