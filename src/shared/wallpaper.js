// Fonds d'écran dessinés aux couleurs de la palette, à la taille exacte de chaque écran.
import { isLight, mix, rgba, toRgb } from './color.js';
import { stillPattern } from './gl.js';
import { noise2, rng, scenes } from './scenes.js';

/** Grain très léger : évite les bandes dans les dégradés sombres. */
function grain(ctx, w, h, seed) {
  const size = 128;
  const tile = new OffscreenCanvas(size, size);
  const t = tile.getContext('2d');
  const img = t.createImageData(size, size);
  const rand = rng(seed + 99);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = rand() * 9;
  }
  t.putImageData(img, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w, h);
}

/** Image de l'utilisateur, recadrée, puis tirée vers la palette selon `tint`. */
function photo(ctx, w, h, image, tint, p) {
  const s = Math.max(w / image.width, h / image.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, (w - image.width * s) / 2, (h - image.height * s) / 2, image.width * s, image.height * s);
  if (tint < 0.01) return;
  const light = isLight(p.bg);
  const ramp = (light ? [p.fg, p.main, p.bg] : [mix(p.bg, '#000000', 0.3), mix(p.bg, p.main, 0.6), p.fg]).map(toRgb);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const lut = Array.from({ length: 256 }, (_, i) => {
    const t = (i / 255) * 2;
    const [a, b] = t < 1 ? [ramp[0], ramp[1]] : [ramp[1], ramp[2]];
    return a.map((v, k) => v + (b[k] - v) * (t % 1 || (t >= 2 ? 1 : 0)));
  });
  for (let i = 0; i < d.length; i += 4) {
    const c = lut[(d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8];
    for (let k = 0; k < 3; k++) d[i + k] += (c[k] - d[i + k]) * tint;
  }
  ctx.putImageData(img, 0, 0);
}

const still = Object.assign(() => {}, { live: false });

/** Ce qu'il faut retirer à chaque canal pour que le fond de la palette tombe à zéro : sur OLED, le pixel s'éteint. */
export const blackPoint = (wallpaper, palette) =>
  (wallpaper.deep && !isLight(palette.bg) ? toRgb(palette.bg).map((v) => Math.min(0.3, (v / 255) * 0.95)) : [0, 0, 0]);

function paint(ctx, w, h, wallpaper, palette, image, cut) {
  if (wallpaper.kind === 'image' && image) {
    photo(ctx, w, h, image, wallpaper.tint, palette);
    cut('photo', 0.6);
    return;
  }
  if (stillPattern(ctx, w, h, wallpaper, palette)) return;
  // Sans carte graphique, une scène calculée laisse la place à une scène dessinée.
  (scenes[wallpaper.kind] || scenes.contours)(ctx, w, h, palette, rng(wallpaper.seed), noise2(wallpaper.seed), isLight(palette.bg), cut);
}

/** Image fixe, complète. */
export function draw(ctx, w, h, wallpaper, palette, image = null) {
  ctx.save();
  ctx.globalAlpha = 1;
  paint(ctx, w, h, wallpaper, palette, image, still);
  if (wallpaper.kind !== 'image' || !image) grain(ctx, w, h, wallpaper.seed);
  const black = blackPoint(wallpaper, palette);
  if (black.some((v) => v > 0)) {
    const img = ctx.getImageData(0, 0, w, h);
    const luts = black.map((b) => Uint8ClampedArray.from({ length: 256 }, (_, i) => (i - b * 255) / (1 - b)));
    for (let i = 0; i < img.data.length; i += 4) for (let k = 0; k < 3; k++) img.data[i + k] = luts[k][img.data[i + k]];
    ctx.putImageData(img, 0, 0);
  }
  if (wallpaper.dim) {
    ctx.fillStyle = rgba(isLight(palette.bg) ? '#ffffff' : '#000000', wallpaper.dim);
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** Même scène, plan par plan : `take(canvas, effet, profondeur, options)` reçoit chaque plan avant son effacement. */
export function drawLayers(w, h, scale, wallpaper, palette, image, take) {
  const canvas = new OffscreenCanvas(Math.round(w * scale), Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  if (wallpaper.kind === 'image' && image) ctx.setTransform(1, 0, 0, 1, 0, 0); // photo() lit les pixels : taille réelle
  const [cw, ch] = wallpaper.kind === 'image' && image ? [canvas.width, canvas.height] : [w, h];
  paint(ctx, cw, ch, wallpaper, palette, image, Object.assign((fx, depth, options = {}) => {
    take(canvas, fx, depth, options);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }, { live: true }));
  canvas.width = canvas.height = 0; // rend la mémoire tout de suite, sans attendre le ramasse-miettes
}
