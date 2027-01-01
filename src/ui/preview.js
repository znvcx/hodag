// Le faux bureau : mêmes tailles, mêmes couleurs et mêmes règles que les fichiers écrits à la fin.
import { mix, rgba } from '../shared/color.js';
import { EXPLORERS } from '../shared/explorers.js';
import { Live, Motion, calmRate } from '../shared/live.js';
import { FONTS, barEdge, barFor, wallpaperFor } from '../shared/model.js';
import { comboLabel, shortcuts } from '../shared/shortcuts.js';
import { draw } from '../shared/wallpaper.js';
import { h, stale, sync } from './dom.js';
import * as apps from './preview-apps.js';
import { bar } from './preview-bar.js';
import { Wm } from './wm.js';

const TASKBAR = 48;
const still = matchMedia('(prefers-reduced-motion: reduce)');

export class Preview {
  constructor(desk, screenEl, box) {
    Object.assign(this, { desk, screenEl });
    this.canvas = h('canvas');
    this.liveCanvas = h('canvas', { hidden: true });
    this.layer = h('div');
    desk.append(this.canvas, this.liveCanvas, this.layer);
    try { this.live = new Live(this.liveCanvas); } catch { this.live = null; } // pas de WebGL 2 : l'aperçu reste fixe
    this.motion = new Motion((now, pan) => this.tick(now, pan), () => (this.moving ? Math.max(30, calmRate(this.config.wallpaper)) : 30));
    this.barEl = h('div');
    this.taskbar = h('div', { class: 'taskbar' }, Array.from({ length: 6 }, () => h('i')));
    this.icons = h('div', { class: 'icons' }, Array.from({ length: 5 }, () => h('i')));
    this.nodes = new Map();
    this.zoom = true;
    this.first = null; // l'appli que l'étape en cours règle
    this.display = { w: 1920, h: 1080, primary: true };
    this.room = { w: 0, h: 0 };
    new ResizeObserver(() => { this.room = { w: box.clientWidth, h: box.clientHeight }; this.fit(); }).observe(box);
    // Derrière une autre fenêtre, l'aperçu se fige : il n'a plus à consommer quoi que ce soit.
    window.addEventListener('blur', () => this.rest(true));
    window.addEventListener('focus', () => this.rest(false));
    this.away = false;
    // La carte graphique a été réinitialisée (pilote, veille) : image fixe en attendant, puis le mouvement reprend.
    this.liveCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.revive(null); });
    this.liveCanvas.addEventListener('webglcontextrestored', () => {
      try { this.revive(new Live(this.liveCanvas)); } catch { /* toujours indisponible : l'aperçu reste fixe */ }
    });
  }

  /** Change de moteur d'animation (`null` : aucun) et redessine le fond avec. */
  revive(live) {
    Object.assign(this, { live, moving: false, painted: null });
    if (this.source) this.again();
  }

  reset() {
    const portrait = this.display.h > this.display.w;
    this.wm = new Wm({ portrait, grid: this.grid });
    this.nodes.clear();
    for (const app of { files: ['files', 'terminal'], btop: ['btop'] }[this.first] || ['terminal', 'editor', 'btop']) this.wm.open(app);
    this.wm.focus(portrait ? 'up' : 'left');
  }

  get grid() { return this.config?.windows.layout === 'grid'; }

  setDisplay(d) { this.display = d; this.reset(); }

  /** Loupe : sur un grand écran, tout est montré plus gros que nature pour rester lisible. */
  get size() {
    const k = this.zoom ? Math.max(1, Math.min(2.1, Math.max(this.display.w, this.display.h) / 1700)) : 1;
    return { w: Math.round(this.display.w / k), h: Math.round(this.display.h / k) };
  }

  fit() {
    const { w, h: hh } = this.size;
    const k = Math.min((this.room.w - 16) / w, (this.room.h - 16) / hh);
    if (!(k > 0) || !stale(this.desk, [w, hh, k].join())) return;
    this.screenEl.style.width = `${Math.floor(w * k)}px`;
    this.screenEl.style.height = `${Math.floor(hh * k)}px`;
    Object.assign(this.desk.style, { width: `${w}px`, height: `${hh}px`, transform: `scale(${k})` });
  }

  // ------------------------------------------------------------- mouvement

  rest(away) {
    this.away = away;
    this.desk.classList.toggle('away', away);
    this.motion.pause(away || !(this.moving || this.bars?.length));
  }

  tick(now, pan) {
    if (this.moving) this.live.frame(now / 1000, pan);
    this.bars?.forEach((el, i) => { el.style.transform = `scaleY(${0.2 + 0.8 * Math.abs(Math.sin(now / (260 + ((i * 13) % 7) * 45) + i * 2.4))})`; });
  }

  // ---------------------------------------------------------------- dessin

  /** Le fond. Un nouveau dessin prend jusqu'à 100 ms : il attend que l'interface ait répondu, et qu'un curseur se pose. */
  paint() {
    const { wallpaper } = this.config;
    const moving = !!this.live && wallpaper.animate;
    // Ces trois réglages ne changent pas le dessin animé : inutile de tout refaire pendant qu'on bouge le curseur.
    if (moving && this.moving) this.live.tune(wallpaper, this.p);
    const key = JSON.stringify([moving ? { ...wallpaper, speed: 0, dim: 0, deep: false } : wallpaper, this.p, this.display]);
    if (key === this.painted && this.image === this.paintedImage) return;
    const first = !this.painted;
    Object.assign(this, { painted: key, paintedImage: this.image });
    clearTimeout(this.painter);
    if (first) this.redraw(); else this.painter = setTimeout(() => this.redraw(), 30);
  }

  redraw() {
    const { config: { wallpaper }, p } = this;
    const image = this.source[2](wallpaper); // Le cache a pu libérer le bitmap depuis paint().
    const k = Math.min(1, 1500 / this.display.w);
    const [w, hh] = [Math.round(this.display.w * k), Math.round(this.display.h * k)];
    this.moving = !!this.live && wallpaper.animate;
    if (this.moving) {
      this.live.set(wallpaper, p, w, hh, image);
      this.live.frame(performance.now() / 1000, this.motion.pan);
    } else {
      Object.assign(this.canvas, { width: w, height: hh });
      draw(this.canvas.getContext('2d', { willReadFrequently: wallpaper.kind === 'image' }), w, hh, wallpaper, p, image);
    }
    this.liveCanvas.hidden = !this.moving;
    this.rest(this.away);
  }

  /** `imageOf(fond)` rend l'image choisie par l'utilisateur, s'il y en a une. */
  render(rice, palette, imageOf) {
    this.source = [rice, palette, imageOf];
    // Chaque écran peut avoir son fond et sa barre.
    const wallpaper = wallpaperFor(rice.wallpaper, this.display.primary);
    const config = { ...rice, wallpaper, bar: barFor(rice.bar, this.display.primary) || { ...rice.bar, enabled: false } };
    Object.assign(this, { config, p: palette, image: imageOf(wallpaper) });
    this.wm.setGrid(this.grid);
    this.paint();
    this.fit();
    const { w, h: hh } = this.size;
    const { windows, system } = config;
    const edge = barEdge(config.bar);
    const under = system.hideTaskbar ? 0 : TASKBAR;
    const top = config.bar.position === 'top';
    const used = config.bar.enabled ? config.bar.height + edge : 0;
    const area = { x: 0, y: top ? used : 0, w, h: hh - used - under };
    const o = windows.tiling ? windows.outer : 0;
    const inner = { x: area.x + o, y: area.y + o, w: area.w - 2 * o, h: area.h - 2 * o };
    this.icons.style.top = `${area.y + 24}px`;
    const nodes = [!system.hideIcons && this.icons, ...this.windows(inner, area)];
    if (config.bar.enabled) nodes.push(this.drawBar({ x: edge, w: w - 2 * edge, y: top ? edge : hh - edge - config.bar.height - under }));
    // Plus de barre : son visualiseur, sorti de la page, n'a plus à être animé.
    else if (this.barKey) { this.barKey = this.bars = null; this.rest(this.away); }
    if (under) nodes.push(this.taskbar);
    sync(this.layer, nodes.filter(Boolean));
    this.motion.slide((Math.min(3, this.wm.current) / 3) * 2 - 1);
    this.lastWs = this.wm.current;
  }

  /** Refait tout, même ce qui n'a pas changé : une police vient d'arriver. */
  repaint() { this.fonts = (this.fonts || 0) + 1; this.again(); }
  again() { this.render(...this.source); }

  drawBar(rect) {
    const { config: c, wm } = this;
    const key = JSON.stringify([rect, c.bar, this.p, c.font, c.windows.tiling, this.display, this.fonts, Math.floor(Date.now() / 60000), wm.current, wm.focused?.id, wm.spaces.map((_, i) => wm.windows(i).map((x) => x.id))]);
    if (this.barKey !== key) {
      this.barKey = key;
      this.barEl = bar(this, rect);
      this.bars = still.matches ? [] : [...this.barEl.querySelectorAll('.viz i')];
      this.rest(this.away);
    }
    return this.barEl;
  }

  // --------------------------------------------------------------- fenêtres

  windows(inner, area) {
    const { wm, config: c, p } = this;
    const { tiling } = c.windows;
    const wins = wm.windows();
    if (!wins.length) return [this.empty(tiling)];
    const rects = wm.layout(inner, c.windows.gap);
    const radius = { rounded: 9, small_rounded: 5, square: 0 }[c.windows.corners];
    this.layer.style.setProperty('--term', rgba(p.bg, c.terminal.opacity / 100));
    const look = JSON.stringify([p, { ...c.terminal, opacity: 0 }, c.font, c.windows.hideTitle, c.explorer, c.monitor, this.fonts]);
    const out = wins.map((win, i) => {
      const focused = win === wm.focused;
      let r = rects.get(win.id);
      if (!tiling) r = { x: inner.w * (0.07 + i * 0.16), y: inner.y + inner.h * (0.09 + i * 0.11), w: inner.w * 0.5, h: inner.h * 0.58 };
      if (wm.space.full === win) r = area;
      // Les nœuds sont conservés d'un rendu à l'autre : c'est ce qui anime les déplacements.
      let el = this.nodes.get(win.id);
      if (!el) this.nodes.set(win.id, el = h('div', { class: 'win', onpointerdown: () => { wm.space.focus = win; this.again(); } }));
      const border = c.windows.border ? (focused ? p.main : p.raised) : 'transparent';
      Object.assign(el.style, {
        left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, borderRadius: `${radius}px`,
        zIndex: wm.space.full === win ? 9 : win.floating ? 2 : 1, opacity: focused || !tiling ? 1 : c.windows.opacity / 100,
        boxShadow: `inset 0 0 0 2px ${border}, 0 8px 30px rgb(0 0 0 / .3)`,
      });
      if (stale(el, look)) el.replaceChildren(...this.app(win.app));
      return el;
    });
    const known = new Set(wm.spaces.flatMap((_, i) => wm.windows(i).map((x) => x.id)));
    for (const id of this.nodes.keys()) if (!known.has(id)) this.nodes.delete(id);
    return out;
  }

  empty(tiling) {
    const open = tiling && shortcuts(this.config).find((s) => s.id === 'terminal');
    return h('div', { class: 'empty', style: { '--bg': this.p.bg } }, h('div', {}, tiling
      ? [h('p', {}, `Bureau ${this.wm.current + 1}, vide.`), open?.binds.length ? [comboLabel(open).map((k) => [h('kbd', {}, k), ' ']), 'ouvre un terminal'] : null]
      : 'Aucune fenêtre'));
  }

  app(name) {
    const { p, config: c } = this;
    const t = c.terminal;
    const inTerm = name === 'files' && !!EXPLORERS[c.explorer].launcher;
    const isTerm = name === 'terminal' || name === 'btop' || inTerm;
    const body = h('div', { class: `in${isTerm && t.retro ? ' crt' : ''}`, style: {
      background: isTerm ? 'var(--term)' : p.bg, color: p.fg, padding: isTerm ? `${name === 'btop' || inTerm ? 6 : t.padding}px` : 0,
      fontSize: `${t.fontSize * 1.34}px`, fontFamily: isTerm || name === 'editor' ? `'${FONTS[c.font].mono}'` : 'Segoe UI',
    } }, apps[name](this));
    if ((isTerm && t.frameless) || c.windows.hideTitle) return [body];
    return [h('div', { class: 'cap', style: { background: mix(p.bg, p.surface, 0.6), color: p.fg } }, apps.APPS[name], h('span', {}, '\ue921\ue922\ue8bb')), body];
  }
}
