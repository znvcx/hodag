// Le déroulé complet face à un faux Windows : aucun programme lancé, aucun réglage touché.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Engine } from '../src/engine/engine.js';
import { copyAtomic, write } from '../src/engine/files.js';
import { TOOLS } from '../src/engine/tools.js';
import { BIN, accentRegistry, processes } from '../src/engine/windows.js';
import { AMBIANCES, fromAmbiance } from '../src/shared/ambiances.js';

const monitors = [{ id: 'A', x: 0, y: 0, w: 3440, h: 1440, wallpaper: '' }, { id: 'B', x: -1440, y: 0, w: 1440, h: 2560, wallpaper: '' }];
const render = async (m) => m.map((x) => ({ id: x.id, data: Buffer.from('png') }));
const rice = fromAmbiance(AMBIANCES[0]);

test('les écritures concurrentes remplacent le fichier avec un contenu entier', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz écritures '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'state.json');
  const contents = Array.from({ length: 8 }, (_, i) => JSON.stringify({ value: String(i).repeat(4096) }));
  const results = await Promise.allSettled(contents.map((content) => write(file, content)));
  for (const result of results) assert.equal(result.status, 'fulfilled', String(result.reason));
  assert.ok(contents.includes(await fs.readFile(file, 'utf8')));
  assert.deepEqual(await fs.readdir(dir), ['state.json']);
});

test('un remplacement impossible nettoie son fichier temporaire', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz écritures '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'state.json');
  await fs.mkdir(target);
  await assert.rejects(write(target, '{}'));
  assert.deepEqual(await fs.readdir(dir), ['state.json']);
  assert.ok((await fs.stat(target)).isDirectory());
});

async function setup(t, { snapshot = {}, warnings = [] } = {}) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'riz faux '));
  t.after(() => fs.rm(base, { recursive: true, force: true, maxRetries: 5 }));
  const up = new Set();
  const log = [];
  const windows = {
    BIN, accentRegistry, processes: () => new Set(up),
    until: async (ok) => ok(new Set(up)),
    launch: (p) => log.push(['launch', p.exe]),
    async powershell(action, data) {
      log.push([action, data]);
      if (action === 'monitors') return { monitors };
      if (action === 'snapshot') return { snapshot: { monitors: structuredClone(monitors), registry: [{ path: 'x', name: 'y', exists: false }], taskbar: 2, iconsHidden: false, backgroundType: 0, ...snapshot } };
      if (action === 'extras') return { cursor: data.cursor && [{ name: 'Arrow', exists: true, kind: 'String', value: 'mien.cur' }], lock: data.lock && { file: `${data.lock}.jpg`, mode: 'spotlight' } };
      return { ok: true, warnings, fontsAdded: action === 'apply' ? [{ name: 'f', file: 'f.ttf' }] : undefined };
    },
    async run(exe, args) {
      log.push([path.basename(exe), args.join(' ')]);
      if (exe === BIN.cmd) { up.add('glazewm.exe'); up.add('yasb.exe'); }
      if (args.includes('wm-exit')) up.clear();
      if (exe === BIN.taskkill) up.delete(args[1]);
      return { stdout: '{"data":false}' };
    },
  };
  const local = path.join(base, 'local');
  for (const [id, tool] of Object.entries(TOOLS)) {
    const dir = path.join(local, 'Hodag', 'apps', id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, tool.exe), '');
    await fs.writeFile(path.join(dir, '.version'), tool.version);
  }
  const engine = new Engine({ assets: 'a', home: path.join(base, 'home'), local, windows, app: { exe: 'R.exe', args: [] }, player: { exe: 'R.exe', args: ['--fond'] } });
  const did = (name) => log.filter(([n]) => n === name);
  return { engine, up, log, did };
}

test('première application, retouche sans redémarrer, puis retour à l’original', async (t) => {
  const { engine, up, log, did } = await setup(t);
  assert.deepEqual((await engine.apply(rice, render)).warnings, []);
  assert.deepEqual([did('snapshot').length, did('monitors').length, did('apply').length, did('launch').length], [1, 1, 1, 1]);
  assert.equal(did('apply')[0][1].wallpapers.length, 2);
  assert.ok(up.has('glazewm.exe'));

  await engine.preflight();
  log.length = 0;
  let drawn = 0;
  const next = structuredClone(rice);
  next.windows.gap = 30;
  await engine.apply(next, (m) => { drawn++; return render(m); });
  assert.equal(drawn, 0, 'le fond n’a pas changé : pas de nouveau dessin');
  assert.equal(did('monitors').length, 0, 'les écrans ont été demandés d’avance');
  assert.ok(log.some(([, a]) => a === 'command wm-reload-config'));
  assert.ok(!log.some(([, a]) => /wm-exit|IM/.test(a)), 'rien n’est arrêté');

  assert.deepEqual((await engine.undo()).warnings, []);
  const sent = did('restore')[0][1];
  assert.equal(sent.taskbar, 2);
  assert.equal(sent.fontsAdded.length, 2);
  assert.equal(up.size, 0);
  assert.ok(!existsSync(engine.at('sauvegarde', 'origine.json')));
});

