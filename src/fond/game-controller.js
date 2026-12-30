// Contrôleur du mode jeu : met GlazeWM et YASB en retrait pendant un jeu plein écran,
// et persiste ce qu'il a changé dans jeu.json pour pouvoir le défaire après un arrêt brutal.
import * as fs from 'node:fs/promises';
import { readJson, write } from '../engine/files.js';
import { AsyncLock } from '../engine/lock.js';
import { run } from '../engine/windows.js';
import { GameMode, isGame, knownGames } from './games.js';

export class GameController {
  constructor({ paths, getConfig, onNote = () => {}, games = new GameMode(), exec = run, loadKnown = knownGames }) {
    this.paths = paths;
    this.getConfig = getConfig;
    this.onNote = onNote;
    this.games = games;
    this.exec = exec;
    this.loadKnown = loadKnown;
    this.lock = new AsyncLock();
    this.known = new Set();
    this.unknown = null; // le dernier programme en plein écran que Windows ne connaissait pas
  }

  get on() { return this.games.on; }

  reset() { this.games.reset(); }

  refreshKnown() {
    return this.loadKnown().then((list) => { this.known = list; });
  }

  glaze(...args) {
    return this.exec(this.paths.glazewmExe, args, { windowsHide: true, timeout: 6000 }).then((r) => r.stdout);
  }

  async isPaused() {
    return JSON.parse(await this.glaze('query', 'paused')).data === true;
  }

  showBar(on) {
    return this.exec(this.paths.yasbcExe, [on ? 'show-bar' : 'hide-bar'], { windowsHide: true, timeout: 10000 });
  }

  setGame(on) {
    return this.lock.acquire(async () => {
      const did = await readJson(this.paths.game, null);
      if (on && !did) {
        const { windows, bar } = this.getConfig();
        const next = { paused: windows.tiling && !(await this.isPaused()), bar: bar.enabled };
        await write(this.paths.game, JSON.stringify(next));
        if (next.paused) await this.glaze('command', 'wm-toggle-pause');
        if (next.bar) await this.showBar(false);
      } else if (!on && did) {
        const barOk = !did.bar || (await this.showBar(true).then(() => true, () => false));
        let pauseOk = true;
        if (did.paused) {
          try {
            if (await this.isPaused()) await this.glaze('command', 'wm-toggle-pause');
          } catch {
            pauseOk = false;
          }
        }
        if (barOk && pauseOk) await fs.rm(this.paths.game, { force: true });
        else {
          await write(this.paths.game, JSON.stringify({ bar: did.bar && !barOk, paused: did.paused && !pauseOk }));
          throw new Error('Remise en état incomplète.');
        }
      }
    }).catch((e) => this.onNote(`Mode jeu : ${e.message}`));
  }

  tick(ahead) {
    const { system, windows } = this.getConfig();
    if (ahead.full && ahead.path && ahead.path !== this.unknown && !this.known.has(ahead.path.toLowerCase())) {
      this.unknown = ahead.path; // un jeu tout juste installé : Windows vient peut-être de l'apprendre
      // Inutile pour un jeu déjà reconnu par son dossier. Une règle, elle, peut être retirée et le plein écran exclusif cesser.
      if (ahead.exclusive || !isGame(ahead, this.known)) this.refreshKnown();
    }
    if (this.games.tick(system.games && isGame(ahead, this.known, windows.rules))) this.setGame(this.games.on);
  }
}
