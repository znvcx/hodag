// Cycle complet dans un faux dossier utilisateur (avec espaces et accents), sans toucher à Windows.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Engine } from '../src/engine/engine.js';
import { TOOLS } from '../src/engine/tools.js';
import { AMBIANCES, fromAmbiance } from '../src/shared/ambiances.js';

const assets = path.resolve('assets');
const render = async (m) => m.map((x) => ({ id: x.id, data: Buffer.from('png') }));

test('installer, appliquer deux fois, annuler', { timeout: 170000 }, async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'riz é test '));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  const e = new Engine({ assets, home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const out = e.outside();
  await fs.mkdir(path.dirname(out.yasb), { recursive: true });
  await fs.writeFile(out.yasb, 'config perso de quelqu’un');

  // Installations en parallèle ici pour gagner du temps ; l'application les fait l'une après l'autre.
  await Promise.all(['yasb', 'fastfetch', 'btop'].map((id) => e.install(id)));
  await e.install('glazewm');
  for (const id of Object.keys(TOOLS)) assert.ok(existsSync(e.exe(id)), id);
  assert.ok(existsSync(e.at('apps', 'glazewm', 'cli', 'glazewm.exe')));

  const steps = [];
  await e.apply(fromAmbiance(AMBIANCES[0]), render, (p) => steps.push(p));
  assert.ok(steps.every((s) => s.status !== 'error'));
  assert.match(await fs.readFile(out.yasb, 'utf8'), /workspaces/);
  assert.match(await fs.readFile(e.at('apps', 'btop', 'btop.conf'), 'utf8'), /color_theme = "hodag"/);
  await e.apply(fromAmbiance(AMBIANCES[2]), render);
  assert.equal((await e.state()).config.name, AMBIANCES[2].name);
  assert.equal((await e.state()).previous.name, AMBIANCES[0].name, 'le bureau remplacé reste à portée d’un clic');
  await e.apply({ ...fromAmbiance(AMBIANCES[2]), name: 'Autre nom' }, render);
  assert.equal((await e.state()).previous.name, AMBIANCES[0].name, 'réappliquer le même ne le fait pas oublier');

  await e.undo({ removeTools: true });
  assert.equal(await fs.readFile(out.yasb, 'utf8'), 'config perso de quelqu’un', 'l’original d’avant la première fois revient');
  for (const k of ['glazewm', 'styles', 'terminal']) assert.ok(!existsSync(out[k]), k);
  assert.ok(!existsSync(e.at('apps')));
  assert.equal((await e.state()).applied, false);
  assert.ok(!(await e.state()).previous);
});

test('un téléchargement falsifié est refusé', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'riz-'));
  const saved = TOOLS.btop.sha256;
  TOOLS.btop.sha256 = '0'.repeat(64);
  t.after(() => { TOOLS.btop.sha256 = saved; return fs.rm(base, { recursive: true, force: true }); });
  const e = new Engine({ assets, home: base, local: base, system: false });
  await assert.rejects(e.install('btop'), /pas celui attendu/);
  assert.ok(!existsSync(e.exe('btop')));
});
