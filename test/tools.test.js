// Vérifie que la mise à jour d'un outil avec `keep` (Sigma) ne perd jamais les données utilisateur.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Engine } from '../src/engine/engine.js';
import { install, isInstalled, TOOLS } from '../src/engine/tools.js';
import { BIN, run } from '../src/engine/windows.js';

/** Fabrique une archive tar compatible avec `install('sigma', ...)` et met à jour TOOLS.sigma temporairement. */
async function makeSigmaArchive(t, base, { emptyKeep = false, version = TOOLS.sigma.version } = {}) {
  const src = path.join(base, `archive-src-${version}`);
  const inner = path.join(src, ...TOOLS.sigma.inner);
  await fs.mkdir(inner, { recursive: true });
  await fs.writeFile(path.join(inner, TOOLS.sigma.exe), `sigma-${version}`);
  if (emptyKeep) await fs.mkdir(path.join(inner, TOOLS.sigma.keep), { recursive: true });
  const archive = path.join(base, `sigma-${version}.tar`);
  await run(BIN.tar, ['-cf', archive, '-C', src, TOOLS.sigma.inner[0]]);
  const data = await fs.readFile(archive);

  const saved = { ...TOOLS.sigma };
  const origFetch = globalThis.fetch;
  TOOLS.sigma.version = version;
  TOOLS.sigma.size = data.length;
  TOOLS.sigma.sha256 = createHash('sha256').update(data).digest('hex');
  globalThis.fetch = async () => new Response(data, { status: 200 });
  t.after(() => {
    Object.assign(TOOLS.sigma, saved);
    globalThis.fetch = origFetch;
  });
}

