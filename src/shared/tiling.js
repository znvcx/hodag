// Prévoir où une fenêtre peut se ranger. Une copie des règles de GlazeWM 3.10.1 (move_window_in_direction.rs, move_container_within_tree.rs,
// toggle_tiling_direction.rs, flatten_*.rs, position_getters.rs), tailles comprises : ce qu'on montre est ce qu'il fera.
// Un nœud : { id, size } pour une fenêtre, { id, size, dir, kids, focus } pour un groupe ou un bureau. `focus` : ses enfants, le dernier actif d'abord.
const AXIS = { left: 'horizontal', right: 'horizontal', up: 'vertical', down: 'vertical' };
const flip = (d) => (d === 'horizontal' ? 'vertical' : 'horizontal');
const LEAST = 0.01;
const MOST = 2;
const DEEP = 3000; // dispositions examinées au plus

const tiled = (n) => n.type === 'split' || (n.type === 'window' && (!n.state || n.state.type === 'tiling'));

/** Un bureau tel que GlazeWM le décrit, réduit à ses fenêtres rangées. */
export function fromGlaze(n) {
  if (n.type === 'window') return { id: n.id, size: n.tilingSize ?? 1 };
  const kids = (n.children || []).filter(tiled).map(fromGlaze);
  const order = n.childFocusOrder || [];
  const rank = (k) => (order.includes(k.id) ? order.indexOf(k.id) : order.length);
  return { id: n.id, size: n.tilingSize ?? 1, dir: n.tilingDirection, kids, focus: [...kids].sort((a, b) => rank(a) - rank(b)).map((k) => k.id) };
}

const copy = (n) => (n.kids ? { ...n, focus: [...n.focus], kids: n.kids.map(copy) } : { ...n });
export const windowsOf = (n) => (n.kids ? n.kids.flatMap(windowsOf) : [n]);
/** Les ancêtres d'un nœud, du plus proche au bureau. */
function above(root, id) {
  for (const k of root.kids || []) {
    if (k.id === id) return [root];
    const found = above(k, id);
    if (found) return [...found, root];
  }
  return null;
}
const indexOf = (p, id) => p.kids.findIndex((k) => k.id === id);

function resize(p, kid, target) {
  const others = p.kids.filter((k) => k !== kid);
  if (!others.length) { kid.size = 1; return; }
  const size = Math.max(LEAST, Math.min(1 - others.length * LEAST, target));
  const delta = size - kid.size;
  const room = others.reduce((n, k) => n + k.size - LEAST, 0);
  kid.size = size;
  for (const k of others) k.size -= room === 0 ? delta / others.length : ((k.size - LEAST) / room) * delta;
}
function attach(p, kid, i) {
  p.kids.splice(i, 0, kid);
  p.focus.push(kid.id);
  kid.size = 0;
  resize(p, kid, 1 / p.kids.length);
}
/** Le groupe disparaît, ses enfants prennent sa place. */
function dissolve(p, s) {
  for (const k of s.kids) k.size *= s.size;
  p.kids.splice(p.kids.indexOf(s), 1, ...s.kids);
  p.focus.splice(p.focus.indexOf(s.id), 1, ...s.focus);
}
function detach(root, id) {
  let [p, up] = above(root, id);
  if (up && p.kids.length === 1) { dissolve(up, p); p = up; }
  const [kid] = p.kids.splice(indexOf(p, id), 1);
  p.focus = p.focus.filter((f) => f !== id);
  const room = p.kids.reduce((n, k) => n + k.size - LEAST, 0);
  for (const k of p.kids) k.size += room === 0 ? kid.size / p.kids.length : ((k.size - LEAST) / room) * kid.size;
  return kid;
}
function flatten(p) {
  if (p.kids.length === 1) {
    if (p.kids[0].kids) { dissolve(p, p.kids[0]); p.dir = flip(p.dir); }
    return;
  }
  for (const s of p.kids.filter((k) => k.kids && k.dir === p.dir)) {
    if (s.kids.length === 1 && s.kids[0].kids) dissolve(s, s.kids[0]);
    dissolve(p, s);
  }
}
const lives = (root, p) => p === root || Boolean(above(root, p.id));
/** La fenêtre qu'on tire est la fenêtre active : elle passe en tête partout. */
function lead(root, id) {
  let at = id;
  for (const p of above(root, id)) { p.focus = [at, ...p.focus.filter((f) => f !== at)]; at = p.id; }
}
function put(root, id, to, i) {
  const line = above(root, id);
  if (line[0] === to) {
    const [kid] = to.kids.splice(indexOf(to, id), 1);
    to.kids.splice(i, 0, kid);
    return;
  }
  const kid = detach(root, id);
  attach(to, kid, Math.min(i, to.kids.length));
  if (!line.includes(to)) for (const p of line.slice(0, 3).reverse()) if (lives(root, p)) flatten(p);
  lead(root, id);
}

