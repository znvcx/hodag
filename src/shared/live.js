// Le fond animé : les plans dessinés par wallpaper.js, recomposés et mis en mouvement par la carte graphique.
// Sert au lecteur de fond (src/fond) comme à l'aperçu de l'application : le mouvement est le même.
import { isLight } from './color.js';
import { Patterns, program, vec } from './gl.js';
import { PATTERNS } from './patterns.js';
import { FRAG, FX, ZOOM } from './shader.js';
import { blackPoint, drawLayers } from './wallpaper.js';

/** Images par seconde suffisantes quand rien ne glisse : la pluie ou la grille en demandent plus que la brume. Chaque image affichée coûte, quel que soit le dessin. */
export const calmRate = ({ kind, speed = 100 }) => {
  if (['city', 'sunset', 'flow', 'terraces'].includes(kind) || PATTERNS[kind]?.fast) return 60;
  // Mesuré : d'une image à l'autre, aucun point n'y change de plus de 5 niveaux sur 255. En montrer davantage ne se verrait pas.
  return ['ridges', 'dunes', 'nebuleuse', 'nuages', 'encre', 'labyrinthe'].includes(kind) && speed <= 100 ? 20 : 30;
};

const UNIFORMS = ['tex', 'fx', 'seed', 'res', 'shift', 'crop', 't', 'dim', 'y0', 'starry', 'light', 'phase', 'black', 'color', 'ink0', 'ink1', 'ink2', 'at'];

function texture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return tex;
}

/** Où commence le dessin d'un plan, et à partir d'où il cache tout ce qui est derrière (en fraction de la hauteur). */
function extent(source, probe) {
  const [w, h] = [probe.canvas.width, probe.canvas.height];
  probe.clearRect(0, 0, w, h);
  probe.drawImage(source, 0, 0, w, h);
  const d = probe.getImageData(0, 0, w, h).data;
  let [top, solid] = [h, h];
  for (let y = h - 1; y >= 0; y--) {
    let [any, all] = [false, true];
    for (let i = y * w * 4 + 3, end = i + w * 4; i < end; i += 4) { if (d[i]) any = true; if (d[i] < 255) all = false; }
    if (any) top = y;
    if (all && solid === y + 1) solid = y;
  }
  return { top: top / h, solid: solid / h };
}