test('Sigma : échec de rename(inner, dest) et du repli ne perd pas sigma-file-manager-data', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-sigma-fail-'));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  await makeSigmaArchive(t, base);

  const dest = path.join(base, 'apps', 'sigma');
  const work = path.join(base, 'tmp');
  const keepDir = path.join(dest, TOOLS.sigma.keep);
  const settings = path.join(keepDir, 'settings.json');
  await fs.mkdir(keepDir, { recursive: true });
  await fs.writeFile(path.join(dest, TOOLS.sigma.exe), 'old-exe');
  await fs.writeFile(path.join(dest, '.version'), '1.0.0');
  await fs.writeFile(settings, JSON.stringify({ custom: 42 }));

  const origRename = fs.rename;
  let failRenames = true;
  t.mock.method(fs.default, 'rename', async (src, dst, ...rest) => {
    if (failRenames && (dst === dest || dst === keepDir)) {
      throw Object.assign(new Error('verrou antivirus'), { code: 'EACCES' });
    }
    return origRename(src, dst, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

  await assert.rejects(install('sigma', dest, work), /verrou antivirus/);

  // Simule le nettoyage de tmp/ au lancement suivant (applyNow).
  await fs.rm(work, { recursive: true, force: true });
  failRenames = false;

  // Une nouvelle tentative doit retrouver les réglages utilisateur.
  await install('sigma', dest, work);
  assert.equal(JSON.parse(await fs.readFile(settings, 'utf8')).custom, 42);
});

test('Sigma : interruption juste après rename(inner, dest) avec keep vide dans l’archive puis relance Appliquer', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-sigma-empty-'));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  await makeSigmaArchive(t, base, { emptyKeep: true });

  const e = new Engine({ assets: path.resolve('assets'), home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const dest = e.at('apps', 'sigma');
  const keepDir = path.join(dest, TOOLS.sigma.keep);
  const settings = path.join(keepDir, 'settings.json');
  await fs.mkdir(keepDir, { recursive: true });
  await fs.writeFile(path.join(dest, TOOLS.sigma.exe), 'old-exe');
  await fs.writeFile(path.join(dest, '.version'), '1.0.0');
  await fs.writeFile(settings, JSON.stringify({ custom: 42 }));

  const origRename = fs.rename;
  let crashAfterPublish = true;
  t.mock.method(fs.default, 'rename', async (src, dst, ...rest) => {
    if (crashAfterPublish && dst === keepDir && src.endsWith('.sauvegarde')) {
      crashAfterPublish = false;
      throw new Error('interruption brutale');
    }
    return origRename(src, dst, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

  await assert.rejects(e.install('sigma'), /interruption brutale/);
  // Simule aussi le cas où un dossier keep vide serait présent dans dest après interruption.
  await fs.mkdir(keepDir, { recursive: true });
  assert.equal(await isInstalled('sigma', dest), false);
  await e.install('sigma');
  assert.equal(await isInstalled('sigma', dest), true);
  assert.ok(existsSync(settings), 'les réglages utilisateur doivent être restaurés');
  assert.equal(JSON.parse(await fs.readFile(settings, 'utf8')).custom, 42);
});

test('Sigma : interruption après rename(inner, dest), modification par l’utilisateur, puis mise à jour suivante', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-sigma-edit-'));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  await makeSigmaArchive(t, base, { emptyKeep: true, version: '2.4.0' });

  const e = new Engine({ assets: path.resolve('assets'), home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const dest = e.at('apps', 'sigma');
  const keepDir = path.join(dest, TOOLS.sigma.keep);
  const settings = path.join(keepDir, 'settings.json');
  const uniqueFile = path.join(keepDir, 'bookmarks.json');
  await fs.mkdir(keepDir, { recursive: true });
  await fs.writeFile(path.join(dest, TOOLS.sigma.exe), 'old-exe');
  await fs.writeFile(path.join(dest, '.version'), '1.0.0');
  await fs.writeFile(settings, JSON.stringify({ custom: 42 }));
  await fs.writeFile(uniqueFile, JSON.stringify(['ancien']));

  const origRename = fs.rename;
  let crashAfterPublish = true;
  t.mock.method(fs.default, 'rename', async (src, dst, ...rest) => {
    if (crashAfterPublish && dst === keepDir && src.endsWith('.sauvegarde')) {
      crashAfterPublish = false;
      throw new Error('interruption brutale');
    }
    return origRename(src, dst, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

  await assert.rejects(e.install('sigma'), /interruption brutale/);

  // L'utilisateur ouvre Sigma et recrée un profil par défaut avant la mise à jour suivante.
  await fs.mkdir(keepDir, { recursive: true });
  await fs.writeFile(settings, JSON.stringify({ custom: 99 }));

  // Une nouvelle version sort : les deux profils doivent être conservés et l'emplacement de l'ancien signalé.
  await makeSigmaArchive(t, base, { emptyKeep: true, version: '2.5.0' });
  const warnings = [];
  await e.install('sigma', () => {}, warnings);
  assert.equal(JSON.parse(await fs.readFile(settings, 'utf8')).custom, 99);
  const preserved = `${dest}.sauvegarde-1`;
  assert.equal(JSON.parse(await fs.readFile(path.join(preserved, 'bookmarks.json'), 'utf8'))[0], 'ancien');
  assert.ok(warnings.some((w) => w.includes(preserved)), 'l’emplacement de l’ancien profil doit être signalé');
});

test('Sigma : écriture concurrente entre readdir et suppression du profil vide', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-sigma-race-'));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  await makeSigmaArchive(t, base, { emptyKeep: true, version: '2.4.0' });

  const e = new Engine({ assets: path.resolve('assets'), home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const dest = e.at('apps', 'sigma');
  const keepDir = path.join(dest, TOOLS.sigma.keep);
  const settings = path.join(keepDir, 'settings.json');
  await fs.mkdir(keepDir, { recursive: true });
  await fs.writeFile(path.join(dest, TOOLS.sigma.exe), 'old-exe');
  await fs.writeFile(path.join(dest, '.version'), '1.0.0');
  await fs.writeFile(settings, JSON.stringify({ custom: 42 }));

  const origRename = fs.rename;
  let crashAfterPublish = true;
  t.mock.method(fs.default, 'rename', async (src, dst, ...rest) => {
    if (crashAfterPublish && dst === keepDir && src.endsWith('.sauvegarde')) {
      crashAfterPublish = false;
      throw new Error('interruption brutale');
    }
    return origRename(src, dst, ...rest);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

  await assert.rejects(e.install('sigma'), /interruption brutale/);
  await fs.mkdir(keepDir, { recursive: true });

  // Injecte une écriture par Sigma juste après le readdir qui a trouvé keepDir vide.
  const origReaddir = fs.readdir;
  let injected = false;
  t.mock.method(fs.default, 'readdir', async (dir, ...rest) => {
    const entries = await origReaddir(dir, ...rest);
    if (!injected && dir === keepDir && entries.length === 0) {
      injected = true;
      await fs.writeFile(path.join(keepDir, 'late.json'), JSON.stringify({ fresh: true }));
    }
    return entries;
  });
  syncBuiltinESMExports();

  const warnings = [];
  await e.install('sigma', () => {}, warnings);
  assert.equal(JSON.parse(await fs.readFile(path.join(keepDir, 'late.json'), 'utf8')).fresh, true);
  const preserved = `${dest}.sauvegarde-1`;
  assert.equal(JSON.parse(await fs.readFile(path.join(preserved, 'settings.json'), 'utf8')).custom, 42);
  assert.ok(warnings.some((w) => w.includes(preserved)), 'l’emplacement de l’ancien profil doit être signalé');
});