test('pointeur et écran de verrouillage : photographiés quand on les demande, rendus quand on les reprend', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  assert.equal(did('extras').length, 0);
  assert.deepEqual([did('apply')[0][1].cursor, did('apply')[0][1].lock], [undefined, undefined], 'rien sans accord');

  const on = structuredClone(rice);
  Object.assign(on.system, { cursor: true, lock: true });
  await engine.apply(on, render);
  const sent = did('apply').at(-1)[1];
  assert.ok(existsSync(sent.cursor.find((c) => c.name === 'Arrow').value));
  assert.equal(sent.lock.file, sent.wallpapers[0].file, 'le fond de l’écran principal');
  await engine.apply(on, render);
  assert.equal(did('extras').length, 1, 'jamais une photo des nôtres');
  assert.equal(did('apply').at(-1)[1].lock, undefined, 'même image : rien à refaire');

  const { warnings } = await engine.apply(rice, render);
  const back = did('apply').at(-1)[1];
  assert.equal(back.cursor[0].value, 'mien.cur');
  assert.match(back.lock.file, /verrouillage\.jpg$/);
  assert.match(warnings.join(), /à la une/);
  assert.ok(!existsSync(engine.at('pointeurs')));
  await engine.apply(rice, render);
  assert.equal(did('apply').at(-1)[1].cursor, undefined, 'rendus une seule fois');

  await engine.apply(on, render);
  assert.equal(did('extras').length, 2);
  await engine.undo();
  assert.equal(did('restore')[0][1].cursor[0].value, 'mien.cur');
  assert.equal(did('restore')[0][1].lock.mode, 'spotlight');
});

test('un état abîmé ne fait pas oublier le bureau d’origine', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  const { backup } = await engine.state();
  await fs.writeFile(engine.at('state.json'), '\0\0\0');
  await engine.apply(rice, render);
  assert.equal(did('snapshot').length, 1, 'pas de seconde photo');
  assert.deepEqual((await engine.state()).backup, backup);
  await fs.writeFile(engine.at('state.json'), '{');
  await engine.undo();
  assert.equal(did('restore').length, 1);
});

test('un simple conseil n’empêche pas l’annulation, un échec garde la sauvegarde', async (t) => {
  const slides = await setup(t, { snapshot: { backgroundType: 2 } });
  await slides.engine.apply(rice, render);
  assert.equal((await slides.engine.undo()).warnings.length, 1);
  assert.equal((await slides.engine.state()).applied, false);

  const broken = await setup(t, { warnings: ['Polices : refus'] });
  await broken.engine.apply(rice, render);
  assert.equal((await broken.engine.undo()).warnings.length, 1);
  assert.equal((await broken.engine.state()).applied, true, 'on peut réessayer');
});

test('deux demandes à la fois : la seconde est refusée sans rien relancer', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  await engine.stop();
  const starts = did('cmd.exe').length;
  let release;
  const first = engine.exclusive(() => new Promise((ok) => { release = ok; }));
  await assert.rejects(engine.apply(rice, render), /déjà en cours/);
  assert.equal(did('cmd.exe').length, starts);
  release();
  await first;
});

test('un échec en route relance le rice qui tournait', async (t) => {
  const { engine, up } = await setup(t);
  await engine.apply(rice, render);
  const next = { ...structuredClone(rice), bar: { ...rice.bar, enabled: false }, palette: 'nord' };
  await assert.rejects(engine.apply(next, async () => { up.clear(); throw new Error('dessin raté'); }), /dessin raté/);
  assert.ok(up.has('glazewm.exe'));
  assert.equal((await engine.state()).config.palette, rice.palette);
});

test('la liste des programmes vient bien de Windows', () => {
  assert.ok(processes().has('explorer.exe') || processes().has('svchost.exe'));
  assert.ok(processes().has('node.exe'));
  assert.ok(Object.values(BIN).every((f) => path.isAbsolute(f) && existsSync(f)));
});

test('après une mise à jour, le terminal montre la nouvelle version et le fond repart, sauf en pause', async (t) => {
  const { engine, log, did } = await setup(t);
  await engine.resume(); // rien d'appliqué : rien à faire
  assert.equal(existsSync(engine.at('fastfetch.jsonc')), false);
  engine.version = '1.6.0';
  await engine.apply(rice, render);
  const shown = async () => JSON.parse(await fs.readFile(engine.at('fastfetch.jsonc'), 'utf8')).modules.find((m) => m.key?.endsWith('Hodag')).format;
  assert.equal(await shown(), '1.6.0');
  engine.version = '1.7.0';
  log.length = 0;
  await engine.resume();
  assert.equal(await shown(), '1.7.0');
  assert.equal(did('launch').length, 1);
  await engine.stop();
  log.length = 0;
  await engine.resume();
  assert.equal(did('launch').length, 0);
});

