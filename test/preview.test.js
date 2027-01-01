// Vérifie l'aperçu du bureau : tailles, placement, fond fixe ou animé, mise en pause et réutilisation des éléments.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { normalize, resolvePalette } from '../src/shared/model.js';
import { merge } from '../src/shared/util.js';

// --------------------------------------------------------------- doublures

class FakeEl {
  constructor(tag) {
    const classes = new Set();
    Object.assign(this, { tagName: tag.toUpperCase(), children: [], parentNode: null, listeners: {}, classes, hidden: false });
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.classList = { add: (c) => classes.add(c), contains: (c) => classes.has(c), toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); } };
  }
  set className(v) { this.classes.clear(); v.split(/\s+/).filter(Boolean).forEach((c) => this.classes.add(c)); }
  setAttribute(k, v) { this[k] = v; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  emit(name, event = {}) { this.listeners[name].forEach((fn) => fn(event)); }
  append(...nodes) {
    for (const n of nodes) {
      if (!(n instanceof FakeEl)) { this.children.push({ textContent: String(n) }); continue; }
      n.remove();
      n.parentNode = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes) { [...this.children].forEach((c) => { c.parentNode = null; }); this.children = []; this.append(...nodes); }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }
  all() { return this.children.flatMap((c) => (c instanceof FakeEl ? [c, ...c.all()] : [])); }
  querySelectorAll(selector) {
    assert.equal(selector, '.viz i');
    return this.all().filter((e) => e.classes.has('viz')).flatMap((e) => e.all()).filter((e) => e.tagName === 'I');
  }
  getContext(type, options) { return { canvas: this, type, options, fillRect() {} }; }
}

const textOf = (n) => (n.children ? n.children.map(textOf).join('') : n.textContent);

const env = { gl: true, lives: [], draws: [], frames: [], resized: null, observed: null };
const reduced = { matches: false };

/** La carte graphique : note ce qu'on lui demande. */
class FakeLive {
  constructor(canvas) {
    if (!env.gl) throw new Error('WebGL 2 est indisponible.');
    Object.assign(this, { canvas, sets: [], tunes: [], frames: [] });
    env.lives.push(this);
  }
  set(...args) { this.sets.push(args); }
  tune(...args) { this.tunes.push(args); }
  frame(...args) { this.frames.push(args); }
}

globalThis.__apercu = { Live: FakeLive, draw: (...args) => env.draws.push(args) };
globalThis.document = { createElement: (tag) => new FakeEl(tag), querySelector: () => null };
globalThis.matchMedia = () => reduced;
globalThis.requestAnimationFrame = (fn) => env.frames.push(fn);
globalThis.ResizeObserver = class {
  constructor(fn) { env.resized = fn; }
  observe(el) { env.observed = el; }
};

const url = (file) => new URL(`../src/${file}`, import.meta.url).href;
const stubs = {
  [url('shared/live.js')]: `export { Motion, calmRate } from ${JSON.stringify(url('shared/live.js'))}; export const { Live } = globalThis.__apercu;`,
  [url('shared/wallpaper.js')]: 'export const { draw } = globalThis.__apercu;',
};
const hook = registerHooks({
  resolve(specifier, context, next) {
    const found = next(specifier, context);
    return context.parentURL === url('ui/preview.js') && stubs[found.url] ? { url: `stub-apercu:${found.url}`, shortCircuit: true } : found;
  },
  load(from, context, next) {
    return from.startsWith('stub-apercu:') ? { format: 'module', shortCircuit: true, source: stubs[from.slice(12)] } : next(from, context);
  },
});
const { Preview } = await import('../src/ui/preview.js');
hook.deregister();

const FULL_HD = { w: 1920, h: 1080, primary: true };
const FIXED = { wallpaper: { animate: false } };
const NO_VIZ = { bar: { left: ['workspaces'], center: ['clock'], right: ['volume'] } };
// Trois fenêtres de 620 pixels tout rond sur un écran de 1920.
const ROUND = { windows: { outer: 10, gap: 20 } };
const rice = (...changes) => normalize(changes.reduce((a, b) => merge(a, b), normalize({})));

