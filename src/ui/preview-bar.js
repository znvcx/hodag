// La fausse barre : mêmes mesures et mêmes couleurs que les styles écrits pour YASB.
import { inkOn, mix, onColor, rgba } from '../shared/color.js';
import { BARE, FONTS, HEATED, SELF_DRAWN, SHORT, TINT, WIDGETS, WORKSPACE_STYLES, iconSize, pills, vivid } from '../shared/model.js';
import { h } from './dom.js';
import { APPS } from './preview-apps.js';

/** `view` : l'aperçu, pour son rice, ses couleurs et l'état de ses bureaux. */
export function bar(view, r) {
  const { config: c } = view;
  const b = c.bar;
  const p = onColor(view.p, b.color);
  const a = b.opacity / 100;
  const rad = Math.min(b.radius, b.height / 2);
  const bg = rgba(p.bg, a);
  const el = h('div', { class: 'dbar', style: {
    left: `${r.x}px`, width: `${r.w}px`, top: `${r.y}px`, height: `${b.height}px`, fontSize: `${b.fontSize}px`, fontFamily: b.font === 'ui' ? `'Segoe UI Variable Text', 'Segoe UI', '${FONTS[c.font].propo}'` : `'${FONTS[c.font].propo}'`, fontWeight: b.font === 'ui' ? 600 : 700, color: p.fg,
    background: ['floating', 'solid', 'blocks'].includes(b.shape) ? bg : 'none', borderRadius: b.shape === 'floating' ? `${rad}px` : 0, overflow: b.shape === 'islands' ? 'visible' : 'hidden',
    ...(b.shape === 'floating' ? { boxShadow: `inset 0 0 0 1px ${rgba(p.raised, Math.max(0.3, a))}` } : {}),
    ...(b.shape === 'islands' ? { [b.position === 'top' ? 'borderTop' : 'borderBottom']: `4px solid ${bg}` } : {}),
    ...(b.blur && ['floating', 'solid'].includes(b.shape) ? { backdropFilter: 'blur(18px)' } : {}),
  } });
  for (const [i, z] of ['left', 'center', 'right'].entries()) {
    const isle = b.shape === 'islands' && b[z].length;
    const q = Math.min(16, (b.height - 4) / 2);
    const [t, bt] = b.position === 'top' ? [0, `${q}px`] : [`${q}px`, 0];
    el.append(h('div', {}, h('div', { style: { display: 'flex', alignItems: 'stretch', overflow: 'hidden', ...(i === 1 ? { justifyContent: 'center' } : {}), ...(isle ? {
      background: bg, padding: '0 10px', borderRadius: i === 0 ? `0 ${t} ${bt} 0` : i === 2 ? `${t} 0 0 ${bt}` : `${t} ${t} ${bt} ${bt}`,
    } : {}) } }, (b.shape === 'pills' ? pills(b[z]) : b[z].map((id) => [id])).map((ids) => (ids.length > 1 ? group(view, ids) : widget(view, ids[0]))))));
  }
  return el;
}

/** Le contour d'une pilule. */
const bubble = (b, p) => ({ background: rgba(p.bg, b.opacity / 100), borderRadius: `${Math.min(b.radius, (b.height - 4) / 2)}px`, margin: '2px 3px', boxShadow: `inset 0 0 0 1px ${rgba(p.raised, Math.max(0.35, (b.opacity / 100) * 0.7))}` });
const group = (view, ids) => h('div', { style: { display: 'flex', alignItems: 'stretch', padding: '0 4px', ...bubble(view.config.bar, onColor(view.p, view.config.bar.color)) } }, ids.map((id) => widget(view, id, true)));

