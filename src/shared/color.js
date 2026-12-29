// Petites fonctions de couleur, partagées par l'interface et le moteur.
export const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

export const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) =>
  '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

export const rgba = (hex, a) => `rgba(${toRgb(hex).join(', ')}, ${+a.toFixed(2)})`;
export const mix = (a, b, t) => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};

export function toHsl(hex) {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

export function fromHsl(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return toHex([f(0), f(8), f(4)].map((v) => v * 255));
}

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Thème clair ou sombre, d'après son fond. */
export const isLight = (bg) => luminance(bg) > 0.18;

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Pousse `color` vers le clair ou le sombre jusqu'à être lisible sur `bg`. */
export function readable(color, bg, ratio = 4.5) {
  const target = isLight(bg) ? '#000000' : '#ffffff';
  let out = color;
  for (let t = 0; t <= 1 && contrast(out, bg) < ratio; t += 0.04) out = mix(color, target, t);
  return out;
}

/** La palette vue sur un autre fond : le texte et les couleurs y restent lisibles. Sans `bg`, rien ne change. */
export function onColor(p, bg) {
  if (!bg || bg === p.bg) return p;
  // Le texte du thème, sinon son fond, sinon le noir ou le blanc : l'un des deux convient toujours.
  const fg = [p.fg, p.bg, '#000000'].find((c) => contrast(c, bg) >= 4.5) || '#ffffff';
  const hues = Object.fromEntries(['main', 'second', 'red', 'yellow', 'green', 'cyan', 'blue', 'magenta'].map((k) => [k, readable(p[k], bg, 3)]));
  return { ...p, ...hues, bg, fg, dim: readable(mix(bg, fg, 0.5), bg, 3), surface: mix(bg, fg, 0.07), raised: mix(bg, fg, 0.17) };
}

/** Texte noir ou blanc-ish à poser sur un aplat. */
export const inkOn = (fill, palette) =>
  contrast(palette.bg, fill) >= contrast(palette.fg, fill) ? palette.bg : palette.fg;
