import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { addEntry, notes, page, release } from '../scripts/changelog.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const releases = JSON.parse(read('src/changelog.json'));

test('journal bien formé, page GitHub à jour, version courante annoncée', () => {
  for (const [i, r] of releases.entries()) {
    assert.ok(r.version === null ? i === 0 : /^\d+\.\d+\.\d+$/.test(r.version));
    assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(r.changes.length && r.changes.every((c) => typeof c === 'string' && c.trim()));
  }
  assert.equal(read('CHANGELOG.md').replaceAll('\r', ''), page(releases), 'lance « node scripts/changelog.mjs --page »');
  assert.equal(releases.find((r) => r.version).version, JSON.parse(read('package.json')).version, 'le numéro se change avec « --release »');
});

test('ajoute un résumé, puis publie', () => {
  const base = [{ version: '1.0.0', date: '2026-01-01', changes: ['a'] }];
  const two = addEntry(addEntry(addEntry(base, '  b  ', '2026-01-02'), 'c', '2026-01-03'), 'c', '2026-01-03');
  assert.deepEqual(two[0], { version: null, date: '2026-01-03', changes: ['c', 'b'] });
  const out = release(two, '1.1.0', '2026-01-04');
  assert.equal(out[0].version, '1.1.0');
  assert.equal(release(out, '1.1.0'), out);
  assert.match(notes(out, '1.1.0', 'abc'), /- c\n- b\n[^]*abc/);
  for (const bad of [
    () => addEntry(base, ' '),
    () => addEntry(base, '--relase'),
    () => release(base, '1.1.0'),
    () => release(two, '1.1'),
    () => release(out, '1.0.0'),
    () => release(addEntry(out, 'nouveauté', '2026-01-05'), '1.0.5'),
    () => release(addEntry(out, 'nouveauté', '2026-01-05'), '1.0.0'),
    () => notes(base, '9.9.9', ''),
  ]) assert.throws(bad);
});
