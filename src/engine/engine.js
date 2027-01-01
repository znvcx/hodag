// Installe, applique, lance et annule. Aucun droit administrateur nécessaire :
// les outils vivent dans %LOCALAPPDATA%\Hodag, supprimer ce dossier les supprime.
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { EXPLORERS } from '../shared/explorers.js';
import { FONTS, needsCompanion, normalize, resolvePalette, wallpaperFor } from '../shared/model.js';
import { barItems } from '../shared/util.js';
import { captureBackup, keepOriginal, readOriginal, readState, saveState } from './backup.js';
import { copyAtomic, readJson, readJsonOrReset, retry, write } from './files.js';
import * as gen from './generate.js';
import { AsyncLock } from './lock.js';
import { hodagPaths } from './paths.js';
import { canReloadProcesses, closeWindow, hushWm, isCompanionAlive, reloadProcesses, runWm, setPlayerOrder, startPlayer, startProcesses, startTools, stopProcesses } from './processes.js';
import { TOOLS, install, isInstalled, neededTools, restoreKeep } from './tools.js';
import * as realWindows from './windows.js';

const fontKey = (f) => String(f?.file || '').toLowerCase();
function mergeFonts(...lists) {
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const f of list || []) {
      const key = fontKey(f);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(f);
    }
  }
  return out;
}

export class Engine {
  constructor({ assets, home = os.homedir(), local = process.env.LOCALAPPDATA, system = true, player = null, app = null, version = '', windows = realWindows } = {}) {
    this.assets = assets;
    this.home = home;
    this.local = local;
    this.system = system; // false : n'écrit que des fichiers (tests)
    this.windows = windows; // les tests en fournissent un faux
    this.player = player; // { exe, args } : la commande qui anime le fond
    this.app = app; // { exe, args } : la commande qui rouvre l'application
    this.version = version; // affichée à l'ouverture du terminal
    this.paths = hodagPaths(path.join(local, gen.APP_DIR));
    this.root = this.paths.root;
    this.lock = new AsyncLock();
    this.screens = null; // les écrans, demandés d'avance : voir preflight()
  }

  get busy() { return this.lock.locked; }
  at(...p) { return this.paths.at(...p); }
  exe(id) { return this.at('apps', id, TOOLS[id].exe); }
  processCtx() { return { paths: this.paths, outside: this.outside(), system: this.system, windows: this.windows, player: this.player, exe: (id) => this.exe(id) }; }
  /** Parle à GlazeWM en cours d'exécution. */
  wm(...args) { return runWm(this.processCtx(), ...args); }

  /** Fichiers écrits hors de notre dossier : on garde l'original de chacun. */
  outside() {
    return {
      glazewm: path.join(this.home, '.glzr', 'glazewm', 'config.yaml'),
      yasb: path.join(this.home, '.config', 'yasb', 'config.yaml'),
      styles: path.join(this.home, '.config', 'yasb', 'styles.css'),
      terminal: path.join(this.local, 'Microsoft', 'Windows Terminal', 'Fragments', 'Hodag', 'hodag.json'),
    };
  }

  state() { return readState(this.paths); }
  saveState(patch) { return saveState(this.paths, patch); }

  /** Les écrans vus par Windows. La réponse demandée d'avance ne sert qu'une fois. */
  async monitors() {
    const asked = this.screens;
    this.screens = null;
    return ((await asked) || (await this.windows.powershell('monitors'))).monitors;
  }