let made = 0;
const wrap = (p, kids, dir) => {
  const at = Math.min(...kids.map((k) => p.kids.indexOf(k)));
  const size = kids.reduce((n, k) => n + k.size, 0);
  const ids = kids.map((k) => k.id);
  const s = { id: `groupe ${++made}`, size, dir, kids, focus: p.focus.filter((f) => ids.includes(f)) };
  const rank = p.focus.findIndex((f) => ids.includes(f));
  p.kids = p.kids.filter((k) => !kids.includes(k));
  p.kids.splice(at, 0, s);
  p.focus = p.focus.filter((f) => !ids.includes(f));
  p.focus.splice(rank, 0, s.id);
  for (const k of kids) k.size /= size;
};

/** `move --direction`. Rend faux si la fenêtre partirait sur l'écran voisin. */
function shift(root, id, way) {
  let line = above(root, id);
  if (line[1] && line[0].kids.length === 1) { dissolve(line[1], line[0]); line = above(root, id); }
  const [p] = line;
  const step = way === 'right' || way === 'down' ? 1 : -1;
  const along = p.dir === AXIS[way];
  const next = along && p.kids[indexOf(p, id) + step];
  if (next && !next.kids) { put(root, id, p, p.kids.indexOf(next)); return true; }
  if (next) {
    // Dans un groupe : à côté de la fenêtre la plus proche, ou de la dernière active si toutes sont aussi proches.
    let [to, near] = [next, null];
    while (!near) {
      const kid = to.dir === AXIS[way] ? to.kids.at(step > 0 ? 0 : -1) : to.kids.find((k) => k.id === to.focus[0]);
      if (!kid) return false; // un groupe vide : GlazeWM n'y entre pas
      if (kid.kids) to = kid; else near = kid;
    }
    put(root, id, to, to.kids.indexOf(near) + (step > 0 && to.dir === AXIS[way] ? 0 : 1));
    return true;
  }
  if (p === root && (along || p.kids.length === 1)) return false;
  const to = line.slice(1).find((a) => a.dir === AXIS[way]);
  if (to) {
    put(root, id, to, to.kids.indexOf(line[line.indexOf(to) - 1]) + (step > 0 ? 1 : 0));
    return true;
  }
  const others = root.kids.filter((k) => k.id !== id);
  if (others.length > 1) wrap(root, others, root.dir);
  root.dir = flip(root.dir);
  put(root, id, root, step > 0 ? root.kids.length : 0);
  flatten(root);
  resize(above(root, id)[0], windowsOf(root).find((k) => k.id === id), 0.5);
  return true;
}

/** `set-tiling-direction` sur une fenêtre : elle se retrouve seule dans un groupe, prêt à en accueillir une autre. */
function turn(root, id, dir) {
  const [p] = above(root, id);
  if (p.dir === dir || p.kids.length === 1) return false;
  wrap(p, [p.kids[indexOf(p, id)]], dir);
  return true;
}

/** Ce qu'on voit d'un bureau, sans les groupes inutiles. `but` : une fenêtre à ignorer. */
function plain(n, but) {
  if (!n.kids) return n.id === but ? null : n.id;
  const kids = n.kids.map((k) => plain(k, but)).filter(Boolean);
  if (kids.length < 2) return kids[0] ?? null;
  return { dir: n.dir, kids: kids.flatMap((k) => (k.dir === n.dir ? k.kids : [k])) };
}
export const look = (root, but = null) => JSON.stringify(plain(root, but));

const raw = (n) => (n.kids ? `${n.dir[0]}(${n.kids.map(raw).join(' ')})` : n.id);
/** Les groupes d'un seul enfant : utiles en chemin, mais les empiler ne mène à aucune place nouvelle. */
const lone = (n) => (n.kids ? (n.kids.length === 1 ? 1 : 0) + n.kids.reduce((s, k) => s + lone(k), 0) : 0);
/** Les groupes vides que GlazeWM laisse parfois derrière lui : un trou à l'écran. */
export const holes = (n) => (n.kids ? (n.kids.length ? 0 : 1) + n.kids.reduce((s, k) => s + holes(k), 0) : 0);

/**
 * Toutes les places où cette fenêtre peut aller sans déranger l'ordre des autres, avec les commandes qui y mènent.
 * Rend une Map : ce qu'on verra → { tree, steps }. La place actuelle y est toujours, sans commande.
 * Un générateur : il rend la main à chaque disposition examinée, pour ne pas retenir la souris (voir `inSlices` dans drop.js).
 */
