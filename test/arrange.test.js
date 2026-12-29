import assert from 'node:assert/strict';
import test from 'node:test';
import { Arranger, leaves } from '../src/shared/arrange.js';
import { needsCompanion, keepHabits, normalize } from '../src/shared/model.js';
import { Wm } from '../src/ui/wm.js';

const DIR = { left: 'horizontal', right: 'horizontal', up: 'vertical', down: 'vertical' };
const flip = (d) => (d === 'horizontal' ? 'vertical' : 'horizontal');

/** Les règles de GlazeWM 3.10.1 (move_window_in_direction.rs, toggle_tiling_direction.rs, flatten_*.rs), sans les tailles. */
class Glaze {
  constructor({ wide = true } = {}) {
    this.n = 0; this.splits = 0; this.escaped = 0; this.paused = false; this.sent = []; this.focus = null;
    this.ws = { id: 'ws', type: 'workspace', tilingDirection: wide ? 'horizontal' : 'vertical', width: wide ? 3440 : 1440, height: wide ? 1440 : 2560, children: [] };
  }
  find(id, n = this.ws) { return n.id === id ? n : (n.children || []).map((c) => this.find(id, c)).find(Boolean); }
  up(x, n = this.ws) { return n.children?.includes(x) ? n : (n.children || []).map((c) => this.up(x, c)).find(Boolean); }
  chain(x) { const out = []; for (let p = this.up(x); p; p = this.up(p)) out.push(p); return out; }
  dissolve(s) { const p = this.up(s); p.children.splice(p.children.indexOf(s), 1, ...s.children); }
  flatten(p) {
    if (p.children.length === 1) {
      if (p.children[0].type === 'split') { this.dissolve(p.children[0]); p.tilingDirection = flip(p.tilingDirection); }
    } else for (const s of p.children.filter((c) => c.type === 'split' && c.tilingDirection === p.tilingDirection)) this.dissolve(s);
  }
  take(w) { const p = this.up(w); if (p !== this.ws && p.children.length === 1) this.dissolve(p); const q = this.up(w); q.children.splice(q.children.indexOf(w), 1); }
  put(w, p, i) {
    const old = this.chain(w).slice(0, 3);
    if (old[0] === p) { p.children.splice(p.children.indexOf(w), 1); p.children.splice(i, 0, w); return; }
    this.take(w); p.children.splice(i, 0, w);
    old.reverse().filter((a) => a === this.ws || this.up(a)).forEach((a) => this.flatten(a));
  }
  open() {
    const w = { id: `w${++this.n}`, type: 'window', state: { type: 'tiling' } };
    const f = this.focus && this.find(this.focus);
    const p = f ? this.up(f) : this.ws;
    p.children.splice(f ? p.children.indexOf(f) + 1 : p.children.length, 0, w);
    this.focus = w.id;
    return w.id;
  }
  close(id) {
    const w = this.find(id); const old = this.chain(w).slice(0, 3);
    this.take(w); old.reverse().filter((a) => a === this.ws || this.up(a)).forEach((a) => this.flatten(a));
    if (this.focus === id) this.focus = leaves(this.ws)[0]?.id || null;
  }
  turn(x, dir) {
    const p = x === this.ws ? x : this.up(x);
    if (p.tilingDirection === dir) return;
    if (x === this.ws || (p === this.ws && p.children.length === 1)) p.tilingDirection = dir;
    else if (p.children.length === 1) this.dissolve(p);
    else p.children[p.children.indexOf(x)] = { id: `s${++this.splits}`, type: 'split', tilingDirection: dir, children: [x] };
  }
  move(w, dir) {
    let p = this.up(w); const step = ['right', 'down'].includes(dir) ? 1 : -1;
    if (p !== this.ws && p.children.length === 1) { this.dissolve(p); p = this.up(w); }
    const same = p.tilingDirection === DIR[dir];
    const next = same && p.children[p.children.indexOf(w) + step];
    if (next?.type === 'window') return this.put(w, p, p.children.indexOf(next));
    if (next) {
      const l = leaves(next); const t = this.up(l[0]);
      return this.put(w, t, t.children.indexOf(l[0]) + 1);
    }
    if (p === this.ws && (same || p.children.length === 1)) { this.escaped++; return undefined; }
    const line = this.chain(w);
    const target = line.slice(1).find((a) => a.tilingDirection === DIR[dir]);
    if (target) return this.put(w, target, target.children.indexOf(line[line.indexOf(target) - 1]) + (step > 0 ? 1 : 0));
    const rest = this.ws.children.filter((c) => c !== w);
    if (rest.length > 1 && this.ws.children.includes(w)) this.ws.children = [{ id: `s${++this.splits}`, type: 'split', tilingDirection: this.ws.tilingDirection, children: rest }, w];
    this.ws.tilingDirection = flip(this.ws.tilingDirection);
    this.put(w, this.ws, step > 0 ? this.ws.children.length : 0);
    return this.flatten(this.ws);
  }
  ask = async (text) => {
    if (text === 'query monitors') {
      const copy = structuredClone(this.ws);
      for (const w of leaves(copy)) w.hasFocus = w.id === this.focus;
      return { success: true, data: { monitors: [{ type: 'monitor', children: [copy] }] } };
    }
    this.sent.push(text);
    if (this.paused) return { success: true };
    const focus = text.match(/^command focus --container-id (\S+)$/);
    if (focus) { this.focus = focus[1]; return { success: true }; }
    const [, id, set, move] = text.match(/^command --id (\S+) (?:set-tiling-direction (\w+)|move --direction (\w+))$/);
    const x = this.find(id);
    if (!x) return { success: false };
    if (set) this.turn(x, set); else this.move(x, move);
    return { success: true };
  };
  /** Les colonnes : [['w1', 'w4'], ['w2', 'w3']] */
  get lanes() { return this.ws.children.map((c) => leaves(c).map((w) => w.id)); }
}
const fill = (g, n) => Array.from({ length: n }, () => g.open());
const grid = (g) => { const a = new Arranger(g.ask); a.setGrid(true); return a; };

