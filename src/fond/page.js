// Un écran : dessine la scène reçue, et passe en fondu de l'une à l'autre.
import { Live, Motion, calmRate } from '../shared/live.js';
import { resolvePalette } from '../shared/model.js';
import { Quality } from './view.js';

let live = null;
const born = performance.now() - (Date.now() % 21600000);
let pace = 1; // 0 : fond caché, à l'arrêt ; 0,5 : il n'en reste que des bandes
const rate = () => calmRate(live.wallpaper) * (pace || 1);
const motion = new Motion((now, pan) => paint((now - born) / 1000, pan), rate);
motion.pan = motion.goal = 0; // au milieu, en attendant de savoir quel bureau est affiché

let quality = new Quality();
let probe = null; // la mesure en cours
let count = 0;
/** Une image. De temps en temps, on demande à la carte graphique combien elle lui a coûté. */
function paint(time, pan) {
  const { gl } = live;
  const ext = live.timer;
  if (probe?.gl === gl && gl.getQueryParameter(probe.query, gl.QUERY_RESULT_AVAILABLE)) {
    const ms = gl.getQueryParameter(probe.query, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(probe.query);
    probe = null;
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && quality.add(ms, calmRate(live.wallpaper))) live.resize(quality.scale);
  }
  const measure = ext && probe?.gl !== gl && ++count % 12 === 0;
  if (measure) { probe = { gl, query: gl.createQuery() }; gl.beginQuery(ext.TIME_ELAPSED_EXT, probe.query); }
  live.frame(time, pan);
  if (measure) gl.endQuery(ext.TIME_ELAPSED_EXT);
}

let turn = 0;
async function show({ config, image }) {
  const mine = ++turn;
  const picture = image ? await createImageBitmap(new Blob([image])) : null;
  if (mine !== turn) return;
  const canvas = document.createElement('canvas');
  const next = new Live(canvas);
  next.set(config.wallpaper, resolvePalette(config), Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio), picture);
  next.timer = next.gl.getExtension('EXT_disjoint_timer_query_webgl2');
  quality = new Quality(); // chaque scène a son propre coût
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
  motion.pause(!pace);
  requestAnimationFrame(() => requestAnimationFrame(() => fond.painted()));
}

fond.on('scene', (s) => show(s).catch((e) => fond.failed(e.message)));
fond.on('pan', (v) => motion.slide(v));
fond.on('pace', (v) => { pace = v; motion.pause(!v || !live); if (live) motion.wake(); });
fond.ready();