/** Un aperçu neuf, en taille réelle, dans une page vide. `show` le dessine avec un autre rice. */
function open(t, { display = FULL_HD, gl = true, still = false, zoom = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_800_000_000_000 });
  Object.assign(env, { gl, lives: [], draws: [], frames: [] });
  reduced.matches = still;
  globalThis.window = new FakeEl('window');
  const [desk, screen, box] = ['div', 'div', 'div'].map((tag) => new FakeEl(tag));
  const p = new Preview(desk, screen, box);
  p.zoom = zoom;
  p.setDisplay(display);
  const show = (config, imageOf = () => null, palette = resolvePalette(config)) => p.render(config, palette, imageOf);
  const resize = (w, h) => { Object.assign(box, { clientWidth: w, clientHeight: h }); env.resized(); };
  return { p, desk, screen, box, show, resize, wait: (ms) => t.mock.timers.tick(ms) };
}

const place = ({ style: s }) => [s.left, s.top, s.width, s.height];
const wins = (p) => p.layer.children.filter((e) => e.classes.has('win'));
const barOf = (p) => p.layer.children.find((e) => e.classes.has('dbar'));
const nodeOf = (p, app) => p.nodes.get(p.wm.windows().find((w) => w.app === app).id);

// ------------------------------------------------------------------ tailles

test('size : la loupe grossit les grands écrans, sans dépasser 2,1 fois ni rétrécir les petits', (t) => {
  const { p } = open(t, { zoom: true });
  const size = (w, h) => { p.setDisplay({ w, h, primary: true }); return p.size; };
  assert.deepEqual(size(1920, 1080), { w: 1700, h: 956 });
  assert.deepEqual(size(1080, 1920), { w: 956, h: 1700 }, 'en portrait, le plus grand côté compte');
  assert.deepEqual(size(3840, 2160), { w: 1829, h: 1029 });
  assert.deepEqual(size(1280, 720), { w: 1280, h: 720 });
  p.zoom = false;
  assert.deepEqual(size(3840, 2160), { w: 3840, h: 2160 });
});

test('la loupe est active à l’ouverture', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.window = new FakeEl('window');
  const p = new Preview(new FakeEl('div'), new FakeEl('div'), new FakeEl('div'));
  assert.equal(p.zoom, true);
  assert.deepEqual(p.size, { w: 1700, h: 956 });
});

test('fit : le bureau tient dans la place disponible, 16 pixels de marge compris', (t) => {
  const { p, desk, screen, box, resize } = open(t);
  assert.equal(env.observed, box);
  resize(976, 2000); // la largeur limite
  assert.deepEqual([screen.style.width, screen.style.height], ['960px', '540px']);
  assert.deepEqual([desk.style.width, desk.style.height, desk.style.transform], ['1920px', '1080px', 'scale(0.5)']);
  resize(2000, 286); // la hauteur limite
  assert.deepEqual([screen.style.width, screen.style.height, desk.style.transform], ['480px', '270px', 'scale(0.25)']);
  p.setDisplay({ w: 1001, h: 501, primary: true });
  resize(516.5, 2000);
  assert.deepEqual([screen.style.width, screen.style.height], ['500px', '250px'], 'arrondi vers le bas : jamais plus grand que la place');
});

test('fit : sans place, la dernière taille reste ; sans changement, rien n’est réécrit', (t) => {
  const { p, desk, screen, resize } = open(t);
  resize(0, 0);
  assert.equal(desk.style.transform, undefined);
  resize(976, 2000);
  for (const [w, h] of [[16, 500], [500, 16], [0, 0]]) {
    resize(w, h);
    assert.equal(desk.style.transform, 'scale(0.5)');
    assert.equal(screen.style.width, '960px');
  }
  screen.style.width = 'témoin';
  resize(976, 2000);
  assert.equal(screen.style.width, 'témoin');
  p.setDisplay({ w: 960, h: 540, primary: true });
  p.fit();
  assert.deepEqual([screen.style.width, desk.style.transform], ['960px', 'scale(1)']);
});

