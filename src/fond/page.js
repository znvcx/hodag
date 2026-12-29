// Un écran : dessine la scène reçue, et passe en fondu de l'une à l'autre.
import { Live, Motion, calmRate } from '../shared/live.js';
import { resolvePalette } from '../shared/model.js';

let live = null;
const born = performance.now() - (Date.now() % 21600000);
const motion = new Motion((now, pan) => live.frame((now - born) / 1000, pan), () => calmRate(live.wallpaper));
motion.pan = motion.goal = 0; // au milieu, en attendant de savoir quel bureau est affiché
let hidden = false;

let turn = 0;
async function show({ config, image }) {
  const mine = ++turn;
  const picture = image ? await createImageBitmap(new Blob([image])) : null;
  if (mine !== turn) return;
  const canvas = document.createElement('canvas');
  const next = new Live(canvas);
  next.set(config.wallpaper, resolvePalette(config), Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio), picture);
  next.frame((performance.now() - born) / 1000, motion.pan);
  // La carte graphique a été réinitialisée (pilote, veille) : on redessine tout.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (live === next) show({ config, image }).catch((x) => fond.failed(x.message)); });
  const old = live;
  if (old) canvas.style.opacity = 0;
  document.body.append(canvas);
  live = next;
  if (old) {
    canvas.getBoundingClientRect();
    canvas.style.opacity = 1;
    setTimeout(() => { old.canvas.remove(); old.gl.getExtension('WEBGL_lose_context')?.loseContext(); }, 1000);
  }
  motion.pause(hidden);
  requestAnimationFrame(() => requestAnimationFrame(() => fond.painted()));
}

fond.on('scene', (s) => show(s).catch((e) => fond.failed(e.message)));
fond.on('pan', (v) => motion.slide(v));
fond.on('pause', (v) => { hidden = v; motion.pause(v || !live); });
fond.ready();
