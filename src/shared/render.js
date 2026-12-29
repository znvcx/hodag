// L'image fixe de chaque écran, prête à être confiée à Windows.
import { resolvePalette, wallpaperFor } from './model.js';
import { draw } from './wallpaper.js';

/** `readImage(chemin)` rend { data, type }. Les dessins se font l'un après l'autre, mais les PNG se fabriquent ensemble, hors du fil de la page. */
export async function renderScreens({ config, monitors }, readImage) {
  const palette = resolvePalette(config);
  const images = new Map();
  const load = (file) => {
    if (!images.has(file)) images.set(file, readImage(file).then(({ data, type }) => createImageBitmap(new Blob([data], { type }))));
    return images.get(file);
  };
  return Promise.all(monitors.map(async ({ id, w, h, primary }) => {
    const wallpaper = wallpaperFor(config.wallpaper, primary);
    const image = wallpaper.kind === 'image' ? await load(wallpaper.image) : null;
    const c = new OffscreenCanvas(w, h);
    draw(c.getContext('2d'), w, h, wallpaper, palette, image);
    const png = await c.convertToBlob({ type: 'image/png' });
    return { id, data: new Uint8Array(await png.arrayBuffer()) };
  }));
}