test('le fond animé s’éteint le temps de remplacer la version portable, puis repart', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  const order = async () => JSON.parse(await fs.readFile(engine.at('fond.json'), 'utf8')).run;
  const before = did('launch').length;
  let during;
  await engine.resume(async () => { during = await order(); });
  assert.deepEqual([during, await order(), did('launch').length - before], [false, true, 1]);
  await assert.rejects(engine.resume(async () => { throw new Error('occupé'); }), /occupé/);
  assert.deepEqual([await order(), did('launch').length - before], [true, 2], 'le fond revient même si le remplacement échoue');
});

test('la copie atomique préserve les octets et nettoie son temporaire en cas d’échec', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'riz copie '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const src = path.join(dir, 'orig.bin');
  const dest = path.join(dir, 'dest.bin');
  const bytes = Buffer.from([0, 255, 13, 10, 128, 42, 1, 2]);
  await fs.writeFile(src, bytes);
  await copyAtomic(src, dest);
  assert.deepEqual(await fs.readFile(dest), bytes);
  assert.deepEqual((await fs.readdir(dir)).sort(), ['dest.bin', 'orig.bin']);

  const blocked = path.join(dir, 'blocked');
  await fs.mkdir(blocked);
  await assert.rejects(copyAtomic(src, blocked));
  assert.deepEqual((await fs.readdir(dir)).sort(), ['blocked', 'dest.bin', 'orig.bin']);
});

test('les anciens fonds restent en place si Windows refuse le nouveau fond', async (t) => {
  const { engine } = await setup(t);
  await engine.apply(rice, render);
  const firstFiles = (await engine.state()).drawn.files.map((f) => path.basename(f.file));
  assert.ok(firstFiles.length === 2);

  const origPs = engine.windows.powershell.bind(engine.windows);
  engine.windows.powershell = async (action, data) => {
    if (action === 'apply') return { ok: true, warnings: ['Fond d’écran : refus'], fontsAdded: [] };
    return origPs(action, data);
  };
  const next = { ...structuredClone(rice), palette: 'nord' };
  const res = await engine.apply(next, render);
  assert.ok(res.warnings.some((w) => w.startsWith('Fond d’écran')));
  const dirFiles = await fs.readdir(engine.at('fonds'));
  for (const f of firstFiles) assert.ok(dirFiles.includes(f), 'l’ancien fond actif est conservé');
  assert.deepEqual((await engine.state()).drawn.files.map((f) => path.basename(f.file)), firstFiles);

  engine.windows.powershell = origPs;
  await engine.apply(next, render);
  const afterFiles = await fs.readdir(engine.at('fonds'));
  for (const f of firstFiles) assert.ok(!afterFiles.includes(f), 'l’ancienne génération est nettoyée après confirmation');
});

test('les polices copiées avant une interruption sont réconciliées à la restauration', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  const fontsDir = path.join(engine.local, 'Microsoft', 'Windows', 'Fonts');
  const fontFile = path.join(fontsDir, 'TestFont-Regular.ttf');
  await fs.mkdir(fontsDir, { recursive: true });
  await fs.writeFile(fontFile, 'ttf');
  const st = await engine.state();
  await engine.saveState({ fontsPending: [{ name: 'TestFont (TrueType)', file: fontFile }] });
  assert.ok(!(st.fontsAdded || []).some((f) => f.file === fontFile));

  await engine.undo();
  const sent = did('restore')[0][1];
  assert.ok(sent.fontsAdded.some((f) => f.file === fontFile));
});

test('une sauvegarde résiduelle après restauration n’est pas réutilisée', async (t) => {
  const { engine, did } = await setup(t);
  await engine.apply(rice, render);
  const oldBackup = (await engine.state()).backup;
  await engine.undo();
  // Simule une interruption juste après l'écriture de state.json (restored: true) et avant la suppression de origine.json.
  await fs.mkdir(engine.at('sauvegarde'), { recursive: true });
  await fs.writeFile(engine.at('sauvegarde', 'origine.json'), JSON.stringify(oldBackup, null, 2));
  assert.equal((await engine.state()).restored, true);

  await engine.apply(rice, render);
  assert.equal(did('snapshot').length, 2, 'une nouvelle photo du bureau est prise');
  assert.equal((await engine.state()).restored, false);
});

