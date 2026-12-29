// Où poser la fenêtre qu'on tire : prévoit chaque place possible, choisit la plus proche du curseur, puis demande à GlazeWM d'y ranger la fenêtre.
// On n'utilise pas son propre « glisser » : il détache la fenêtre d'abord et peut échouer ensuite, en la laissant sans place. Ici, elle reste rangée du début à la fin.
import { explore, fromGlaze, holes, layout, look, pick, transfer, windowsOf } from '../shared/tiling.js';

const PATIENCE = 1500; // millisecondes : au-delà, GlazeWM ne répond plus
const SLICE = 4;
const SMALL = { width: 240, height: 160 }; // en dessous, une fenêtre ne sert plus à rien : on ne propose pas la place
const away = (p, m) => Math.hypot(Math.max(m.x - p.x, 0, p.x - m.x - m.width + 1), Math.max(m.y - p.y, 0, p.y - m.y - m.height + 1));
const windows = (n) => (n.type === 'window' ? [n] : (n.children || []).flatMap(windows));
const box = ({ x, y, width, height }) => ({ x, y, width, height });

/** Calcule par tranches de quelques millisecondes : la souris passe par ce même programme, et ne doit pas attendre. */
async function inSlices(run) {
  for (let from = performance.now(); ;) {
    const { done, value } = run.next();
    if (done) return value;
    if (performance.now() - from > SLICE) { await new Promise((ok) => { setImmediate(ok); }); from = performance.now(); }
  }
}

/** `ask(texte)` : une demande à GlazeWM. `gap()` : l'écart entre les fenêtres. `rectOf(h)`, `place(h, rect)` : la vraie fenêtre. */
export class DropPlanner {
  constructor({ ask, gap, rectOf, place, patience = PATIENCE }) { Object.assign(this, { send: ask, gap, rectOf, place, patience }); }

  async ask(text) {
    let timer;
    const late = new Promise((ok) => { timer = setTimeout(() => ok({ success: false, late: true }), this.patience); });
    const reply = await Promise.race([this.send(text), late]);
    clearTimeout(timer);
    return reply;
  }

  /** Les bureaux affichés, un par écran. Null si GlazeWM ne répond pas. */
  async screens() {
    const monitors = (await this.ask('query monitors')).data?.monitors;
    if (!Array.isArray(monitors)) return null;
    return monitors.map((m) => {
      const space = (m.children || []).find((c) => c.type === 'workspace' && c.isDisplayed);
      return space && { bounds: box(m), box: box(space), space, tree: fromGlaze(space), gap: Math.trunc(this.gap() * (m.scaleFactor || 1)) };
    }).filter(Boolean);
  }

  /** Au début du geste. Null : rien à proposer. `free` : une fenêtre flottante, que l'utilisateur pose où il veut. `start` : où elle était avant de bouger. */
  async begin(h, start = this.rectOf(h)) {
    const screens = await this.screens();
    const win = screens?.flatMap((s) => windows(s.space)).find((w) => Number(w.handle) === h);
    if (!win) return null;
    if (win.state && win.state.type !== 'tiling') return { free: true };
    const plan = { id: win.id, h, screens, handles: new Map(), homes: new Map(), rims: new Map(), shown: new Map() };
    plan.from = screens.find((s) => windowsOf(s.tree).some((w) => w.id === win.id));
    // Une fenêtre déborde un peu de sa place (bords invisibles de Windows) : on garde cet écart partout où elle va.
    for (const w of screens.flatMap((s) => windows(s.space)).filter((x) => !x.state || x.state.type === 'tiling')) {
      const r = w.id === win.id ? start : this.rectOf(Number(w.handle));
      if (!r) continue;
      plan.handles.set(w.id, Number(w.handle));
      plan.homes.set(w.id, box(w));
      plan.rims.set(w.id, [r.left - w.x, r.top - w.y, r.right - r.left - w.width, r.bottom - r.top - w.height]);
    }
    await this.spots(plan, plan.from);
    plan.ready = (async () => { for (const s of screens) if (s !== plan.from) await this.spots(plan, s); })();
    return plan;
  }

