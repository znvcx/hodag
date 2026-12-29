// Le contenu des fausses fenêtres.
import { inkOn } from '../shared/color.js';
import { LOGOS } from '../shared/model.js';
import { h } from './dom.js';
import { info } from './state.js';

export const APPS = { terminal: 'Terminal', editor: 'riz.py', files: 'Fichiers', web: 'Nouvel onglet', btop: 'btop' };

export function terminal({ p, config: c }) {
  const s = (color, text, more = {}) => h('span', { style: { color, ...more } }, text);
  const rows = [
    [s(p.main, 'toi'), s(p.dim, '@'), s(p.second, 'hodag')], [s(p.dim, '─'.repeat(28))],
    [s(p.blue, '\uf17a  Système     '), 'Windows 11'], [s(p.cyan, '\uf4bc  Processeur  '), 'Ryzen 7 9800X3D'], [s(p.green, '\u{f08ae}  Graphique   '), 'Radeon RX 9070'],
    [s(p.yellow, '\uefc5  Mémoire     '), '13.4 / 32 Go'], [s(p.magenta, '\uf017  Allumé      '), '2 h 14'], [s(p.main, '\u{f03d8}  Palette     '), p.name], [s(p.second, '\u{f07ea}  Hodag     '), info.version || ''], [' '],
    ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'].map((k) => s(p[k], '● ')),
  ];
  const caret = h('span', { class: 'caret', style: {
    width: { bar: '2px', filledBox: '1ch', underscore: '1ch', vintage: '1ch' }[c.terminal.cursor], background: p.main,
    ...(c.terminal.cursor === 'underscore' ? { height: '2px', verticalAlign: 'baseline' } : c.terminal.cursor === 'vintage' ? { height: '.45em', verticalAlign: 'baseline' } : {}),
  } });
  const prompt = {
    arrow: () => [s(p.main, '~\\projets'), s(p.dim, ' main '), s(p.green, '❯ ')],
    twoline: () => [s(p.dim, '╭─ '), s(p.main, '\uf07c ~\\projets'), s(p.second, '  \ue0a0 main'), '\n', s(p.dim, '╰─'), s(p.green, '❯ ')],
    blocks: () => [s(inkOn(p.main, p), ' \uf07c ~\\projets ', { background: p.main }), s(p.main, '\ue0b0', { background: p.second }), s(inkOn(p.second, p), ' \ue0a0 main ', { background: p.second }), s(p.second, '\ue0b0 ')],
  }[c.terminal.prompt]();
  return h('div', { class: 'term' },
    c.terminal.fetch && h('div', { class: 'fetch' }, h('div', { style: { color: p.main } }, '\n' + LOGOS[c.terminal.logo].art.join('\n')), h('div', {}, '\n', rows.map((r) => [r, '\n']))),
    '\n', prompt, caret);
}

export function editor({ p }) {
  const k = { m: p.magenta, b: p.blue, g: p.green, y: p.yellow, d: p.dim, f: p.fg, c: p.cyan, r: p.red };
  const code = ['m:from |f:pathlib |m:import |f:Path', '', 'd:# une rizière : des marches et de l’eau', 'm:def |b:terrasse|f:(pente, eau=|y:0.6|f:):', 'f:    marches = []', 'm:    for |f:i |m:in |c:range|f:(pente):',
    'f:        niveau = i ** |y:1.4', 'm:        if |f:niveau * eau > |y:3|f::', 'f:            marches.|b:append|f:(|g:"≈≈≈"|f:)', 'm:        else|f::', 'f:            marches.|b:append|f:(|g:"▁▂▃"|f:)', 'm:    return |g:"\\n"|f:.|b:join|f:(marches)', '', 'c:print|f:(|b:terrasse|f:(|y:12|f:))'];
  return h('div', { class: 'term', style: { padding: '14px 18px', lineHeight: 1.55 } }, code.map((line, i) => [
    h('span', { style: { color: p.dim } }, String(i + 1).padStart(3) + '  '),
    line && line.split('|').map((x) => h('span', { style: { color: k[x[0]] } }, x.slice(2))), '\n']));
}

export function btop({ p }) {
  let s = 5;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const box = (title, color, kids, flex = 1) => h('div', { style: { flex, border: `1px solid ${color}`, borderRadius: '6px', padding: '14px 10px 8px', position: 'relative', minHeight: 0, overflow: 'hidden' } }, h('b', { style: { position: 'absolute', top: '-1px', left: '12px', color: p.main, fontSize: '.85em' } }, title), kids);
  const graph = (a, b, c) => h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '2px', height: '100%' } }, Array.from({ length: 48 }, (_, i) => {
    const v = 0.15 + 0.75 * Math.abs(Math.sin(i / 7) * r());
    return h('i', { style: { flex: 1, height: `${v * 100}%`, background: `linear-gradient(to top, ${a}, ${b} ${60 / v}%, ${c} ${100 / v}%)` } });
  }));
  const meter = (label, v, c) => h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '5px 0' } }, h('span', { style: { width: '9ch' } }, label), h('i', { style: { flex: 1, height: '.6em', background: `linear-gradient(to right, ${c} ${v}%, ${p.surface} ${v}%)` } }), `${v}%`);
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', height: '100%', fontSize: '.92em' } },
    box('cpu', p.blue, graph(p.green, p.yellow, p.red), 1.3),
    h('div', { style: { display: 'flex', gap: '8px', flex: 1, minHeight: 0 } }, box('mémoire', p.magenta, [meter('Utilisée', 42, p.red), meter('Cache', 27, p.cyan), meter('Libre', 58, p.green)]), box('réseau', p.cyan, graph(p.blue, p.cyan, p.green))));
}

export function files({ p }) {
  const row = (icon, name, c) => h('div', { style: { padding: '9px 20px', display: 'flex', gap: '14px', fontSize: '15px' } }, h('i', { class: 'g', style: { color: p[c], fontSize: '19px' } }, icon), name);
  return h('div', { style: { padding: '12px 0' } }, [['\uf07b', 'Documents', 'yellow'], ['\uf07b', 'Images', 'yellow'], ['\uf07b', 'Musique', 'yellow'], ['\uf07b', 'Téléchargements', 'yellow'], ['\uf1c5', 'capture.png', 'magenta'], ['\uf15c', 'notes.txt', 'blue']].map((x) => row(...x)));
}

export function web({ p }) {
  return h('div', { style: { height: '100%', display: 'grid', placeContent: 'center', gap: '18px', textAlign: 'center' } }, h('b', { style: { font: "700 44px/1 Interface", color: p.main } }, new Date().toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })), h('div', { style: { width: '420px', maxWidth: '80%', margin: 'auto', padding: '13px 22px', borderRadius: '22px', background: p.surface, color: p.dim, fontSize: '15px', textAlign: 'left' } }, 'Chercher sur le web'));
}
