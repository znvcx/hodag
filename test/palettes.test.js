import assert from 'node:assert/strict';
import test from 'node:test';
import { isHex } from '../src/shared/color.js';
import { paletteFromPixels } from '../src/shared/palettes.js';

test('une image très bruitée où aucune teinte ne dépasse 0,08 % renvoie quand même une palette', () => {
  // 2000 pixels répartis en > 1250 bacs RGB distincts (aucun bac ne dépasse 0,0008 = 1,6 pixel).
  const count = 2000;
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const r = ((i & 0x0f) << 4) + 8;
    const g = (((i >> 4) & 0x0f) << 4) + 8;
    const b = (((i >> 8) & 0x0f) << 4) + 8;
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  const found = paletteFromPixels(data);
  assert.ok(isHex(found.bg), `bg invalide : ${found.bg}`);
  assert.ok(isHex(found.accent), `accent invalide : ${found.accent}`);
});
