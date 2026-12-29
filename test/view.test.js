// Ce qu'on voit du fond, et l'effort que ça mérite.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Quality, exposed, paceFor } from '../src/fond/view.js';

const screen = { x: -100, y: 0, width: 1000, height: 500 };
const rect = (left, top, right, bottom) => ({ left, top, right, bottom });

test('la part visible du fond, fenêtres superposées ou débordantes comprises', () => {
  assert.equal(exposed(screen, []), 1);
  assert.equal(exposed(screen, [rect(-200, -10, 2000, 900)]), 0, 'agrandie, même sans être au premier plan');
  assert.equal(exposed(screen, [rect(-100, 0, 400, 500), rect(400, 0, 900, 500)]), 0, 'deux moitiés jointives');
  assert.equal(exposed(screen, [rect(-100, 0, 400, 500), rect(0, 100, 300, 200)]), 0.5, 'l’une sur l’autre');
  assert.equal(exposed(screen, [rect(900, 0, 1900, 500)]), 1, 'sur l’écran d’à côté');
});

test('caché : rien ; quelques bandes : moitié moins ; sinon tout', () => {
  assert.deepEqual([0, 0.1, 0.6, 1].map(paceFor), [0, 0.5, 1, 1]);
});

test('une carte graphique lente dessine moins fin, une rapide jamais', () => {
  const run = (cost) => { const q = new Quality(); for (let i = 0; i < 200; i++) q.add(cost * q.scale ** 2, 30); return q.scale; };
  assert.equal(run(1), 1);
  assert.equal(run(6), 0.8);
  assert.equal(run(100), 0.5, 'sans descendre sous la moitié');
  const q = new Quality();
  for (let i = 0; i < 80; i++) q.add(i % 8 ? 1 : 90, 30);
  assert.equal(q.scale, 1, 'un pic isolé ne compte pas');
});
