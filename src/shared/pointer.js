// Les pointeurs de souris, dessinés par calcul : nets à toute taille, sans image à embarquer. Repère de 32 × 32.
import { inkOn, toRgb } from './color.js';

// Chaque forme rend sa distance au point : négative dedans, positive dehors.
const line = (ax, ay, bx, by, r) => (x, y) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) - r;
};
/** Un polygone, aux coins arrondis de `r`. */
const poly = (r, ...pts) => (x, y) => {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[j]];
    d = Math.min(d, line(ax, ay, bx, by, 0)(x, y));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return (inside ? -d : d) - r;
};
const ring = (cx, cy, radius, r) => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - radius) - r;
/** Un morceau d'anneau : `from` et `span` en tours. */
const arc = (cx, cy, radius, r, from, span) => (x, y) => {
  const a = Math.atan2(y - cy, x - cx) / (2 * Math.PI) - from;
  if (a - Math.floor(a) <= span) return ring(cx, cy, radius, r)(x, y);
  return Math.min(...[from, from + span].map((t) => Math.hypot(x - cx - radius * Math.cos(t * 2 * Math.PI), y - cy - radius * Math.sin(t * 2 * Math.PI)))) - r;
};
const all = (...shapes) => (x, y) => Math.min(...shapes.map((s) => s(x, y)));
const turned = (shape, turns) => {
  const [c, s] = [Math.cos(turns * 2 * Math.PI), Math.sin(turns * 2 * Math.PI)];
  return (x, y) => shape(16 + (x - 16) * c + (y - 16) * s, 16 - (x - 16) * s + (y - 16) * c);
};

const ARROW = poly(0.8, [4, 3.5], [4, 24], [9.6, 18.6], [17.8, 18.2]);
const DOUBLE = all(line(9, 16, 23, 16, 1.2), poly(0.6, [4.5, 16], [9.5, 11.5], [9.5, 20.5]), poly(0.6, [27.5, 16], [22.5, 11.5], [22.5, 20.5]));
const HAND = all(line(13, 5.5, 13, 18, 2.1), line(17.2, 13.5, 17.2, 19, 2), line(21, 14.5, 21, 20, 1.9), line(24.6, 16.5, 24.6, 21, 1.7), line(7.6, 17.5, 11.5, 23, 1.9), poly(1, [12, 17], [25, 18], [24.6, 23], [22, 27.5], [14.5, 27.5], [10, 22]));
const FOLDS = all(...[[15.1, 14.5], [19.1, 15], [22.9, 16.5]].map(([x, y]) => line(x, y, x, 20, 0.35)));
const waiting = (cx, cy, radius, r, turn) => [{ d: ring(cx, cy, radius, r + 1), ink: true, bare: true }, { d: arc(cx, cy, radius, r, turn, 0.35) }];

/** `hot` : le point qui clique. `parts(tour)` : les formes, de bas en haut ; `ink` : dans la couleur du contour. */
const POINTERS = {
  Arrow: { hot: [3, 2], parts: () => [{ d: ARROW }] },
  Help: { hot: [3, 2], parts: () => [{ d: all(ARROW, arc(24, 8, 3.2, 1.1, 0.5, 0.7), line(24, 11.6, 24, 13.4, 1.1), line(24, 17.4, 24, 17.5, 1.3)) }] },
  AppStarting: { hot: [3, 2], turns: true, parts: (t) => [{ d: ARROW }, ...waiting(24, 23, 4.2, 1.2, t)] },
  Wait: { hot: [16, 16], turns: true, parts: (t) => waiting(16, 16, 9, 2, t) },
  Crosshair: { hot: [16, 16], parts: () => [{ d: all(line(16, 5, 16, 27, 0.8), line(5, 16, 27, 16, 0.8)) }] },
  IBeam: { hot: [16, 16], parts: () => [{ d: all(line(16, 7, 16, 25, 0.8), ...[[7, 5.6], [25, 26.4]].flatMap(([y, end]) => [line(16, y, 13, end, 0.8), line(16, y, 19, end, 0.8)])) }] },
  NWPen: { hot: [4, 4], parts: () => [{ d: poly(0.6, [4.5, 4.5], [7, 11.5], [21.5, 26], [26, 21.5], [11.5, 7]) }, { d: line(19, 23.5, 23.5, 19, 0.4), ink: true }] },
  No: { hot: [16, 16], red: true, parts: () => [{ d: all(ring(16, 16, 9, 1.6), line(10, 10, 22, 22, 1.4)) }] },
  SizeNS: { hot: [16, 16], parts: () => [{ d: turned(DOUBLE, 0.25) }] },
  SizeWE: { hot: [16, 16], parts: () => [{ d: DOUBLE }] },
  SizeNWSE: { hot: [16, 16], parts: () => [{ d: turned(DOUBLE, 0.125) }] },
  SizeNESW: { hot: [16, 16], parts: () => [{ d: turned(DOUBLE, -0.125) }] },
  SizeAll: { hot: [16, 16], parts: () => [{ d: all(DOUBLE, turned(DOUBLE, 0.25)) }] },
  UpArrow: { hot: [16, 3], parts: () => [{ d: all(line(16, 11, 16, 27, 1.4), poly(0.6, [16, 4], [10.5, 11.5], [21.5, 11.5])) }] },
  Hand: { hot: [13, 3], parts: () => [{ d: HAND }, { d: FOLDS, ink: true }] },
};
export const POINTER_NAMES = Object.keys(POINTERS);
export const pointerTurns = (name) => !!POINTERS[name].turns;
export const pointerHot = (name, size) => POINTERS[name].hot.map((v) => Math.floor((v * size) / 32));

const EDGE = 1.4; // le contour, qui le garde visible sur toute couleur

/** Les pixels (rouge, vert, bleu, opacité) d'un pointeur de `size` pixels de côté. */
export function drawPointer(name, size, palette, turn = 0) {
  const { parts, red } = POINTERS[name];
  const fill = red ? palette.red : palette.main;
  const [body, ink] = [toRgb(fill), toRgb(inkOn(fill, palette))];
  const k = size / 32;
  const layers = parts(turn).flatMap(({ d, ink: dark, bare }) => [!dark && !bare && { d, grow: EDGE, rgb: ink }, { d, grow: 0, rgb: dark ? ink : body }].filter(Boolean));
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      let [r, g, b, a] = [0, 0, 0, 0];
      for (const { d, grow, rgb } of layers) {
        const on = Math.min(1, Math.max(0, 0.5 - (d((x + 0.5) / k, (y + 0.5) / k) - grow) * k));
        if (!on) continue;
        const under = a * (1 - on);
        a = on + under;
        [r, g, b] = [r, g, b].map((v, n) => (rgb[n] * on + v * under) / a);
      }
      out.set([r, g, b, a * 255], i);
    }
  }
  return out;
}
