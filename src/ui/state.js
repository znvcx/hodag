// Le rice en cours de composition, son historique, et ce qui survit à la fermeture.
import { keepHabits, normalize, resolvePalette } from '../shared/model.js';
import { merge } from '../shared/util.js';
import { toast } from './dom.js';

export function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
export const store = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export let config = normalize(load('config') || {});
export let palette = resolvePalette(config);
export let info = { displays: [], state: {} };
const images = new Map(); // les images de l'utilisateur, décodées, par leur adresse
const RECENT_IMAGES = 2;
const sceneAt = (side) => side ? config.wallpaper.side : config.wallpaper;
const shows = (w, file) => w?.kind === 'image' && w.image === file;

/** Garde les deux fonds affichables et les derniers essais. */
function trimImages() {
  const recent = [...images.keys()].filter((file) => !shows(sceneAt(false), file) && !shows(sceneAt(true), file));
  for (const file of recent.slice(0, Math.max(0, recent.length - RECENT_IMAGES))) {
    images.get(file).close();
    images.delete(file);
  }
}
/** L'image d'un fond, ou null s'il est dessiné. */
export const imageOf = (w) => (w.kind === 'image' && images.get(w.image)) || null;
const past = [];
let lastEdit = 0;
let listener = () => {};

/** `fn(panel)` est appelée après chaque changement ; `panel` : faut-il aussi refaire le panneau ? */
export const onChange = (fn) => { listener = fn; };
export const canUndo = () => past.length > 0;
export const setInfo = (patch) => { info = { ...info, ...patch }; };

function changed(panel = true) {
  trimImages();
  palette = resolvePalette(config);
  store('config', config);
  listener(panel);
}

/** Seule façon de changer le rice. `panel: false` pendant un glissement, pour ne pas casser le curseur. */
export function set(patch, { panel = true, replace = false } = {}) {
  const before = JSON.stringify(config);
  config = normalize(replace ? patch : merge(config, patch));
  if (JSON.stringify(config) === before) return;
  // Un glissement de curseur compte pour une seule étape d'annulation.
  if (panel || Date.now() - lastEdit > 700) { past.push(before); if (past.length > 100) past.shift(); }
  lastEdit = Date.now();
  changed(panel);
}

/** Un bureau complet, habitudes comprises, avec ses images. */
export async function put(c) {
  set(c, { replace: true });
  await syncImage();
  changed();
}

/** Le nom reçu à l'enregistrement. Ce n'est pas un choix à annuler. */
export function rename(name) { config = { ...config, name }; changed(false); }

export function back() {
  if (!past.length) return toast('Rien à annuler.');
  config = normalize(JSON.parse(past.pop()));
  return syncImage().then(() => changed());
}

/** Un autre décor, avec les habitudes d'ici : touches, règles, options de Windows. */
export const dress = (c) => keepHabits(c, config);

export async function decode(file) {
  const { data, type } = await riz.readImage(file);
  try { return await createImageBitmap(new Blob([data], { type })); } catch { throw new Error('Cette image est abîmée ou dans un format non reconnu.'); }
}

export function useImage(file, bitmap) {
  const previous = images.get(file);
  if (previous && previous !== bitmap) previous.close();
  images.delete(file);
  images.set(file, bitmap);
  trimImages();
}

/** Charge les images dont le rice a besoin. Une image perdue redevient un fond dessiné. */
async function syncImage() {
  for (const side of [false, true]) {
    const w = sceneAt(side);
    if (w?.kind !== 'image' || images.has(w.image)) continue;
    try {
      const bitmap = await decode(w.image);
      if ((!shows(sceneAt(false), w.image) && !shows(sceneAt(true), w.image)) || images.has(w.image)) bitmap.close();
      else useImage(w.image, bitmap);
    } catch (e) {
      if (!shows(sceneAt(side), w.image) || images.has(w.image)) continue;
      toast(e.message);
      config = normalize(merge(config, { wallpaper: side ? { side: null } : { kind: 'terraces', image: null } }));
    }
  }
}

/** Au démarrage : sans brouillon, on part du rice déjà installé. */
export async function restore() {
  if (!load('config') && info.state.config) config = info.state.config;
  await syncImage();
  palette = resolvePalette(config);
}