  async preflight() {
    // Windows met une seconde à répondre : autant demander pendant que l'utilisateur lit la page.
    if (this.system && !this.busy) this.screens = this.windows.powershell('monitors').catch(() => null);
    const names = this.windows.processes();
    const live = { 'lively.exe': 'Lively Wallpaper', 'wallpaper32.exe': 'Wallpaper Engine', 'wallpaper64.exe': 'Wallpaper Engine', 'sucrose.exe': 'Sucrose' };
    const rivals = { 'komorebi.exe': 'komorebi', 'fancywm.exe': 'FancyWM', 'zebar.exe': 'Zebar' };
    const find = (map) => [...new Set(Object.entries(map).filter(([k]) => names.has(k)).map(([, v]) => v))];
    const aliases = path.join(this.local, 'Microsoft', 'WindowsApps', 'wt.exe');
    return {
      liveWallpaper: find(live), rivals: find(rivals),
      terminal: existsSync(aliases) || (await fs.lstat(aliases).then(() => true, () => false)),
      running: { glazewm: names.has('glazewm.exe'), yasb: names.has('yasb.exe') },
      installed: Object.fromEntries(await Promise.all(Object.keys(TOOLS).map(async (id) => [id, await isInstalled(id, this.at('apps', id))]))),
      build: +os.release().split('.')[2],
    };
  }

  /** Rend faux si l'outil était déjà là. */
  async install(id, onProgress, warnings) {
    const dest = this.at('apps', id);
    await restoreKeep(id, dest, warnings);
    if (await isInstalled(id, dest)) return false;
    await install(id, dest, this.at('tmp'), onProgress, warnings);
    return true;
  }

  // ------------------------------------------------------------- sauvegarde

  /** Photographie l'ordinateur avant la toute première modification, jamais ensuite. */
  backup() { return captureBackup({ paths: this.paths, outside: this.outside(), system: this.system, windows: this.windows }); }

  /** Le bureau d'origine. Gardé en double : si state.json s'abîme, on ne prendra pas le rice en place pour l'original. */
  original() { return readOriginal(this.paths); }
  keep(backup) { return keepOriginal(this.paths, backup); }

  /** Le pointeur et l'écran de verrouillage ne sont photographiés que le jour où on nous les confie : ils sont encore ceux de l'utilisateur. */
  async captureExtras(config, warnings) {
    const backup = await this.original();
    if (!backup?.system) return {};
    const ask = {
      cursor: (config.system.cursor && !backup.system.cursor) || undefined,
      lock: config.system.lock && !backup.system.lock ? this.at('sauvegarde', 'verrouillage') : undefined,
    };
    if (!ask.cursor && !ask.lock) return backup.system;
    const { cursor, lock, warnings: said } = await this.windows.powershell('extras', ask);
    warnings.push(...[said || []].flat());
    const system = { ...backup.system, ...(cursor && { cursor }), ...(lock && { lock }) };
    await this.keep({ ...backup, system });
    return system;
  }

  /** Écrit les pointeurs, et rend ce que Windows doit retenir pour les prendre. */
  async writeCursors(config) {
    const values = [{ name: '', exists: true, kind: 'String', value: 'Hodag' }, { name: 'Scheme Source', exists: true, kind: 'DWord', value: 0 }];
    for (const [name, { file, data }] of Object.entries(gen.cursorFiles(config))) {
      await write(this.at('pointeurs', file), data);
      values.push({ name, exists: true, kind: 'String', value: this.at('pointeurs', file) });
    }
    return values;
  }

  // --------------------------------------------------------------- écriture

