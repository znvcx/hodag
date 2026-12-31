// Le contenu des fausses fenêtres.
import { inkOn, mix } from '../shared/color.js';
import { FOLDER, KINDS } from '../shared/explorers.js';
import { FONTS } from '../shared/model.js';
import { h } from './dom.js';
import { logoView } from './logo-view.js';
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
    c.terminal.fetch && h('div', { class: 'fetch' }, h('div', {}, '\n', logoView(c.terminal, p)), h('div', {}, '\n', rows.map((r) => [r, '\n']))),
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

/** Yazi, tel qu'il s'ouvre avec nos réglages : le dossier parent, le dossier ouvert, l'aperçu du fichier choisi. */
function yazi({ p, config: c }) {
  const row = ({ icon, color }, name, size = '', bg = null) => h('div', { style: { display: 'flex', gap: '1ch', padding: '0 1ch', borderRadius: '1em', color: color === FOLDER.color ? p.main : p.fg, background: bg || 'none', fontWeight: bg === p.raised ? 700 : 400 } },
    h('span', { style: { color: p[color] } }, icon), h('span', { style: { flex: 1, overflow: 'hidden' } }, name), size);
  const dir = (name, icon = FOLDER.icon) => [{ icon, color: FOLDER.color }, name];
  const column = (flex, kids, last) => h('div', { style: { flex: `${flex} 1 0`, minWidth: 0, overflow: 'hidden', padding: '0 .5ch', borderRight: last ? 0 : `1px solid ${p.raised}` } }, kids);
  const pill = (text, right) => h('span', { style: { background: p.main, color: inkOn(p.main, p), fontWeight: 700, padding: '0 1.5ch', borderRadius: '1em', marginLeft: right ? 'auto' : 0 } }, text);
  // L'image choisie : un petit paysage aux couleurs de la palette.
  const image = h('div', { style: { aspectRatio: '4/3', position: 'relative', overflow: 'hidden', background: `linear-gradient(${p.surface}, ${p.magenta})` } },
    h('i', { style: { position: 'absolute', left: '58%', top: '18%', width: '22%', aspectRatio: '1', borderRadius: '50%', background: p.yellow } }),
    [[p.green, '56%', '-14%'], [p.blue, '72%', '18%']].map(([background, top, left]) => h('i', { style: { position: 'absolute', top, left, width: '110%', height: '80%', borderRadius: '50%', background } })));
  return h('div', { class: 'term', style: { height: '100%', display: 'flex', flexDirection: 'column', fontFamily: `'${FONTS[c.font].mono}'` } },
    h('b', { style: { color: p.main } }, '~\\Pictures'),
    h('div', { style: { flex: 1, minHeight: 0, display: 'flex' } },
      column(2, [row(...dir('Desktop', '\uf108')), row(...dir('Documents', '\uf07c')), row(...dir('Downloads', '\uf019')), row(...dir('Music', '\uf001')), row(...dir('Pictures', '\uf03e'), '', p.surface), row(...dir('Videos', '\uf008'))]),
      column(4, [row(...dir('Captures'), '12'), row(...dir('Vacances'), '48'), row(KINDS.image, 'coucher.png', '2,1M', p.raised), row(KINDS.image, 'lagon.jpg', '3,4M'), row(KINDS.video, 'plage.mp4', '86M'), row(KINDS.archive, 'photos.zip', '140M'), row(KINDS.text, 'notes.txt', '1,2K')]),
      column(4, image, true)),
    h('div', { style: { display: 'flex', gap: '1ch' } }, pill('NOR'), h('span', { style: { overflow: 'hidden' } }, '2,1M  coucher.png'), pill('3/7', true)));
}

/** superfile avec nos réglages : dossiers et disques à gauche, le panneau ouvert, l'aperçu en gros pixels, et les trois cadres du bas. */
function superfile({ p, config: c }) {
  const line = (icon, name, color = p.fg) => h('div', { style: { display: 'flex', gap: '1ch', padding: '0 1ch', whiteSpace: 'nowrap', overflow: 'hidden' } }, h('span', { style: { color } }, icon), name);
  const title = (text) => h('b', { style: { display: 'block', color: p.main, padding: '0 1ch', margin: '.4em 0' } }, text);
  const file = (kind, name, on) => h('div', { style: { display: 'flex', gap: '1ch', whiteSpace: 'nowrap', overflow: 'hidden', color: on ? p.main : p.fg } }, h('span', { style: { width: '1ch', color: p.main } }, on ? '\uf054' : ''), h('span', { style: { color: p[kind.color] } }, kind.icon), name);
  const box = (text, rows) => h('div', { style: { flex: '1 1 0', minWidth: 0, border: `1px solid ${p.dim}`, borderRadius: '6px', padding: '.8em 1ch .3em', position: 'relative' } },
    h('span', { style: { position: 'absolute', top: '-.8em', left: '2ch', color: p.dim } }, text), rows.map((r) => h('div', { style: { overflow: 'hidden', whiteSpace: 'nowrap' } }, r)));
  // Un paysage de 16 × 10 carrés aux couleurs de la palette.
  const pixel = (i) => {
    const x = i % 16;
    const y = Math.floor(i / 16);
    if ((x - 11) ** 2 + (y - 2.5) ** 2 < 5) return p.yellow;
    if (y > 7 + Math.sin(x / 3)) return p.blue;
    return y > 5 + Math.cos(x / 4) ? p.green : y > 2 ? p.magenta : p.raised;
  };
  const image = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', aspectRatio: '16/10' } }, Array.from({ length: 160 }, (_, i) => h('i', { style: { background: pixel(i) } })));
  return h('div', { class: 'term', style: { height: '100%', display: 'flex', flexDirection: 'column', gap: '1.1em', fontFamily: `'${FONTS[c.font].mono}'` } },
    h('div', { style: { flex: 1, minHeight: 0, display: 'flex', gap: '1ch', overflow: 'hidden' } },
      h('div', { style: { flex: '2 1 0', minWidth: 0 } }, title('\uf07b superfile'), line('\u{f02dc}', 'Home'), line('\u{f01c4}', 'Desktop'), line('\u{f03d4}', 'Downloads'), line('\u{f02e9}', 'Pictures'), title('\u{f11f0} Disks'), line('\u{f11f0}', 'C:'), line('\u{f11f0}', 'D:')),
      h('div', { style: { flex: '4 1 0', minWidth: 0, border: `1px solid ${p.main}`, borderRadius: '6px', overflow: 'hidden' } },
        h('div', { style: { color: p.main, borderBottom: `1px solid ${p.main}`, padding: '.2em 1ch', marginBottom: '.3em' } }, '\uf07b ~\\Pictures'),
        file(FOLDER, 'Captures'), file(FOLDER, 'Vacances'), file(KINDS.image, 'coucher.png', true), file(KINDS.image, 'lagon.jpg'), file(KINDS.video, 'plage.mp4'), file(KINDS.archive, 'photos.zip'), file(KINDS.text, 'notes.txt')),
      h('div', { style: { flex: '4 1 0', minWidth: 0 } }, image)),
    h('div', { style: { display: 'flex', gap: '1ch' } }, box('Processes', ['No processes running']), box('Metadata', ['Name  coucher.png', 'Size  2.10 MiB']), box('Clipboard', ['No content'])));
}

