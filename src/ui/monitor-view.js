// btop en miniature, d'après de vraies captures : mêmes cadres, mêmes places, mêmes graphiques.
import { rgba } from '../shared/color.js';
import { monitorColors } from '../shared/monitor.js';
import { h } from './dom.js';

/** Trois façons de dessiner une courbe : des points, des blocs, ou de gros pixels tramés. */
const LOOKS = {
  braille: { step: 5, mask: 'radial-gradient(circle, #000 1.3px, transparent 1.7px) 0 100% / 5px 5px' },
  block: { step: 9, mask: null },
  tty: { step: 13, mask: 'conic-gradient(#000 25%, rgb(0 0 0 / .55) 0 50%, #000 0 75%, rgb(0 0 0 / .55) 0) 0 100% / 4px 4px' },
};

export function monitorView({ p, config: c }) {
  const m = c.monitor;
  const mine = monitorColors(m, p);
  const { step, mask } = LOOKS[m.graph];
  let seed = 5;
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const radius = m.rounded ? '8px' : 0;

  /** Une courbe qui remplit la place, en `step` pixels par colonne ; `down` : tête en bas. */
  const graph = (colors, { down, height = '100%', low = 0.12 } = {}) => {
    const n = 420;
    const points = Array.from({ length: n }, (_, i) => Math.min(1, low + 0.8 * Math.abs(Math.sin(i / 6) * chance())));
    const shape = points.map((v, i) => `${i * step}px ${100 - Math.round(v * 100)}%, ${(i + 1) * step}px ${100 - Math.round(v * 100)}%`).join(', ');
    return h('div', { style: { height, minHeight: 0, transform: down ? 'scaleY(-1)' : 'none' } }, h('div', { style: {
      height: '100%', background: `linear-gradient(to top, ${colors[0]}, ${colors[1]} 55%, ${colors[2]})`, clipPath: `polygon(0 100%, ${shape}, ${n * step}px 100%)`, ...(mask ? { mask } : {}),
    } }));
  };
  const heat = [mine.low, mine.mid, mine.high];
  const title = (text, where) => h('b', { style: { position: 'absolute', ...where, color: p.main, lineHeight: 1, whiteSpace: 'nowrap' } }, text);
  const box = (name, color, flex, kids, extra) => h('div', { style: { flex: `${flex} 1 0`, minWidth: 0, minHeight: 0, position: 'relative', border: `1px solid ${color}`, borderRadius: radius, padding: '1em 1ch .4em' } },
    title(name, { top: '-.1em', left: '1.5ch' }), extra, h('div', { style: { height: '100%', overflow: 'hidden', display: 'flex', gap: '1ch' } }, kids));
  const line = (...kids) => h('div', { style: { display: 'flex', gap: '1ch', alignItems: 'center', whiteSpace: 'nowrap', overflow: 'hidden' } }, kids);
  const text = (v, color = p.fg, flex = 'none') => h('span', { style: { color, flex, minWidth: 0, overflow: 'hidden' } }, v);
  const meter = (v, colors) => h('i', { style: { flex: '1 1 0', minWidth: '4ch', height: '.6em', background: `linear-gradient(to right, transparent ${v}%, ${p.surface} ${v}%), linear-gradient(to right, ${colors.join(', ')})` } });
  const column = (flex, kids, more) => h('div', { style: { flex: `${flex} 1 0`, minWidth: 0, overflow: 'hidden', ...more } }, kids);
  const inner = (kids) => h('div', { style: { flex: '0 1 30ch', minWidth: 0, alignSelf: 'center', maxHeight: '100%', overflow: 'hidden', border: `1px solid ${p.raised}`, borderRadius: radius, padding: '.2em 1ch' } }, kids);

  const now = new Date().toLocaleTimeString('fr');
  const cpu = () => box('¹cpu', mine.cpu, 7, [
    column(1, [graph(heat, { height: '50%' }), graph(heat, { height: '50%', down: true })]),
    inner([line(text('CPU', p.fg), meter(34, heat), text('34%', mine.low)), [22, 61, 8, 87, 35].map((v, i) => line(text(`C${i}`, p.fg), meter(v, heat), text(`${v}%`.padStart(4), v > 80 ? mine.high : v > 50 ? mine.mid : mine.low)))]),
  ], m.clock && title(now, { top: '-.1em', left: '50%', transform: 'translateX(-50%)' }));
  const mem = () => box('²mem', mine.mem, 6, [
    column(1, [line(text('Total:', p.main, 1), text('31.7 GiB', p.main)), line(text('Used', p.fg), meter(45, heat), text('14.2 GiB')), line(text('Avail', p.fg), meter(55, [p.yellow, p.magenta]), text('17.2 GiB')), line(text('Cache', p.fg), meter(52, [p.cyan, p.blue]), text('16.8 GiB'))]),
    m.disks && column(1, ['C:', 'D:'].map((d, i) => [line(text(d, p.main, 1), text(['930 GiB', '238 GiB'][i], p.main)), line(text('Free', p.fg), meter([40, 82][i], [p.green, p.cyan])), line(text('Used', p.fg), meter([60, 18][i], heat))]), { borderLeft: `1px solid ${p.raised}`, paddingLeft: '1ch' }),
  ]);
  const net = () => box('³net', mine.net, 5, [
    column(1, [graph([p.blue, p.cyan, p.green], { height: '50%', low: 0.05 }), graph([p.magenta, p.red, p.yellow], { height: '50%', down: true, low: 0.05 })]),
    inner([text('download', p.main), line(text('▼ 3.2 MiB/s')), text('upload', p.main), line(text('▲ 210 KiB/s'))]),
  ]);
  const list = [['chrome', 1240, 4.1], ['Hodag', 169, 0.8], ['dwm', 331, 1.9], ['Discord', 412, 0.6], ['explorer', 188, 0.4], ['spotify', 296, 1.2], ['yasb', 117, 0.3], ['Code', 684, 2.7], ['glazewm', 44, 0.1], ['steam', 221, 0.2]]
    .sort({ cpu: (a, b) => b[2] - a[2], memory: (a, b) => b[1] - a[1], name: (a, b) => a[0].localeCompare(b[0]) }[m.sort]);
  const proc = () => box('⁴proc', mine.proc, 1, column(1, [
    line(text(m.tree ? 'Tree:' : 'Program:', p.main, 1), text('MemB', p.main), text(' Cpu%', p.main)),
    list.flatMap((x, i) => [[x, '', i], ...(m.tree && i < 3 ? [[[x[0], Math.round(x[1] / 5), x[2] / 4], i < 2 ? '└─ ' : '└─ ', i]] : [])]).map(([[name, size, use], branch, i]) => {
      const faded = rgba(p.fg, Math.max(0.35, 1 - i * 0.08));
      return line(h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', color: mine.low, opacity: Math.max(0.45, 1 - i * 0.06) } }, h('span', { style: { color: p.dim } }, m.tree && !branch ? '[-]─' : branch && `   ${branch}`), name), text(`${size}M`.padStart(5), faded), text(use.toFixed(1).padStart(5), faded));
    }),
  ]), title(`< ${{ cpu: 'cpu lazy', memory: 'memory', name: 'program' }[m.sort]} >`, { top: '-.1em', right: '1.5ch' }));

  const has = (id) => m.boxes.includes(id);
  const left = [has('mem') && mem(), has('net') && net()].filter(Boolean);
  if (m.memBelow) left.reverse();
  const stack = (kids, flex) => h('div', { style: { flex: `${flex} 1 0`, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '.35em' } }, kids);
  const side = [left.length > 0 && stack(left, 9), has('proc') && stack(proc(), 11)].filter(Boolean);
  if (m.procLeft) side.reverse();
  const rows = [has('cpu') && cpu(), side.length > 0 && h('div', { style: { flex: '13 1 0', minHeight: 0, display: 'flex', gap: '.7ch' } }, side)].filter(Boolean);
  if (m.cpuBottom) rows.reverse();
  return h('div', { class: 'term', style: { height: '100%', display: 'flex', flexDirection: 'column', gap: '.35em', lineHeight: 1.3 } }, rows);
}
