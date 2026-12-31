// L'étape « Moniteur » : ce qu'elle écrit pour btop, et ce qu'elle laisse tranquille.
import assert from 'node:assert/strict';
import test from 'node:test';
import { btopConf, btopTheme } from '../src/engine/generate.js';
import { keepHabits, normalize, resolvePalette } from '../src/shared/model.js';

const CONF = 'color_theme = "Default"\nshown_boxes = "cpu proc"\ngraph_symbol = "braille"\nproc_gradient = False\nupdate_ms = 2000\n';
const read = (text) => Object.fromEntries([...text.matchAll(/^(\w+) = (.*)$/gm)].map((m) => [m[1], m[2]]));

test('sans rien choisir, les réglages faits dans btop restent', () => {
  const c = read(btopConf({}, CONF));
  assert.deepEqual([c.color_theme, c.shown_boxes, c.graph_symbol, c.update_ms], ['"hodag"', '"cpu proc"', '"braille"', '1000']);
});

test('un choix écrit toute l’étape, et rien d’autre', () => {
  const mine = { monitor: { boxes: ['net', 'cpu'], graph: 'block', rounded: true, clock: false, sort: 'memory', tree: true, speed: 2500 } };
  const c = read(btopConf(mine, CONF));
  assert.equal(c.shown_boxes, '"cpu net"');
  assert.deepEqual([c.graph_symbol, c.rounded_corners, c.clock_format, c.proc_sorting, c.proc_tree, c.update_ms], ['"block"', 'True', '""', '"memory"', 'True', '2500']);
  assert.equal(c.proc_gradient, 'False', 'un réglage que Hodag ne propose pas');
  assert.equal(btopConf(mine, btopConf(mine, CONF)), btopConf(mine, CONF), 'stable');
  assert.equal(read(btopConf({}, btopConf(mine, CONF), mine)).shown_boxes, '"cpu mem net proc"', 'revenir au départ s’écrit aussi');
});

test('les couleurs suivent la palette, sauf celles qu’on choisit', () => {
  const p = resolvePalette(normalize({ palette: 'nord' }));
  const t = btopTheme({ palette: 'nord', monitor: { colors: { cpu: '#ABCDEF', high: 'rouge' } } });
  assert.match(t, /theme\[cpu_box\]="#abcdef"/);
  assert.ok(t.includes(`theme[cpu_end]="${p.red}"`) && t.includes(`theme[mem_box]="${p.magenta}"`));
});

test('un moniteur abîmé redevient sain, et change de couleurs avec le décor seulement', () => {
  const d = normalize({}).monitor;
  for (const monitor of [null, 'x', [], { boxes: [] }, { boxes: ['toString', '" \n'] }, { graph: 'constructor', speed: 'a', colors: 5 }]) assert.deepEqual(normalize({ monitor }).monitor, d);
  const now = normalize({ monitor: { boxes: ['cpu'], colors: { cpu: '#111111' } } });
  const next = keepHabits(normalize({ monitor: { boxes: ['mem'], colors: { cpu: '#222222' } } }), now).monitor;
  assert.deepEqual([next.boxes, next.colors.cpu], [['cpu'], '#222222']);
});
