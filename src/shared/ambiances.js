import { BAR_SHAPES, DEFAULTS, FONTS, PROMPTS, WALLPAPERS, WORKSPACE_STYLES, normalize } from './model.js';
import { LOGOS } from './logos.js';
import { HUES, PALETTES } from './palettes.js';
import { merge } from './util.js';

/** Points de départ : de vrais bureaux complets, pas de simples jeux de couleurs. */
export const AMBIANCES = [
  { id: 'hodag', name: 'Hodag', note: 'Terrasses au crépuscule, tout en douceur', set: {} },
  { id: 'averse', name: 'Averse', note: 'Néons de Tokyo et pilules flottantes', set: {
    palette: 'tokyo', font: 'cascadia', wallpaper: { kind: 'city', seed: 12 },
    bar: { shape: 'pills', workspaces: 'kanji', height: 36, left: ['home', 'workspaces'], center: ['media', 'clock', 'visualizer'], right: ['weather', 'cpu', 'gpu', 'volume', 'power'] },
    terminal: { logo: 'cat', prompt: 'blocks' } } },
  { id: 'arcade', name: 'Arcade 84', note: 'Soleil synthwave et blocs criards', set: {
    palette: 'neon', font: 'space', wallpaper: { kind: 'sunset', seed: 3 }, windows: { gap: 20, outer: 20, corners: 'square' },
    bar: { shape: 'blocks', margin: 0, height: 34, workspaces: 'roman', font: 'rice', gauges: 'number', opacity: 100, left: ['workspaces', 'media'], center: ['visualizer'], right: ['gpu', 'cpu', 'memory', 'volume', 'clock', 'power'] },
    terminal: { logo: 'monster', prompt: 'blocks', opacity: 80 } } },
  { id: 'moka', name: 'Moka', note: 'Pastels et îlots, le grand classique', set: {
    palette: 'moka', wallpaper: { kind: 'waves', seed: 21 }, windows: { gap: 12, outer: 12 },
    bar: { shape: 'islands', workspaces: 'dots', height: 38, margin: 0, opacity: 94, left: ['home', 'workspaces', 'title'], center: ['clock', 'weather'], right: ['media', 'cpu', 'memory', 'volume', 'power'] },
    terminal: { logo: 'cat', prompt: 'arrow' } } },
  { id: 'station', name: 'Station 3270', note: 'Phosphore vert, zéro écart, écran cathodique', set: {
    palette: 'phosphore', font: 't3270', wallpaper: { kind: 'contours', seed: 5 }, windows: { gap: 4, outer: 0, corners: 'square' },
    bar: { shape: 'solid', height: 28, margin: 0, opacity: 100, fontSize: 15, workspaces: 'numbers', font: 'rice', gauges: 'number', left: ['workspaces', 'title'], center: [], right: ['network', 'cpu', 'memory', 'clock', 'launcher', 'power'] },
    terminal: { logo: 'monster', prompt: 'arrow', retro: true, opacity: 100, fontSize: 14, cursor: 'filledBox' } } },
  { id: 'boreale', name: 'Boréale', note: 'Nord, aurores et grands espaces', set: {
    palette: 'nord', font: 'victor', wallpaper: { kind: 'aurora', seed: 9 }, windows: { gap: 24, outer: 24 },
    bar: { shape: 'floating', workspaces: 'dots', height: 36, margin: 14, radius: 18, left: ['workspaces'], center: ['clock'], right: ['weather', 'network', 'volume', 'launcher', 'power'] },
    terminal: { logo: 'windows', prompt: 'arrow' } } },
  { id: 'refuge', name: 'Refuge', note: 'Forêt, brume et barre en bas', set: {
    palette: 'foret', font: 'cascadia', wallpaper: { kind: 'ridges', seed: 14 },
    bar: { shape: 'pills', position: 'bottom', workspaces: 'icons', height: 38, left: ['home', 'workspaces'], center: ['taskbar'], right: ['media', 'volume', 'clock', 'launcher', 'power'] },
    terminal: { logo: 'bowl', prompt: 'twoline' } } },
  { id: 'garage', name: 'Garage', note: 'Gruvbox, chaud et rugueux', set: {
    palette: 'gruvbox', font: 'jetbrains', wallpaper: { kind: 'flow', seed: 33 }, windows: { gap: 8, outer: 8, corners: 'square' },
    bar: { shape: 'blocks', position: 'top', margin: 8, height: 32, workspaces: 'numbers', gauges: 'number', left: ['home', 'workspaces', 'title'], center: [], right: ['network', 'cpu', 'gpu', 'memory', 'volume', 'clock', 'power'] },
    terminal: { logo: 'monster', prompt: 'blocks' } } },
  { id: 'vide', name: 'Le vide', note: 'Noir absolu, un seul rouge', set: {
    palette: 'encre', font: 'space', wallpaper: { kind: 'orbits', seed: 2, deep: true }, windows: { gap: 10, outer: 10 },
    bar: { shape: 'islands', height: 34, margin: 0, opacity: 100, workspaces: 'roman', left: ['workspaces'], center: ['clock'], right: ['visualizer', 'volume', 'launcher', 'power'] },
    terminal: { logo: 'monster', prompt: 'arrow', opacity: 92 } } },
  { id: 'atelier', name: 'Atelier', note: 'Un bureau clair, pour changer', set: {
    palette: 'craie', font: 'victor', wallpaper: { kind: 'contours', seed: 18 }, windows: { gap: 16, outer: 16 },
    bar: { shape: 'floating', height: 38, workspaces: 'numbers', opacity: 92, left: ['home', 'workspaces', 'title'], center: ['clock'], right: ['weather', 'cpu', 'memory', 'volume', 'launcher', 'power'] },
    terminal: { logo: 'cat', prompt: 'twoline', opacity: 95 } } },
];

export const fromAmbiance = (a) => normalize({ ...merge(DEFAULTS, a.set), v: 1, name: a.name }); // v 1 : normalize place les boutons « Recherche », « Raccourcis » et « Configurer »

/** Un bureau au hasard, mais cohérent : on part d'une ambiance et on la secoue. */
export function randomize(rand = Math.random) {
  const any = (list) => list[Math.floor(rand() * list.length)];
  const base = fromAmbiance(any(AMBIANCES));
  const shape = any(Object.keys(BAR_SHAPES));
  const gap = any([0, 6, 10, 14, 20, 28]);
  const corners = any(['rounded', 'rounded', 'square']);
  return normalize(merge(base, {
    name: 'Tirage au sort',
    palette: any(Object.keys(PALETTES)), accent: any([null, null, ...HUES]), font: any(Object.keys(FONTS)),
    wallpaper: { kind: any(Object.keys(WALLPAPERS)), seed: Math.floor(rand() * 9999), image: null },
    windows: { gap, outer: gap, corners },
    bar: { shape, position: any(['top', 'top', 'bottom']), workspaces: any(Object.keys(WORKSPACE_STYLES)), margin: ['solid', 'islands'].includes(shape) ? 0 : Math.max(6, gap) },
    terminal: { logo: any(Object.keys(LOGOS)), prompt: any(Object.keys(PROMPTS)), retro: rand() < 0.12 },
  }));
}