  async writeFiles(config, monitors, warnings = []) {
    const out = this.outside();
    if (config.windows.tiling) await write(out.glazewm, gen.glazewm(config, monitors));
    if (config.bar.enabled) {
      // Le style d'abord : la barre se recharge dès que l'un des deux change.
      await write(out.styles, gen.yasbStyles(config));
      await write(out.yasb, gen.yasbConfig(config));
    }
    await write(out.terminal, gen.terminalFragment(config));
    await write(this.at('shell.ps1'), '\ufeff' + gen.shellScript(config));
    await write(this.at('logo.txt'), gen.logoFile(config));
    await this.writeSummary(config);
    if (config.explorer === 'yazi') for (const f of gen.YAZI_PLUGIN) await write(this.at('yazi', 'plugins', f), await fs.readFile(path.join(this.assets, 'yazi', f), 'utf8'));
    for (const [f, content] of Object.entries(gen.explorerFiles(config, await this.sigmaBefore(config)))) await write(this.at(f), content);
    const btop = this.at('apps', 'btop');
    if (config.system.monitor && existsSync(btop)) {
      await write(path.join(btop, 'themes', 'hodag.theme'), gen.btopTheme(config));
      const conf = path.join(btop, 'btop.conf');
      const before = await fs.readFile(conf, 'utf8').catch(() => '');
      const next = gen.btopConf(config, before, (await this.state()).config);
      await write(conf, next);
      // Ouvert, il garde ses anciens réglages, et peut les réécrire en se fermant.
      if (next !== before && this.system && this.windows.processes().has('btop4win.exe')) warnings.push('Le moniteur est ouvert et garde ses anciens réglages. Ferme-le, applique à nouveau, puis rouvre-le.');
    }
  }

  /** Sigma réécrit ces fichiers à sa façon : on les relit pour n'y changer que nos couleurs. */
  async sigmaBefore(config) {
    if (config.explorer !== 'sigma') return {};
    return Object.fromEntries(await Promise.all([gen.SIGMA_SETTINGS, gen.SIGMA_EXTENSIONS].map(async (f) => [f, await readJsonOrReset(this.at(f), {})])));
  }

  /** Ouvert, Sigma écraserait nos couleurs en se fermant : on le ferme d'abord, s'il y a quelque chose à changer. Rend de quoi le rouvrir. */
  async closeSigma(config, warnings) {
    const before = await this.sigmaBefore(config);
    if (!this.system || config.explorer !== 'sigma' || isDeepStrictEqual(before, gen.sigmaFiles(config, before))) return null;
    const exe = this.exe('sigma');
    const state = await closeWindow(this.processCtx(), exe);
    if (state === 'open') warnings.push('Sigma est resté ouvert, peut-être pour finir une copie. Ferme-le, puis applique à nouveau pour qu’il prenne tes couleurs.');
    return state === 'closed' ? () => this.windows.launch({ exe, args: [] }) : null;
  }

  writeSummary(config) { return write(this.at('fastfetch.jsonc'), gen.fastfetch(config, this.root, this.version)); }

  /**
   * À chaque ouverture : une mise à jour a pu changer la version affichée dans le terminal, et fermer le fond animé.
   * Un bureau mis en pause le reste. `replace` : pour la version portable, prendre la place de l'ancienne.
   */
  async resume(replace = null) {
    let failure = null;
    await this.exclusive(async () => {
      if (replace) await this.withoutPlayer(replace).catch((e) => { failure = e; });
      const { applied, config: saved } = await this.state();
      if (!applied || !saved) return;
      const config = normalize(saved);
      if (config.terminal.fetch) await this.writeSummary(config);
      const order = await readJson(this.paths.order, null).catch(() => null);
      if (this.system && this.player && needsCompanion(config) && order?.run) this.windows.launch(this.player);
    });
    if (failure) throw failure; // le bureau est remis en route avant de le signaler
  }

  /** Le fond animé peut tourner depuis le fichier à remplacer : on l'éteint le temps de `body`, puis on remet son ordre. */
  async withoutPlayer(body) {
    const order = await readJson(this.paths.order, null).catch(() => null);
    if (order?.run) await this.setPlayer(null);
    try { await body(); } finally { if (order?.run) await this.setPlayer(order.config); }
  }