/** Sigma à nos couleurs : le rail d'icônes, l'onglet, le chemin et la liste détaillée. */
function sigma({ p }) {
  const glyph = (icon, on) => h('i', { class: 'g', style: { color: on ? p.main : p.dim, fontSize: '17px' } }, icon);
  const cell = (flex, text, color = p.dim) => h('span', { style: { flex: `${flex} 1 0`, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', color } }, text);
  const row = (kind, name, size, date) => h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', padding: '8px 14px', borderBottom: `1px solid ${p.raised}` } },
    h('i', { class: 'g', style: { color: p[kind.color], fontSize: '17px', width: '20px' } }, kind.icon), cell(5, name, p.fg), cell(2, size), cell(3, date));
  return h('div', { style: { height: '100%', display: 'flex', fontSize: '13.5px', background: p.bg } },
    h('div', { style: { width: '44px', flex: 'none', margin: '6px', borderRadius: '8px', background: p.surface, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '14px 0' } },
      glyph('\uf015'), glyph('\uf07c', true), glyph('\uf02e'), glyph('\uf013'), glyph('\uf1f8')),
    h('div', { style: { flex: 1, minWidth: 0, overflow: 'hidden', padding: '10px 8px 0 0' } },
      h('div', { style: { display: 'inline-block', padding: '5px 34px 5px 12px', border: `1px solid ${p.main}`, borderRadius: '8px', color: p.fg, background: mix(p.bg, p.main, 0.18) } }, 'Images'),
      h('div', { style: { display: 'flex', gap: '18px', alignItems: 'center', margin: '10px 0', padding: '0 8px', color: p.fg } }, '←', '→', '↑', h('span', { style: { flex: 1, padding: '6px 12px', border: `1px solid ${p.raised}`, borderRadius: '8px', color: p.dim } }, 'C:  ›  Users  ›  Images')),
      h('div', { style: { display: 'flex', gap: '12px', padding: '7px 14px 7px 46px', borderBlock: `1px solid ${p.raised}`, fontWeight: 700 } }, cell(5, 'NOM'), cell(2, 'TAILLE'), cell(3, 'MODIFIÉ')),
      row({ icon: FOLDER.icon, color: 'yellow' }, 'Captures', '24 MB', 'Hier à 10:35'), row({ icon: FOLDER.icon, color: 'yellow' }, 'Vacances', '1.2 GB', '21 mai 2026'),
      row(KINDS.image, 'coucher.png', '2.1 MB', 'il y a 3 min'), row(KINDS.image, 'lagon.jpg', '3.4 MB', '21 mai 2026'), row(KINDS.video, 'plage.mp4', '86 MB', '20 mai 2026'), row(KINDS.archive, 'photos.zip', '140 MB', '2 avr. 2026')));
}

const OWN = { yazi, superfile, sigma };

export function files({ p, config }) {
  const own = OWN[config.explorer];
  if (own) return own({ p, config });
  const row = (icon, name, c) => h('div', { style: { padding: '9px 20px', display: 'flex', gap: '14px', fontSize: '15px' } }, h('i', { class: 'g', style: { color: p[c], fontSize: '19px' } }, icon), name);
  return h('div', { style: { padding: '12px 0' } }, [['\uf07b', 'Documents', 'yellow'], ['\uf07b', 'Images', 'yellow'], ['\uf07b', 'Musique', 'yellow'], ['\uf07b', 'Téléchargements', 'yellow'], ['\uf1c5', 'capture.png', 'magenta'], ['\uf15c', 'notes.txt', 'blue']].map((x) => row(...x)));
}

export function web({ p }) {
  return h('div', { style: { height: '100%', display: 'grid', placeContent: 'center', gap: '18px', textAlign: 'center' } }, h('b', { style: { font: "700 44px/1 Interface", color: p.main } }, new Date().toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })), h('div', { style: { width: '420px', maxWidth: '80%', margin: 'auto', padding: '13px 22px', borderRadius: '22px', background: p.surface, color: p.dim, fontSize: '15px', textAlign: 'left' } }, 'Chercher sur le web'));
}
