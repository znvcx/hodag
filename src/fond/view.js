// Ce qu'on voit du fond, et la peine à se donner pour le dessiner. Rien d'ici ne touche à Windows : tout se vérifie sans lui.

/** La part de cet écran que les fenêtres laissent voir, de 0 à 1. Exact : on découpe l'écran le long de leurs bords. */
export function exposed(screen, windows) {
  const [x0, y0, x1, y1] = [screen.x, screen.y, screen.x + screen.width, screen.y + screen.height];
  const rects = windows.map((r) => ({ left: Math.max(x0, r.left), top: Math.max(y0, r.top), right: Math.min(x1, r.right), bottom: Math.min(y1, r.bottom) })).filter((r) => r.right > r.left && r.bottom > r.top);
  const cuts = (a, b, lo, hi) => [...new Set([lo, hi, ...rects.flatMap((r) => [r[a], r[b]])])].sort((p, q) => p - q);
  const [xs, ys] = [cuts('left', 'right', x0, x1), cuts('top', 'bottom', y0, y1)];
  let open = 0;
  for (let i = 1; i < xs.length; i++) {
    for (let j = 1; j < ys.length; j++) {
      if (!rects.some((r) => r.left <= xs[i - 1] && r.right >= xs[i] && r.top <= ys[j - 1] && r.bottom >= ys[j])) open += (xs[i] - xs[i - 1]) * (ys[j] - ys[j - 1]);
    }
  }
  return open / (screen.width * screen.height);
}

/** Le rythme du fond : à l'arrêt s'il est caché, moitié moins d'images s'il n'en reste que des bandes entre les fenêtres. */
export const paceFor = (share) => (share < 0.005 ? 0 : share < 0.3 ? 0.5 : 1);

const SCALES = [1, 0.8, 0.65, 0.5];
const LOAD = 0.12; // la part de la carte graphique qu'un écran peut prendre
const SAMPLES = 8;

/** Ajuste la finesse du dessin à la carte graphique : une carte modeste dessine moins de points plutôt que de peiner. */
export class Quality {
  constructor() { this.level = 0; this.times = []; }

  get scale() { return SCALES[this.level]; }

  /** `ms` : le temps d'une image sur la carte graphique ; `fps` : la cadence. Rend vrai si la finesse vient de baisser. */
  add(ms, fps) {
    this.times.push(ms);
    if (this.times.length < SAMPLES) return false;
    // La médiane : un autre programme a pu occuper la carte un instant.
    const usual = this.times.sort((a, b) => a - b)[SAMPLES / 2];
    this.times = [];
    if ((usual * fps) / 1000 <= LOAD || this.level === SCALES.length - 1) return false;
    this.level++;
    return true;
  }
}
