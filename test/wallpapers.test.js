// Les fonds proposés : tous rangés, tous nommés, tous dessinables.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WALLPAPERS, WALLPAPER_GROUPS, normalize } from '../src/shared/model.js';
import { PATTERNS, patternShader } from '../src/shared/patterns.js';
import { scenes } from '../src/shared/scenes.js';

test('chaque fond est dans la liste, une seule fois, avec un nom à lui', () => {
  assert.deepEqual(Object.values(WALLPAPER_GROUPS).flat().sort(), Object.keys(WALLPAPERS).sort());
  assert.equal(new Set(Object.values(WALLPAPERS)).size, Object.keys(WALLPAPERS).length);
});

test('chaque fond sait se dessiner, et survit à un enregistrement', () => {
  for (const kind of Object.keys(WALLPAPERS)) {
    assert.ok(!!scenes[kind] !== !!PATTERNS[kind], kind);
    assert.equal(normalize({ wallpaper: { kind } }).wallpaper.kind, kind);
  }
});

test('le programme d’une scène est complet', () => {
  for (const kind of Object.keys(PATTERNS)) {
    const code = patternShader(kind);
    assert.match(code, /vec3 scene\(vec2 q\)/, kind);
    assert.doesNotMatch(code, /undefined|\$\{/, kind);
  }
});
