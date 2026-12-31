// Les pointeurs : des fichiers que Windows sait lire, visibles sur toute palette.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cursorFiles } from '../src/engine/generate.js';
import { PALETTES } from '../src/shared/palettes.js';
import { POINTER_NAMES, drawPointer, pointerHot } from '../src/shared/pointer.js';
import { contrast } from '../src/shared/color.js';
import { resolvePalette } from '../src/shared/model.js';

test('chaque fichier a la bonne forme, à toutes ses tailles', () => {
  for (const [name, { file, data }] of Object.entries(cursorFiles({}))) {
    let cur = data;
    if (file.endsWith('.ani')) {
      assert.equal(data.toString('latin1', 0, 4) + data.toString('latin1', 8, 12), 'RIFFACON', name);
      assert.equal(data.readUInt32LE(4), data.length - 8);
      const at = data.indexOf('icon');
      cur = data.subarray(at + 8, at + 8 + data.readUInt32LE(at + 4));
    }
    const count = cur.readUInt16LE(4);
    assert.deepEqual([cur.readUInt16LE(0), cur.readUInt16LE(2), count], [0, 2, file.endsWith('.ani') ? 3 : 4], name);
    const last = 6 + 16 * (count - 1);
    assert.equal(cur.readUInt32LE(last + 12) + cur.readUInt32LE(last + 8), cur.length, name);
  }
});

test('rien ne touche les bords, et le contour tranche sur le corps', () => {
  const p = resolvePalette({ palette: 'nord' });
  for (const name of POINTER_NAMES) {
    const px = drawPointer(name, 32, p, 0.3);
    const alpha = (x, y) => px[(y * 32 + x) * 4 + 3];
    for (let i = 0; i < 32; i++) assert.equal(Math.max(alpha(i, 0), alpha(i, 31), alpha(0, i), alpha(31, i)), 0, `${name} est coupé`);
    const [x, y] = pointerHot(name, 32);
    if (name !== 'Wait' && name !== 'No') assert.ok(Math.max(...[0, 1, 2].flatMap((d) => [alpha(x + d, y + d), alpha(x, y + d)])) > 100, `${name} clique à côté de sa pointe`);
  }
  for (const palette of Object.keys(PALETTES)) {
    const q = resolvePalette({ palette });
    assert.ok(Math.max(contrast(q.bg, q.main), contrast(q.fg, q.main)) >= 3, palette);
  }
});
