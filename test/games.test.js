import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { GameController } from '../src/fond/game-controller.js';
import { GameMode, isGame } from '../src/fond/games.js';

const known = new Set(['d:\\jeux\\bf6.exe']);
const front = (exe, more) => ({ path: exe, full: true, exclusive: false, ...more });

test('un jeu en plein écran est reconnu, une vidéo ou un navigateur ne l’est pas', () => {
  assert.equal(isGame(front('D:\\Jeux\\BF6.exe'), known), true, 'connu de Windows');
  assert.equal(isGame(front('E:\\SteamLibrary\\steamapps\\common\\Hades\\Hades.exe'), known), true, 'rangé par Steam');
  assert.equal(isGame(front('C:\\x\\Emu.exe'), known, [{ app: 'emu', do: 'game' }]), true, 'déclaré par l’utilisateur');
  assert.equal(isGame(front('', { exclusive: true }), known), true, 'plein écran exclusif');
  assert.equal(isGame(front('C:\\Program Files\\Google\\Chrome\\chrome.exe'), known), false);
  assert.equal(isGame(front('D:\\Jeux\\bf6.exe', { full: false }), known), false, 'en fenêtre');
  assert.equal(isGame(null, known), false);
});

test('le mode jeu ne clignote pas', () => {
  const g = new GameMode();
  const run = (s) => [...s].map((x) => (g.tick(x === 'J') ? (g.on ? '+' : '-') : '.')).join('');
  assert.equal(run('J.JJJJ..JJ...JJ'), '...+....' + '....-.+');
});

test('GameMode.reset remet on et count à zéro', () => {
  const g = new GameMode();
  g.tick(true);
  g.tick(true);
  assert.equal(g.on, true);
  g.tick(false);
  g.reset();
  assert.equal(g.on, false);
  assert.equal(g.count, 0);
  assert.equal(g.tick(true), false);
  assert.equal(g.tick(true), true);
});

test('GameController conserve jeu.json si la remise en état échoue', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-game-'));
  const game = path.join(dir, 'jeu.json');
  let failBar = true;
  let paused = false;
  const ctrl = new GameController({
    paths: { game, glazewmExe: 'glazewm.exe', yasbcExe: 'yasbc.exe' },
    getConfig: () => ({ windows: { tiling: true, rules: [] }, bar: { enabled: true }, system: { games: true } }),
    exec: async (exe, args) => {
      if (args[0] === 'query') return { stdout: JSON.stringify({ data: paused }) };
      if (args[0] === 'command') { paused = !paused; return { stdout: '' }; }
      if (args[0] === 'show-bar' && failBar) throw new Error('yasb indisponible');
      return { stdout: '' };
    },
  });
  try {
    await ctrl.setGame(true);
    assert.deepEqual(JSON.parse(await fs.readFile(game, 'utf8')), { paused: true, bar: true });
    await ctrl.setGame(false);
    assert.deepEqual(JSON.parse(await fs.readFile(game, 'utf8')), { paused: false, bar: true });
    failBar = false;
    await ctrl.setGame(false);
    await assert.rejects(fs.access(game), { code: 'ENOENT' });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
