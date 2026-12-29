import { nextStep } from '../shared/arrange.js';

// Un gestionnaire de fenêtres en miniature, qui suit les règles de GlazeWM :
// chaque bureau est un arbre de rangées et de colonnes. Sans DOM, donc testable.
let nextId = 1;
const area = (r) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });

export class Wm {
  /** `grid` : répartir les fenêtres sur deux lignes. */
  constructor({ portrait = false, grid = false } = {}) {
    this.portrait = portrait;
    this.grid = grid;
    this.rootDir = portrait ? 'v' : 'h';
    this.spaces = Array.from({ length: 9 }, () => ({ root: this.split(this.rootDir), floating: [], focus: null, full: null }));
    this.current = 0;
  }

  split(dir) { return { type: 'split', dir, children: [], parent: null }; }
  get space() { return this.spaces[this.current]; }
  get focused() { return this.space.focus; }

  tiled(node = this.space.root) { return node.type === 'win' ? [node] : node.children.flatMap((c) => this.tiled(c)); }
  windows(i = this.current) { return [...this.tiled(this.spaces[i].root), ...this.spaces[i].floating]; }

  insert(win, space = this.space) {
    const f = space.focus && !space.focus.floating ? space.focus : null;
    const parent = f?.parent || space.root;
    parent.children.splice(f ? parent.children.indexOf(f) + 1 : parent.children.length, 0, win);
    win.parent = parent;
  }

  open(app) {
    const win = { type: 'win', id: nextId++, app, floating: false, parent: null };
    this.space.full = null;
    this.insert(win);
    this.space.focus = win;
    this.arrange(win);
    return win;
  }

  /** Changer de disposition range tout une fois. Revenu sur une ligne, on ne défait plus ce qui est empilé à la main. */
  setGrid(grid) {
    if (grid === this.grid) return;
    this.grid = grid;
    const { current } = this;
    this.spaces.forEach((_, i) => { this.current = i; this.spread(grid ? 2 : 1); });
    this.current = current;
  }

  arrange(newest = null) { if (this.grid) this.spread(2, newest); }

  spread(deep, newest = null) {
    const { root } = this.space;
    const name = { h: 'horizontal', v: 'vertical' };
    const view = (n) => (n.type === 'win' ? { type: 'window', id: n.id } : { type: 'split', tilingDirection: name[n.dir], children: n.children.map(view) });
    for (let i = 0; i < 60; i++) {
      const step = nextStep({ ...view(root), id: 'root', width: this.portrait ? 1 : 2, height: this.portrait ? 2 : 1 }, deep, newest?.id);
      if (!step) return;
      for (const s of step) {
        const win = this.tiled().find((w) => w.id === s.id);
        if (s.id === 'root') root.dir = s.set[0];
        else if (s.set) this.toggleSplit(win);
        else this.move(s.move, win);
      }
    }
  }

  detach(win, space = this.space) {
    if (win.floating) space.floating = space.floating.filter((w) => w !== win);
    else {
      const parent = win.parent;
      parent.children = parent.children.filter((c) => c !== win);
      this.tidy(parent, space);
      win.parent = null;
    }
    if (space.full === win) space.full = null;
  }

  /** Un groupe d'un seul élément n'a plus de raison d'être. */
  tidy(node, space) {
    const up = node.parent;
    if (!up || node.children.length > 1) return;
    const at = up.children.indexOf(node);
    if (at < 0) return; // déjà dissous par un appel précédent
    up.children.splice(at, 1, ...node.children);
    node.children.forEach((c) => { c.parent = up; });
    this.tidy(up, space);
  }

  close() {
    const win = this.focused;
    if (!win) return false;
    const list = this.windows();
    const at = list.indexOf(win);
    this.detach(win);
    this.space.focus = this.windows()[Math.max(0, at - 1)] || null;
    this.arrange();
    return true;
  }

  layout(rect, gap, i = this.current) {
    const out = new Map();
    const place = (node, r) => {
      if (node.type === 'win') { out.set(node.id, r); return; }
      const n = node.children.length;
      const h = node.dir === 'h';
      const size = ((h ? r.w : r.h) - gap * (n - 1)) / n;
      node.children.forEach((c, k) => place(c, h ? { ...r, x: r.x + k * (size + gap), w: size } : { ...r, y: r.y + k * (size + gap), h: size }));
    };
    place(this.spaces[i].root, rect);
    this.spaces[i].floating.forEach((w, k) => out.set(w.id, { x: rect.x + rect.w * 0.25 + k * 40, y: rect.y + rect.h * 0.2 + k * 40, w: rect.w * 0.5, h: rect.h * 0.6 }));
    return out;
  }

