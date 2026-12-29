import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { AsyncLock } from '../src/engine/lock.js';
import { hodagPaths, resolveEnv } from '../src/engine/paths.js';

test('AsyncLock sérialise acquire sans bloquer après une erreur et refuse tryAcquire', async () => {
  const lock = new AsyncLock();
  const order = [];
  const first = lock.acquire(async () => {
    order.push('a-start');
    await new Promise((r) => setTimeout(r, 20));
    order.push('a-end');
    throw new Error('boom');
  });
  await assert.rejects(() => lock.tryAcquire(async () => 'nope'), /en cours/);
  const second = lock.acquire(async () => {
    order.push('b');
    return 42;
  });
  await assert.rejects(() => first, /boom/);
  assert.equal(await second, 42);
  assert.deepEqual(order, ['a-start', 'a-end', 'b']);
  assert.equal(lock.locked, false);
});

test('resolveEnv et hodagPaths respectent HODAG_ESSAI', () => {
  const base = path.join('C:', 'tmp', 'essai');
  const env = resolveEnv({ HODAG_ESSAI: base, LOCALAPPDATA: 'C:\\ignored' });
  assert.equal(env.dry, true);
  assert.equal(env.home, path.join(base, 'home'));
  assert.equal(env.local, path.join(base, 'local'));
  assert.equal(env.root, path.join(base, 'local', 'Hodag'));
  const paths = hodagPaths(env.root);
  assert.equal(paths.order, path.join(env.root, 'fond.json'));
  assert.equal(paths.companion, path.join(env.root, 'compagnon.json'));
  assert.equal(paths.game, path.join(env.root, 'jeu.json'));
  assert.equal(paths.glazewmExe, path.join(env.root, 'apps', 'glazewm', 'cli', 'glazewm.exe'));
  assert.equal(paths.yasbcExe, path.join(env.root, 'apps', 'yasb', 'yasbc.exe'));
});
