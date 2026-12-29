// Un faux GlazeWM, partagé par les tests.
import { leaves } from '../src/shared/arrange.js';

const DIR = { left: 'horizontal', right: 'horizontal', up: 'vertical', down: 'vertical' };
const flip = (d) => (d === 'horizontal' ? 'vertical' : 'horizontal');

/** Les règles de GlazeWM 3.10.1 (move_window_in_direction.rs, toggle_tiling_direction.rs, flatten_*.rs), sans les tailles. */
export class Glaze {
  constructor({ wide = true } = {}) {
    this.n = 0; this.splits = 0; this.escaped = 0; this.paused = false; this.sent = []; this.recent = [];
    this.ws = { id: 'ws', type: 'workspace', tilingDirection: wide ? 'horizontal' : 'vertical', width: wide ? 3440 : 1440, height: wide ? 1440 : 2560, children: [] };
  }
  get focus() { return this.recent[0] ?? null; }
  set focus(id) { this.recent = id ? [id, ...this.recent.filter((x) => x !== id)] : []; }
  /** Les enfants d'un groupe, le dernier actif d'abord. */
  byFocus(n) { const rank = (c) => Math.min(...leaves(c).map((w) => (this.recent.includes(w.id) ? this.recent.indexOf(w.id) : 1e9))); return [...n.children].sort((a, b) => rank(a) - rank(b)); }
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
    const line = this.chain(w); const old = line.slice(0, 3);
    if (old[0] === p) { p.children.splice(p.children.indexOf(w), 1); p.children.splice(i, 0, w); return; }
    this.take(w); p.children.splice(i, 0, w);
    if (line.includes(p)) return; // vers un ancêtre, GlazeWM n'aplatit rien
    old.reverse().forEach((a) => { if (a === this.ws || this.up(a)) this.flatten(a); });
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
    this.take(w); old.reverse().forEach((a) => { if (a === this.ws || this.up(a)) this.flatten(a); });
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
      let near = next;
      while (near.children) near = near.tilingDirection === DIR[dir] ? near.children.at(step > 0 ? 0 : -1) : this.byFocus(near)[0];
      const t = this.up(near);
      return this.put(w, t, t.children.indexOf(near) + (step > 0 && t.tilingDirection === DIR[dir] ? 0 : 1));
    }
    if (p === this.ws && (same || p.children.length === 1)) { this.escaped++; return undefined; }
    const line = this.chain(w);
    const target = line.slice(1).find((a) => a.tilingDirection === DIR[dir]);
    if (target) return this.put(w, target, target.children.indexOf(line[line.indexOf(target) - 1]) + (step > 0 ? 1 : 0));
    const rest = this.ws.children.filter((c) => c !== w);
    if (rest.length > 1) this.ws.children = [{ id: `s${++this.splits}`, type: 'split', tilingDirection: this.ws.tilingDirection, children: rest }, ...(this.ws.children.includes(w) ? [w] : [])];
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