test('render ajuste aussi la taille : changer d’écran ou de loupe se voit tout de suite', (t) => {
  const { p, desk, show, resize } = open(t);
  resize(976, 2000);
  p.zoom = true;
  show(rice());
  assert.equal(desk.style.width, '1700px');
});

// --------------------------------------------------------------------- fond

test('construction : deux toiles puis le calque, et l’animation cachée et en pause', (t) => {
  const { p, desk } = open(t);
  assert.deepEqual(desk.children, [p.canvas, p.liveCanvas, p.layer]);
  assert.equal(p.liveCanvas.hidden, true);
  assert.equal(p.live.canvas, p.liveCanvas);
  assert.equal(p.motion.paused, true);
  assert.equal(p.away, false);
  assert.equal(p.taskbar.children.length, 6);
  assert.equal(p.icons.children.length, 5);
});

test('fond animé : la scène est préparée à 1500 pixels de large au plus, puis montrée aussitôt', (t) => {
  const { p, show } = open(t);
  t.mock.method(performance, 'now', () => 5000);
  const config = rice({ wallpaper: { kind: 'city', speed: 60 } });
  const palette = resolvePalette(config);
  const image = { photo: 1 };
  show(config, () => image, palette);
  assert.deepEqual(p.live.sets, [[config.wallpaper, palette, 1500, 844, image]]);
  assert.deepEqual(p.live.frames, [[5, -1]]);
  assert.equal(p.liveCanvas.hidden, false);
  assert.equal(p.motion.paused, false);
  assert.equal(env.draws.length, 0);
});

test('fond fixe : dessiné une fois sur la toile ordinaire, sans animation', (t) => {
  const { p, show } = open(t, { display: { w: 1280, h: 720, primary: true } });
  const config = rice(FIXED, NO_VIZ);
  const palette = resolvePalette(config);
  show(config, () => null, palette);
  assert.equal(env.draws.length, 1);
  const [ctx, ...rest] = env.draws[0];
  assert.equal(ctx.canvas, p.canvas);
  assert.equal(ctx.type, '2d');
  assert.equal(ctx.options.willReadFrequently, false);
  assert.deepEqual(rest, [1280, 720, config.wallpaper, palette, null], 'un petit écran n’est pas agrandi');
  assert.deepEqual([p.canvas.width, p.canvas.height], [1280, 720]);
  assert.equal(p.liveCanvas.hidden, true);
  assert.equal(p.motion.paused, true);
  assert.deepEqual(p.live.sets, []);
});

test('une photo fixe prévient la toile que ses pixels seront relus', (t) => {
  const { show } = open(t);
  const image = { photo: 1 };
  show(rice({ wallpaper: { animate: false, kind: 'image', image: 'C:/photos/a.png' } }), () => image);
  assert.equal(env.draws[0][0].options.willReadFrequently, true);
  assert.equal(env.draws[0][5], image);
});

test('sans WebGL 2, un fond animé est dessiné fixe', (t) => {
  const { p, show } = open(t, { gl: false });
  assert.equal(p.live, null);
  show(rice(NO_VIZ));
  assert.equal(env.draws.length, 1);
  assert.equal(p.liveCanvas.hidden, true);
  assert.equal(p.motion.paused, true);
});

test('un nouveau fond attend 30 ms de calme, et seul le dernier choix est dessiné', (t) => {
  const { show, wait } = open(t);
  show(rice(FIXED));
  assert.equal(env.draws.length, 1, 'le premier est immédiat');
  show(rice(FIXED, { wallpaper: { seed: 1 } }));
  wait(20);
  show(rice(FIXED, { wallpaper: { seed: 2 } }));
  wait(29);
  assert.equal(env.draws.length, 1, 'chaque changement relance l’attente');
  wait(1);
  assert.equal(env.draws.length, 2);
  assert.equal(env.draws[1][3].seed, 2);
  wait(500);
  assert.equal(env.draws.length, 2);
});

