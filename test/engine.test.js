// Cycle complet dans un faux dossier utilisateur (avec espaces et accents), sans toucher à Windows.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Engine } from '../src/engine/engine.js';
import { SIGMA_SETTINGS } from '../src/engine/generate.js';
import { readJson } from '../src/engine/files.js';
import { isCompanionAlive } from '../src/engine/processes.js';
import { Styles } from '../src/engine/styles.js';
import { TOOLS } from '../src/engine/tools.js';
import { BIN, run } from '../src/engine/windows.js';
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
  await Promise.all(['yasb', 'fastfetch', 'btop', 'yazi', 'superfile', 'sigma'].map((id) => e.install(id)));
  assert.equal(await e.install('glazewm'), true, 'première installation renvoie true');
  for (const id of Object.keys(TOOLS)) assert.ok(existsSync(e.exe(id)), id);
  assert.ok(existsSync(e.at('apps', 'glazewm', 'cli', 'glazewm.exe')));

  const steps = [];
  await e.apply(fromAmbiance(AMBIANCES[0]), render, (p) => steps.push(p));
  assert.ok(steps.every((s) => s.status !== 'error'));
  assert.match(await fs.readFile(out.yasb, 'utf8'), /workspaces/);
  assert.match(await fs.readFile(e.at('apps', 'btop', 'btop.conf'), 'utf8'), /color_theme = "hodag"/);
  assert.ok(!existsSync(e.at('yazi.cmd')), 'sans Yazi, rien de lui n’est écrit');
  await e.apply({ ...fromAmbiance(AMBIANCES[0]), explorer: 'yazi' }, render);
  for (const f of ['yazi.cmd', 'yazi/theme.toml', 'yazi/plugins/mime-ext.yazi/local.lua', 'yazi/plugins/hodag-fiche.yazi/main.lua']) assert.ok(existsSync(e.at(f)), f);
  assert.match(await fs.readFile(out.terminal, 'utf8'), /Hodag fichiers/);
  await e.apply({ ...fromAmbiance(AMBIANCES[0]), explorer: 'superfile' }, render);
  for (const f of ['superfile.cmd', 'superfile/superfile/config.toml', 'superfile/superfile/theme/hodag.toml']) assert.ok(existsSync(e.at(f)), f);
  assert.match(await fs.readFile(out.terminal, 'utf8'), /superfile\.cmd/);
  await e.apply({ ...fromAmbiance(AMBIANCES[0]), explorer: 'sigma' }, render);
  const settings = e.at(SIGMA_SETTINGS);
  await fs.writeFile(settings, JSON.stringify({ ...await readJson(settings), theme: 'light', animations: 'long' }));
  await e.apply({ ...fromAmbiance(AMBIANCES[1]), explorer: 'sigma' }, render);
  const { theme, animations } = await readJson(settings);
  assert.deepEqual([theme, animations], ['extension:hodag.couleurs:hodag', 'long'], 'nos couleurs, et les réglages de l’utilisateur');
  assert.equal(await e.install('sigma'), false, 'outil déjà installé renvoie false');
  assert.equal((await readJson(settings)).animations, 'long', 'une nouvelle version garde ses réglages');
  await e.apply(fromAmbiance(AMBIANCES[0]), render);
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

test('readJson renvoie la valeur par défaut seulement si absent', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-json-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  assert.deepEqual(await readJson(path.join(base, 'absent.json'), { ok: true }), { ok: true });
  const bad = path.join(base, 'bad.json');
  await fs.writeFile(bad, '{tronqué');
  await assert.rejects(readJson(bad, []), /illisible/);
});

test('isCompanionAlive vérifie le battement daté', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-comp-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const companion = path.join(base, 'compagnon.json');
  const now = Date.now();
  await fs.writeFile(companion, JSON.stringify({ pid: process.pid, beat: now - 300_000 }));
  assert.equal(await isCompanionAlive({ companion }, { now }), false);
  await fs.writeFile(companion, JSON.stringify({ pid: process.pid, beat: now - 5_000 }));
  assert.equal(await isCompanionAlive({ companion }, { now }), true);
});

