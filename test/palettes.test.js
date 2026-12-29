import assert from 'node:assert/strict';
import test from 'node:test';
import { contrast, isHex } from '../src/shared/color.js';
import { resolvePalette, normalize } from '../src/shared/model.js';
import { HUES, PALETTES, PALETTE_GROUPS, calculated, derivePalette, palettesFromPixels, recolor } from '../src/shared/palettes.js';
import { merge } from '../src/shared/util.js';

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
  const [found] = palettesFromPixels(data);
  assert.ok(isHex(found.bg), `bg invalide : ${found.bg}`);
  assert.ok(isHex(found.accent), `accent invalide : ${found.accent}`);
});

test('les couleurs d’une image deviennent plusieurs thèmes lisibles, avec ses vraies teintes', () => {
  const paint = (...parts) => Uint8ClampedArray.from(parts.flatMap(([n, ...rgba]) => Array(n).fill(rgba).flat()));
  // Une nuit bleue, un soleil orange, un peu de rose.
  const night = palettesFromPixels(paint([1400, 16, 24, 52, 255], [300, 240, 140, 40, 255], [150, 220, 70, 170, 255], [90, 60, 130, 220, 255]));
  assert.equal(night[0].name, 'Sombre, orange');
  assert.equal(night[1].name, 'Clair, orange');
  assert.equal(new Set(night.map((p) => p.name)).size, night.length, 'chaque proposition a son nom');
  assert.ok(night.length >= 3 && 'blue' in night[0].colors && !('green' in night[0].colors), 'une teinte absente n’est pas inventée ici');
  const grey = palettesFromPixels(paint([1000, 90, 90, 90, 255]));
  assert.deepEqual([grey.length, grey[0].name], [2, 'Sombre, gris']);
  assert.equal(palettesFromPixels(paint([500, 255, 0, 0, 0])).length, 2, 'une image toute transparente ne casse rien');
  for (const custom of [...night, ...grey]) {
    const c = normalize({ palette: 'custom', custom });
    assert.deepEqual([c.custom.bg, c.custom.accent], [custom.bg, custom.accent]);
    const p = resolvePalette(c);
    assert.ok(contrast(p.fg, p.bg) >= 5.5 && contrast(p.dim, p.bg) >= 4.4 && contrast(p.main, p.bg) >= 3, custom.name);
  }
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

test('retoucher une couleur d’un thème ne fait bouger que celle-là', () => {
  const keys = ['bg', 'surface', 'raised', 'fg', 'dim', 'main', ...HUES];
  for (const id of Object.keys(PALETTES)) {
    const c = normalize({ palette: id });
    const p = resolvePalette(c);
    const next = normalize(merge(c, recolor(c, p, 'red', '#e08080')));
    const q = resolvePalette(next);
    assert.deepEqual(normalize(next), next, 'normalize est stable');
    for (const k of keys) if (k !== 'red' && !(k === 'main' && p.main === p.red)) assert.equal(q[k], p[k], `${id} ${k}`);
    if (contrast('#e08080', p.bg) > 2) assert.equal(q.red, '#e08080', id);
  }
});

test('changer le fond recalcule les gris, et les couleurs fixées s’oublient', () => {
  const c = normalize({ palette: 'nord' });
  const blue = resolvePalette(c).blue;
  const next = normalize(merge(c, recolor(c, resolvePalette(c), 'bg', '#201a2e')));
  assert.deepEqual([next.palette, next.custom.bg, next.custom.colors.surface, resolvePalette(next).blue], ['custom', '#201a2e', undefined, blue]);
  const back = normalize(merge(next, { custom: { colors: calculated() } }));
  assert.deepEqual(back.custom.colors, {});
  assert.deepEqual(normalize({ custom: { colors: { red: 'url(x)', evil: '#ffffff', blue: '#ABCDEF' } } }).custom.colors, { blue: '#abcdef' });
});

test('les thèmes sont nombreux, bien rangés et sans doublon', () => {
  const list = Object.values(PALETTES);
  assert.ok(list.length > 100);
  assert.equal(new Set(list.map((p) => p.name)).size, list.length);
  for (const p of list) for (const h of HUES) assert.ok(contrast(p[h], p.bg) >= 2.5, `${p.name} ${h} ${contrast(p[h], p.bg).toFixed(2)}`);
  const ids = (g) => Object.keys(PALETTES).filter(PALETTE_GROUPS[g].has);
  assert.equal(ids('dark').length + ids('light').length, list.length);
  assert.ok(ids('own').length >= 20);
});