test('le fond n’est refait que si lui, la palette, l’écran ou la photo change', (t) => {
  const { p, show, wait } = open(t);
  let image = { photo: 1 };
  const imageOf = () => image;
  const config = rice(FIXED);
  const count = (c, palette) => { const before = env.draws.length; show(c, imageOf, palette); wait(30); return env.draws.length - before; };
  assert.equal(count(config), 1);
  assert.equal(count(config), 0);
  assert.equal(count(rice(FIXED, { windows: { gap: 3 } })), 0);
  assert.equal(count(rice(FIXED, { wallpaper: { dim: 0.4 } })), 1, 'sans animation, l’atténuation fait partie du dessin');
  assert.equal(count(config), 1);
  assert.equal(count(config, { ...resolvePalette(config), bg: '#123456' }), 1);
  assert.equal(count(config), 1);
  image = { photo: 2 };
  assert.equal(count(config), 1, 'même réglage, nouvelle photo');
  assert.equal(env.draws.at(-1)[5], image);
  p.setDisplay({ w: 1000, h: 500, primary: true });
  assert.equal(count(config), 1);
  assert.deepEqual(env.draws.at(-1).slice(1, 3), [1000, 500]);
});

test('une photo libérée pendant l’attente n’est jamais dessinée', (t) => {
  const { show, wait } = open(t);
  let image = { photo: 1 };
  const asked = [];
  const imageOf = (w) => { asked.push(w.seed); return image; };
  show(rice(FIXED), imageOf);
  show(rice(FIXED, { wallpaper: { seed: 42 } }), imageOf);
  image = { photo: 2 };
  wait(30);
  assert.equal(env.draws[1][5], image);
  assert.equal(asked.at(-1), 42);
});

test('fond animé : vitesse, atténuation et noirs profonds se règlent sans rien redessiner', (t) => {
  const { p, show, wait } = open(t);
  show(rice());
  assert.deepEqual(p.live.tunes, [], 'la première scène est réglée par set');
  const tuned = rice({ wallpaper: { speed: 50, dim: 0.3, deep: true } });
  const palette = resolvePalette(tuned);
  show(tuned, () => null, palette);
  assert.deepEqual(p.live.tunes, [[tuned.wallpaper, palette]], 'sans attendre');
  wait(100);
  assert.equal(p.live.sets.length, 1);
  show(rice({ wallpaper: { seed: 99 } }));
  wait(30);
  assert.equal(p.live.sets.length, 2);
  assert.equal(p.live.sets[1][0].seed, 99);
});

test('arrêter puis relancer l’animation échange les deux toiles', (t) => {
  const { p, show, wait } = open(t);
  show(rice(NO_VIZ));
  show(rice(NO_VIZ, FIXED));
  wait(30);
  assert.equal(env.draws.length, 1);
  assert.deepEqual([p.liveCanvas.hidden, p.motion.paused], [true, true]);
  show(rice(NO_VIZ));
  wait(30);
  assert.equal(p.live.sets.length, 2);
  assert.deepEqual([p.liveCanvas.hidden, p.motion.paused], [false, false]);
});

test('carte graphique perdue : image fixe aussitôt, puis le mouvement reprend avec un moteur neuf', (t) => {
  const { p, show } = open(t);
  show(rice(NO_VIZ));
  let prevented = 0;
  p.liveCanvas.emit('webglcontextlost', { preventDefault: () => prevented++ });
  assert.equal(prevented, 1, 'sans cela, le navigateur ne rend jamais la carte graphique');
  assert.equal(p.live, null);
  assert.equal(env.draws.length, 1);
  assert.deepEqual([p.liveCanvas.hidden, p.motion.paused], [true, true]);

  env.gl = false;
  p.liveCanvas.emit('webglcontextrestored');
  assert.deepEqual([p.live, p.liveCanvas.hidden, env.draws.length], [null, true, 1], 'toujours indisponible');

  env.gl = true;
  p.liveCanvas.emit('webglcontextrestored');
  assert.equal(env.lives.length, 2);
  assert.equal(p.live, env.lives[1]);
  assert.equal(p.live.sets.length, 1);
  assert.deepEqual([p.liveCanvas.hidden, p.motion.paused], [false, false]);
});