  /** Calcule les places d'un écran : celui de la fenêtre d'abord, les autres pendant qu'on la tire. */
  async spots(plan, screen) {
    const { from, id } = plan;
    const same = screen === from;
    const { left, joined } = same ? { joined: from.tree } : transfer(from.tree, screen.tree, id);
    const rest = same ? [] : [...layout(left, from.box, from.gap)];
    const home = same ? look(from.tree) : null;
    const all = [...await inSlices(explore(joined, id))].map(([goal, { tree }]) => {
      const rects = layout(tree, screen.box, screen.gap);
      // La place actuelle garde les mesures de GlazeWM, au pixel près.
      const places = goal === home ? new Map() : new Map([...rest, ...rects]);
      return { key: `${screen.space.id} ${goal}`, goal, screen, home: goal === home, places, rect: goal === home ? plan.homes.get(id) : rects.get(id), tight: [...rects.values()].some((r) => r.width < SMALL.width || r.height < SMALL.height) };
    });
    const wide = all.filter((s) => s.home || !s.tight);
    screen.spots = wide.length ? wide : all;
  }

  /** La place visée par ce curseur. Hors de tout écran, l'écran le plus proche. */
  aim(plan, p, now = null) {
    const screen = plan.screens.filter((s) => s.spots).reduce((a, b) => (away(p, b.bounds) < away(p, a.bounds) ? b : a));
    return pick(screen.spots, p, screen.box, now);
  }

  /** Les autres fenêtres s'écartent, sans que GlazeWM ne change rien encore. */
  show(plan, spot) {
    for (const [id, home] of plan.homes) {
      if (id === plan.id) continue;
      const to = spot?.places.get(id) || home;
      if (to === (plan.shown.get(id) || home)) continue;
      plan.shown.set(id, to);
      this.fit(plan, id, to);
    }
  }

  fit(plan, id, r) {
    const [x, y, width, height] = plan.rims.get(id);
    this.place(plan.handles.get(id), { x: r.x + x, y: r.y + y, width: r.width + width, height: r.height + height });
  }

  /** Range pour de bon. Si GlazeWM ne suit pas, tout le monde retrouve sa place de départ. */
  async finish(plan, spot) {
    const done = spot.home || await this.settle(plan, spot);
    if (!done && !plan.changed) {
      this.show(plan, null);
      this.fit(plan, plan.id, plan.homes.get(plan.id));
    }
    // GlazeWM repose chaque fenêtre à sa place, celle qu'on a tirée comprise.
    if (!(await this.ask('command wm-redraw')).success && spot.home) this.fit(plan, plan.id, plan.homes.get(plan.id));
    return done;
  }

  /** Partir du fond de groupes imbriqués laisserait un groupe vide, donc un trou : la fenêtre en sort d'abord. */
  async exit(from, to, id) {
    const clean = (tree) => holes(transfer(tree, to, id).left) <= holes(from);
    if (clean(from)) return [];
    return [...(await inSlices(explore(from, id))).values()].find((s) => clean(s.tree))?.steps || [];
  }

  async settle(plan, { screen, goal }) {
    const { id } = plan;
    for (let i = 0; i < 4; i++) {
      const screens = await this.screens();
      if (!screens) return false;
      const at = screens.find((s) => windowsOf(s.tree).some((w) => w.id === id));
      const to = screens.find((s) => s.space.id === screen.space.id);
      if (!at || !to) return false;
      plan.changed = at.space.id !== plan.from.space.id || look(at.tree) !== look(plan.from.tree);
      let steps;
      if (at.space.id !== to.space.id) steps = [...await this.exit(at.tree, to.tree, id), `command --id ${id} move --workspace ${to.space.name}`];
      else {
        if (look(at.tree) === goal) {
          if (screen !== plan.from) await this.ask(`command focus --container-id ${id}`);
          return true;
        }
        steps = (await inSlices(explore(at.tree, id))).get(goal)?.steps;
      }
      if (!steps) return false; // une fenêtre s'est ouverte ou fermée entre-temps : la nôtre est rangée, c'est l'essentiel
      for (const step of steps) {
        const reply = await this.ask(step);
        if (reply.late) return false;
        if (!reply.success) break; // on relit, et on repart de là
      }
    }
    return false;
  }
}
