// L'explorateur choisi : un seul à la fois, téléchargé seulement s'il le faut, et gardé quand on change de décor.
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'js-yaml';
import * as gen from '../src/engine/generate.js';
import { TOOLS, neededTools } from '../src/engine/tools.js';
import { EXPLORERS, KINDS } from '../src/shared/explorers.js';
import { keepHabits, normalize, resolvePalette } from '../src/shared/model.js';

const yazi = normalize({ explorer: 'yazi' });
const plain = normalize({});
const commands = (c) => load(gen.glazewm(c)).keybindings.flatMap((k) => k.commands);

test('l’explorateur de Windows reste le choix d’origine', () => {
  assert.equal(plain.explorer, 'windows');
  for (const bad of ['rm', '__proto__', null, {}]) assert.equal(normalize({ explorer: bad }).explorer, 'windows');
  assert.ok(!neededTools(plain).includes('yazi'));
  assert.ok(commands(plain).includes('shell-exec explorer.exe'));
  assert.doesNotMatch(gen.glazewm(plain) + gen.terminalFragment(plain), /Hodag fichiers/);
});

test('Yazi choisi : téléchargé, dans son profil, et sur le raccourci', () => {
  assert.ok(neededTools(yazi).includes('yazi'));
  assert.ok(commands(yazi).some((x) => x.endsWith('-p "Hodag fichiers"')));
  assert.ok(!commands(yazi).includes('shell-exec explorer.exe'));
  const profile = JSON.parse(gen.terminalFragment(yazi)).profiles.find((p) => p.name === 'Hodag fichiers');
  assert.match(profile.commandline, /\/d \/s \/c ""%LOCALAPPDATA%\\Hodag\\yazi\.cmd""$/);
  for (const e of Object.values(EXPLORERS)) assert.ok(e.tool === null || TOOLS[e.tool], e.name);
});

test('changer de décor ne change pas d’explorateur', () => {
  assert.equal(keepHabits(plain, yazi).explorer, 'yazi');
});

test('le thème suit la palette, et chaque extension n’a qu’une icône', () => {
  const theme = gen.yaziTheme(yazi);
  assert.ok(theme.includes(resolvePalette(yazi).main));
  assert.notEqual(theme, gen.yaziTheme({ ...yazi, palette: 'nord' }));
  assert.doesNotMatch(theme, /undefined|null|NaN/);
  const exts = Object.values(KINDS).flatMap((k) => k.exts);
  assert.equal(new Set(exts).size, exts.length);
});

test('le module d’Entrée commence par « @sync », sans quoi Yazi n’ouvre rien', () => {
  const plugin = gen.yaziFiles(normalize({ explorer: 'yazi' }))['plugins/hodag-entrer.yazi/main.lua'];
  assert.equal(plugin.split('\n')[0], '--- @sync entry');
});

test('superfile : isolé, à la palette, et sans touche en double', () => {
  const c = normalize({ explorer: 'superfile' });
  assert.ok(neededTools(c).includes('superfile') && !neededTools(c).includes('yazi'));
  const files = gen.explorerFiles(c);
  for (const k of ['CONFIG', 'DATA', 'STATE', 'CACHE']) assert.ok(files['superfile.cmd'].includes(`XDG_${k}_HOME=%~dp0superfile`), k);
  assert.match(files['superfile/superfile/config.toml'], /auto_check_update = false/);
  const theme = files['superfile/superfile/theme/hodag.toml'];
  assert.ok(theme.includes(resolvePalette(c).main));
  assert.doesNotMatch(theme, /undefined|null|NaN/);
  const rows = files['superfile/superfile/hotkeys.toml'].split('\n').filter((l) => l.includes(' = ') && !l.includes('_typing'));
  const keys = rows.flatMap((l) => JSON.parse(l.split(' = ')[1]).filter(Boolean));
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(gen.explorerFiles(plain), {});
});

test('Sigma : ouvert sans terminal, à la palette, sans perdre ce qu’il contient', () => {
  const c = normalize({ explorer: 'sigma' });
  assert.ok(neededTools(c).includes('sigma'));
  assert.ok(commands(c).includes('shell-exec %LOCALAPPDATA%\\Hodag\\apps\\sigma\\Sigma File Manager.exe'));
  assert.doesNotMatch(gen.terminalFragment(c), /Hodag fichiers/);
  const first = gen.sigmaFiles(c);
  assert.equal(first[gen.SIGMA_SETTINGS].language.locale, 'fr');
  const again = gen.sigmaFiles({ ...c, palette: 'nord' }, { [gen.SIGMA_SETTINGS]: { __schemaVersion: 30, windowCloseBehavior: 'keepRunning' }, [gen.SIGMA_EXTENSIONS]: { installedExtensions: { autre: { version: '2' } }, recentCommandIds: ['x'] } });
  assert.deepEqual(again[gen.SIGMA_SETTINGS], { __schemaVersion: 30, windowCloseBehavior: 'keepRunning', theme: 'extension:hodag.couleurs:hodag' });
  assert.deepEqual(Object.keys(again[gen.SIGMA_EXTENSIONS].installedExtensions), ['autre', 'hodag.couleurs']);
  assert.notDeepEqual(gen.sigmaTheme(c), gen.sigmaTheme({ ...c, palette: 'nord' }));
  for (const palette of ['nord', 'latte']) for (const v of Object.values(gen.sigmaTheme({ palette }).variables)) assert.match(v, /^\d{1,3} \d+\.\d% \d+\.\d%$/);
  assert.equal(gen.sigmaTheme({ palette: 'latte' }).baseTheme, 'light');
});
