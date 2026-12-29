// Le dessin du terminal, dans l'aperçu et dans la liste où on le choisit.
import { runs } from '../shared/ascii.js';
import { logo } from '../shared/logos.js';
import { h } from './dom.js';

/** En pixels, une toile étirée à la taille d'un vrai terminal : une colonne par pixel, une ligne pour deux. */
export function logoView(choice, p) {
  const l = logo(choice, p);
  if (l.lines) return h('div', {}, l.lines.map((s, y) => [runs(s, l.tint[y]).map(([t, color]) => h('span', { style: { color } }, t)), '\n']));
  const c = h('canvas', { style: { width: `${l.w}ch`, height: `${l.h / 2}lh` } });
  pixels(c, l);
  return c;
}

function pixels(c, l) {
  Object.assign(c, { width: l.w, height: l.h });
  c.classList.add('mosaic');
  const ctx = c.getContext('2d');
  l.px.forEach((ink, i) => { if (ink) { ctx.fillStyle = ink; ctx.fillRect(i % l.w, Math.floor(i / l.w), 1, 1); } });
}

const ROOM = { w: 108, h: 86 };
/** Un dessin en caractères, réduit pour tenir dans sa vignette. En image : des centaines de caractères colorés feraient autant d'éléments. */
function letters(c, l, font) {
  const size = Math.min(6.5, ROOM.h / (l.h * 1.2), ROOM.w / (l.w * 0.6));
  const [w, hh, k] = [l.w * size * 0.6, l.h * size * 1.2, Math.max(2, devicePixelRatio)];
  Object.assign(c, { width: Math.ceil(w * k), height: Math.ceil(hh * k) });
  Object.assign(c.style, { width: `${w}px`, height: `${hh}px` });
  const ctx = c.getContext('2d');
  ctx.scale(k, k);
  ctx.font = `700 ${size}px '${font}', monospace`;
  ctx.textBaseline = 'top';
  l.lines.forEach((line, y) => {
    let x = 0;
    for (const [text, ink] of runs(line, l.tint[y])) { ctx.fillStyle = ink; ctx.fillText(text, x * size * 0.6, y * size * 1.2); x += text.length; }
  });
}

const thumbs = new Map();
const waiting = [];
let look = '';
/** La vignette d'un dessin. Dessinée une fois par palette et par police, puis réutilisée : la liste se refait à chaque clic. */
export function logoThumb(choice, p, font) {
  const now = JSON.stringify([p, font, devicePixelRatio]);
  if (now !== look) { look = now; thumbs.clear(); waiting.length = 0; }
  const { logo: id, mosaic } = choice;
  const key = id === 'image' ? mosaic.data : id;
  if (!thumbs.has(key)) {
    const c = h('canvas');
    thumbs.set(key, c);
    if (waiting.push([c, { logo: id, mosaic }, p, font]) === 1) setTimeout(develop);
  }
  return thumbs.get(key);
}
/** Quelques vignettes à la fois : l'interface ne doit jamais attendre après elles. */
function develop() {
  const until = performance.now() + 4;
  while (waiting.length && performance.now() < until) {
    const [c, choice, p, font] = waiting.shift();
    const l = logo(choice, p);
    if (l.px) pixels(c, l); else letters(c, l, font);
  }
  if (waiting.length) setTimeout(develop);
}

/** Réduit une image à une mosaïque de 26 pixels de côté au plus, la hauteur de la fiche du PC, sans la déformer ni remplir ce qui est transparent. */
export function mosaicOf(bmp, side = 26) {
  const k = side / Math.max(bmp.width, bmp.height);
  const w = Math.max(2, Math.round(bmp.width * k));
  const hh = Math.max(2, Math.round((bmp.height * k) / 2) * 2);
  const ctx = new OffscreenCanvas(w, hh).getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, hh);
  const { data } = ctx.getImageData(0, 0, w, hh);
  const hex = (v) => v.toString(16).padStart(2, '0');
  let out = '';
  for (let i = 0; i < data.length; i += 4) out += data[i + 3] < 110 ? '......' : hex(data[i]) + hex(data[i + 1]) + hex(data[i + 2]);
  return { w, h: hh, data: out };
}
