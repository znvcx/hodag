// Les pointeurs dans l'application : ceux que Windows recevra, dessinés par le même code.
import { drawPointer, pointerHot } from '../shared/pointer.js';
import { h, stale } from './dom.js';

function canvas(name, size, palette, turn) {
  const c = h('canvas', { width: size, height: size });
  c.getContext('2d').putImageData(new ImageData(drawPointer(name, size, palette, turn), size, size), 0, 0);
  return c;
}

/** `palette` vide : le pointeur habituel. */
export function dressPointer(el, palette) {
  if (!stale(el, palette ? palette.main + palette.bg + palette.fg : '')) return;
  el.style.cursor = palette ? `url(${canvas('Arrow', 32, palette).toDataURL()}) ${pointerHot('Arrow', 32).join(' ')}, auto` : '';
}

export const pointers = (palette) => h('div', { ariaHidden: 'true', style: { display: 'flex', gap: '14px', padding: '4px 0 10px' } },
  ['Arrow', 'Hand', 'IBeam', 'AppStarting', 'SizeAll', 'No'].map((name) => {
    const c = canvas(name, 64, palette);
    Object.assign(c.style, { width: '32px', height: '32px' });
    return c;
  }));
