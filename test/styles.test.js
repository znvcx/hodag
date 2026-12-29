import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Styles } from '../src/engine/styles.js';
import { AMBIANCES, fromAmbiance } from '../src/shared/ambiances.js';
import { normalize } from '../src/shared/model.js';

test('garder des styles et passer de l’un à l’autre, sans perdre ses habitudes', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz styles '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'styles.json');
  const styles = new Styles(file);
  const [a, b] = AMBIANCES.map(fromAmbiance);
  const mine = normalize({ ...a, mod: 'ctrl+alt', keys: { close: 'ctrl+alt+x' }, windows: { ...a.windows, rules: [{ app: 'bf6', do: 'game' }] }, system: { hideIcons: false } });
  assert.equal(await styles.after(mine), null, 'aucun style');
  await styles.add(a);
  assert.equal(await styles.after(mine), null, 'le seul style est déjà en place');
  await styles.add(b);
  const next = await styles.after(mine);
  assert.equal(next.name, b.name);
  assert.deepEqual([next.mod, next.keys, next.windows.rules, next.system.hideIcons], ['ctrl+alt', mine.keys, mine.windows.rules, false]);
  assert.equal((await styles.after(next)).name, a.name, 'et on revient au premier');
  assert.equal((await styles.add({ ...b, name: b.name.toUpperCase() })).length, 2, 'même nom : remplacé');
  assert.equal((await styles.remove((await styles.list())[0].id)).length, 1);
  for (const bad of ['{', '{"a":1}', '[null, 4, {"id": 3}]']) { await fs.writeFile(file, bad); assert.deepEqual(await styles.list(), []); }
});

test('un style appliqué est enregistré, une seule fois, sous un nom à lui', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz styles '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const styles = new Styles(path.join(dir, 'styles.json'), () => 0);
  const a = fromAmbiance(AMBIANCES[0]);
  const b = normalize({ ...a, palette: 'nord' });
  const names = async () => (await styles.list()).map((s) => s.config.name);
  assert.equal((await styles.keep(a)).name, 'Ambre', 'un mot, pas le nom de l’ambiance');
  assert.equal((await styles.keep({ ...a, mod: 'ctrl+alt' })).name, 'Ambre', 'même apparence : rien de nouveau');
  assert.equal((await styles.keep({ ...b, name: 'Ambre' })).name, 'Anis', 'retouché : un autre style, l’ancien reste');
  assert.deepEqual(await names(), ['Ambre', 'Anis']);
  assert.equal((await styles.after({ ...b, name: 'Averse' })).name, 'Ambre', 'le nom ne compte pas pour se repérer');
  assert.equal((await styles.keep({ ...a, palette: 'rose', name: 'Bureau de Léa' })).name, 'Bureau de Léa', 'un vrai nom est gardé');
  await styles.add({ ...b, name: 'Travail' });
  assert.deepEqual(await names(), ['Ambre', 'Travail', 'Bureau de Léa'], 'même apparence, autre nom : renommé');

  // Appliquer deux fois en même temps ne perd rien.
  await Promise.all([10, 11].map((gap) => styles.keep({ ...a, windows: { ...a.windows, gap } })));
  assert.equal((await names()).length, 5);
  for (let gap = 12; gap < 48; gap++) await styles.keep({ ...a, windows: { ...a.windows, gap, outer: gap } });
  const full = await names();
  assert.deepEqual([full.length, full.includes('Travail'), new Set(full).size], [40, true, 40], 'pleine : les noms choisis restent');
});

test('le ménage retire les anciens styles d’un coup, sauf les nommés et celui en place', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz styles '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const styles = new Styles(path.join(dir, 'styles.json'));
  const a = fromAmbiance(AMBIANCES[0]);
  const at = (gap) => ({ ...a, windows: { ...a.windows, gap } });
  const gaps = (list) => list.map((s) => s.config.windows.gap);
  await styles.keep(at(1));
  await styles.add({ ...at(2), name: 'Travail' });
  for (let gap = 3; gap < 9; gap++) await styles.keep(at(gap));
  const current = (await styles.list())[0].id;
  assert.deepEqual(gaps(await styles.tidy(10, current)), [1, 2, 3, 4, 5, 6, 7, 8], 'moins que la limite : rien ne part');
  assert.deepEqual(gaps(await styles.tidy(2, current)), [1, 2, 7, 8], 'les plus récents restent');
  assert.deepEqual(gaps(await styles.tidy(0, current)), [1, 2]);
  assert.deepEqual(gaps(await styles.tidy(0)), [2], 'rien en place : seul le style nommé reste');
});
