// Le dessin du terminal, dans l'aperçu et dans la liste où on le choisit.
import { runs } from '../shared/ascii.js';
import { logo } from '../shared/logos.js';
import { h } from './dom.js';

/** En pixels, une toile étirée à la taille d'un vrai terminal : une colonne par pixel, une ligne pour deux. */
export function logoView(choice, p) {
  const l = logo(choice, p);
  if (l.lines) return h('div', {}, l.lines.map((s, y) => [runs(s, l.tint[y]).map(([t, color]) => h('span', { style: { color } }, t)), '\n']));
  const c = h('canvas', { width: l.w, height: l.h, class: 'mosaic', style: { width: `${l.w}ch`, height: `${l.h / 2}lh` } });
  const ctx = c.getContext('2d');
  l.px.forEach((ink, i) => { if (ink) { ctx.fillStyle = ink; ctx.fillRect(i % l.w, Math.floor(i / l.w), 1, 1); } });
  return c;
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
