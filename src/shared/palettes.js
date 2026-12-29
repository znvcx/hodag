import { contrast, fromHsl, isLight, mix, readable, toHsl } from './color.js';

export const HUES = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];
export const HUE_NAMES = {
  red: 'Rouge', yellow: 'Jaune', green: 'Vert', cyan: 'Cyan', blue: 'Bleu', magenta: 'Magenta',
};

const p = (name, accent, bg, surface, raised, fg, dim, red, green, yellow, blue, magenta, cyan) => ({
  name, accent, bg, surface, raised, fg, dim, red, green, yellow, blue, magenta, cyan,
});

export const PALETTES = {
  hodag: p('Hodag', 'yellow', '#10252b', '#1a363c', '#2b5054', '#e3eedd', '#84a69f', '#e8705f', '#a9d46a', '#f0cf65', '#6fb3d9', '#d79ac0', '#6fd3bf'),
  moka: p('Catppuccin', 'magenta', '#1e1e2e', '#313244', '#45475a', '#cdd6f4', '#8c91ab', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#cba6f7', '#94e2d5'),
  tokyo: p('Tokyo Night', 'blue', '#1a1b26', '#24283b', '#414868', '#c0caf5', '#7f89b0', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff'),
  neon: p('Synthwave', 'magenta', '#1b1033', '#2a1a4d', '#43307a', '#f3e9ff', '#9a88cc', '#ff4f7b', '#4dffc3', '#ffe45e', '#4fa8ff', '#ff5fd2', '#40e8ff'),
  gruvbox: p('Gruvbox', 'yellow', '#282828', '#3c3836', '#504945', '#ebdbb2', '#a39584', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c'),
  nord: p('Nord', 'cyan', '#2e3440', '#3b4252', '#4c566a', '#e5e9f0', '#97a3b8', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0'),
  foret: p('Everforest', 'green', '#272e33', '#343f44', '#475258', '#d3c6aa', '#8f9c93', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092'),
  rose: p('Rosé Pine', 'red', '#191724', '#26233a', '#403d52', '#e0def4', '#908caa', '#eb6f92', '#95b1ac', '#f6c177', '#5fa3bd', '#c4a7e7', '#9ccfd8'),
  dracula: p('Dracula', 'magenta', '#282a36', '#3a3d4f', '#565a75', '#f8f8f2', '#929cc4', '#ff5555', '#50fa7b', '#f1fa8c', '#a48cf9', '#ff79c6', '#8be9fd'),
  phosphore: p('Phosphore', 'green', '#07120b', '#0e2114', '#1b3c25', '#8dff9a', '#4c9a59', '#ffb454', '#5dff7f', '#d7ff8a', '#4fd6a0', '#9affc4', '#7dffd8'),
  ambre: p('Ambre', 'yellow', '#150d04', '#26190a', '#43300f', '#ffc46b', '#a8763a', '#ff6a3d', '#d9c25a', '#ffb000', '#e8a04e', '#ff9b70', '#f2cf8f'),
  encre: p('Encre', 'red', '#000000', '#121416', '#262a2e', '#f2f4f5', '#80878d', '#ff3b4e', '#b9c2c6', '#e3e6e7', '#9fa9af', '#d0d5d8', '#c2cbd0'),
  craie: p('Craie', 'blue', '#e9edf0', '#d7dde2', '#bcc6ce', '#1f2a36', '#5b6875', '#c2344d', '#2b7549', '#8a5e00', '#2459c4', '#8a3fb0', '#0a6f7c'),
};

/** Fabrique une palette complète et lisible à partir de trois couleurs. */
export function derivePalette({ bg, fg, accent }) {
  const light = isLight(bg);
  const text = readable(fg || (light ? '#1c222a' : '#e8ebf0'), bg, 7);
  const [ah, as] = toHsl(accent);
  const sat = Math.max(0.38, Math.min(0.85, as));
  const hue = (h) => {
    // Chaque teinte est tirée un peu vers l'accent pour garder un air de famille.
    const d = ((ah - h + 540) % 360) - 180;
    return readable(fromHsl((h + d * 0.12 + 360) % 360, sat, light ? 0.38 : 0.68), bg, 3.6);
  };
  const out = {
    name: 'Sur mesure', accent: 'custom', bg,
    surface: mix(bg, text, 0.09), raised: mix(bg, text, 0.22), fg: text,
    dim: readable(mix(bg, text, 0.55), bg, 4.5),
    red: hue(352), yellow: hue(42), green: hue(115), cyan: hue(180), blue: hue(215), magenta: hue(300),
  };
  out.custom = readable(accent, bg, 3);
  return out;
}

/** Trouve un fond et un accent dans les pixels d'une image (RGBA à plat). */
export function paletteFromPixels(data) {
  const bins = new Map();
  let lum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || [0, 0, 0, 0];
    bin[0] += r; bin[1] += g; bin[2] += b; bin[3]++;
    bins.set(key, bin);
    lum += (r + g + b) / 765;
    n++;
  }
  const all = [...bins.values()]
    .map(([r, g, b, c]) => {
      const hex = '#' + [r, g, b].map((v) => Math.round(v / c).toString(16).padStart(2, '0')).join('');
      return { hex, weight: c / n, hsl: toHsl(hex) };
    });
  const filtered = all.filter((c) => c.weight > 0.0008);
  const colors = filtered.length ? filtered : all;
  const light = lum / n > 0.68;
  const base = [...colors].sort((a, b) => b.weight - a.weight)
    .find((c) => (light ? c.hsl[2] > 0.7 : c.hsl[2] < 0.35)) || colors[0];
  const bg = fromHsl(base.hsl[0], Math.min(base.hsl[1], 0.45), light ? 0.93 : 0.11);
  const vivid = colors
    .map((c) => ({ ...c, score: c.hsl[1] * (1 - Math.abs(c.hsl[2] - 0.6) * 1.4) * (0.35 + c.weight ** 0.35) }))
    .sort((a, b) => b.score - a.score)[0];
  return { bg, accent: contrast(vivid.hex, bg) < 3 ? readable(vivid.hex, bg, 3) : vivid.hex };
}
