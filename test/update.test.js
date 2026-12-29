// La mise à jour, sans réseau : ce qu'on accepte de GitHub, et le remplacement des fichiers.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fetchUpdate, findUpdate, newer, placeInstaller, placePortable, replaced, sweep, takePlace } from '../src/engine/update.js';

const data = Buffer.from('nouveau programme');
const digest = `sha256:${createHash('sha256').update(data).digest('hex')}`;
const asset = (more) => ({ name: 'Hodag-installation.exe', size: data.length, digest, browser_download_url: 'https://pirate.example/x.exe', ...more });
const release = (more) => ({ tag_name: 'v1.10.0', assets: [asset(), asset({ name: 'Hodag-portable.exe' })], ...more });
const github = (t, body, status = 200) => t.mock.method(globalThis, 'fetch', async () => new Response(Buffer.isBuffer(body) ? body : JSON.stringify(body), { status }));

test('compare les versions comme des nombres', () => {
  for (const [a, b, want] of [['1.10.0', '1.9.3', true], ['1.9.3', '1.10.0', false], ['1.6.0', '1.6.0', false], ['2.0.0', '1.99.99', true], ['1.6.1', '1.6.0', true], ['1.5.9', '1.6.0', false]]) assert.equal(newer(a, b), want, `${a} ${b}`);
});

test('propose la bonne version, à une adresse que GitHub ne choisit pas', async (t) => {
  github(t, release());
  assert.equal((await findUpdate('1.6.0')).url, 'https://github.com/znvcx/hodag/releases/download/v1.10.0/Hodag-installation.exe');
  assert.match((await findUpdate('1.6.0', true)).url, /v1\.10\.0\/Hodag-portable\.exe$/);
  assert.equal(await findUpdate('1.10.0'), null);
  assert.deepEqual((await findUpdate('1.6.0')).changes, []);
  github(t, release({ body: '## Titre\r\n- **Un** `code`\n- <img src=x>\ntexte\n' + '- x\n'.repeat(20) }));
  assert.deepEqual((await findUpdate('1.6.0')).changes, ['Un code', '<img src=x>', 'x', 'x', 'x', 'x']);
});

test('ignore une publication incomplète ou douteuse', async (t) => {
  for (const bad of [{ tag_name: 'v2.0.0-beta' }, { tag_name: 'v2/../../x' }, { tag_name: null }, { assets: [] }, { assets: undefined }, { assets: [asset({ digest: null })] }, { assets: [asset({ digest: 'sha256:abc' })] }, { assets: [asset({ size: 9e9 })] }, { assets: [asset({ size: '5' })] }]) {
    github(t, release(bad));
    assert.equal(await findUpdate('1.6.0'), null, JSON.stringify(bad));
  }
  github(t, {}, 403);
  await assert.rejects(findUpdate('1.6.0'), /403/);
});

test('refuse un fichier modifié en route', async (t) => {
  github(t, release());
  const update = await findUpdate('1.6.0');
  github(t, data);
  assert.deepEqual(await fetchUpdate(update), data);
  github(t, Buffer.from('programme  pirate'));
  await assert.rejects(fetchUpdate(update), /pas celui attendu/);
});

test('installateur silencieux ; la portable prend la place de l’ancienne dès qu’elle est libre', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz maj '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const maj = path.join(dir, 'maj');
  const setup = await placeInstaller(data, maj);
  assert.deepEqual(await fs.readFile(setup.exe), data);
  assert.ok(setup.args.includes('/S') && setup.args.includes('--force-run'));

  const target = path.join(dir, 'Ma Riz.exe');
  await fs.writeFile(target, 'ancien');
  const next = await placePortable(data, maj, target);
  assert.equal(await fs.readFile(target, 'utf8'), 'ancien', 'rien ne change tant que l’ancienne tourne');
  assert.equal(replaced(next.args), target);
  assert.equal(replaced(['--remplace=C:\\x.txt']), null);

  // Occupé deux fois, puis libre.
  const { rename } = fs.default;
  let busy = 2;
  t.mock.method(fs.default, 'rename', async (...a) => { if (busy-- > 0) throw Object.assign(new Error(), { code: 'EBUSY' }); return rename(...a); });
  syncBuiltinESMExports();
  await takePlace(next.exe, target);
  assert.deepEqual(await fs.readFile(target), data);
  await sweep(maj);
  assert.deepEqual(await fs.readdir(dir), ['Ma Riz.exe']);
  await assert.rejects(placePortable(data, maj, path.join(dir, 'absent', 'Riz.exe')), /ne peut pas écrire/);
});
