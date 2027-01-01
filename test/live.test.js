// Le fond animé, avec une carte graphique et des toiles simulées : ce qui est gardé en mémoire, et ce qui est affiché.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Live } from '../src/shared/live.js';
import { scenes } from '../src/shared/scenes.js';

const DARK = { bg: '#102030', fg: '#ffffff', main: '#ff0000', second: '#00ff00', red: '#ff0000', yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', blue: '#0000ff', magenta: '#ff00ff', dim: '#808080' };
const LIGHT = { ...DARK, bg: '#ffffff', fg: '#000000' };
const WALL = { kind: 'essai', seed: 7, speed: 100, dim: 0, deep: false };
/** L'instant où la dérive verticale est à son maximum : 0,006. */
const PEAK = (31 * Math.PI) / 2;

/** Une toile dont le contenu est une liste de rectangles [x0, y0, x1, y1, opacité], en fractions de sa taille. */
class FakeCanvas {
  #w; #h;
  constructor(w, h) { this.#w = w; this.#h = h; this.rects = []; }
  get width() { return this.#w; }
  set width(v) { this.#w = v; this.rects = []; }
  get height() { return this.#h; }
  set height(v) { this.#h = v; this.rects = []; }
  getContext() {
    const canvas = this;
    return {
      canvas, save() {}, restore() {}, scale() {}, setTransform() {},
      clearRect(x, y, w, h) { if (x <= 0 && y <= 0 && w >= canvas.width && h >= canvas.height) canvas.rects = []; },
      drawImage(source, x, y, w, h) {
        for (const [x0, y0, x1, y1, a] of source.rects) canvas.rects.push([(x + x0 * w) / canvas.width, (y + y0 * h) / canvas.height, (x + x1 * w) / canvas.width, (y + y1 * h) / canvas.height, a]);
      },
      getImageData(x, y, w, h) {
        const data = new Uint8ClampedArray(w * h * 4);
        for (const [x0, y0, x1, y1, a] of canvas.rects) {
          for (let j = 0; j < h; j++) {
            if ((y + j + 0.5) / canvas.height < y0 || (y + j + 0.5) / canvas.height >= y1) continue;
            for (let i = 0; i < w; i++) if ((x + i + 0.5) / canvas.width >= x0 && (x + i + 0.5) / canvas.width < x1) data[(j * w + i) * 4 + 3] = a;
          }
        }
        return { data };
      },
    };
  }
}

/** Une carte graphique qui retient son état, refuse les appels invalides, et note chaque dessin avec ses réglages. */
function fakeGl() {
  const on = new Set();
  const s = { textures: [], buffers: [], draws: [], copies: [], uploads: [], on, tex: null, fb: null, prog: null, vao: null, blend: null, premultiply: false };
  const put = (...types) => (loc, ...value) => {
    if (!loc) return;
    assert.equal(loc.prog, s.prog, `${loc.name} : réglage d'un autre programme`);
    assert.ok(types.includes(loc.type), `${loc.name} est de type ${loc.type}`);
    const v = value.flat();
    assert.equal(v.length, { vec2: 2, vec3: 3 }[loc.type] ?? 1, loc.name);
    assert.ok(v.every(Number.isFinite), `${loc.name} : ${v}`);
    loc.prog.values[loc.name] = v.length === 1 ? v[0] : v;
  };
  const gl = {
    state: s,
    createProgram: () => ({ values: {}, source: '' }),
    createShader: (type) => ({ type }),
    shaderSource(shader, src) { shader.src = src; },
    compileShader() {}, linkProgram() {},
    getShaderParameter: () => true, getProgramParameter: () => true,
    attachShader(prog, shader) { if (shader.type === gl.FRAGMENT_SHADER) prog.source = shader.src; },
    getUniformLocation(prog, name) {
      for (const [, type, names] of prog.source.matchAll(/uniform (\w+) ([^;]+);/g)) if (names.split(',').some((n) => n.trim() === name)) return { prog, name, type };
      return null;
    },
    useProgram(prog) { s.prog = prog; },
    uniform1i: put('int', 'sampler2D'), uniform1f: put('float'), uniform2f: put('vec2'), uniform2fv: put('vec2'), uniform3fv: put('vec3'),
    createVertexArray: () => ({}), bindVertexArray(v) { s.vao = v; },
    enable(k) { on.add(k); }, disable(k) { on.delete(k); },
    blendFunc(...v) { s.blend = v; },
    pixelStorei(k, v) { if (k === gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL) s.premultiply = v; },
    createTexture() { const t = { params: {}, deleted: false }; s.textures.push(t); return t; },
    bindTexture(_target, t) { assert.ok(t && !t.deleted, 'texture valide'); s.tex = t; },
    texParameteri(_target, k, v) { s.tex.params[k] = v; },
    deleteTexture(t) { t.deleted = true; },
    texImage2D(target, level, inner, format, type, source) {
      assert.deepEqual([target, level, inner, format, type], [gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]);
      Object.assign(s.tex, { w: source.width, h: source.height, from: 0, rects: [...source.rects] });
      s.uploads.push({ tex: s.tex, premultiply: s.premultiply });
    },
    createFramebuffer() { const f = { tex: null, deleted: false }; s.buffers.push(f); return f; },
    bindFramebuffer(_target, f) { s.fb = f; },
    deleteFramebuffer(f) { f.deleted = true; },
    framebufferTexture2D(_target, _point, _kind, t) { assert.ok(!t.deleted); s.fb.tex = t; },
    copyTexImage2D(target, level, inner, x, y, w, h, border) {
      assert.deepEqual([target, level, inner, border], [gl.TEXTURE_2D, 0, gl.RGBA8, 0]);
      const from = s.fb.tex;
      assert.ok(from && !from.deleted && from !== s.tex, 'copie depuis une texture encore là');
      Object.assign(s.tex, { w, h, from: y, rects: from.rects });
      s.copies.push([x, y, w, h]);
    },
    viewport(...v) { s.viewport = v; },
    scissor(...v) { s.scissor = v; },
    drawArrays(...args) {
      assert.equal(s.fb, null, 'dessin à l’écran');
      s.draws.push({ args, prog: s.prog, ...s.prog.values, tex: s.tex, viewport: s.viewport, scissor: on.has(gl.SCISSOR_TEST) ? s.scissor : null });
    },
  };
  for (const k of ['TEXTURE_2D', 'TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER', 'TEXTURE_WRAP_S', 'TEXTURE_WRAP_T', 'LINEAR', 'CLAMP_TO_EDGE', 'RGBA8', 'RGBA', 'UNSIGNED_BYTE', 'BLEND', 'ONE', 'ONE_MINUS_SRC_ALPHA', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL',
    'FRAMEBUFFER', 'COLOR_ATTACHMENT0', 'SCISSOR_TEST', 'TRIANGLES', 'VERTEX_SHADER', 'FRAGMENT_SHADER', 'COMPILE_STATUS', 'LINK_STATUS']) gl[k] = k;
  return gl;
}

/** Un fond animé prêt à l'emploi. `show(plans, …)` joue une scène d'essai : chaque plan est [effet, profondeur, rectangles, options]. */
function bench(t) {
  const before = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = FakeCanvas;
  t.after(() => { globalThis.OffscreenCanvas = before; delete scenes.essai; });
  const gl = fakeGl();
  const canvas = { width: 300, height: 150, getContext(...args) { this.asked = args; return gl; } };
  const live = new Live(canvas);
  const s = gl.state;
  return {
    live, canvas, gl, s,
    show(planes, { wall = {}, palette = DARK, w = 1600, h = 900 } = {}) {
      scenes.essai = (ctx, _w, _h, _p, _rand, _noise, _light, cut) => planes.forEach(([fx, depth, rects, o]) => { ctx.canvas.rects.push(...rects); cut(fx, depth, o); });
      live.set({ ...WALL, ...wall }, palette, w, h);
    },
    /** Une image : les dessins qu'elle a demandés, du fond vers l'avant. */
    frame(...args) { s.draws.length = 0; live.frame(...args); return [...s.draws]; },
    alive: () => s.textures.filter((x) => !x.deleted),
  };
}

const near = (got, want, what = '') => {
  assert.equal([got].flat().length, [want].flat().length, what);
  [want].flat().forEach((v, i) => assert.ok(Math.abs([got].flat()[i] - v) < 1e-9, `${what} : ${got} au lieu de ${want}`));
};
/** Une bande sur toute la largeur. */
const band = (from, to = 1, alpha = 255) => [0, from, 1, to, alpha];
const FULL = [band(0)];
/** La bande gardée d'un plan, en lignes d'un dessin de 990 (900 lignes d'écran et la marge). */
const kept = (d) => [Math.round(d.crop[0] * 990), Math.round((d.crop[0] + d.crop[1]) * 990)];

test('sans WebGL 2, une erreur claire', () => {
  assert.throws(() => new Live({ getContext: () => null }), { message: 'WebGL 2 est indisponible.' });
});

test('la carte graphique est préparée : économe, plans superposés par transparence', (t) => {
  const { canvas, s, live, gl } = bench(t);
  assert.deepEqual(canvas.asked, ['webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }]);
  assert.equal(live.gl, gl);
  assert.equal(live.canvas, canvas);
  assert.ok(s.vao, 'sans elle, rien ne se dessine');
  assert.ok(s.on.has('BLEND'));
  assert.deepEqual(s.blend, ['ONE', 'ONE_MINUS_SRC_ALPHA']);
  assert.equal(s.premultiply, true);
  assert.deepEqual(live.layers, []);
});

test('la toile prend la taille de l’écran, la moitié pour une scène floue', (t) => {
  const { live, canvas, show } = bench(t);
  const size = () => [canvas.width, canvas.height];
  show([['sky', 0, FULL]]);
  assert.deepEqual(size(), [1600, 900]);
  live.resize(0.333);
  assert.deepEqual(size(), [533, 300]);
  live.resize(0.5);
  assert.deepEqual(size(), [800, 450], 'toujours depuis la taille entière');
  live.set({ ...WALL, kind: 'nuages' }, DARK, 1281, 721);
  assert.deepEqual(size(), [641, 361]);
  live.set({ ...WALL, kind: 'galaxie' }, DARK, 1281, 721);
  assert.deepEqual(size(), [1281, 721]);
});

test('une qualité réduite se voit à l’image suivante, et une nouvelle scène repart entière', (t) => {
  const { live, show, frame } = bench(t);
  show([['sky', 0, FULL]]);
  live.resize(0.5);
  const [d] = frame(0);
  assert.deepEqual([d.viewport, d.res, d.scissor], [[0, 0, 800, 450], [800, 450], [0, 0, 800, 450]]);
  show([['sky', 0, FULL]]);
  assert.deepEqual(frame(0)[0].res, [1600, 900]);
});

test('chaque plan est envoyé avec sa marge, lissé et sans répétition sur les bords', (t) => {
  const { s, show, frame } = bench(t);
  show([['sky', 0, FULL], ['plain', 1, [band(0.5)]]]);
  assert.equal(s.uploads.length, 2);
  assert.ok(s.uploads.every((u) => u.premultiply));
  const smooth = { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' };
  s.textures.forEach((x) => assert.deepEqual(x.params, smooth));
  const [sky, plain] = frame(0);
  assert.deepEqual(sky.tex.rects, [band(0)]);
  assert.deepEqual(plain.tex.rects, [band(0.5)], 'le plan précédent n’y est plus');
  assert.equal(plain.tex.w, 1760);
});

test('d’un plan, seule la bande visible est gardée', (t) => {
  const { s, show, frame, alive } = bench(t);
  show([['sky', 0, FULL], ['plain', 0.5, [band(0.25)]], ['plain', 1, [band(0.5, 0.75, 100), band(0.75)]]]);
  const draws = frame(0);
  assert.deepEqual(draws.map(kept), [[0, 288], [217, 783], [465, 990]]);
  draws.forEach((d) => {
    const [from, to] = kept(d);
    near(d.crop, [from / 990, (to - from) / 990]);
    assert.deepEqual([d.tex.from, d.tex.w, d.tex.h], [from, 1760, to - from], 'la texture contient cette bande');
  });
  assert.deepEqual(s.copies, [[0, 465, 1760, 525], [0, 217, 1760, 566], [0, 0, 1760, 288]]);
  assert.equal(alive().length, 3, 'les dessins entiers sont libérés');
  assert.ok(s.buffers.length && s.buffers.every((f) => f.deleted));
  assert.equal(s.fb, null);
});

test('un plan visible en entier garde sa texture, sans copie', (t) => {
  const { s, show, frame } = bench(t);
  show([['sky', 0, FULL]]);
  const [d] = frame(0);
  assert.deepEqual(d.crop, [0, 1]);
  assert.equal(s.copies.length, 0);
  assert.equal(d.tex, s.uploads[0].tex);
  assert.equal(d.tex.deleted, false);
});

test('un plan ne cache ce qui est derrière que s’il est opaque, d’un bord à l’autre, jusqu’en bas', (t) => {
  const { show, frame } = bench(t);
  const behind = (fx, rects) => { show([['sky', 0, FULL], [fx, 1, rects]]); return kept(frame(0)[0])[1]; };
  assert.equal(behind('plain', [band(0.5)]), 535);
  assert.equal(behind('plain', [band(0.5, 1, 254)]), 990, 'presque opaque');
  assert.equal(behind('plain', [[1 / 256, 0.5, 1, 1, 255]]), 990, 'un trou à gauche');
  assert.equal(behind('plain', [[0, 0.5, 255 / 256, 1, 255]]), 990, 'un trou à droite');
  assert.equal(behind('plain', [band(0.25, 0.6), band(0.75)]), 783, 'une ouverture au milieu');
  assert.equal(behind('plain', [band(0.25, 0.75)]), 990, 'ouvert en bas');
  assert.equal(behind('glow', [band(0.5)]), 990, 'une lueur ne cache rien');
});

test('le moindre point compte pour le haut d’un plan, et un plan vide se réduit au bas', (t) => {
  const { show, frame } = bench(t);
  const top = (rects) => { show([['plain', 1, rects]]); return kept(frame(0)[0]); };
  assert.deepEqual(top([[0, 0.5, 1 / 256, 0.51, 1]]), [465, 990], 'un point à gauche');
  assert.deepEqual(top([[255 / 256, 0.5, 1, 0.51, 1]]), [465, 990], 'un point à droite');
  assert.deepEqual(top([band(0.25, 0.3), band(0.75)]), [217, 990], 'le plus haut des morceaux');
  assert.deepEqual(top([band(0.02)]), [0, 990], 'la marge ne sort pas du dessin');
  assert.deepEqual(top([]), [960, 990]);
});

test('ce que le plan le plus haut cache reste caché par-delà les plans suivants', (t) => {
  const { show, frame } = bench(t);
  show([['sky', 0, FULL], ['plain', 0.5, [band(0.75)]], ['plain', 1, [band(0.25)]]]);
  assert.deepEqual(frame(0).map(kept), [[0, 288], [712, 713], [217, 990]], 'un plan tout à fait caché garde une seule ligne');
});

test('seule la bande visible de l’écran est calculée, dérive comprise', (t) => {
  const { show, frame } = bench(t);
  show([['sky', 0, FULL], ['plain', 0.5, [band(0.25)]], ['plain', 1, [band(0.75)]]]);
  // Lignes 217 à 783 du dessin : 172 à 738 à l'écran, moins 3,86 de dérive. L'origine de la découpe est en bas.
  assert.deepEqual(frame(PEAK).slice(0, 2).map((d) => d.scissor), [[0, 658, 1600, 242], [0, 165, 1600, 567]]);
  show([['plain', 1, [band(0.5)]]]);
  assert.deepEqual(frame(PEAK)[0].scissor, [0, 0, 1600, 486]);
});

test('un plan hors de l’écran n’a rien à calculer', (t) => {
  const { show, frame } = bench(t);
  show([['plain', 1, []]]);
  assert.deepEqual(frame(0)[0].scissor, [0, 0, 1600, 0], 'sous l’écran');
  show([['sky', 0, FULL], ['plain', 1, FULL]]);
  assert.deepEqual(frame(0)[0].scissor, [0, 900, 1600, 0], 'au-dessus');
});

test('les plans se dessinent du fond vers l’avant, chacun avec son effet et ses réglages', (t) => {
  const { show, frame } = bench(t);
  const color = '#ff0033';
  show([
    ['sky', 0, FULL, { color, y: 0, stars: true }],
    ['swell', 0.25, [band(0.2, 0.9)], { phase: 5 }],
    ['planet', 0.4, [band(0.3, 0.9)], { at: [0.1, 0.2, 0.3], inks: ['#ff0000', '#00ff00', '#0000ff'] }],
  ]);
  const draws = frame(0);
  const pick = ({ args, fx, y0, starry, phase, at, color: c, ink0, ink1, ink2 }) => ({ args, fx, y0, starry, phase, at, c, inks: [ink0, ink1, ink2] });
  const none = [0, 0, 0];
  const base = { args: ['TRIANGLES', 0, 3], y0: 1, starry: 0, phase: 0, at: [0, 0, 1], c: none, inks: [none, none, none] };
  assert.deepEqual(draws.map(pick), [
    { ...base, fx: 1, c: [1, 0, 0.2], y0: 0, starry: 1 },
    { ...base, fx: 9, phase: 5 },
    { ...base, fx: 11, at: [0.1, 0.2, 0.3], inks: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] },
  ]);
  assert.equal(new Set(draws.map((d) => d.tex)).size, 3, 'chacun sa texture');
});

test('les plans proches glissent plus que les lointains, avec le bureau et la dérive', (t) => {
  const { show, frame } = bench(t);
  show([['sky', 0, FULL], ['plain', 1, [band(0.5)]]]);
  assert.deepEqual(frame(0).map((d) => d.shift), [[0, 0], [0, 0]], 'au milieu par défaut');
  const [far, close] = frame(0, 1);
  near(far.shift, [0.0054, 0], 'loin');
  near(close.shift, [0.036, 0], 'près');
  near(frame(0, -1)[1].shift, [-0.036, 0], 'vers la gauche');
  const dx = Math.sin(PEAK / 47) * 0.006;
  const [a, b] = frame(PEAK, 0.5);
  near(a.shift, [(0.018 + dx) * 0.15, 0.0018], 'dérive lointaine');
  near(b.shift, [0.018 + dx, 0.006], 'dérive proche');
});

test('le temps suit la vitesse et repart toutes les six heures, sans saut de la dérive', (t) => {
  const { show, frame } = bench(t);
  show([['plain', 1, FULL]], { wall: { speed: 50 } });
  near(frame(10)[0].t, 5);
  const time = 2 * 21600 + 10;
  const [d] = frame(time);
  near(d.t, 5);
  near(d.shift, [Math.sin(time / 47) * 0.006, Math.sin(time / 31) * 0.006]);
  show([['plain', 1, FULL]], { wall: { speed: 0 } });
  assert.equal(frame(10)[0].t, 0);
});

test('graine, atténuation, clarté et noirs profonds arrivent à l’écran', (t) => {
  const { show, frame } = bench(t);
  const look = (o) => { show([['sky', 0, FULL]], o); const { seed, dim, light, black } = frame(0)[0]; return { seed, dim, light, black }; };
  assert.deepEqual(look({ wall: { seed: 42, dim: 0.3 } }), { seed: 42, dim: 0.3, light: 0, black: [0, 0, 0] });
  const deep = look({ wall: { deep: true } });
  near(deep.black, [16, 32, 48].map((v) => (v / 255) * 0.95));
  assert.deepEqual(look({ wall: { deep: true }, palette: LIGHT }), { seed: 7, dim: 0, light: 1, black: [0, 0, 0] });
});

test('régler le fond change l’affichage sans rien redessiner ni changer de scène', (t) => {
  const { live, s, show, frame } = bench(t);
  show([['sky', 0, FULL]]);
  const made = s.textures.length;
  const next = { ...WALL, kind: 'nuages', speed: 200, dim: 0.4, deep: true };
  live.tune(next, DARK);
  assert.equal(live.wallpaper, next);
  const [d, ...rest] = frame(10);
  assert.equal(rest.length, 0);
  assert.equal(d.fx, 1, 'toujours la scène en place');
  assert.deepEqual([d.t, d.dim], [20, 0.4]);
  near(d.black, [16, 32, 48].map((v) => (v / 255) * 0.95));
  assert.equal(s.textures.length, made);
});

test('une nouvelle scène remplace l’ancienne et libère sa mémoire', (t) => {
  const { show, frame, alive, live } = bench(t);
  show([['sky', 0, FULL], ['plain', 1, [band(0.5)]]]);
  const old = alive();
  show([['mist', 0.5, FULL]]);
  assert.ok(old.every((x) => x.deleted));
  assert.equal(alive().length, 1);
  assert.deepEqual(frame(0).map((d) => d.fx), [3]);
  live.set({ ...WALL, kind: 'galaxie' }, DARK, 1600, 900);
  assert.equal(alive().length, 0);
});

test('une scène calculée remplit toute la toile, avec les mêmes réglages', (t) => {
  const { live, show, frame } = bench(t);
  show([['plain', 1, [band(0.5)]]]);
  const [drawn] = frame(0);
  live.set({ ...WALL, kind: 'nuages', seed: 9, speed: 50, dim: 0.2, deep: true }, DARK, 1600, 900);
  const [d, ...rest] = frame(21600 + PEAK, 1);
  assert.equal(rest.length, 0);
  assert.notEqual(d.prog, drawn.prog);
  assert.match(d.prog.source, /vec3 scene\(/);
  assert.equal(d.scissor, null, 'plus de découpe');
  assert.deepEqual([d.viewport, d.res, d.seed, d.dim, d.light], [[0, 0, 800, 450], [800, 450], 9, 0.2, 0]);
  near(d.t, PEAK / 2);
  near(d.black, [16, 32, 48].map((v) => (v / 255) * 0.95));
  const time = 21600 + PEAK;
  near(d.shift, [(0.036 + Math.sin(time / 47) * 0.006) * 0.6, Math.sin(time / 31) * 0.0036]);
  near(frame(0)[0].shift, [0, 0], 'au milieu par défaut');
  assert.deepEqual(d.lead, [1, 0, 0], 'aux couleurs de la palette');
  show([['plain', 1, [band(0.5)]]]);
  const [back] = frame(0);
  assert.equal(back.prog, drawn.prog);
  assert.ok(back.scissor, 'et la découpe revient avec les plans');
});

test('une photo devient un seul plan animé', (t) => {
  const { live, frame, s } = bench(t);
  const image = new FakeCanvas(1760, 990);
  image.rects = [band(0)];
  live.set({ ...WALL, kind: 'image', tint: 0 }, DARK, 1600, 900, image);
  const [d, ...rest] = frame(0, 1);
  assert.equal(rest.length, 0);
  assert.equal(d.fx, 13);
  assert.deepEqual([d.crop, d.tex.w, d.tex.h, d.tex.rects], [[0, 1], 1760, 990, [band(0)]]);
  near(d.shift, [0.036 * 0.66, 0]);
  assert.equal(s.uploads.length, 1);
});