test('« Réparer » trouve ce qui manque et le remet en route', async (t) => {
  const { engine, up, did } = await setup(t);
  assert.deepEqual(await engine.diagnose(), [], 'rien en place, rien à vérifier');
  await assert.rejects(engine.repair(render), /Applique d’abord/);
  await engine.apply(rice, render);
  await fs.writeFile(engine.at('compagnon.json'), JSON.stringify({ pid: process.pid }));
  for (const f of ['Configurer.lnk', 'Raccourcis.lnk', 'Suivant.lnk']) await fs.writeFile(engine.at(f), '');
  const bad = async () => (await engine.diagnose()).filter((c) => !c.ok && c.id !== 'autostart').map((c) => c.id);
  assert.deepEqual(await bad(), []);

  up.clear();
  await fs.rm(engine.outside().yasb);
  await fs.writeFile(engine.at('compagnon.json'), JSON.stringify({ pid: 2 ** 30 }));
  assert.deepEqual(await bad(), ['files', 'glazewm', 'yasb', 'companion']);
  const launches = did('launch').length;
  const { checks } = await engine.repair(render);
  assert.deepEqual(checks.filter((c) => !c.ok && c.id !== 'autostart').map((c) => c.id), ['companion'], 'le faux compagnon ne démarre pas');
  assert.ok(did('launch').length > launches && up.has('yasb.exe') && existsSync(engine.outside().yasb));
});

test('la barre des tâches n’est restaurée que si Hodag l’avait masquée', async (t) => {
  const { engine, did } = await setup(t);
  const visible = { ...structuredClone(rice), system: { ...rice.system, hideTaskbar: false } };
  const hidden = { ...structuredClone(rice), system: { ...rice.system, hideTaskbar: true } };

  await engine.apply(visible, render);
  assert.equal(did('apply').at(-1)[1].taskbar, undefined, 'jamais touchée si non demandée');
  await engine.apply(visible, render);
  assert.equal(did('apply').at(-1)[1].taskbar, undefined, 'toujours pas touchée au second passage');

  await engine.apply(hidden, render);
  assert.equal(did('apply').at(-1)[1].taskbar, 1, 'masquée à la demande');
  await engine.apply(hidden, render);
  assert.equal(did('apply').at(-1)[1].taskbar, 1, 'reste masquée tant que l’option est active');

  await engine.apply(visible, render);
  assert.equal(did('apply').at(-1)[1].taskbar, 2, 'rendue quand l’option est décochée');
});

test('pointeur et écran de verrouillage peuvent être rendus indépendamment', async (t) => {
  const { engine, did } = await setup(t);
  const both = { ...structuredClone(rice), system: { ...rice.system, cursor: true, lock: true } };
  const onlyLock = { ...structuredClone(rice), system: { ...rice.system, cursor: false, lock: true } };
  const onlyCursor = { ...structuredClone(rice), system: { ...rice.system, cursor: true, lock: false } };

  await engine.apply(both, render);
  assert.ok(existsSync(engine.at('pointeurs')));

  const w1 = (await engine.apply(onlyLock, render)).warnings;
  assert.ok(!existsSync(engine.at('pointeurs')), 'les pointeurs sont nettoyés même si le verrouillage reste');
  assert.ok(!w1.join().includes('à la une'));
  assert.equal((await engine.original()).system.cursor, undefined);
  assert.ok((await engine.original()).system.lock);

  await engine.apply(both, render);
  assert.equal(did('extras').length, 2, 'seul le pointeur est re-photographié');
  const w2 = (await engine.apply(onlyCursor, render)).warnings;
  assert.match(w2.join(), /à la une/, 'la note de verrouillage s’affiche même si le pointeur reste');
  assert.ok(existsSync(engine.at('pointeurs')));
  assert.equal((await engine.original()).system.lock, undefined);
  assert.ok((await engine.original()).system.cursor);
});

test('diagnose ne vérifie le compagnon que s’il est configuré et nécessaire', async (t) => {
  const { engine } = await setup(t);
  const noComp = {
    ...structuredClone(rice),
    wallpaper: { ...rice.wallpaper, animate: false },
    windows: { ...rice.windows, tiling: false },
    system: { ...rice.system, games: false, oled: false },
  };
  await engine.apply(noComp, render);
  assert.ok(!(await engine.diagnose()).some((c) => c.id === 'companion'), 'aucun contrôle compagnon si inutile');

  await engine.apply(rice, render);
  const origPlayer = engine.player;
  engine.player = null;
  assert.ok(!(await engine.diagnose()).some((c) => c.id === 'companion'), 'aucun contrôle compagnon sans player');
  engine.player = origPlayer;
  assert.ok((await engine.diagnose()).some((c) => c.id === 'companion'), 'contrôle présent quand player et besoin sont réunis');
});