test('carte graphique perdue avant le premier dessin : rien ne casse', (t) => {
  const { p, show } = open(t);
  p.liveCanvas.emit('webglcontextlost', { preventDefault() {} });
  assert.equal(env.draws.length, 0);
  show(rice());
  assert.equal(env.draws.length, 1);
});

// ---------------------------------------------------------------- mouvement

test('derrière une autre fenêtre, l’aperçu se fige, même si le fond change entre-temps', (t) => {
  const { p, desk, show, wait } = open(t);
  show(rice());
  globalThis.window.emit('blur');
  assert.deepEqual([p.motion.paused, desk.classList.contains('away')], [true, true]);
  show(rice({ wallpaper: { seed: 3 } }, { bar: { height: 50 } }));
  wait(30);
  assert.equal(p.live.sets.length, 2);
  assert.equal(p.motion.paused, true);
  globalThis.window.emit('focus');
  assert.deepEqual([p.motion.paused, desk.classList.contains('away')], [false, false]);
});

test('de retour au premier plan, un aperçu sans rien d’animé reste en pause', (t) => {
  const { p, show } = open(t);
  show(rice(FIXED, NO_VIZ));
  globalThis.window.emit('blur');
  globalThis.window.emit('focus');
  assert.equal(p.motion.paused, true);
});

test('le visualiseur tourne sur un fond fixe, et s’arrête avec la barre', (t) => {
  const { p, show } = open(t);
  show(rice(FIXED));
  assert.equal(p.bars.length, 18);
  assert.equal(p.motion.paused, false);
  p.tick(0, 0);
  assert.equal(p.live.frames.length, 0, 'un fond fixe ne sollicite pas la carte graphique');
  show(rice(FIXED, { bar: { enabled: false } }));
  assert.equal(p.bars, null);
  assert.equal(p.motion.paused, true);
  assert.doesNotThrow(() => p.tick(0, 0));
  show(rice(FIXED));
  assert.equal(p.bars.length, 18);
  assert.equal(p.motion.paused, false);
  show(rice(FIXED, NO_VIZ));
  assert.equal(p.motion.paused, true);
});

test('animations réduites dans Windows : le visualiseur reste immobile', (t) => {
  const { p, show } = open(t, { still: true });
  show(rice(FIXED));
  assert.deepEqual(p.bars, []);
  assert.equal(p.motion.paused, true);
});

