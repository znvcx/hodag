// Les pointeurs aux formats de Windows : .cur, et .ani pour ceux qui tournent.
import { POINTER_NAMES, drawPointer, pointerHot, pointerTurns } from '../../shared/pointer.js';
import { normalize, resolvePalette } from '../../shared/model.js';

const FRAMES = 18;

/** Une taille : en-tête, pixels de bas en haut, puis le masque des points transparents. */
function bitmap(size, pixels) {
  const row = Math.ceil(size / 32) * 4;
  const out = Buffer.alloc(40 + size * size * 4 + row * size);
  out.writeUInt32LE(40, 0);
  out.writeInt32LE(size, 4);
  out.writeInt32LE(size * 2, 8);
  out.writeUInt16LE(1, 12);
  out.writeUInt16LE(32, 14);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      const line = size - 1 - y;
      out.set([pixels[from + 2], pixels[from + 1], pixels[from], pixels[from + 3]], 40 + (line * size + x) * 4);
      if (!pixels[from + 3]) out[40 + size * size * 4 + line * row + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return out;
}

function cur(name, sizes, palette, turn) {
  const images = sizes.map((s) => bitmap(s, drawPointer(name, s, palette, turn)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(2, 2);
  head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    const [x, y] = pointerHot(name, s);
    head.set([s, s], e);
    head.writeUInt16LE(x, e + 4);
    head.writeUInt16LE(y, e + 6);
    head.writeUInt32LE(images[i].length, e + 8);
    head.writeUInt32LE(at, e + 12);
    at += images[i].length;
  });
  return Buffer.concat([head, ...images]);
}

const chunk = (id, data) => {
  const head = Buffer.alloc(8);
  head.write(id, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
};

function ani(name, sizes, palette) {
  const frames = Array.from({ length: FRAMES }, (_, i) => chunk('icon', cur(name, sizes, palette, i / FRAMES)));
  const info = Buffer.alloc(36);
  [36, FRAMES, FRAMES, 0, 0, 0, 0, 3, 1].forEach((v, i) => info.writeUInt32LE(v, i * 4)); // 3 : soixantièmes de seconde par image
  return chunk('RIFF', Buffer.concat([Buffer.from('ACON'), chunk('anih', info), chunk('LIST', Buffer.concat([Buffer.from('fram'), ...frames]))]));
}

/** { rôle de Windows : { file, data } } */
export function cursorFiles(config) {
  const p = resolvePalette(normalize(config));
  return Object.fromEntries(POINTER_NAMES.map((name) => [name, pointerTurns(name)
    ? { file: `${name}.ani`, data: ani(name, [32, 48, 64], p) }
    : { file: `${name}.cur`, data: cur(name, [32, 48, 64, 96], p) }]));
}