function widget(view, id, inside = false) {
  const { config: c, wm } = view;
  const b = c.bar;
  const p = onColor(view.p, b.color);
  if (WIDGETS[id].needsTiling && !c.windows.tiling) return null;
  const color = p[TINT[id]];
  const solid = b.shape === 'blocks' && !SELF_DRAWN.includes(id);
  const quiet = id === 'home' ? p.main : [...BARE, 'power', 'systray'].includes(id) ? p.fg : mix(p.dim, p.fg, 0.35);
  const ink = solid ? inkOn(color, p) : vivid(b) ? color : quiet;
  const inner = b.shape === 'pills' ? Math.min(b.radius, (b.height - 4) / 2) : Math.max(0, Math.min(b.radius, b.height / 2) - 4);
  const box = { padding: `0 ${inside ? 8 : ['pills', 'blocks'].includes(b.shape) ? 12 : 9}px`, ...(solid ? { background: color, color: ink } : {}), ...(b.shape === 'pills' && !inside ? bubble(b, p) : {}) };
  const glyph = `'${FONTS[c.font].propo}'`;
  const icon = (g) => h('span', { class: 'i', style: { color: ink, fontFamily: glyph, fontWeight: 400, fontSize: `${iconSize(b)}px` } }, g);
  const text = { clock: new Date().toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' }), weather: '4°', cpu: '17%', memory: '42%', gpu: '27%', volume: '60%', network: '3.2 MB/s', battery: '84%', notifications: '2', timer: '25:00', todo: '3', media: 'Nightcall · Kavinsky' }[id];
  if (id === 'workspaces') {
    const { labels } = WORKSPACE_STYLES[b.workspaces];
    const chip = b.shape === 'blocks' ? 0 : Math.min(inner, 10);
    return h('div', { class: 'w', style: { ...box, gap: '2px' } }, wm.spaces.map((_, i) => {
      const n = wm.windows(i).length;
      const on = i === wm.current;
      if (i > 4 && !n && !on) return null;
      const was = i === (view.lastWs ?? wm.current);
      // Part de la forme précédente, puis glisse vers la nouvelle, comme la vraie barre.
      const glide = (el, from, to) => { Object.assign(el.style, was ? to : from); if (was !== on) requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(el.style, on ? to : from))); return el; };
      if (!labels) {
        const d = Math.max(6, Math.round(b.height * 0.22));
        return glide(h('span', { class: 'ws', style: { height: `${d}px`, borderRadius: `${d / 2}px`, margin: '0 3px' } }), { width: `${d}px`, background: n ? p.dim : p.raised }, { width: `${d * 3}px`, background: p.main });
      }
      return glide(h('span', { class: 'ws', style: {
        ...(b.workspaces === 'icons' ? { fontFamily: glyph, fontSize: `${iconSize(b)}px`, fontWeight: 400 } : {}), height: `${b.shape === 'blocks' ? b.height : b.height - 14}px`, borderRadius: `${chip}px`,
      } }, labels[i]), { padding: '0 9px', color: n ? p.fg : p.dim, background: 'transparent' }, { padding: '0 18px', color: inkOn(p.main, p), background: p.main });
    }));
  }
  if (id === 'title') return h('div', { class: 'w', style: { ...box, fontWeight: 400 } }, wm.focused ? APPS[wm.focused.app] : '');
  if (id === 'taskbar') return h('div', { class: 'w', style: { ...box, gap: '4px' } }, wm.windows().map((x) => h('span', { style: { padding: '4px 8px', borderRadius: '6px', color: p.fg, background: x === wm.focused ? rgba(p.main, 0.3) : 'none' } }, { terminal: '\uf489', editor: '\uf121', files: '\uf07b', web: '\uf0ac', btop: '\uf080' }[x.app])));
  if (id === 'visualizer') {
    const hh = Math.max(12, Math.round(b.height * 0.45));
    return h('div', { class: 'w', style: box }, h('div', { class: 'viz', style: { height: `${hh}px` } }, Array.from({ length: 18 }, (_, i) => h('i', { style: { height: `${35 + 65 * Math.abs(Math.sin(i * 1.9))}%`, background: `linear-gradient(to top, ${p.main}, ${p.second})` } }))));
  }
  const gauge = { cpu: 17, memory: 42, gpu: 27 }[id];
  if (gauge) {
    const s = Math.min(22, Math.round(b.height * 0.5)) - 4;
    const ring = b.gauges !== 'number' && h('i', { class: 'ring', style: { width: `${s}px`, height: `${s}px`, background: `conic-gradient(${solid || vivid(b) ? ink : p.main} ${gauge}%, ${solid ? mix(color, ink, 0.3) : p.raised} 0)` } });
    return h('div', { class: 'w', style: box }, ring, h('span', { style: { color: ink, fontSize: `${Math.max(10, b.fontSize - 2)}px`, fontWeight: 600 } }, SHORT[id]), b.gauges === 'ring' ? null : h('span', { style: { minWidth: `${b.fontSize * 2.1}px` } }, text),
      b.temps && HEATED.includes(id) && h('span', { style: { minWidth: `${b.fontSize * 2.1}px`, color: solid ? ink : mix(p.dim, p.fg, 0.35) } }, { cpu: '54°', gpu: '47°' }[id]));
  }
  if (id === 'clock') return h('div', { class: 'w', style: { ...box, fontSize: `${b.fontSize + 2}px` } }, text);
  return h('div', { class: 'w', style: box }, icon(WIDGETS[id].icon), text);
}
