// Installe, applique, lance et annule. Aucun droit administrateur nécessaire :
// les outils vivent dans %LOCALAPPDATA%\Hodag, supprimer ce dossier les supprime.
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FONTS, needsCompanion, normalize, resolvePalette, wallpaperFor } from '../shared/model.js';
import { barItems } from '../shared/util.js';
import { readJson, wait, write } from './files.js';
import * as gen from './generate.js';
import { TOOLS, install, isInstalled, neededTools } from './tools.js';
import * as realWindows from './windows.js';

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
    this.root = path.join(local, 'Hodag');
    this.busy = false;
    this.screens = null; // les écrans, demandés d'avance : voir preflight()
  }

  at(...p) { return path.join(this.root, ...p); }
  exe(id) { return this.at('apps', id, TOOLS[id].exe); }
  /** Parle à GlazeWM en cours d'exécution. */
  wm(...args) { return this.windows.run(this.at('apps', 'glazewm', 'cli', 'glazewm.exe'), args, { windowsHide: true, timeout: 6000 }); }

  /** Fichiers écrits hors de notre dossier : on garde l'original de chacun. */
  outside() {
    return {
      glazewm: path.join(this.home, '.glzr', 'glazewm', 'config.yaml'),
      yasb: path.join(this.home, '.config', 'yasb', 'config.yaml'),
      styles: path.join(this.home, '.config', 'yasb', 'styles.css'),
      terminal: path.join(this.local, 'Microsoft', 'Windows Terminal', 'Fragments', 'Hodag', 'hodag.json'),
    };
  }

  state() { return readJson(this.at('state.json'), {}); }

  async saveState(patch) {
    const next = { ...(await this.state()), ...patch };
    await write(this.at('state.json'), JSON.stringify(next, null, 2));
    return next;
  }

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
  async install(id, onProgress) {
    const dest = this.at('apps', id);
    if (await isInstalled(id, dest)) return false;
    await install(id, dest, this.at('tmp'), onProgress);
    return true;
  }

  // ------------------------------------------------------------- sauvegarde

  /** Photographie l'ordinateur avant la toute première modification, jamais ensuite. */
  async backup() {
    const known = await this.original();
    if (known) return this.keep(known);
    const dir = this.at('sauvegarde');
    await fs.mkdir(dir, { recursive: true });
    const files = {};
    for (const [k, f] of Object.entries(this.outside())) {
      if (existsSync(f)) {
        await fs.copyFile(f, path.join(dir, `${k}-${path.basename(f)}`));
        files[k] = `${k}-${path.basename(f)}`;
      } else files[k] = null;
    }
    let before = null;
    if (this.system) {
      before = (await this.windows.powershell('snapshot')).snapshot;
      for (const [i, m] of before.monitors.entries()) {
        // Windows réutilise le même fichier temporaire : il faut une vraie copie.
        if (m.wallpaper && existsSync(m.wallpaper)) {
          const copy = path.join(dir, `fond-${i}${path.extname(m.wallpaper) || '.jpg'}`);
          await fs.copyFile(m.wallpaper, copy);
          m.wallpaper = copy;
        }
      }
    }
    return this.keep({ date: new Date().toISOString(), files, system: before });
  }

  /** Le bureau d'origine. Gardé en double : si state.json s'abîme, on ne prendra pas le rice en place pour l'original. */
  async original() { return (await this.state()).backup || readJson(this.at('sauvegarde', 'origine.json'), null); }
  async keep(backup) {
    await write(this.at('sauvegarde', 'origine.json'), JSON.stringify(backup, null, 2));
    await this.saveState({ backup });
    return backup;
  }

  // --------------------------------------------------------------- écriture

  async writeFiles(config, monitors) {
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
    const btop = this.at('apps', 'btop');
    if (config.system.monitor && existsSync(btop)) {
      await write(path.join(btop, 'themes', 'hodag.theme'), gen.btopTheme(config));
      const conf = path.join(btop, 'btop.conf');
      let text = await fs.readFile(conf, 'utf8').catch(() => '');
      for (const [k, v] of [['color_theme', '"hodag"'], ['theme_background', 'False'], ['update_ms', '1000']]) {
        const line = `${k} = ${v}`;
        text = new RegExp(`^${k} *=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${k} *=.*$`, 'm'), line) : `${text}\n${line}`;
      }
      await write(conf, text);
    }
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
      const order = await readJson(this.at('fond.json'), null);
      if (this.system && this.player && needsCompanion(config) && order?.run) this.windows.launch(this.player);
    });
    if (failure) throw failure; // le bureau est remis en route avant de le signaler
  }

  /** Le fond animé peut tourner depuis le fichier à remplacer : on l'éteint le temps de `body`, puis on remet son ordre. */
  async withoutPlayer(body) {
    const order = await readJson(this.at('fond.json'), null);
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
    const plan = { fonts, wallpapers, autostart: '', autostartFond: '', links: this.app ? [
      { ...line(this.app), file: this.at(gen.SETUP) },
      { ...line({ ...this.app, args: [...this.app.args, '--raccourcis'] }), file: this.at(gen.HELP) },
      { ...line({ ...this.app, args: [...this.app.args, '--style=suivant'] }), file: this.at(gen.NEXT) },
    ] : [] };
    plan.actions = config.bar.enabled && barItems(config.bar).includes('launcher') ? gen.ACTIONS : [];
    if (config.system.accent) plan.registry = realWindows.accentRegistry(p);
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
  async setPlayer(config) {
    const file = this.at('fond.json');
    if (config || existsSync(file)) await write(file, JSON.stringify(config ? { run: true, config } : { run: false }));
  }

  async stop() {
    if (!this.system) return;
    await this.setPlayer(null);
    const kill = (exe, ...how) => this.windows.run(this.windows.BIN.taskkill, ['/IM', exe, ...how], { windowsHide: true }).catch(() => {});
    if (this.windows.processes().has('glazewm.exe')) {
      // Sortie propre d'abord : elle rend visibles les fenêtres rangées sur les autres bureaux.
      await this.wm('command', 'wm-exit').catch(() => {});
      if (!(await this.windows.until((names) => !names.has('glazewm.exe'), 4000))) await kill('glazewm.exe');
    }
    if (this.windows.processes().has('yasb.exe')) {
      await kill('yasb.exe', '/F');
      await this.windows.until((names) => !names.has('yasb.exe'), 3000);
    }
  }

  async start(config) {
    if (!this.system) return;
    await this.startTools(config);
    if (needsCompanion(config)) await this.startPlayer(config);
  }

  async startPlayer(config) {
    if (!this.player) return;
    await this.setPlayer(config);
    // Déjà lancé ? Le second s'efface de lui-même et le premier relit le fichier.
    this.windows.launch(this.player);
  }

  async startTools(config) {
    // Sans sa config, GlazeWM en crée une d'exemple et réclame Zebar : mieux vaut s'arrêter avant.
    if (config.windows.tiling && !existsSync(this.outside().glazewm)) throw new Error('Les réglages des fenêtres ont disparu. Applique à nouveau ton rice pour les réécrire.');
    // GlazeWM porte le droit « uiAccess » : Windows refuse de le lancer directement (EACCES), il faut passer par « start ».
    const go = (exe) => this.windows.run(this.windows.BIN.cmd, ['/d', '/s', '/c', `"start "" /d "${path.dirname(exe)}" "${exe}""`], { windowsHide: true, windowsVerbatimArguments: true, timeout: 15000 });
    if (config.windows.tiling) await go(this.exe('glazewm')); // GlazeWM lance lui-même la barre
    else if (config.bar.enabled) await go(this.exe('yasb'));
    else return;
    const want = [config.windows.tiling && 'glazewm.exe', config.bar.enabled && 'yasb.exe'].filter(Boolean);
    const up = await this.windows.until((names) => want.every((n) => names.has(n)), 12000);
    if (up && !config.windows.tiling) return;
    for (let i = 0; up && i < 30; i++) {
      if (await this.wm('query', 'monitors').then(() => true, () => false)) return;
      await wait(200);
    }
    throw new Error('Les programmes ont été installés mais ne démarrent pas. Un antivirus peut les bloquer : autorise le dossier Hodag, puis réessaie.');
  }

  /**
   * Tout tourne déjà et rien d'essentiel ne change : les programmes peuvent relire leurs réglages sans s'arrêter.
   * Les fenêtres restent en place, au lieu de se défaire puis se ranger à nouveau.
   */
  async canReload(config) {
    if (!this.system) return false;
    const st = await this.state();
    if (!st.applied || !st.config) return false;
    const old = normalize(st.config);
    if (!old.windows.tiling || !config.windows.tiling || old.bar.enabled !== config.bar.enabled) return false;
    const names = this.windows.processes();
    return names.has('glazewm.exe') && (!config.bar.enabled || names.has('yasb.exe'));
  }

  async reload(config) {
    // La barre ne voit pas un fichier remplacé, seulement un fichier retouché. Si le contenu est le même, elle l'ignore.
    const { styles, yasb } = this.outside();
    if (config.bar.enabled) for (const f of [styles, yasb]) await fs.utimes(f, new Date(), new Date());
    await this.wm('command', 'wm-reload-config');
    if (needsCompanion(config)) await this.startPlayer(config);
    else await this.setPlayer(null);
  }

  /**
   * Pendant qu'on choisit une touche, GlazeWM l'attraperait avant l'application : on le met en pause, puis on le relance.
   * Rend vrai si la pause vient de nous.
   */
  async hush(on) {
    if (!this.system || !this.windows.processes().has('glazewm.exe')) return false;
    const paused = JSON.parse((await this.wm('query', 'paused')).stdout).data === true;
    if (paused === on) return false;
    await this.wm('command', 'wm-toggle-pause');
    return true;
  }

  // ------------------------------------------------------------- opérations

  /** `renderWallpapers(monitors)` renvoie [{ id, data }] : c'est l'interface qui dessine. */
  apply(input, renderWallpapers, progress = () => {}) {
    return this.exclusive(() => this.applyNow(normalize(input), renderWallpapers, progress).catch(async (e) => {
      // Un rice tournait déjà : on le relance plutôt que de laisser un bureau nu.
      const st = await this.state();
      if (this.system && st.applied && !this.windows.processes().has('glazewm.exe')) await this.start(normalize(st.config)).catch(() => {});
      throw e;
    }));
  }

  async applyNow(config, renderWallpapers, progress) {
    const warnings = [];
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
      await step(id, `${TOOLS[id].name}, qui ${TOOLS[id].role}`, async (pct) => ((await this.install(id, pct)) ? 'installé' : 'déjà là'));
    }
    let monitors = [{ id: null, x: 0, y: 0, w: 1920, h: 1080, primary: true }];
    let wallpapers = [];
    await step('wallpaper', 'Dessin du fond d’écran', async () => {
      if (this.system) monitors = (await this.monitors()).map((m) => ({ ...m, primary: m.x === 0 && m.y === 0 }));
      // Même dessin, mêmes écrans : l'image déjà en place convient, sans la refaire ni faire clignoter le bureau.
      const key = JSON.stringify([monitors.map((m) => { const { speed, animate, side, ...look } = wallpaperFor(config.wallpaper, m.primary); return look; }), resolvePalette(config), monitors.map((m) => [m.id, m.w, m.h])]);
      const { drawn } = await this.state();
      if (drawn?.key === key && drawn.files.every((f) => existsSync(f.file))) { wallpapers = drawn.files; return 'inchangé'; }
      const images = await renderWallpapers(monitors, config);
      const dir = this.at('fonds');
      await fs.mkdir(dir, { recursive: true });
      const old = await fs.readdir(dir);
      // Nom neuf à chaque fois : Windows ignore un fond dont le chemin n'a pas changé.
      const stamp = Date.now().toString(36);
      wallpapers = await Promise.all(images.map(async (img, i) => {
        const file = path.join(dir, `${stamp}-${i}.png`);
        await fs.writeFile(file, img.data);
        return { id: img.id, file };
      }));
      await Promise.all(old.map((f) => fs.rm(path.join(dir, f), { force: true }).catch(() => {})));
      await this.saveState({ drawn: { key, files: wallpapers } });
      return `${images.length} écran${images.length > 1 ? 's' : ''}`;
    });
    await step('config', 'Écriture des réglages', async () => {
      if (!hot) await this.stop();
      await this.writeFiles(config, monitors);
      // Fait relire à un terminal déjà ouvert la liste de ses profils.
      const wt = path.join(this.local, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json');
      if (this.system && existsSync(wt)) await fs.utimes(wt, new Date(), new Date()).catch(() => {});
    });
    if (this.system) {
      await step('windows', 'Police, couleurs et barre des tâches de Windows', async () => {
        const st = await this.state();
        const base = st.backup.system;
        const plan = this.systemPlan(config, wallpapers);
        // Une option décochée depuis la dernière fois revient à l'état d'origine.
        if (!plan.registry && st.config?.system.accent) plan.registry = base.registry;
        if (plan.taskbar === undefined && st.config?.system.hideTaskbar) plan.taskbar = base.taskbar;
        if (plan.iconsHidden === undefined && st.config?.system.hideIcons) plan.iconsHidden = base.iconsHidden;
        const res = await this.windows.powershell('apply', plan);
        warnings.push(...[res.warnings || []].flat());
        const added = [res.fontsAdded || []].flat();
        if (added.length) await this.saveState({ fontsAdded: [...(st.fontsAdded || []), ...added] });
      });
    }
    await this.saveState({ config, applied: true, paused: false, appliedVersion: this.version, appliedAt: new Date().toISOString() });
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
    check('files', 'Fichiers de réglages', has(out.terminal, this.at('shell.ps1'), ...(c.windows.tiling ? [out.glazewm] : []), ...(c.bar.enabled ? [out.yasb, out.styles] : [])), 'Des fichiers ont disparu');
    if (!this.system) return checks;
    if (this.app) check('links', 'Boutons et raccourcis', has(...[gen.SETUP, gen.HELP, gen.NEXT].map((f) => this.at(f))), 'Des raccourcis ont disparu');
    if (c.windows.tiling) {
      const state = !names.has('glazewm.exe') ? 'off' : await this.wm('query', 'paused').then(({ stdout }) => (JSON.parse(stdout).data === true ? 'paused' : 'ok'), () => 'stuck');
      check('glazewm', 'Rangement des fenêtres', state === 'ok', { off: 'Arrêté', paused: 'En pause', stuck: 'Ne répond plus' }[state]);
    }
    if (c.bar.enabled) check('yasb', 'Barre', names.has('yasb.exe'), 'Arrêtée');
    if (this.player && needsCompanion(c)) check('companion', 'Fond animé et mode jeu', await this.companionAlive(), 'Arrêtés');
    if (c.system.autostart && process.env.APPDATA && (c.windows.tiling || c.bar.enabled)) {
      check('autostart', 'Démarrage avec Windows', has(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Hodag.lnk')), 'Désactivé dans Windows');
    }
    return checks;
  }

  async companionAlive() {
    const { pid } = await readJson(this.at('compagnon.json'), {});
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try { return process.kill(pid, 0); } catch (e) { return e.code === 'EPERM'; } // signal 0 : ne fait que vérifier
  }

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
          await fs.mkdir(path.dirname(out[k]), { recursive: true });
          await fs.copyFile(this.at('sauvegarde', saved), out[k]);
        } else {
          await fs.rm(out[k], { force: true });
          await fs.rmdir(path.dirname(out[k])).catch(() => {}); // seulement s'il est vide
        }
      }
      if (this.system && backup.system) {
        const res = await this.windows.powershell('restore', { ...backup.system, fontsAdded: st.fontsAdded || [] });
        warnings.push(...[res.warnings || []].flat());
        if (warnings.length) return { warnings }; // la sauvegarde reste : on peut réessayer
        if (backup.system.backgroundType === 2) warnings.push('Ton fond était un diaporama : relance-le dans Paramètres, Personnalisation.');
        if (backup.system.backgroundType === 3) warnings.push('Ton fond était « Windows à la une » : réactive-le dans Paramètres, Personnalisation.');
      }
      const { config } = st;
      await write(this.at('state.json'), JSON.stringify({ config, applied: false }, null, 2));
      await fs.rm(this.at('sauvegarde', 'origine.json'), { force: true });
      // Les fonds d'origine recopiés servent encore à Windows : ils restent dans « sauvegarde ».
      await fs.rm(this.at('fonds'), { recursive: true, force: true });
      for (const f of [gen.SETUP, gen.HELP, gen.NEXT]) await fs.rm(this.at(f), { force: true });
      if (removeTools) await fs.rm(this.at('apps'), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      return { warnings };
    });
  }

  async exclusive(body) {
    if (this.busy) throw new Error('Une opération est déjà en cours. Attends qu’elle se termine.');
    this.busy = true;
    try { return await body(); } finally { this.busy = false; }
  }
}
