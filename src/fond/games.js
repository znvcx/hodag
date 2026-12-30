// Repérer un jeu en plein écran. Rien n'est lu dans le jeu lui-même : seulement le nom du programme au premier plan.
import { BIN, run } from '../engine/windows.js';

// Dossiers où les boutiques installent les jeux.
const STORES = /\\(steamapps\\common|epic games|ea games|origin games|xboxgames|gog games|gog galaxy\\games|riot games|ubisoft game launcher\\games|battle\.net games|rockstar games)\\/i;
const base = (file) => file.split('\\').at(-1).replace(/\.exe$/i, '').toLowerCase();

/** Les jeux que Windows a déjà reconnus sur ce PC (Game Bar). */
export async function knownGames() {
  const { stdout } = await run(BIN.reg, ['query', 'HKCU\\System\\GameConfigStore\\Children', '/s', '/v', 'MatchedExeFullPath'], { windowsHide: true, timeout: 10000 }).catch(() => ({ stdout: '' }));
  return new Set([...stdout.matchAll(/REG_SZ\s+(.+?)\r?$/gm)].map((m) => m[1].toLowerCase()));
}

/** `front` : { path, full, exclusive }, le programme au premier plan. */
export function isGame(front, known, rules = []) {
  if (!front?.full) return false;
  return front.exclusive || known.has(front.path.toLowerCase()) || STORES.test(front.path) || rules.some((r) => r.do === 'game' && r.app.toLowerCase() === base(front.path));
}

/** Entre et sort du mode jeu sans clignoter : il faut deux constats de suite pour entrer, trois pour sortir. */
export class GameMode {
  constructor() { this.on = false; this.count = 0; }

  /** Remet l'état à zéro pour que le jeu soit détecté à nouveau. */
  reset() { this.on = false; this.count = 0; }

  /** Rend vrai si l'état vient de changer. */
  tick(playing) {
    this.count = playing === this.on ? 0 : this.count + 1;
    if (this.count < (this.on ? 3 : 2)) return false;
    this.on = !this.on;
    this.count = 0;
    return true;
  }
}