export class Live {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL 2 est indisponible.');
    this.gl = gl;
    Object.assign(this, program(gl, FRAG, UNIFORMS));
    this.patterns = new Patterns(gl);
    gl.bindVertexArray(gl.createVertexArray());
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.layers = [];
  }

  set(wallpaper, palette, w, h, image = null) {
    const { gl } = this;
    this.kind = wallpaper.kind; // la scène prête à jouer : tune() peut déjà connaître la suivante
    const pattern = PATTERNS[wallpaper.kind];
    this.full = [w, h].map((v) => v * (pattern?.soft ? 0.5 : 1)); // la page étire la toile à la taille de l'écran
    this.resize(1);
    this.layers.forEach((l) => gl.deleteTexture(l.tex));
    this.layers = [];
    this.light = isLight(palette.bg) ? 1 : 0;
    this.tune(wallpaper, palette);
    if (pattern) { this.patterns.use(wallpaper.kind, palette); return; }
    const probe = new OffscreenCanvas(256, 512).getContext('2d', { willReadFrequently: true });
    drawLayers(w, h, ZOOM, wallpaper, palette, image, (source, fx, depth, o) => {
      const tex = texture(gl);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      const { top, solid } = extent(source, probe);
      this.layers.push({
        tex, fx: FX.indexOf(fx), depth, top, solid: fx === 'glow' ? 1 : solid, w: source.width, h: source.height,
        // Tout ce qui ne bouge pas d'une image à l'autre est converti une fois pour toutes.
        y0: o.y ?? 1, starry: o.stars ? 1 : 0, phase: o.phase ?? 0, at: o.at || [0, 0, 1], color: vec(o.color), inks: [0, 1, 2].map((i) => vec(o.inks?.[i])),
      });
    });
    this.trim();
  }

  /** Dessine moins de points, pour une carte graphique modeste. Efface la toile : à suivre d'une image. */
  resize(k) { [this.canvas.width, this.canvas.height] = this.full.map((v) => Math.round(v * k)); }

  /** Ne garde de chaque plan que la bande visible : le reste est vide, ou caché par un plan opaque devant lui. */
  trim() {
    const { gl } = this;
    let hidden = 1;
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (const l of [...this.layers].reverse()) {
      // Marges : la dérive, la houle et le parallaxe déplacent un peu les bords.
      const from = Math.floor(Math.max(0, l.top - 0.03) * l.h);
      const to = Math.max(from + 1, Math.ceil(Math.min(1, hidden + 0.04) * l.h));
      hidden = Math.min(hidden, l.solid);
      l.crop = [from / l.h, (to - from) / l.h];
      if (to - from === l.h) continue;
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, l.tex, 0);
      const small = texture(gl);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 0, from, l.w, to - from, 0);
      gl.deleteTexture(l.tex);
      l.tex = small;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
  }

  /** Vitesse, atténuation et noirs profonds : de simples réglages de l'affichage, rien à redessiner. */
  tune(wallpaper, palette) {
    this.wallpaper = wallpaper;
    this.black = blackPoint(wallpaper, palette);
  }

  /** `time` en secondes ; `pan` de -1 à 1 : la place du bureau affiché parmi les autres. */
  frame(time, pan = 0) {
    const { gl, u, canvas, wallpaper: w } = this;
    // Le bruit perd sa finesse avec de très grands nombres : on repart de zéro toutes les six heures.
    const t = (time % 21600) * (w.speed / 100);
    // Une lente dérive : rien ne reste allumé au même endroit, ce qui ménage aussi les écrans OLED.
    const [dx, dy] = [Math.sin(time / 47) * 0.006, Math.sin(time / 31) * 0.006];
    if (PATTERNS[this.kind]) {
      gl.disable(gl.SCISSOR_TEST);
      this.patterns.draw({ w: canvas.width, h: canvas.height, seed: w.seed, t, dim: w.dim, black: this.black, shift: [(pan * 0.036 + dx) * 0.6, dy * 0.6] });
      return;
    }
    gl.useProgram(this.prog);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u.t, t);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1i(u.seed, w.seed);
    gl.uniform1f(u.dim, w.dim);
    gl.uniform1f(u.light, this.light);
    gl.uniform3fv(u.black, this.black);
    gl.enable(gl.SCISSOR_TEST);
    for (const l of this.layers) {
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      const sy = dy * (0.3 + l.depth * 0.7);
      const [from, to] = [l.crop[0], l.crop[0] + l.crop[1]];
      // La carte graphique ne calcule que la bande du plan qui se voit.
      const row = (y) => Math.min(canvas.height, Math.max(0, ((y - 0.5 - sy) * ZOOM + 0.5) * canvas.height));
      const [a, b] = [from ? Math.floor(row(from)) : 0, to > 0.9999 ? canvas.height : Math.ceil(row(to))];
      gl.scissor(0, canvas.height - b, canvas.width, Math.max(0, b - a));
      gl.uniform1i(u.fx, l.fx);
      gl.uniform2f(u.shift, (pan * 0.036 + dx) * (0.15 + l.depth * 0.85), sy);
      gl.uniform2fv(u.crop, l.crop);
      gl.uniform1f(u.y0, l.y0);
      gl.uniform1f(u.starry, l.starry);
      gl.uniform1f(u.phase, l.phase);
      gl.uniform3fv(u.at, l.at);
      gl.uniform3fv(u.color, l.color);
      gl.uniform3fv(u.ink0, l.inks[0]);
      gl.uniform3fv(u.ink1, l.inks[1]);
      gl.uniform3fv(u.ink2, l.inks[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
}

/** Amortit `from` vers `to` : rapide au départ, sans à-coup à l'arrivée, quelle que soit la fréquence de l'écran. */
const ease = (from, to, dt) => (Math.abs(to - from) < 0.0004 ? to : to + (from - to) * Math.exp(-dt * 5.5));

/**
 * La cadence d'un fond : au rythme de l'écran quand le décor glisse, à `rate()` images par seconde au calme, et rien en pause.
 * Au calme, un minuteur espace les images : sur un écran 175 Hz, attendre chaque rafraîchissement réveillerait tout pour rien.
 */
export class Motion {
  constructor(draw, rate) {
    Object.assign(this, { draw, rate, pan: -1, goal: -1, paused: true, last: 0, asked: 0, timer: 0 });
    this.step = this.step.bind(this);
  }

  slide(goal) { if (goal !== this.goal) { this.goal = goal; this.wake(); } }
  pause(on) { if (on !== this.paused) { this.paused = on; this.wake(); } }

  /** Dessine dès le prochain rafraîchissement, même si le minuteur dormait encore. */
  wake() {
    clearTimeout(this.timer);
    if (!this.asked && !this.paused) this.asked = requestAnimationFrame(this.step);
  }

  step(now) {
    this.asked = 0;
    if (this.paused) return;
    this.pan = ease(this.pan, this.goal, Math.min(this.last ? now - this.last : 16, 34) / 1000);
    this.last = now;
    this.draw(now, this.pan);
    if (this.pan !== this.goal) this.wake();
    else this.timer = setTimeout(() => this.wake(), 1000 / this.rate() - 5);
  }
}
