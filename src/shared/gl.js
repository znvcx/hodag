// Ce que les fonds dessinés et les fonds calculés ont en commun : préparer un programme de la carte graphique, et lancer une scène calculée.
import { isLight, toRgb } from './color.js';
import { INKS, PATTERNS, patternShader } from './patterns.js';
import { VERT } from './shader.js';

export const vec = (hex) => (hex ? toRgb(hex).map((v) => v / 255) : [0, 0, 0]);

/** Compile un programme et retrouve ses réglages. */
export function program(gl, fragment, uniforms) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Shader refusé.');
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'Shader refusé.');
  return { prog, u: Object.fromEntries(uniforms.map((n) => [n, gl.getUniformLocation(prog, n)])) };
}

/** Les scènes calculées, compilées à la première demande : ne payer que celles qu'on regarde. */
export class Patterns {
  constructor(gl) { this.gl = gl; this.ready = new Map(); }

  use(kind, palette) {
    const { gl } = this;
    if (!this.ready.has(kind)) this.ready.set(kind, program(gl, patternShader(kind), ['seed', 'res', 'shift', 't', 'dim', 'light', 'black', ...INKS]));
    this.now = this.ready.get(kind);
    gl.useProgram(this.now.prog);
    INKS.forEach((k) => gl.uniform3fv(this.now.u[k], vec(palette[k === 'lead' ? 'main' : k])));
    gl.uniform1f(this.now.u.light, isLight(palette.bg) ? 1 : 0);
  }

  draw({ w, h, seed, t, dim = 0, black = [0, 0, 0], shift = [0, 0] }) {
    const { gl, now: { prog, u } } = this;
    gl.useProgram(prog);
    gl.viewport(0, 0, w, h);
    gl.uniform1i(u.seed, seed);
    gl.uniform2f(u.res, w, h);
    gl.uniform2f(u.shift, ...shift);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.dim, dim);
    gl.uniform3fv(u.black, black);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** L'instant choisi pour l'image fixe : le mouvement est déjà installé. */
const STILL = 40;
let bench = null; // une seule toile pour toutes les images fixes

/** Pose une scène calculée, arrêtée, dans un dessin ordinaire. Faux si la carte graphique n'est pas disponible. */
export function stillPattern(ctx, w, h, { kind, seed }, palette) {
  if (!PATTERNS[kind]) return false;
  try {
    if (!bench || bench.gl.isContextLost()) {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { alpha: false, antialias: false, depth: false });
      if (!gl) return false;
      gl.bindVertexArray(gl.createVertexArray());
      bench = new Patterns(gl);
    }
    const { canvas } = bench.gl;
    Object.assign(canvas, { width: w, height: h });
    bench.use(kind, palette);
    bench.draw({ w, h, seed, t: STILL });
    ctx.drawImage(canvas, 0, 0, w, h);
    canvas.width = canvas.height = 1; // rend la mémoire
    return true;
  } catch { return false; }
}
