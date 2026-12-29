import assert from 'node:assert/strict';
import test from 'node:test';
import { GameMode, isGame } from '../src/fond/games.js';

const known = new Set(['d:\\jeux\\bf6.exe']);
const front = (path, more) => ({ path, full: true, exclusive: false, ...more });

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