test('chaque image avance le fond en secondes et anime les barres entre 20 et 100 %', (t) => {
  const { p, show } = open(t);
  show(rice());
  p.live.frames.length = 0;
  env.frames.splice(0).forEach((fn) => fn(2000));
  assert.deepEqual(p.live.frames, [[2, -1]]);
  p.tick(3000, 0.5);
  assert.deepEqual(p.live.frames[1], [3, 0.5]);

  const scale = (now) => { p.tick(now, 0); return p.bars.map((el) => +/^scaleY\((.+)\)$/.exec(el.style.transform)[1]); };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} au lieu de ${b}`);
  const start = scale(0);
  near(start[0], 0.2);
  near(start[1], 0.2 + 0.8 * Math.sin(2.4));
  near(scale(130 * Math.PI)[0], 1);
  near(scale(530 * (Math.PI - 2.4))[1], 0.2); // la deuxième barre a son propre rythme
  for (let now = 0; now < 5000; now += 130) assert.ok(scale(now).every((v) => v >= 0.2 && v <= 1));
});

test('cadence : 30 images par seconde au moins, davantage pour un fond rapide', (t) => {
  const { p, show, wait } = open(t);
  show(rice(FIXED, { wallpaper: { kind: 'city' } }));
  assert.equal(p.motion.rate(), 30);
  show(rice({ wallpaper: { kind: 'city' } }));
  wait(30);
  assert.equal(p.motion.rate(), 60);
  show(rice({ wallpaper: { kind: 'ridges' } }));
  wait(30);
  assert.equal(p.motion.rate(), 30);
});

test('le décor glisse avec les bureaux, jusqu’au quatrième', (t) => {
  const { p, show } = open(t);
  const goals = [0, 1, 2, 3, 8].map((i) => { p.wm.goto(i); show(rice()); assert.equal(p.lastWs, i); return +p.motion.goal.toFixed(4); });
  assert.deepEqual(goals, [-1, -0.3333, 0.3333, 1, 1]);
});

// ------------------------------------------------------------------- bureau

test('barre en haut : les fenêtres commencent dessous, aux espacements choisis', (t) => {
  const { p, show } = open(t);
  show(rice(ROUND));
  assert.deepEqual(wins(p).map(place), [['10px', '58px', '620px', '1012px'], ['650px', '58px', '620px', '1012px'], ['1290px', '58px', '620px', '1012px']]);
  const { style } = barOf(p);
  assert.deepEqual([style.left, style.top, style.width, style.height], ['10px', '10px', '1900px', '38px']);
});

test('barre en bas et barre des tâches : elles s’empilent sous les fenêtres', (t) => {
  const { p, show } = open(t);
  show(rice(ROUND, { bar: { position: 'bottom' }, system: { hideTaskbar: false, hideIcons: false } }));
  assert.deepEqual(place(wins(p)[0]), ['10px', '10px', '620px', '964px']);
  assert.equal(barOf(p).style.top, '984px');
  assert.equal(p.icons.style.top, '24px');
  assert.deepEqual(p.layer.children, [p.icons, ...wins(p), barOf(p), p.taskbar]);
});

test('une barre pleine touche les bords et ne réserve que sa hauteur', (t) => {
  const { p, show } = open(t);
  show(rice(ROUND, { bar: { shape: 'solid', margin: 30 }, system: { hideIcons: false } }));
  assert.deepEqual([barOf(p).style.left, barOf(p).style.top, barOf(p).style.width], ['0px', '0px', '1920px']);
  assert.deepEqual(place(wins(p)[0]), ['10px', '48px', '620px', '1022px']);
  assert.equal(p.icons.style.top, '62px');
});

test('sans barre, icônes ni barre des tâches, il ne reste que les fenêtres', (t) => {
  const { p, show } = open(t);
  show(rice(ROUND, { system: { hideTaskbar: false, hideIcons: false } }));
  assert.equal(p.layer.children.length, 6);
  show(rice(ROUND, { bar: { enabled: false } }));
  assert.deepEqual(p.layer.children, wins(p));
  assert.deepEqual(place(wins(p)[0]), ['10px', '10px', '620px', '1060px']);
});

test('un écran secondaire a son propre fond et la barre prévue pour lui', (t) => {
  const { p, show, wait } = open(t, { display: { ...FULL_HD, primary: false } });
  const own = { wallpaper: { animate: false, kind: 'city', side: { kind: 'waves', seed: 8, image: null } } };
  const asked = [];
  show(rice(own), (w) => { asked.push(w.kind); return null; });
  assert.equal(env.draws[0][3].kind, 'waves');
  assert.equal(env.draws[0][3].seed, 8);
  assert.deepEqual([...new Set(asked)], ['waves']);
  assert.deepEqual([p.config.bar.left, p.config.bar.center, p.config.bar.right], [['workspaces'], ['clock'], ['volume']]);
  show(rice(own, { bar: { others: 'none' } }));
  assert.equal(barOf(p), undefined);
  assert.equal(wins(p)[0].style.top, '14px', 'la place de la barre est rendue');
  p.setDisplay(FULL_HD);
  show(rice(own, { bar: { others: 'none' } }));
  wait(30);
  assert.ok(barOf(p));
  assert.equal(env.draws.at(-1)[3].kind, 'city');
});

test('disposition en grille : les fenêtres passent sur deux lignes', (t) => {
  const { p, show } = open(t);
  show(rice());
  assert.equal(new Set(wins(p).map((e) => e.style.top)).size, 1);
  show(rice({ windows: { layout: 'grid' } }));
  assert.equal(p.wm.grid, true);
  assert.equal(new Set(wins(p).map((e) => e.style.top)).size, 2);
});

// ------------------------------------------------------------------- barre

test('la barre n’est refaite que si quelque chose y change', (t) => {
  const { p, show, wait } = open(t);
  show(rice());
  let last = barOf(p);
  const changed = (config = rice()) => { show(config); const now = barOf(p); const yes = now !== last; last = now; return yes; };
  assert.equal(changed(), false);
  assert.equal(changed(rice({ wallpaper: { seed: 5 } })), false);
  p.wm.focus('left');
  assert.equal(changed(), true, 'fenêtre active');
  p.wm.open('web');
  assert.equal(changed(), true, 'fenêtre ouverte');
  p.wm.goto(1);
  assert.equal(changed(), true, 'bureau');
  assert.equal(changed(rice({ font: 'victor' })), true, 'police');
  assert.equal(changed(), true);
  assert.equal(changed(rice({ palette: 'nord' })), true, 'palette');
  assert.equal(changed(), true);
  wait(59_999);
  assert.equal(changed(), false);
  wait(1);
  assert.equal(changed(), true, 'l’heure avance');
  assert.equal(p.layer.children.filter((e) => e.classes.has('dbar')).length, 1, 'l’ancienne barre est retirée');
});

test('repaint refait la barre et le contenu des fenêtres ; again garde les deux', (t) => {
  const { p, show } = open(t);
  show(rice());
  const seen = () => [barOf(p), ...wins(p).map((e) => e.children.at(-1))];
  const nodes = wins(p);
  const before = seen();
  p.again();
  seen().forEach((e, i) => assert.equal(e, before[i]));
  for (let n = 0; n < 2; n++) {
    const old = seen();
    p.repaint();
    seen().forEach((e, i) => assert.notEqual(e, old[i]));
  }
  wins(p).forEach((e, i) => assert.equal(e, nodes[i], 'les fenêtres elles-mêmes restent'));
});

// ---------------------------------------------------------------- fenêtres

test('fenêtre active et fenêtres en retrait : bordure, opacité et coins', (t) => {
  const { p, show } = open(t);
  const config = rice({ windows: { opacity: 70, corners: 'small_rounded' }, terminal: { opacity: 60 } });
  show(config);
  const { main, raised } = resolvePalette(config);
  const [active, other] = [nodeOf(p, 'editor'), nodeOf(p, 'terminal')];
  assert.equal(p.wm.focused.app, 'editor');
  assert.deepEqual([active.style.opacity, other.style.opacity], [1, 0.7]);
  assert.ok(active.style.boxShadow.startsWith(`inset 0 0 0 2px ${main},`));
  assert.ok(other.style.boxShadow.startsWith(`inset 0 0 0 2px ${raised},`));
  assert.deepEqual([active.style.borderRadius, active.style.zIndex], ['5px', 1]);
  assert.match(p.layer.style['--term'], /, 0\.6\)$/);

  show(rice({ windows: { border: false, corners: 'square' } }));
  assert.ok(active.style.boxShadow.startsWith('inset 0 0 0 2px transparent,'));
  assert.equal(active.style.borderRadius, '0px');
  show(rice());
  assert.equal(active.style.borderRadius, '9px');
});

test('cliquer une fenêtre la rend active', (t) => {
  const { p, show } = open(t);
  show(rice({ windows: { opacity: 70 } }));
  const node = nodeOf(p, 'terminal');
  node.emit('pointerdown');
  assert.equal(p.wm.focused.app, 'terminal');
  assert.deepEqual([node.style.opacity, nodeOf(p, 'editor').style.opacity], [1, 0.7]);
  assert.equal(nodeOf(p, 'terminal'), node);
});

test('plein écran : la fenêtre couvre tout sauf la barre, devant les autres', (t) => {
  const { p, show } = open(t);
  p.wm.toggleFull();
  show(rice(ROUND));
  const node = nodeOf(p, 'editor');
  assert.deepEqual(place(node), ['0px', '48px', '1920px', '1032px']);
  assert.equal(node.style.zIndex, 9);
  assert.equal(nodeOf(p, 'terminal').style.zIndex, 1);
});

test('fenêtre détachée : au-dessus des fenêtres rangées', (t) => {
  const { p, show } = open(t);
  p.wm.toggleFloat();
  show(rice(ROUND));
  const node = nodeOf(p, 'editor');
  assert.equal(node.style.zIndex, 2);
  assert.deepEqual(place(node).slice(0, 3), ['485px', '260.4px', '950px']);
  assert.equal(nodeOf(p, 'terminal').style.width, '940px', 'les autres se partagent la place');
});

test('sans rangement automatique, les fenêtres sont en cascade et toutes opaques', (t) => {
  const { p, show } = open(t, { display: { w: 1000, h: 1048, primary: true } });
  show(rice({ windows: { tiling: false, opacity: 60, outer: 50 } }));
  const boxes = wins(p).map((e) => place(e).map((v) => Math.round(parseFloat(v))));
  assert.deepEqual(boxes, [[70, 138, 500, 580], [230, 248, 500, 580], [390, 358, 500, 580]]);
  assert.deepEqual(wins(p).map((e) => e.style.opacity), [1, 1, 1]);
});

test('les fenêtres gardent leur élément d’un bureau à l’autre, et le perdent une fois fermées', (t) => {
  const { p, show } = open(t);
  show(rice());
  const [terminal, editor] = [nodeOf(p, 'terminal'), nodeOf(p, 'editor')];
  const { id } = p.wm.focused;
  p.wm.goto(1);
  show(rice());
  assert.equal(wins(p).length, 0);
  p.wm.open('web');
  show(rice());
  assert.equal(wins(p).length, 1);
  assert.equal(p.nodes.size, 4, 'celles des autres bureaux sont gardées');
  p.wm.goto(0);
  show(rice());
  assert.equal(nodeOf(p, 'terminal'), terminal);
  p.wm.close();
  show(rice());
  assert.equal(p.nodes.has(id), false);
  assert.equal(p.nodes.size, 3);
  assert.equal(p.layer.children.includes(editor), false);
  assert.equal(wins(p).length, 2);
});

test('le contenu d’une fenêtre n’est refait que si son allure change', (t) => {
  const { p, show } = open(t);
  show(rice());
  let last = nodeOf(p, 'terminal').children.at(-1);
  const changed = (config) => { show(config); const now = nodeOf(p, 'terminal').children.at(-1); const yes = now !== last; last = now; return yes; };
  assert.equal(changed(rice({ terminal: { opacity: 40 }, windows: { gap: 2, opacity: 80 } })), false, 'les curseurs d’opacité et d’espacement restent fluides');
  for (const change of [{ terminal: { fontSize: 15 } }, { font: 'victor' }, { palette: 'nord' }, { windows: { hideTitle: true } }, { explorer: 'yazi' }, { monitor: { tree: !rice().monitor.tree } }]) {
    assert.equal(changed(rice(change)), true, JSON.stringify(change));
  }
});

test('bureau vide : son numéro, et comment ouvrir un terminal si un raccourci existe', (t) => {
  const { p, show } = open(t);
  p.wm.goto(3);
  const empty = (config) => { show(config); const [el] = p.layer.children.filter((e) => e.classes.has('empty')); return { el, text: textOf(el) }; };
  const config = rice();
  const normal = empty(config);
  assert.ok(normal.text.startsWith('Bureau 4, vide.'));
  assert.ok(normal.text.endsWith('ouvre un terminal'));
  assert.equal(normal.el.style['--bg'], resolvePalette(config).bg);
  assert.equal(empty(rice({ keys: { terminal: '' } })).text, 'Bureau 4, vide.', 'raccourci retiré : rien à annoncer');
  assert.equal(empty(rice({ windows: { tiling: false } })).text, 'Aucune fenêtre');
  assert.equal(p.layer.children.filter((e) => e.classes.has('empty')).length, 1);
});
