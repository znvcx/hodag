import assert from 'node:assert/strict';
import test from 'node:test';
import { contrast, isHex } from '../src/shared/color.js';
import { HUES, derivePalette, paletteFromPixels } from '../src/shared/palettes.js';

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

test('derivePalette garantit la lisibilité sur fond sombre et clair, même avec des couleurs proches du fond', () => {
  const cases = [
    { bg: '#10252b', accent: '#152c33' }, // fond sombre, fg omis, accent trop sombre
    { bg: '#000000', fg: '#1a1a1a', accent: '#222222' }, // fond noir, fg et accent illisibles
    { bg: '#e9edf0', accent: '#dce2e7' }, // fond clair, fg omis, accent trop clair
    { bg: '#ffffff', fg: '#e5e5e5', accent: '#f0e68c' }, // fond blanc, fg et accent illisibles
  ];
  for (const input of cases) {
    const p = derivePalette(input);
    assert.equal(p.name, 'Sur mesure');
    assert.equal(p.accent, 'custom');
    for (const key of ['bg', 'surface', 'raised', 'fg', 'dim', 'custom', ...HUES]) {
      assert.ok(isHex(p[key]), `${input.bg} -> ${key} invalide : ${p[key]}`);
    }
    assert.ok(contrast(p.fg, p.bg) >= 7, `${input.bg} fg : ${contrast(p.fg, p.bg).toFixed(2)}`);
    assert.ok(contrast(p.dim, p.bg) >= 4.5, `${input.bg} dim : ${contrast(p.dim, p.bg).toFixed(2)}`);
    assert.ok(contrast(p.custom, p.bg) >= 3, `${input.bg} custom : ${contrast(p.custom, p.bg).toFixed(2)}`);
    for (const hue of HUES) {
      assert.ok(contrast(p[hue], p.bg) >= 3.6, `${input.bg} ${hue} : ${contrast(p[hue], p.bg).toFixed(2)}`);
    }
  }
});
