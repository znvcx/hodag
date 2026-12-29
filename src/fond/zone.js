// La zone colorée qui montre où la fenêtre va se ranger. Une fenêtre vide, sans page : elle ne coûte presque rien.
import { BaseWindow } from 'electron';
import { dress, float, ghost, handleOf, hide, setAlpha } from './desktop.js';

const CLEAR = 0.38;

export class Zone {
  /** `style()` : { color, corners }. */
  constructor(style) { this.style = style; }

  show(r) {
    const { color, corners } = this.style();
    if (!this.win) {
      this.win = new BaseWindow({ show: false, frame: false, skipTaskbar: true, focusable: false, minimizable: false, maximizable: false, hasShadow: false, title: 'Hodag', width: 200, height: 200 });
      this.handle = handleOf(this.win);
      ghost(this.handle, true);
    }
    this.win.setBackgroundColor(color);
    dress(this.handle, color, corners);
    float(this.handle, r);
    setAlpha(this.handle, CLEAR);
  }

  hide() { if (this.win) hide(this.handle); }
}
