// Protéger un écran OLED : la barre ne reste jamais exactement au même endroit, et s'éteint quand personne n'est là.
import { BrowserWindow, powerMonitor, screen } from 'electron';
import { barWindows, moveTo, rectOf } from './desktop.js';
import { wait } from '../engine/files.js';

const STEP = 60; // secondes entre deux décalages
const IDLE = 300; // secondes sans clavier ni souris avant d'éteindre la barre
// Un petit tour, un pixel à la fois : invisible à l'œil.
const PATH = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-3, 2], [-3, 1], [-3, 0], [-2, 0], [-1, 0]];

/** Où va la barre au pas `n`. Elle s'écarte du bord, sans jamais en sortir. */
function offset(n, bottom) {
  const [x, y] = PATH[n % PATH.length];
  return { x, y: bottom ? -y : y };
}

export class Oled {
  constructor() { this.homes = new Map(); this.step = 0; this.since = 0; this.veils = []; }

  /** Une fois par seconde. `quiet` : un jeu tourne, on ne touche à rien. */
  tick({ enabled, autohide, quiet }) {
    if (!enabled) { this.release(); return; }
    if (quiet) { this.lift(); return; }
    if (powerMonitor.getSystemIdleTime() >= IDLE) this.cover().catch(() => {}); else this.lift();
    // Le voile ne suit pas la barre : tant qu'il est là, elle reste dessous.
    if (autohide || this.veils.length || ++this.since < STEP) return;
    this.since = 0;
    this.step++;
    this.shift((home, bottom) => offset(this.step, bottom));
  }

  shift(where) {
    for (const h of barWindows()) {
      const r = rectOf(h);
      if (!r) continue;
      const seen = this.homes.get(h);
      // La barre s'est replacée d'elle-même : c'est sa nouvelle position d'origine.
      const home = seen && r.left === seen.at.x && r.top === seen.at.y ? seen.home : { x: r.left, y: r.top };
      const { workArea, bounds } = screen.getDisplayMatching(screen.screenToDipRect(null, { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }));
      const d = where(home, workArea.y === bounds.y);
      const at = { x: home.x + d.x, y: home.y + d.y };
      moveTo(h, at.x, at.y);
      this.homes.set(h, { home, at });
    }
  }

  /** Un voile noir, donc des pixels éteints, juste sur la barre. Il n'existe que pendant l'absence. */
  async cover() {
    if (this.veils.length) return;
    this.veils = barWindows().map((h) => rectOf(h)).filter(Boolean).map((r) => {
      const win = new BrowserWindow({
        ...screen.screenToDipRect(null, { x: r.left - 4, y: r.top - 4, width: r.right - r.left + 8, height: r.bottom - r.top + 8 }),
        title: 'Hodag', show: false, frame: false, thickFrame: false, focusable: false, skipTaskbar: true, resizable: false, hasShadow: false, roundedCorners: false, backgroundColor: '#000000', opacity: 0,
      });
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setIgnoreMouseEvents(true);
      win.showInactive();
      return win;
    });
    const mine = this.veils;
    for (let i = 1; i <= 40 && this.veils === mine; i++) { mine.forEach((w) => !w.isDestroyed() && w.setOpacity(i / 40)); await wait(40); }
  }

  lift() {
    this.veils.forEach((w) => !w.isDestroyed() && w.destroy());
    this.veils = [];
  }

  /** Remet tout en place. */
  release() {
    this.lift();
    if (!this.homes.size) return;
    for (const [h, { home, at }] of this.homes) {
      const r = rectOf(h);
      if (r && r.left === at.x && r.top === at.y) moveTo(h, home.x, home.y);
    }
    this.homes.clear();
  }
}
