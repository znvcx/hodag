// btop, le moniteur système : son thème, et les réglages choisis à l'étape « Moniteur ».
import { isDeepStrictEqual } from 'node:util';
import { normalize, resolvePalette } from '../../shared/model.js';
import { MONITOR_DEFAULTS, monitorColors } from '../../shared/monitor.js';

export function btopTheme(config) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const mine = monitorColors(c.monitor, p);
  const t = {
    main_bg: '', main_fg: p.fg, title: p.main, hi_fg: p.main, selected_bg: p.raised, selected_fg: p.fg, inactive_fg: p.dim, proc_misc: p.second, graph_text: p.fg, meter_bg: p.surface,
    cpu_box: mine.cpu, mem_box: mine.mem, net_box: mine.net, proc_box: mine.proc, div_line: p.raised,
  };
  const ramp = (k, a, b, d) => Object.assign(t, { [`${k}_start`]: a, [`${k}_mid`]: b, [`${k}_end`]: d });
  for (const k of ['temp', 'cpu', 'used', 'process']) ramp(k, mine.low, mine.mid, mine.high);
  ramp('free', p.green, p.green, p.cyan); ramp('cached', p.cyan, p.cyan, p.blue); ramp('available', p.yellow, p.yellow, p.magenta);
  ramp('download', p.blue, p.cyan, p.green); ramp('upload', p.magenta, p.red, p.yellow);
  return '# Écrit par Hodag\n' + Object.entries(t).map(([k, v]) => `theme[${k}]="${v}"`).join('\n') + '\n';
}

const untouched = (monitor) => isDeepStrictEqual({ ...monitor, colors: null }, { ...MONITOR_DEFAULTS, colors: null });

/**
 * btop.conf avec nos réglages. Tous les autres restent : btop a son propre menu.
 * Tant que l'étape « Moniteur » n'a pas servi, ce que l'utilisateur a réglé dans ce menu reste aussi. `previous` : le rice déjà en place.
 */
export function btopConf(config, text, previous) {
  const { monitor: m } = normalize(config);
  const yes = (v) => (v ? 'True' : 'False');
  const lines = { color_theme: '"hodag"', theme_background: 'False' };
  if (!untouched(m) || !untouched(normalize(previous).monitor)) {
    Object.assign(lines, {
      shown_boxes: `"${m.boxes.join(' ')}"`, show_disks: yes(m.disks), cpu_bottom: yes(m.cpuBottom), proc_left: yes(m.procLeft), mem_below_net: yes(m.memBelow),
      graph_symbol: `"${m.graph}"`, rounded_corners: yes(m.rounded), clock_format: m.clock ? '"%X"' : '""',
      proc_sorting: { cpu: '"cpu lazy"', memory: '"memory"', name: '"program"' }[m.sort], proc_tree: yes(m.tree),
    });
  }
  lines.update_ms = String(m.speed);
  for (const [k, v] of Object.entries(lines)) {
    const known = new RegExp(`^${k} *=.*$`, 'm');
    text = known.test(text) ? text.replace(known, () => `${k} = ${v}`) : `${text}\n${k} = ${v}`;
  }
  return text;
}
