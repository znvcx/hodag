import { onColor, rgba } from '../shared/color.js';
import { draw } from '../shared/wallpaper.js';

/** Vignette d'une ambiance : son vrai fond, avec une barre et deux fenêtres esquissées. */
export function thumbnail(c, config, theme, full = true) {
  let p = theme;
  const x = c.getContext('2d');
  draw(x, 384, 216, config.wallpaper.kind === 'image' ? { ...config.wallpaper, kind: 'terraces' } : config.wallpaper, p);
  if (!full) return;
  const b = config.bar;
  p = onColor(theme, b.color);
  const top = b.position === 'top';
  const m = ['solid', 'islands'].includes(b.shape) ? 0 : 6;
  const y = top ? m : 216 - m - 15;
  const rr = (X, Y, W, H, r, fill, stroke) => { x.beginPath(); x.roundRect(X, Y, W, H, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  if (['floating', 'solid', 'blocks'].includes(b.shape)) rr(m, y, 384 - 2 * m, 15, b.shape === 'floating' ? 6 : 0, rgba(p.bg, 0.92));
  const cols = [p.main, p.blue, p.magenta, p.yellow, p.red];
  [[m + 4, 74], [165, 54], [384 - m - 104, 100]].forEach(([X, W], z) => {
    if (b.shape === 'islands') rr(z === 0 ? 0 : z === 2 ? 384 - W - 8 : X, y, W + 8, 15, 0, rgba(p.bg, 0.95));
    if (b.shape === 'pills') rr(X, y, W, 15, 7, rgba(p.bg, 0.92));
    for (let i = 0; i < W / 20; i++) if (b.shape === 'blocks' && z === 2) rr(X + i * 20, y, 20, 15, 0, cols[i % 5]); else rr(X + 7 + i * 18, y + 5, i || z ? 10 : 14, 5, 2, z === 0 && !i ? p.main : z === 2 ? cols[i % 5] : p.dim);
  });
  p = theme;
  const g = Math.min(12, 3 + config.windows.gap / 3);
  const r = config.windows.corners === 'square' ? 0 : 5;
  const Y = (top ? y + 15 : 0) + g + 14;
  const H = 216 - Y - (top ? 0 : 216 - y) - g - 14;
  const W = 150;
  rr(40, Y, W, H, r, rgba(p.bg, 0.9), p.main);
  rr(40 + W + g, Y, W, H, r, rgba(p.bg, 0.9), p.raised);
  for (let i = 0; i < 6; i++) {
    rr(52, Y + 13 + i * 13, 34, 5, 2, p.main); rr(92, Y + 13 + i * 13, 34 + ((i * 17) % 40), 5, 2, cols[i % 5]);
    rr(52 + W + g, Y + 13 + i * 13, 22 + ((i * 29) % 84), 5, 2, [p.magenta, p.fg, p.green, p.dim, p.blue, p.fg][i]);
  }
}