test('après un échec, un bureau en pause n’est pas relancé et les fichiers sont restaurés', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-rollback-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const e = new Engine({ assets, home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const out = e.outside();
  await fs.mkdir(path.dirname(out.yasb), { recursive: true });
  await fs.writeFile(out.yasb, 'ancien-yasb');
  const prevConfig = fromAmbiance(AMBIANCES[0]);
  await e.saveState({ applied: true, paused: true, config: prevConfig, backup: { files: {}, system: null } });
  let started = 0;
  let running = new Set();
  e.system = true;
  e.start = async () => { started++; };
  e.stop = async () => {};
  e.windows = {
    processes: () => running,
    accentRegistry: () => ({}),
    powershell: async (cmd) => {
      if (cmd === 'snapshot') return { snapshot: { monitors: [] } };
      if (cmd === 'apply') throw new Error('échec windows');
      return {};
    },
  };
  e.monitors = async () => [{ id: 'm1', x: 0, y: 0, w: 1920, h: 1080 }];

  const nextConfig = { ...fromAmbiance(AMBIANCES[1]), windows: { ...fromAmbiance(AMBIANCES[1]).windows, tiling: false }, bar: { ...fromAmbiance(AMBIANCES[1]).bar, enabled: true } };
  await e.apply(nextConfig, render).then(() => assert.fail('devrait échouer'), (err) => assert.match(err.message, /échec windows/));
  assert.equal(started, 0, 'un bureau en pause ne doit pas être relancé');
  assert.equal(await fs.readFile(out.yasb, 'utf8'), 'ancien-yasb', 'les fichiers modifiés doivent être restaurés');

  // Si le bureau n'est pas en pause et n'utilise pas GlazeWM, on vérifie yasb.exe.
  await e.saveState({ paused: false, config: { ...prevConfig, windows: { ...prevConfig.windows, tiling: false }, bar: { ...prevConfig.bar, enabled: true } } });
  running = new Set();
  await e.apply(nextConfig, render).catch(() => {});
  assert.equal(started, 1, 'relance si non en pause et yasb.exe absent');
});

test('un état ou des styles abîmés sont mis de côté, et Hodag repart', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-abime-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const e = new Engine({ assets, home: base, local: base, system: false });
  await fs.mkdir(e.root, { recursive: true });
  await fs.writeFile(e.at('state.json'), '{"config": {"na');
  assert.deepEqual(await e.state(), {});
  assert.equal(await fs.readFile(e.at('state.json.abime'), 'utf8'), '{"config": {"na');
  const styles = new Styles(e.at('styles.json'));
  await fs.writeFile(styles.file, '[{"id"');
  assert.deepEqual(await styles.list(), []);
  await styles.add(fromAmbiance(AMBIANCES[0]));
  assert.equal((await styles.list()).length, 1);
  assert.equal(await fs.readFile(`${styles.file}.abime`, 'utf8'), '[{"id"');
});

