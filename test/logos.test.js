import assert from 'node:assert/strict';
import test from 'node:test';
import { fastfetch, logoFile } from '../src/engine/generate.js';
import { isHex } from '../src/shared/color.js';
import { LOGOS, LOGO_GROUPS, logo } from '../src/shared/logos.js';
import { normalize, resolvePalette } from '../src/shared/model.js';

const plain = (s) => s.replace(/\x1b\[[\d;]*m/g, ''); // eslint-disable-line no-control-regex

test('chaque dessin est complet, sur fond sombre comme sur fond clair', () => {
  assert.ok(Object.keys(LOGOS).length >= 97, 'les 16 dessins pixels ne doivent pas être écrasés');
  for (const palette of ['hodag', 'latte']) {
    for (const [id, l] of Object.entries(LOGOS)) {
      const c = normalize({ palette, terminal: { logo: id } });
      assert.equal(c.terminal.logo, id);
      assert.ok(LOGO_GROUPS[l.group], id);
      const d = logo(c.terminal, resolvePalette(c));
      if (l.rows) assert.ok(l.rows.every((r) => r.length === d.w), `${id} : une ligne n’a pas la bonne longueur`);
      if (d.px) assert.ok(d.h % 2 === 0 && d.px.length === d.w * d.h && d.px.every((x) => x === null || isHex(x)), id);
      const lines = plain(logoFile(c)).trimEnd().split('\n');
      const { logo: conf } = JSON.parse(fastfetch(c, 'C:\\x'));
      const text = plain(logoFile(c)).slice(0, -1).split('\n');
      assert.equal(text.length, conf.height, id);
      assert.ok(text.every((x) => x.length <= conf.width) && lines.length, id);
      assert.doesNotMatch(logoFile(c), /NaN|undefined/);
    }
  }
});

test('une image personnelle devient une mosaïque, et rien d’autre', () => {
  const good = { w: 2, h: 2, data: 'ff0000......00ff000000ff' };
  const c = normalize({ terminal: { logo: 'image', mosaic: good } });
  assert.deepEqual([c.terminal.logo, c.terminal.mosaic], ['image', good]);
  assert.deepEqual(normalize(c), c);
  assert.equal(plain(logoFile(c)), '▀▄\n');
  for (const bad of [null, { ...good, w: 3 }, { ...good, h: 3 }, { w: 2, h: 2, data: '\x1b]0;x\x07'.padEnd(24, '0') }, { w: 1e9, h: 2, data: '' }, 'x']) {
    const n = normalize({ terminal: { logo: 'image', mosaic: bad } }).terminal;
    assert.deepEqual([n.logo, n.mosaic], ['bowl', null]);
  }
});

test('l’ASCII art n’emploie que des caractères simples, chacun avec sa couleur', () => {
  const p = resolvePalette(normalize({}));
  const ascii = Object.entries(LOGOS).filter(([, l]) => l.art || l.shade);
  assert.ok(ascii.length >= 45);
  for (const [id] of ascii) {
    const d = logo({ logo: id }, p);
    assert.ok(d.w <= 34 && d.h <= 17, `${id} : ${d.w} × ${d.h}`);
    assert.ok(d.lines.every((x, y) => /^[ -~]*$/.test(x) && d.tint[y].length === x.length && d.tint[y].every(isHex)), id);
  }
});