  neighbour(dir) {
    const rects = this.layout({ x: 0, y: 0, w: 1600, h: 900 }, 10);
    if (!this.focused) return null;
    const me = area(rects.get(this.focused.id));
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    let best = null;
    for (const w of this.windows()) {
      if (w === this.focused) continue;
      const o = area(rects.get(w.id));
      const along = (o.cx - me.cx) * dx + (o.cy - me.cy) * dy;
      if (along <= 1) continue;
      const cost = along + 2 * Math.abs((o.cx - me.cx) * dy + (o.cy - me.cy) * dx);
      if (!best || cost < best.cost) best = { w, cost };
    }
    return best?.w || null;
  }

  focus(dir) {
    const w = this.neighbour(dir);
    if (!w) return false;
    this.space.focus = w;
    this.space.full = null;
    return true;
  }

  move(dir, win = this.focused) {
    if (!win || win.floating) return false;
    if (win.parent.children.length === 1) this.tidy(win.parent, this.space); // seule dans son groupe : elle en sort d'abord
    const axis = dir === 'left' || dir === 'right' ? 'h' : 'v';
    const step = dir === 'left' || dir === 'up' ? -1 : 1;
    const { root } = this.space;
    // Chez ses voisins directs : on échange, ou on entre dans le groupe d'à côté.
    if (win.parent.dir === axis) {
      const list = win.parent.children;
      const at = list.indexOf(win);
      const next = list[at + step];
      if (next) {
        if (next.type === 'win') { list[at] = next; list[at + step] = win; } else {
          const parent = win.parent;
          list.splice(at, 1);
          next.children.push(win);
          win.parent = next;
          this.tidy(parent, this.space);
        }
        return true;
      }
    }
    // Sinon on remonte jusqu'à un groupe orienté dans le bon sens.
    let child = win.parent;
    while (child !== root && child.parent.dir !== axis) child = child.parent;
    if (child !== root) {
      const target = child.parent;
      const from = win.parent;
      from.children.splice(from.children.indexOf(win), 1);
      target.children.splice(target.children.indexOf(child) + (step > 0 ? 1 : 0), 0, win);
      win.parent = target;
      this.tidy(from, this.space);
      return true;
    }
    if (root.dir === axis || this.tiled().length < 2) return false;
    // La racine est dans l'autre sens : elle bascule et garde les autres groupés.
    const from = win.parent;
    from.children.splice(from.children.indexOf(win), 1);
    const inner = this.split(root.dir);
    inner.children = root.children;
    inner.children.forEach((c) => { c.parent = inner; });
    inner.parent = root;
    root.dir = axis;
    root.children = step > 0 ? [inner, win] : [win, inner];
    win.parent = root;
    if (from !== root) this.tidy(from, this.space);
    this.tidy(inner, this.space);
    return true;
  }

  toggleSplit(win = this.focused) {
    if (!win || win.floating) return false;
    const { parent } = win;
    const other = parent.dir === 'h' ? 'v' : 'h';
    if (parent.children.length === 1) { parent.dir = other; return true; }
    const s = this.split(other);
    parent.children[parent.children.indexOf(win)] = s;
    s.parent = parent;
    s.children = [win];
    win.parent = s;
    return true;
  }

  toggleFloat() {
    const win = this.focused;
    if (!win) return false;
    this.detach(win);
    win.floating = !win.floating;
    if (win.floating) this.space.floating.push(win);
    else { this.space.focus = this.tiled().at(-1) || null; this.insert(win); this.space.focus = win; }
    this.arrange(win);
    return true;
  }

  toggleFull() {
    if (!this.focused) return false;
    this.space.full = this.space.full ? null : this.focused;
    return true;
  }

  goto(i) {
    if (i === this.current) return false;
    this.current = i;
    return true;
  }

  send(i) {
    const win = this.focused;
    if (!win || i === this.current) return false;
    this.detach(win);
    this.space.focus = this.windows().at(-1) || null;
    this.arrange();
    this.current = i;
    if (win.floating) this.space.floating.push(win); else this.insert(win);
    this.space.focus = win;
    this.arrange(win);
    return true;
  }
}
