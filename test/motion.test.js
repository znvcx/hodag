// La cadence des fonds, avec une horloge et un écran simulés.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Motion, calmRate } from '../src/shared/live.js';

test('au calme peu d’images, en mouvement toutes, en pause aucune', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let frame = null;
  let now = 0;
  globalThis.requestAnimationFrame = (fn) => { assert.equal(frame, null, 'une seule image demandée à la fois'); frame = fn; return 1; };
  t.after(() => { delete globalThis.requestAnimationFrame; });
  const drawn = [];
  const m = new Motion((_now, pan) => drawn.push(pan), () => 30);
  /** Laisse passer une seconde d'un écran à 200 Hz. */
  const second = () => {
    drawn.length = 0;
    for (let i = 0; i < 200; i++) { now += 5; t.mock.timers.tick(5); const f = frame; frame = null; f?.(now); }
    return drawn.length;
  };
  assert.equal(second(), 0, 'en pause au départ');
  m.pause(false);
  const calm = second();
  assert.ok(calm >= 28 && calm <= 36, `au calme : ${calm}`);
  m.slide(1);
  for (let i = 0; i < 10; i++) { now += 5; t.mock.timers.tick(5); const f = frame; frame = null; f?.(now); }
  assert.ok(m.pan > -1 && m.pan < 1, 'le décor glisse, sans sauter');
  assert.ok(second() > 150, 'fluide pendant le glissement');
  second();
  assert.equal(m.pan, 1);
  m.pause(true);
  second();
  assert.equal(second(), 0);
});

test('la cadence suit le mouvement de la scène', () => {
  assert.deepEqual(['city', 'soie', 'contours', 'nuages'].map((kind) => calmRate({ kind, speed: 100 })), [60, 60, 30, 20]);
  assert.equal(calmRate({ kind: 'nuages', speed: 200 }), 30, 'accélérée, elle en demande plus');
});