test('restauration atomique après échec : résiste à un verrou temporaire et signale un échec persistant', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-restore-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  t.after(() => syncBuiltinESMExports());
  const e = new Engine({ assets, home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const out = e.outside();
  await fs.mkdir(path.dirname(out.yasb), { recursive: true });
  await fs.mkdir(path.dirname(out.glazewm), { recursive: true });
  await fs.writeFile(out.yasb, 'ancien-yasb');
  await fs.writeFile(out.glazewm, 'ancien-glazewm');
  const prevConfig = fromAmbiance(AMBIANCES[0]);
  await e.saveState({ applied: true, paused: true, config: prevConfig, backup: { files: {}, system: null } });

  const { writeFile, rename } = fs.default;
  let mode = null;
  let busy = 0;
  t.mock.method(fs.default, 'writeFile', async (file, ...rest) => {
    if (mode === 'transient' && file === out.yasb && busy-- > 0) throw Object.assign(new Error('verrou'), { code: 'EBUSY' });
    if (mode === 'permanent' && file === out.yasb) throw Object.assign(new Error('disque'), { code: 'EIO' });
    return writeFile(file, ...rest);
  });
  t.mock.method(fs.default, 'rename', async (src, dest, ...rest) => {
    if (mode === 'transient' && dest === out.yasb && busy-- > 0) throw Object.assign(new Error('verrou'), { code: 'EBUSY' });
    if (mode === 'permanent' && dest === out.yasb) throw Object.assign(new Error('disque'), { code: 'EIO' });
    return rename(src, dest, ...rest);
  });
  syncBuiltinESMExports();

  e.system = true;
  e.install = async () => false;
  e.start = async () => {};
  e.stop = async () => {};
  e.monitors = async () => [{ id: 'm1', x: 0, y: 0, w: 1920, h: 1080 }];
  e.windows = {
    processes: () => new Set(),
    accentRegistry: () => ({}),
    powershell: async (cmd) => {
      if (cmd === 'snapshot') return { snapshot: { monitors: [] } };
      if (cmd === 'apply') throw new Error('échec windows');
      return {};
    },
  };

  const nextConfig = {
    ...fromAmbiance(AMBIANCES[1]),
    windows: { ...fromAmbiance(AMBIANCES[1]).windows, tiling: true },
    bar: { ...fromAmbiance(AMBIANCES[1]).bar, enabled: true },
  };

  // 1. Verrou temporaire (EBUSY) pendant la restauration : retry() doit finir par restaurer le fichier.
  const origPs = e.windows.powershell;
  e.windows.powershell = async (cmd, ...args) => {
    if (cmd === 'apply') { mode = 'transient'; busy = 1; }
    return origPs(cmd, ...args);
  };
  await assert.rejects(e.apply(nextConfig, render), /échec windows/);
  mode = null;
  assert.equal(await fs.readFile(out.yasb, 'utf8'), 'ancien-yasb', 'yasb doit être restauré malgré un verrou temporaire');
  assert.equal(await fs.readFile(out.glazewm, 'utf8'), 'ancien-glazewm', 'glazewm doit être restauré');

  // 2. Échec persistant sur yasb : glazewm est tout de même restauré et l’erreur de restauration est signalée.
  e.windows.powershell = async (cmd, ...args) => {
    if (cmd === 'apply') mode = 'permanent';
    return origPs(cmd, ...args);
  };
  await assert.rejects(e.apply(nextConfig, render), (err) => {
    assert.match(err.message, /échec windows/);
    assert.match(err.message, /restaurer.*config\.yaml/i);
    return true;
  });
  mode = null;
  assert.equal(await fs.readFile(out.glazewm, 'utf8'), 'ancien-glazewm', 'les autres fichiers doivent être restaurés même si un échoue');
});

test('install renvoie true seulement si l’outil est installé ou mis à jour', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-install-ret-'));
  const saved = { ...TOOLS.btop };
  const origFetch = globalThis.fetch;
  let fetchCalls = 0;

  const packVersion = async (version) => {
    const src = path.join(base, `src-${version}`);
    const inner = path.join(src, ...TOOLS.btop.inner);
    await fs.mkdir(inner, { recursive: true });
    await fs.writeFile(path.join(inner, TOOLS.btop.exe), `btop-${version}`);
    const archive = path.join(base, `btop-${version}.tar`);
    await run(BIN.tar, ['-cf', archive, '-C', src, TOOLS.btop.inner[0]]);
    const data = await fs.readFile(archive);
    TOOLS.btop.version = version;
    TOOLS.btop.size = data.length;
    TOOLS.btop.sha256 = createHash('sha256').update(data).digest('hex');
    return data;
  };

  let currentArchive = await packVersion('1.0.5');
  globalThis.fetch = async () => {
    fetchCalls++;
    return new Response(currentArchive, { status: 200 });
  };
  t.after(async () => {
    Object.assign(TOOLS.btop, saved);
    globalThis.fetch = origFetch;
    await fs.rm(base, { recursive: true, force: true, maxRetries: 5 });
  });

  const e = new Engine({ assets, home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const pcts = [];
  assert.equal(await e.install('btop', (p) => pcts.push(p)), true, 'première installation renvoie true');
  assert.ok(existsSync(e.exe('btop')));
  assert.equal(fetchCalls, 1);
  assert.ok(pcts.length > 0);

  // Déjà installé à la même version : ne retélécharge pas et renvoie false.
  assert.equal(await e.install('btop'), false, 'déjà installé renvoie false');
  assert.equal(fetchCalls, 1);

  // Nouvelle version : réinstalle et renvoie true.
  currentArchive = await packVersion('1.0.6');
  assert.equal(await e.install('btop'), true, 'mise à jour renvoie true');
  assert.equal(fetchCalls, 2);
});

test('écran de verrouillage : lockFile n’est mémorisé que si plan.lock est appliqué sans échec', async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'hodag-lockfile-'));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  const e = new Engine({ assets, home: path.join(base, 'home'), local: path.join(base, 'local'), system: false });
  const cfg = {
    ...fromAmbiance(AMBIANCES[0]),
    windows: { ...fromAmbiance(AMBIANCES[0]).windows, tiling: false },
    bar: { ...fromAmbiance(AMBIANCES[0]).bar, enabled: false },
    terminal: { ...fromAmbiance(AMBIANCES[0]).terminal, fetch: false },
    explorer: 'windows',
  };
  await e.saveState({ applied: true, paused: true, config: cfg, backup: { files: {}, system: { lock: { file: 'orig-lock.jpg' } } } });
  await e.keep({ files: {}, system: { lock: { file: 'orig-lock.jpg', mode: 'spotlight' } } });

  let applyWarnings = [];
  let lastPlan = null;
  let extrasLock = { file: 'orig-lock.jpg' };
  e.system = true;
  e.install = async () => false;
  e.start = async () => {};
  e.stop = async () => {};
  e.monitors = async () => [
    { id: 'm1', x: 1920, y: 0, w: 1920, h: 1080 },
    { id: 'm2', x: 0, y: 0, w: 1920, h: 1080 },
  ];
  e.windows = {
    processes: () => new Set(),
    accentRegistry: () => ({}),
    powershell: async (cmd, arg) => {
      if (cmd === 'snapshot') return { snapshot: { monitors: [] } };
      if (cmd === 'extras') return extrasLock ? { lock: extrasLock } : {};
      if (cmd === 'apply') {
        lastPlan = arg;
        return { warnings: applyWarnings };
      }
      return {};
    },
  };

  // 1. Échec sur l'écran de verrouillage : lockFile ne doit PAS être enregistré.
  const lockCfg = { ...cfg, system: { ...cfg.system, lock: true } };
  applyWarnings = ['Écran de verrouillage : accès refusé'];
  const r1 = await e.apply(lockCfg, render);
  assert.ok(lastPlan.lock?.file, 'plan.lock est demandé');
  assert.equal((await e.state()).lockFile, undefined, 'échec : lockFile ne doit pas être mémorisé');
  assert.ok(r1.warnings.some((w) => w.startsWith('Écran de verrouillage')));

  // 2. Succès : lockFile est mémorisé sur l'écran principal.
  applyWarnings = [];
  await e.apply(lockCfg, render);
  const expectedLockFile = lastPlan.lock?.file;
  assert.ok(expectedLockFile?.endsWith('-1.png'), 'utilise le fond de l’écran principal');
  assert.equal((await e.state()).lockFile, expectedLockFile, 'succès : lockFile est mémorisé');

  // 3. Sans sauvegarde de l'ancien écran (base.lock absent), plan.lock est vide et lockFile n'est pas écrasé.
  await e.saveState({ lockFile: 'ancien.png' });
  await e.keep({ files: {}, system: {} });
  extrasLock = null;
  await e.apply(lockCfg, render);
  assert.equal(lastPlan.lock, undefined, 'sans base.lock, plan.lock reste absent');
  assert.equal((await e.state()).lockFile, 'ancien.png', 'sans plan.lock, lockFile ne doit pas être écrasé');

  // 4. Désactivation avec échec : lockFile et la sauvegarde sont conservés.
  await e.saveState({ lockFile: expectedLockFile });
  await e.keep({ files: {}, system: { lock: { file: 'orig-lock.jpg', mode: 'spotlight' } } });
  const unlockCfg = { ...cfg, system: { ...cfg.system, lock: false } };
  applyWarnings = ['Écran de verrouillage : refusé'];
  await e.apply(unlockCfg, render);
  assert.equal((await e.state()).lockFile, expectedLockFile, 'échec de restitution : lockFile conservé');
  assert.ok((await e.original()).system.lock, 'échec de restitution : sauvegarde conservée');

  // 5. Désactivation réussie : lockFile passe à null et la sauvegarde est rendue.
  applyWarnings = [];
  const r5 = await e.apply(unlockCfg, render);
  assert.equal((await e.state()).lockFile, null, 'restitution réussie : lockFile remis à null');
  assert.equal((await e.original()).system.lock, undefined, 'restitution réussie : sauvegarde retirée');
  assert.ok(r5.warnings.some((w) => w.includes('verrouillage')));
});