test('quatre fenêtres en ligne deviennent deux en haut, deux en bas', async () => {
  const g = new Glaze();
  fill(g, 4);
  await grid(g).run();
  assert.deepEqual(g.lanes, [['w1', 'w2'], ['w3', 'w4']]);
  assert.ok(g.ws.children.every((c) => c.tilingDirection === 'vertical'));
});

test('ouvertes une par une, les fenêtres se répartissent au fur et à mesure', async () => {
  const g = new Glaze();
  const a = grid(g);
  const seen = [];
  for (let i = 0; i < 6; i++) { g.open(); await a.run(); seen.push(g.lanes.map((l) => l.length).join('+')); }
  assert.deepEqual(seen, ['1', '1+1', '1+2', '2+2', '2+1+2', '2+2+2'], 'la cinquième s’ouvre à côté de la fenêtre active');
  assert.equal(g.focus, 'w6', 'la dernière ouverte reste active');
});

test('un écran en hauteur se remplit rangée par rangée', async () => {
  const g = new Glaze({ wide: false });
  fill(g, 4);
  await grid(g).run();
  assert.equal(g.ws.tilingDirection, 'vertical');
  assert.ok(g.ws.children.length === 2 && g.ws.children.every((c) => c.tilingDirection === 'horizontal'));
});

test('ce qu’on déplace à la main reste en place jusqu’à la prochaine fenêtre', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 3); await a.run();
  g.move(g.find('w3'), 'right');
  const mine = JSON.stringify(g.lanes);
  const n = g.sent.length;
  await a.run();
  assert.equal(JSON.stringify(g.lanes), mine);
  assert.equal(g.sent.length, n, 'aucune commande envoyée');
});

test('revenir à une ligne remet tout côte à côte, une seule fois', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 5); await a.run();
  a.setGrid(false); await a.run();
  assert.deepEqual(g.lanes.map((l) => l.length), [1, 1, 1, 1, 1]);
  g.turn(g.find('w2'), 'vertical'); g.focus = 'w2'; g.open(); await a.run();
  assert.ok(g.lanes.some((l) => l.length === 2), 'Alt + V reste libre');
});

test('en pause, on n’insiste pas ; au réveil, on range', async () => {
  const g = new Glaze();
  const a = grid(g);
  fill(g, 4); g.paused = true; await a.run();
  assert.ok(g.sent.length < 5);
  g.paused = false; await a.run();
  assert.deepEqual(g.lanes.map((l) => l.length), [2, 2]);
});

test('un plein écran suspend le rangement', async () => {
  const g = new Glaze();
  fill(g, 4); g.find('w2').state.type = 'fullscreen';
  await grid(g).run();
  assert.equal(g.sent.length, 0);
});

test('quoi qu’on fasse, la grille se reforme et aucune fenêtre ne part sur l’autre écran', async () => {
  let s = 11;
  const r = (n) => (s = (s * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    const g = new Glaze({ wide: round % 2 === 0 });
    const a = grid(g);
    for (let i = 0; i < 40; i++) {
      const wins = leaves(g.ws);
      if (wins.length) {
        g.focus = wins[r(wins.length)].id;
        const w = g.find(g.focus);
        for (let k = r(4); k > 0; k--) { if (r(2)) g.turn(w, r(2) ? 'vertical' : 'horizontal'); else g.move(w, ['left', 'right', 'up', 'down'][r(4)]); }
      }
      if (wins.length < 9 && r(5) < 3) g.open(); else if (wins.length) g.close(g.focus);
      const [focus, count] = [g.focus, leaves(g.ws).length];
      g.escaped = 0;
      await a.run();
      assert.equal(g.escaped, 0);
      assert.equal(g.focus, focus);
      assert.equal(leaves(g.ws).length, count);
      assert.equal(g.lanes.length, Math.max(Math.min(count, 2), Math.ceil(count / 2)), JSON.stringify(g.lanes));
      assert.ok(g.lanes.every((l) => l.length <= 2));
    }
  }
});

test('l’aperçu montre la même grille', () => {
  const rect = { x: 0, y: 0, w: 1010, h: 510 };
  const wm = new Wm({ grid: true });
  const wins = [1, 2, 3, 4].map(() => wm.open('terminal'));
  for (const q of wm.layout(rect, 10).values()) assert.deepEqual([q.w, q.h], [500, 250]);
  wm.close(); wm.close();
  assert.deepEqual([...wm.layout(rect, 10).values()].map((q) => q.h), [510, 510]);
  assert.equal(wm.tiled().length, 2); assert.ok(wins.includes(wm.focused));
  wm.open('web'); wm.open('web'); wm.setGrid(false);
  assert.equal(wm.space.root.children.length, 4);
  wm.toggleSplit(); wm.open('web');
  assert.equal(wm.space.root.children.length, 4, 'sur une ligne, on empile encore à la main');
});

test('la disposition est un réglage sûr, gardé d’un style à l’autre', () => {
  assert.equal(normalize({ windows: { layout: 'x' } }).windows.layout, 'row');
  const c = normalize({ windows: { layout: 'grid', drag: false }, wallpaper: { animate: false }, system: { games: false } });
  assert.ok(needsCompanion(c));
  assert.ok(!needsCompanion(normalize({ ...c, windows: { layout: 'row', drag: false } })));
  assert.equal(keepHabits(normalize({}), c).windows.layout, 'grid');
});