  systemPlan(config, wallpapers) {
    const p = resolvePalette(config);
    const font = FONTS[config.font];
    const fonts = ['', 'Propo'].flatMap((v) => ['Regular', ...(font.bold ? ['Bold'] : [])].map((w) => ({
      file: path.join(this.assets, 'fonts', `${font.file}${v}-${w}.ttf`),
      name: `${v ? font.propo : font.mono}${w === 'Bold' ? ' Bold' : ''} (TrueType)`,
    })));
    const line = ({ exe, args }) => ({ exe, args: args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ') });
    const plan = {
      fonts, wallpapers, autostart: '', autostartFond: '',
      shortcut: gen.STARTUP_LINK, shortcutFond: gen.STARTUP_FOND_LINK, actionsDir: gen.ACTIONS_DIR,
      links: this.app ? [
        { ...line(this.app), file: this.at(gen.SETUP) },
        { ...line({ ...this.app, args: [...this.app.args, '--raccourcis'] }), file: this.at(gen.HELP) },
        { ...line({ ...this.app, args: [...this.app.args, '--style=suivant'] }), file: this.at(gen.NEXT) },
      ] : [],
    };
    plan.actions = config.bar.enabled && barItems(config.bar).includes('launcher') ? [...gen.ACTIONS, ...(EXPLORERS[config.explorer].tool ? [gen.actionFiles(EXPLORERS[config.explorer])] : [])] : [];
    if (config.system.accent) plan.registry = this.windows.accentRegistry(p);
    if (config.system.hideTaskbar) plan.taskbar = 1;
    plan.iconsHidden = config.system.hideIcons ? true : undefined;
    if (config.system.autostart) {
      if (config.windows.tiling) plan.autostart = this.exe('glazewm');
      else if (config.bar.enabled) plan.autostart = this.exe('yasb');
      if (this.player && needsCompanion(config)) plan.autostartFond = line(this.player);
    }
    return plan;
  }

  // --------------------------------------------------------- arrêt et départ

  /** Le lecteur de fond surveille ce fichier : il change de scène, ou s'éteint en fondu, sans qu'on ait à le tuer. */
  setPlayer(config) { return setPlayerOrder(this.paths, config); }
  stop() { return stopProcesses(this.processCtx()); }
  start(config) { return startProcesses(this.processCtx(), config); }
  startPlayer(config) { return startPlayer(this.processCtx(), config); }
  startTools(config) { return startTools(this.processCtx(), config); }
  async canReload(config) { return canReloadProcesses(this.processCtx(), await this.state(), config); }
  reload(config) { return reloadProcesses(this.processCtx(), config); }
  hush(on) { return hushWm(this.processCtx(), on); }

  // ------------------------------------------------------------- opérations

  /** `renderWallpapers(monitors)` renvoie [{ id, data }] : c'est l'interface qui dessine. */
  apply(input, renderWallpapers, progress = () => {}) {
    return this.exclusive(() => this.applyNow(normalize(input), renderWallpapers, progress).catch(async (e) => {
      // Un rice tournait déjà et n'est pas en pause : on le relance plutôt que de laisser un bureau nu.
      const st = await this.state().catch(() => null);
      if (this.system && st?.applied && !st.paused && st.config) {
        const prev = normalize(st.config);
        const names = this.windows.processes();
        const expected = prev.windows.tiling ? 'glazewm.exe' : (prev.bar.enabled ? 'yasb.exe' : null);
        if (expected && !names.has(expected)) await this.start(prev).catch(() => {});
      }
      throw e;
    }));
  }

  writtenFiles() {
    const out = this.outside();
    const btop = this.at('apps', 'btop');
    return [
      out.glazewm, out.styles, out.yasb, out.terminal,
      this.at('shell.ps1'), this.at('logo.txt'), this.at('fastfetch.jsonc'),
      path.join(btop, 'themes', 'hodag.theme'), path.join(btop, 'btop.conf'),
      ...Object.keys(EXPLORERS).flatMap((explorer) => Object.keys(gen.explorerFiles({ explorer }))).map((f) => this.at(f)),
    ];
  }

  async snapshotWrittenFiles() {
    const entries = await Promise.all(this.writtenFiles().map(async (file) => {
      try { return [file, await fs.readFile(file)]; } catch (e) {
        if (e.code === 'ENOENT') return [file, null];
        throw e;
      }
    }));
    return entries;
  }

  async restoreWrittenFiles(snapshot) {
    const failures = [];
    for (const [file, content] of snapshot) {
      try {
        if (content === null) await retry(() => fs.rm(file, { force: true }));
        else await write(file, content);
      } catch (e) {
        failures.push({ file, error: e });
      }
    }
    if (failures.length) {
      const details = failures.map(({ file, error }) => `${path.basename(file)} (${error.code || error.message})`).join(', ');
      throw new Error(`Impossible de restaurer ${details}.`, { cause: failures.map((f) => f.error) });
    }
  }

  async applyNow(config, renderWallpapers, progress) {
    const warnings = [];
    let fileSnapshot = null;
    let committed = false;
    let reopen = null;
    const step = async (id, label, body) => {
      progress({ id, label, status: 'run' });
      try {
        const detail = await body((pct) => progress({ id, label, status: 'run', pct }));
        progress({ id, label, status: 'done', detail });
      } catch (e) {
        progress({ id, label, status: 'error', detail: e.message });
        throw e;
      }
    };
    // Restes d'une installation interrompue, ou d'une version d'avant la 1.5.
    for (const dir of ['tmp', 'cache']) await fs.rm(this.at(dir), { recursive: true, force: true }).catch(() => {});
    await step('backup', 'Sauvegarde de ton bureau actuel', () => this.backup().then(() => undefined));
    // Tous les téléchargements avant la moindre modification visible : une coupure réseau ne laisse rien à moitié.
    const missing = [];
    for (const id of neededTools(config)) if (!(await isInstalled(id, this.at('apps', id)))) missing.push(id);
    const hot = !missing.length && (await this.canReload(config));
    if (missing.length) await this.stop();
    for (const id of neededTools(config)) {
      await step(id, `${TOOLS[id].name}, qui ${TOOLS[id].role}`, async (pct) => ((await this.install(id, pct, warnings)) ? 'installé' : 'déjà là'));
    }
    let monitors = [{ id: null, x: 0, y: 0, w: 1920, h: 1080, primary: true }];
    let wallpapers = [];
    let wallpaperKey = null;
    let wallpaperChanged = false;
    await step('wallpaper', 'Dessin du fond d’écran', async () => {
      if (this.system) monitors = (await this.monitors()).map((m) => ({ ...m, primary: m.x === 0 && m.y === 0 }));
      // Même dessin, mêmes écrans : l'image déjà en place convient, sans la refaire ni faire clignoter le bureau.
      const key = JSON.stringify([monitors.map((m) => { const { speed, animate, side, ...look } = wallpaperFor(config.wallpaper, m.primary); return look; }), resolvePalette(config), monitors.map((m) => [m.id, m.w, m.h])]);
      wallpaperKey = key;
      const { drawn } = await this.state();
      if (drawn?.key === key && drawn.files.every((f) => existsSync(f.file))) { wallpapers = drawn.files; return 'inchangé'; }
      const images = await renderWallpapers(monitors, config);
      const dir = this.at('fonds');
      await fs.mkdir(dir, { recursive: true });
      // Nom neuf à chaque fois : Windows ignore un fond dont le chemin n'a pas changé.
      const stamp = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
      wallpapers = await Promise.all(images.map(async (img, i) => {
        const file = path.join(dir, `${stamp}-${i}.png`);
        await fs.writeFile(file, img.data);
        return { id: img.id, file };
      }));
      wallpaperChanged = true;
      if (!this.system) {
        await this.saveState({ drawn: { key: wallpaperKey, files: wallpapers } });
        await this.cleanWallpapers(wallpapers);
      }
      return `${images.length} écran${images.length > 1 ? 's' : ''}`;
    });
    try {
      await step('config', 'Écriture des réglages', async () => {
        if (!hot) await this.stop();
        reopen = await this.closeSigma(config, warnings);
        fileSnapshot = await this.snapshotWrittenFiles();
        await this.writeFiles(config, monitors, warnings).finally(() => reopen?.());
        // Fait relire à un terminal déjà ouvert la liste de ses profils.
        const wt = path.join(this.local, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json');
        if (this.system && existsSync(wt)) await fs.utimes(wt, new Date(), new Date()).catch(() => {});
      });
      if (this.system) {
        await step('windows', 'Police, couleurs et barre des tâches de Windows', async () => {
          const st = await this.state();
          const base = await this.captureExtras(config, warnings);
          const plan = this.systemPlan(config, wallpapers);
          // Sans photo de l'ancien, on n'y touche pas : on ne saurait pas le remettre.
          if (base.cursor) plan.cursor = config.system.cursor ? await this.writeCursors(config) : base.cursor;
          const lockFile = wallpapers.find((w) => monitors.find((m) => m.id === w.id)?.primary)?.file || wallpapers[0]?.file;
          if (base.lock && !config.system.lock) plan.lock = base.lock;
          else if (base.lock && lockFile && st.lockFile !== lockFile) plan.lock = { file: lockFile };
          // Une option décochée depuis la dernière fois revient à l'état d'origine.
          if (!plan.registry && st.config?.system.accent) plan.registry = base.registry;
          if (plan.taskbar === undefined && st.config?.system.hideTaskbar) plan.taskbar = base.taskbar;
          if (plan.iconsHidden === undefined && st.config?.system.hideIcons) plan.iconsHidden = base.iconsHidden;
          const fontsDir = path.join(this.local, 'Microsoft', 'Windows', 'Fonts');
          const plannedFonts = (plan.fonts || []).map((f) => ({ name: f.name, file: path.join(fontsDir, path.basename(f.file)) }));
          const absentFonts = plannedFonts.filter((f) => !existsSync(f.file));
          const pendingFonts = mergeFonts(st.fontsPending, absentFonts);
          if (pendingFonts.length !== (st.fontsPending || []).length) await this.saveState({ fontsPending: pendingFonts });
          const res = await this.windows.powershell('apply', plan);
          const stepWarnings = [res.warnings || []].flat();
          warnings.push(...stepWarnings);
          const failed = (label) => stepWarnings.some((w) => String(w).startsWith(label));
          if (plan.lock && !failed('Écran de verrouillage')) await this.saveState({ lockFile: config.system.lock ? lockFile : null });
          // Rendus à l'utilisateur : s'il nous les confie à nouveau plus tard, on photographiera ceux qu'il aura alors.
          const given = { cursor: base.cursor && !config.system.cursor && !failed('Pointeur'), lock: base.lock && !config.system.lock && !failed('Écran de verrouillage') };
          if (given.cursor || given.lock) {
            const backup = await this.original();
            const system = Object.fromEntries(Object.entries(backup.system).filter(([k]) => !given[k]));
            await this.keep({ ...backup, system });
            if (given.cursor) await fs.rm(this.at('pointeurs'), { recursive: true, force: true }).catch(() => {});
            if (given.lock) this.lockNote(base, warnings);
          }
          const added = [res.fontsAdded || []].flat();
          const knownKeys = new Set([...(st.fontsAdded || []), ...added].map(fontKey));
          const recovered = pendingFonts.filter((f) => existsSync(f.file) && !knownKeys.has(fontKey(f)));
          const nextFonts = [...(st.fontsAdded || []), ...added, ...recovered];
          const nextPending = stepWarnings.some((w) => String(w).startsWith('Polices'))
            ? pendingFonts.filter((f) => !existsSync(f.file))
            : [];
          if (added.length || recovered.length || nextPending.length !== (st.fontsPending || []).length) {
            await this.saveState({ fontsAdded: nextFonts, fontsPending: nextPending });
          }
          if (wallpaperChanged && !stepWarnings.some((w) => String(w).startsWith('Fond d’écran'))) {
            await this.saveState({ drawn: { key: wallpaperKey, files: wallpapers } });
            await this.cleanWallpapers(wallpapers);
          }
        });
      }
      // Le bureau qu'on remplace reste à portée d'un clic. Réappliquer le même n'efface pas le précédent.
      const was = await this.state();
      const old = was.applied && was.config ? normalize(was.config) : null;
      const same = (a, b) => JSON.stringify({ ...a, name: '' }) === JSON.stringify({ ...b, name: '' });
      const previous = old && !same(old, config) ? old : was.previous || null;
      await this.saveState({ config, previous, applied: true, paused: false, appliedVersion: this.version, appliedAt: new Date().toISOString() });
      committed = true;
    } catch (e) {
      if (fileSnapshot && !committed) {
        try {
          await this.restoreWrittenFiles(fileSnapshot);
        } catch (restoreError) {
          throw new Error(`${e.message} (${restoreError.message})`, { cause: restoreError });
        }
      }
      throw e;
    }
    await step('start', hot ? 'Mise à jour, sans rien redémarrer' : 'Démarrage', async () => {
      if (hot && (await this.reload(config).then(() => true, () => false))) return;
      if (hot) await this.stop(); // la relecture a échoué : on repart proprement
      await this.start(config);
    });
    return { warnings };
  }

  // -------------------------------------------------------------- réparation

  /** Ce qui devrait tourner et exister, et ce qu'il en est : [{ id, label, ok, detail }]. Ne change rien. */
  async diagnose() {
    const { applied, config: saved } = await this.state();
    if (!applied || !saved) return [];
    const c = normalize(saved);
    const names = this.windows.processes();
    const out = this.outside();
    const has = (...files) => files.every((f) => existsSync(f));
    const checks = [];
    const check = (id, label, ok, detail) => checks.push({ id, label, ok, detail: ok ? '' : detail });
    const absent = [];
    for (const id of neededTools(c)) if (!(await isInstalled(id, this.at('apps', id)))) absent.push(TOOLS[id].name);
    check('tools', 'Programmes installés', !absent.length, `Manque : ${absent.join(', ')}`);
    check('files', 'Fichiers de réglages', has(out.terminal, this.at('shell.ps1'), ...Object.keys(gen.explorerFiles(c)).map((f) => this.at(f)), ...(c.windows.tiling ? [out.glazewm] : []), ...(c.bar.enabled ? [out.yasb, out.styles] : [])), 'Des fichiers ont disparu');
    if (!this.system) return checks;
    if (this.app) check('links', 'Boutons et raccourcis', has(...[gen.SETUP, gen.HELP, gen.NEXT].map((f) => this.at(f))), 'Des raccourcis ont disparu');
    if (c.windows.tiling) {
      const state = !names.has('glazewm.exe') ? 'off' : await this.wm('query', 'paused').then(({ stdout }) => (JSON.parse(stdout).data === true ? 'paused' : 'ok'), () => 'stuck');
      check('glazewm', 'Rangement des fenêtres', state === 'ok', { off: 'Arrêté', paused: 'En pause', stuck: 'Ne répond plus' }[state]);
    }
    if (c.bar.enabled) check('yasb', 'Barre', names.has('yasb.exe'), 'Arrêtée');
    if (this.player && needsCompanion(c)) check('companion', 'Fond animé et mode jeu', await this.companionAlive(), 'Arrêtés');
    if (c.system.autostart && process.env.APPDATA && (c.windows.tiling || c.bar.enabled)) {
      check('autostart', 'Démarrage avec Windows', has(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', gen.STARTUP_LINK)), 'Désactivé dans Windows');
    }
    return checks;
  }

  companionAlive() { return isCompanionAlive(this.paths); }

  /** Remet en route le rice déjà en place, tel quel. */
  repair(renderWallpapers, progress = () => {}) {
    return this.exclusive(async () => {
      const { applied, config } = await this.state();
      if (!applied || !config) throw new Error('Applique d’abord un rice.');
      const bad = new Set((await this.diagnose()).filter((c) => !c.ok).map((c) => c.detail));
      if (bad.has('En pause')) await this.wm('command', 'wm-toggle-pause').catch(() => {});
      if (bad.has('Ne répond plus')) await this.stop();
      const res = await this.applyNow(normalize(config), renderWallpapers, progress);
      // Le compagnon met quelques secondes à se signaler.
      if (this.system && this.player && needsCompanion(normalize(config))) for (let i = 0; i < 24 && !(await this.companionAlive()); i++) await this.windows.until(() => false, 250);
      return { ...res, checks: await this.diagnose() };
    });
  }

  async cleanWallpapers(active) {
    const dir = this.at('fonds');
    const keep = new Set(active.map((w) => path.resolve(w.file).toLowerCase()));
    const files = await fs.readdir(dir).catch(() => []);
    await Promise.all(files.filter((f) => !keep.has(path.resolve(dir, f).toLowerCase())).map((f) => fs.rm(path.join(dir, f), { force: true }).catch(() => {})));
  }

  /** Remet tout comme avant la première application. */
  async undo({ removeTools = false } = {}) {
    return this.exclusive(async () => {
      const st = await this.state();
      const backup = await this.original();
      if (!backup) return { warnings: [] };
      await this.stop();
      const out = this.outside();
      const warnings = [];
      for (const [k, saved] of Object.entries(backup.files)) {
        if (saved) {
          await copyAtomic(this.at('sauvegarde', saved), out[k]);
        } else {
          await fs.rm(out[k], { force: true });
          await fs.rmdir(path.dirname(out[k])).catch(() => {}); // seulement s'il est vide
        }
      }
      if (this.system && backup.system) {
        const existingKeys = new Set((st.fontsAdded || []).map(fontKey));
        const recovered = (st.fontsPending || []).filter((f) => existsSync(f.file) && !existingKeys.has(fontKey(f)));
        const fontsAdded = [...(st.fontsAdded || []), ...recovered];
        const res = await this.windows.powershell('restore', { ...backup.system, fontsAdded, shortcut: gen.STARTUP_LINK, shortcutFond: gen.STARTUP_FOND_LINK, actionsDir: gen.ACTIONS_DIR });
        warnings.push(...[res.warnings || []].flat());
        if (warnings.length) return { warnings }; // la sauvegarde reste : on peut réessayer
        this.lockNote(backup.system, warnings);
        if (backup.system.backgroundType === 2) warnings.push('Ton fond était un diaporama : relance-le dans Paramètres, Personnalisation.');
        if (backup.system.backgroundType === 3) warnings.push('Ton fond était « Windows à la une » : réactive-le dans Paramètres, Personnalisation.');
      }
      const { config } = st;
      await write(this.at('state.json'), JSON.stringify({ config, applied: false, restored: true }, null, 2));
      await fs.rm(this.at('sauvegarde', 'origine.json'), { force: true });
      // Les fonds d'origine recopiés servent encore à Windows : ils restent dans « sauvegarde ».
      for (const dir of ['fonds', 'pointeurs']) await fs.rm(this.at(dir), { recursive: true, force: true });
      for (const f of [gen.SETUP, gen.HELP, gen.NEXT]) await fs.rm(this.at(f), { force: true });
      if (removeTools) await fs.rm(this.at('apps'), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      return { warnings };
    });
  }

  /** Windows ne laisse pas relancer ces deux modes à la place de l'utilisateur. */
  lockNote({ lock }, warnings) {
    const mode = { slideshow: 'un diaporama', spotlight: '« Windows à la une »' }[lock?.mode];
    if (mode) warnings.push(`Ton écran de verrouillage montrait ${mode} : réactive-le dans Paramètres, Personnalisation, Écran de verrouillage.`);
  }

  exclusive(body, { wait = false } = {}) {
    return wait ? this.lock.acquire(body) : this.lock.tryAcquire(body);
  }
}