export function* explore(root, id) {
  const rest = look(root, id);
  const found = new Map();
  const seen = new Set([raw(root)]);
  const others = windowsOf(root).map((w) => w.id).filter((w) => w !== id);
  const most = lone(root) + MOST;
  const queue = [{ tree: root, steps: [] }];
  for (let i = 0; i < queue.length && queue.length < DEEP; i++) {
    yield;
    const { tree, steps } = queue[i];
    if (look(tree, id) === rest) {
      // Le chemin le plus court, sauf s’il laisse trop de groupes inutiles derrière lui : ils finiraient par faire des trous.
      const goal = look(tree);
      const old = found.get(goal);
      if (!old || (old.steps.length && lone(old.tree) > 1 && lone(tree) < lone(old.tree))) found.set(goal, { tree, steps });
    }
    const tries = [
      ...['left', 'right', 'up', 'down'].map((way) => [`command --id ${id} move --direction ${way}`, (t) => shift(t, id, way)]),
      ...others.map((w) => {
        const dir = flip(above(tree, w)[0].dir);
        return [`command --id ${w} set-tiling-direction ${dir}`, (t) => turn(t, w, dir)];
      }),
    ];
    for (const [text, run] of tries) {
      const next = copy(tree);
      if (!run(next) || holes(next) > holes(tree) || lone(next) > most) continue;
      const key = raw(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ tree: next, steps: [...steps, text] });
    }
  }
  return found;
}

/** Le même calcul, d'une traite. */
export function placesFor(root, id) {
  const run = explore(root, id);
  for (;;) { const { done, value } = run.next(); if (done) return value; }
}

/** `move --workspace` vers un bureau affiché : la fenêtre arrive près de la dernière active. Rend les deux bureaux après le départ. */
export function transfer(from, to, id) {
  const [left, joined] = [copy(from), copy(to)];
  const line = above(left, id);
  const kid = detach(left, id);
  for (const p of line.slice(0, 3).reverse()) if (lives(left, p)) flatten(p);
  let [p, near] = [joined, null];
  while (p.kids.length && !near) {
    const first = p.kids.find((k) => k.id === p.focus[0]);
    if (first.kids) p = first; else near = first;
  }
  attach(p, kid, near ? p.kids.indexOf(near) + 1 : 0);
  lead(joined, id);
  return { left, joined };
}

/** Le rectangle de chaque fenêtre : Map id → { x, y, width, height }. */
export function layout(n, box, gap, out = new Map()) {
  if (!n.kids) return out.set(n.id, box);
  const wide = n.dir === 'horizontal';
  const room = (wide ? box.width : box.height) - gap * (n.kids.length - 1);
  let at = wide ? box.x : box.y;
  for (const k of n.kids) {
    const long = Math.fround(k.size) * room;
    const size = wide ? Math.round(long) : Math.trunc(long + 1e-3);
    layout(k, wide ? { ...box, x: at, width: size } : { ...box, y: at, height: size }, gap, out);
    at += size + gap;
  }
  return out;
}

const EDGE = 0.04; // part de l'écran, le long de chaque bord, où la fenêtre prend tout ce côté
const STICK = 24; // pixels à gagner avant de changer d'avis, pour ne pas hésiter entre deux places
const gapTo = (p, r) => Math.hypot(p.x - r.x - r.width / 2, p.y - r.y - r.height / 2);

/** La place la plus logique pour ce curseur : tout le côté de l'écran près d'un bord, sinon celle dont le centre est le plus proche. Il y en a toujours une. */
export function pick(spots, p, box, now = null) {
  const sides = [
    [(p.x - box.x) / box.width, (r) => r.x <= box.x + 2, 'height'], [(box.x + box.width - p.x) / box.width, (r) => r.x + r.width >= box.x + box.width - 4, 'height'],
    [(p.y - box.y) / box.height, (r) => r.y <= box.y + 2, 'width'], [(box.y + box.height - p.y) / box.height, (r) => r.y + r.height >= box.y + box.height - 4, 'width'],
  ].sort((a, b) => a[0] - b[0]);
  const [near, touches, long] = sides[0];
  if (near < EDGE) {
    const along = spots.filter((s) => touches(s.rect));
    const most = Math.max(...along.map((s) => s.rect[long]));
    const full = along.filter((s) => s.rect[long] >= most - 4);
    if (full.length) return full.reduce((a, b) => (gapTo(p, b.rect) < gapTo(p, a.rect) ? b : a));
  }
  const area = (s) => s.rect.width * s.rect.height;
  const best = spots.reduce((a, b) => {
    const d = gapTo(p, b.rect) - gapTo(p, a.rect);
    return d < -2 || (d <= 2 && area(b) < area(a)) ? b : a;
  });
  const kept = now && spots.find((s) => s.key === now.key);
  return kept && gapTo(p, kept.rect) - gapTo(p, best.rect) < STICK && gapTo(p, kept.rect) > gapTo(p, best.rect) + 2 ? kept : best;
}
