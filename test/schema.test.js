// Vérifie les configs générées pour toutes les ambiances et de nombreux tirages au sort.
// Schéma officiel : test/yasb-schema.json (YASB 2.1.0).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { load } from 'js-yaml';
import * as gen from '../src/engine/generate.js';
import { contrast, onColor } from '../src/shared/color.js';
import { AMBIANCES, fromAmbiance, randomize } from '../src/shared/ambiances.js';
import { APP_TITLE, WIDGETS, barEdge, barFor, iconSize, keepHabits, lightZones, normalize, pills, resolvePalette, vivid, wallpaperFor, withoutLocalImages } from '../src/shared/model.js';
import { PALETTES } from '../src/shared/palettes.js';
import { KEYS, MODS, comboLabel, refusal, shortcuts } from '../src/shared/shortcuts.js';

const schema = JSON.parse(readFileSync(new URL('./yasb-schema.json', import.meta.url), 'utf8'));
const validate = new Ajv({ strict: false, allErrors: false, logger: false }).compile(schema);
let dice = 1;
const rand = () => ((dice = (dice * 48271) % 2147483647) / 2147483647);
const all = Object.keys(WIDGETS);
const configs = [
  ...AMBIANCES.map(fromAmbiance), ...Array.from({ length: 60 }, () => randomize(rand)),
  normalize({ bar: { left: all, center: [], right: [] } }), normalize({ bar: { left: [], center: [], right: [] } }),
  normalize({ bar: { color: '#f5e6c8', menuColor: '#3a1d4d', menuOpacity: 70, opacity: 40, blur: true } }), normalize({ palette: 'latte', bar: { color: '#101010', shape: 'blocks' } }),
  ...['floating', 'solid', 'pills', 'blocks', 'islands'].map((shape) => normalize({ bar: { shape, temps: true, others: 'own', left: all, center: [], right: [], side: { left: ['cpu'], center: ['gpu'], right: [] } } })),
  normalize({ bar: { enabled: false }, windows: { tiling: false } }),
  normalize({ bar: { others: 'own', side: { position: 'bottom', left: all, center: [], right: [] } } }),
];
const two = [{ x: -1440, y: -867, primary: false }, { x: 0, y: 0, primary: true }];

test('la config YASB respecte le schéma officiel', () => {
  for (const c of configs) {
    const ok = validate(load(gen.yasbConfig(c)));
    assert.ok(ok, `${c.name}: ${JSON.stringify(validate.errors?.slice(0, 4))}`);
  }
});

test('la config GlazeWM est un YAML valide, sans raccourci en double', () => {
  for (const c of configs) {
    const y = load(gen.glazewm(c, two));
    const keys = y.keybindings.flatMap((k) => k.bindings);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(y.workspaces.length, 9);
    assert.equal(y.workspaces[0].bind_to_monitor, 1, 'le bureau 1 va sur l’écran principal');
    assert.equal(y.workspaces[5].bind_to_monitor, 0);
  }
});

test('un navigateur s’ouvre rangé sous la barre, sauf règle contraire', () => {
  const { window_rules: rules } = load(gen.glazewm({ windows: { rules: [{ app: 'chrome', do: 'float' }] } }, two));
  const tile = rules.findIndex((r) => r.commands[0] === 'set-tiling');
  assert.deepEqual(rules[tile].on, ['manage'], 'à l’ouverture seulement : F11 reste libre');
  assert.ok(tile < rules.findIndex((r) => r.commands[0].startsWith('set-floating')), 'le choix de l’utilisateur passe après');
});

test('le terminal n’est jamais pris pour la fenêtre de l’application', () => {
  const [ignore] = load(gen.glazewm({}, two)).window_rules;
  const says = (m, v) => !m || (m.equals !== undefined ? m.equals === v : m.regex ? new RegExp(m.regex.replace('(?i)', ''), 'i').test(v) : !new RegExp(m.not_regex).test(v));
  const ignored = (process, title, cls) => ignore.match.some((m) => says(m.window_process, process) && says(m.window_title, title) && says(m.window_class, cls));
  for (const { name } of JSON.parse(gen.terminalFragment({})).profiles) assert.equal(ignored('WindowsTerminal', name, 'CASCADIA_HOSTING_WINDOW_CLASS'), false, name);
  for (const app of ['Hodag', 'electron']) {
    assert.ok(ignored(app, 'Hodag', 'Chrome_WidgetWin_1'), 'le fond animé et l’aide-mémoire restent libres');
    assert.equal(ignored(app, APP_TITLE, 'Chrome_WidgetWin_1'), false, 'l’application se range comme les autres');
  }
  assert.ok(ignored('Hodag', 'Hodag, fond', 'Chrome_WidgetWin_1'));
  assert.match(readFileSync(new URL('../src/ui/index.html', import.meta.url), 'utf8'), new RegExp(`<title>${APP_TITLE}</title>`));
});

test('chaque règle de style est refermée et sans valeur manquante', () => {
  for (const c of configs) {
    const css = gen.yasbStyles(c);
    assert.equal(css.split('{').length, css.split('}').length);
    assert.doesNotMatch(css, /undefined|NaN|null/, c.name);
    if (c.bar.enabled) assert.match(css, /transition: /);
  }
});

test('les réglages d’avant la version 1.1 gagnent les nouveautés', () => {
  const c = normalize({ wallpaper: { kind: 'ridges' }, bar: { shape: 'pills' } });
  assert.deepEqual([c.wallpaper.animate, c.wallpaper.deep, c.bar.font, c.bar.gauges, c.bar.autohide], [true, false, 'ui', 'both', false]);
});

test('les boutons « Recherche » et « Configurer » sont ajoutés une seule fois', () => {
  const where = (c, id = 'setup') => ['left', 'center', 'right'].flatMap((z) => c.bar[z]).filter((x) => x === id).length;
  const old = normalize({ v: 1, bar: { left: ['home'], center: ['clock'], right: ['cpu', 'power', 'systray'] } });
  assert.deepEqual(old.bar.right, ['cpu', 'launcher', 'help', 'setup', 'power', 'systray']);
  assert.deepEqual(normalize({ v: 2, bar: { left: [], center: [], right: ['cpu', 'power'] } }).bar.right, ['cpu', 'power', 'launcher', 'help'], 'sans « Configurer », les autres se mettent au bout');
  const removed = normalize({ ...old, bar: { ...old.bar, right: ['cpu', 'power'] } });
  assert.equal(where(removed) + where(removed, 'launcher') + where(removed, 'help'), 0, 'retirés, ils ne reviennent pas');
  for (const a of AMBIANCES) for (const id of ['setup', 'launcher', 'help']) assert.equal(where(fromAmbiance(a), id), 1, `${a.name} ${id}`);
});

const bound = (c) => load(gen.glazewm(c, two)).keybindings;
const keysFor = (c, command) => bound(c).filter((k) => k.commands[0].startsWith(command)).flatMap((k) => k.bindings);
const magic = (c) => load(gen.yasbConfig(c)).widgets.launcher.options.keybindings.map((k) => k.keys);

test('la touche principale emmène tous les raccourcis', () => {
  for (const mod of Object.keys(MODS)) {
    const c = normalize({ mod });
    assert.ok(shortcuts(c).every((s) => !s.clash && s.binds.length), mod);
    const start = { alt: /^alt\+/, 'ctrl+alt': /^lctrl\+lalt\+/, 'lwin+alt': /^lwin\+alt\+/ }[mod];
    for (const k of bound(c).flatMap((x) => x.bindings)) assert.match(k, start);
  }
  assert.deepEqual(magic(normalize({ mod: 'lwin+alt' })), ['win+alt+space']);
  assert.deepEqual(magic(normalize({})), ['alt+space']);
});

test('chaque raccourci peut changer de touches', () => {
  const c = normalize({ keys: { close: 'ctrl+alt+x', workspace: 'lwin+alt+digits', launcher: 'ctrl+shift+page_up', btop: '', terminal: 'f9' } });
  assert.deepEqual(keysFor(c, 'close'), ['lctrl+lalt+x']);
  assert.equal(keysFor(c, 'focus --workspace').filter((k) => k.startsWith('lwin+alt+')).length, 9);
  assert.deepEqual(magic(c), ['ctrl+shift+pageup']);
  assert.ok(!gen.glazewm(c, two).includes('-p "Hodag moniteur"'));
  assert.deepEqual(comboLabel(shortcuts(c).find((s) => s.id === 'terminal')), ['F9']);
  assert.deepEqual(normalize(c), c, 'normalize est stable');
  assert.deepEqual(normalize({ ...c, keys: { close: null } }).keys, {}, 'null rend la touche d’origine');
});

test('deux raccourcis ne se partagent jamais une touche', () => {
  const c = normalize({ keys: { web: 'alt+f', files: 'alt+3', float: 'alt+h', split: 'alt+shift+e' } });
  const keys = bound(c).flatMap((k) => k.bindings);
  assert.equal(new Set(keys).size, keys.length);
  const s = Object.fromEntries(shortcuts(c).map((x) => [x.id, x]));
  assert.equal(s.fullscreen.clash, s.web.label, 'la touche d’origine cède');
  assert.equal(s.workspace.binds.length, 8);
  assert.equal(s.focus.clash, null, 'H n’est qu’un double : la flèche reste');
  assert.equal(s.split.clash, s.exit.label, 'la sortie de secours passe avant tout');
  assert.equal(s.split.binds.length, 0);
});

test('les touches dangereuses ou illisibles sont refusées', () => {
  for (const k of ['a', 'shift+a', 'ctrl+c', 'alt+f4', 'lwin+l', 'alt+x"\n- evil', 'alt', '', 'shift+alt+a', 'alt+digits', 'alt+toString']) assert.ok(refusal(k), k);
  assert.ok(refusal('alt+a', 'arrows'));
  assert.equal(refusal('alt+arrows', 'arrows'), null);
  assert.deepEqual(normalize({ keys: { close: 'ctrl+c', exit: '', evil: 'alt+a', web: ['alt+a'] } }).keys, {}, 'exit ne se retire pas');
  assert.equal(new Set(Object.values(KEYS).map((k) => k.vk)).size, Object.keys(KEYS).length);
});

test('les JSON se relisent', () => {
  for (const c of configs) { JSON.parse(gen.terminalFragment(c)); JSON.parse(gen.fastfetch(c, 'C:\\x')); }
});

test('un fichier importé hostile est neutralisé', () => {
  const evil = '"; calc.exe\n- commands: ["shell-exec calc"]';
  const c = normalize({
    name: evil, palette: '__proto__', custom: { bg: 'red;}', fg: 1, accent: null }, font: 'constructor',
    wallpaper: { kind: 'image', image: '\\\\serveur\\x.png', seed: evil }, windows: { gap: 1e9, ignore: [evil, 'jeu.exe', 5, null] },
    bar: { left: ['toString', evil, 'cpu', 'cpu'], height: 'NaN', shape: evil }, terminal: { cursor: evil }, mod: evil,
  });
  assert.equal(c.palette, 'hodag'); assert.equal(c.font, 'jetbrains'); assert.equal(c.wallpaper.image, null);
  assert.equal(c.windows.gap, 60); assert.deepEqual(c.bar.left, ['cpu']); assert.equal(c.mod, 'alt');
  assert.ok(c.windows.rules.some((r) => r.app === 'jeu' && r.do === 'leave'), 'l’ancienne liste devient des règles');
  assert.equal(load(gen.glazewm(c)).keybindings.length, load(gen.glazewm({})).keybindings.length);
  for (const junk of [null, 5, 'x', [], { bar: null, windows: [] }]) assert.equal(normalize(junk).v, 5);
  assert.deepEqual(normalize(c), c, 'normalize est stable');
});

test('chaque palette reste lisible', () => {
  for (const id of [...Object.keys(PALETTES), 'custom']) {
    const p = resolvePalette(normalize({ palette: id }));
    assert.ok(contrast(p.fg, p.bg) >= 5.5, `${id} texte ${contrast(p.fg, p.bg)}`);
    assert.ok(contrast(p.dim, p.bg) >= 4.5, `${id} discret ${contrast(p.dim, p.bg).toFixed(2)}`);
    assert.ok(contrast(p.main, p.bg) >= 3, `${id} accent ${contrast(p.main, p.bg).toFixed(2)}`);
  }
});

test('règles par application : détachée, laissée tranquille, ou sur un bureau', () => {
  const y = load(gen.glazewm({ windows: { rules: [{ app: 'Calc.v2.exe', do: 'float' }, { app: 'discord', do: '3' }, { app: 'DISCORD', do: '4' }, { app: 'bf6', do: 'game' }, { app: 'x', do: 'rm -rf' }, 'texte'] } }));
  const [ignore, , float, move, ...rest] = y.window_rules;
  assert.deepEqual(ignore.match.slice(-2), [{ window_process: { regex: '(?i)^bf6$' } }, { window_process: { regex: '(?i)^x$' } }]);
  assert.deepEqual(float, { commands: ['set-floating --centered'], match: [{ window_process: { regex: '(?i)^Calc\\.v2$' } }] });
  assert.deepEqual([move.commands, rest.length], [['move --workspace 3'], 0]);
});

test('chaque écran peut avoir son fond et sa barre', () => {
  const c = normalize({ wallpaper: { kind: 'ridges', side: { kind: 'waves', seed: 4 } }, bar: { others: 'own', left: ['launcher'], side: { position: 'bottom', left: ['launcher', 'clock'], center: [], right: [] } } });
  assert.deepEqual([wallpaperFor(c.wallpaper, true).kind, wallpaperFor(c.wallpaper, false).kind], ['ridges', 'waves']);
  assert.deepEqual([barFor(c.bar, true).position, barFor(c.bar, false).position, barFor({ ...c.bar, others: 'none' }, false)], ['top', 'bottom', null]);
  const y = load(gen.yasbConfig(c));
  assert.equal(y.bars.secondaire.alignment.position, 'bottom');
  assert.deepEqual(y.bars.secondaire.widgets.left, ['launcher_autre', 'clock_autre']);
  assert.equal(y.widgets.clock_autre.options.calendar.direction, 'up');
  // La barre magique ne doit s'ouvrir qu'une fois.
  assert.deepEqual([y.widgets.launcher.options.keybindings.length, y.widgets.launcher_autre.options.keybindings.length], [1, 0]);
});

test('en pilules, les éléments voisins d’une même famille partagent la leur', () => {
  const bar = { shape: 'pills', left: ['home', 'workspaces'], center: ['clock'], right: ['weather', 'cpu', 'memory', 'volume', 'launcher', 'power'], others: 'own', side: { left: ['cpu', 'gpu'], center: [], right: ['clock'] } };
  const y = load(gen.yasbConfig(normalize({ v: 5, bar })));
  assert.deepEqual(y.bars.principale.widgets, { left: ['home', 'workspaces'], center: ['clock'], right: ['weather', 'groupe_cpu', 'volume', 'groupe_launcher'] });
  assert.deepEqual(y.widgets.groupe_launcher.options.widgets, ['launcher', 'power']);
  assert.deepEqual([y.bars.secondaire.widgets.left, y.widgets.groupe_cpu_autre.options.widgets], [['groupe_cpu_autre'], ['cpu_autre', 'gpu_autre']]);
  // Rien ne se perd, et aucun groupe ne pointe dans le vide.
  for (const c of configs) {
    const { bars, widgets } = load(gen.yasbConfig(c));
    for (const b of Object.values(bars)) for (const id of Object.values(b.widgets).flat()) for (const x of widgets[id].options.widgets || [id]) assert.ok(widgets[x], x);
  }
  assert.ok(!gen.yasbConfig(normalize({ v: 5, bar: { ...bar, shape: 'floating' } })).includes('groupe_'));
});

test('l’export retire aussi le chemin d’image du deuxième écran', () => {
  const c = withoutLocalImages({
    wallpaper: { kind: 'image', image: 'C:\\Users\\Alice\\a.png', side: { kind: 'image', seed: 9, image: 'C:\\Users\\Alice\\b.png' } },
  });
  assert.deepEqual([c.wallpaper.kind, c.wallpaper.image, c.wallpaper.side.kind, c.wallpaper.side.image, c.wallpaper.side.seed], ['terraces', null, 'terraces', null, 9]);
});

test('la barre et les menus ont chacun leur couleur, et restent lisibles', () => {
  const css = gen.yasbStyles({ bar: { shape: 'solid', color: '#F5E6C8', opacity: 40, menuColor: '#3a1d4d', menuOpacity: 70 } });
  assert.match(css, /\.yasb-bar \{\s+background-color: rgba\(245, 230, 200, 0\.4\)/);
  assert.match(css, /\.home-menu, [^{]+\{\s+background-color: rgba\(58, 29, 77, 0\.7\)/);
  assert.equal(gen.yasbStyles({}), gen.yasbStyles({ bar: { color: 'rouge', menuColor: '#12', menuOpacity: 'x' } }), 'une couleur invalide est ignorée');
  for (const id of Object.keys(PALETTES)) {
    const p = resolvePalette(normalize({ palette: id }));
    assert.equal(onColor(p, null), p);
    for (const bg of ['#000000', '#ffffff', '#808080', '#3a1d4d', p.main, p.second, p.raised]) {
      const q = onColor(p, bg);
      assert.ok(contrast(q.fg, bg) >= 4.4 && contrast(q.main, bg) >= 2.9, `${id} sur ${bg}`);
    }
  }
});

test('les températures suivent le processeur et la carte graphique, si on les demande', () => {
  const bar = { shape: 'pills', left: [], center: [], right: ['cpu', 'memory', 'gpu'] };
  assert.ok(!gen.yasbConfig(normalize({ v: 5, bar })).includes('_temp'), 'rien sans l’option');
  const y = load(gen.yasbConfig(normalize({ v: 5, bar: { ...bar, temps: true } })));
  assert.deepEqual(y.widgets.groupe_cpu.options.widgets, ['cpu', 'cpu_temp', 'memory', 'gpu', 'gpu_temp']);
  const { server_host: host, sensor_id: id, connection_error_label: off } = y.widgets.gpu_temp.options;
  assert.deepEqual([host, id, off], ['127.0.0.1', 'gpu.temp', '–']);
  assert.equal(keepHabits(normalize({}), normalize({ bar: { temps: true } })).bar.temps, true, 'changer d’ambiance les garde');
});

test('les libellés anglais des menus de YASB sont remplacés', () => {
  assert.match(gen.yasbStyles({}), /\.graph-title\[text="Utilization"\] \{\s+-qproperty-text: "Utilisation";/);
});

test('vivid, icônes, pilules et zones allégées suivent la forme de la barre', () => {
  assert.equal(vivid({ icons: 'color', shape: 'blocks' }), true);
  assert.equal(vivid({ icons: 'color', shape: 'solid' }), true);
  assert.equal(vivid({ icons: 'mono', shape: 'blocks' }), true);
  assert.equal(vivid({ icons: 'mono', shape: 'solid' }), false);
  assert.equal(vivid({ icons: 'mono', shape: 'pills' }), false);

  assert.equal(barEdge({ shape: 'solid', margin: 12 }), 0);
  assert.equal(barEdge({ shape: 'islands', margin: 12 }), 0);
  assert.equal(barEdge({ shape: 'floating', margin: 12 }), 12);
  assert.equal(iconSize({ height: 40, fontSize: 12 }), 16);
  assert.equal(iconSize({ height: 30, fontSize: 14 }), 17);
  assert.deepEqual(pills(['volume', 'microphone', 'clock', 'cpu', 'gpu']), [['volume', 'microphone'], ['clock'], ['cpu', 'gpu']]);
  assert.deepEqual(lightZones({ left: ['home', 'workspaces'], center: ['clock'], right: ['cpu', 'volume'] }), {
    left: ['workspaces'], center: ['clock'], right: ['volume'],
  });
});

test('les coins carrés retirent l’arrondi des menus YASB', () => {
  const square = load(gen.yasbConfig(normalize({ windows: { corners: 'square' } })));
  assert.equal(square.widgets.home.options.round_corners, false);
  assert.equal(square.widgets.cpu.options.menu.round_corners, false);

  for (const corners of ['rounded', 'small_rounded']) {
    const rounded = load(gen.yasbConfig(normalize({ windows: { corners } })));
    assert.equal(rounded.widgets.home.options.round_corners, true, corners);
    assert.equal(rounded.widgets.cpu.options.menu.round_corners, true, corners);
  }
});

test('le style blocs colore uniquement les widgets non dessinés par eux-mêmes', () => {
  const blocks = gen.yasbStyles(normalize({ bar: { shape: 'blocks', icons: 'mono', left: ['home', 'workspaces', 'title'], center: ['clock'], right: ['volume', 'systray'] } }));
  assert.match(blocks, /\.clock-widget \{\s+background-color: #/);
  assert.match(blocks, /\.volume-widget \{\s+background-color: #/);
  assert.doesNotMatch(blocks, /\.glazewm-workspaces \{\s+background-color:/);
  assert.doesNotMatch(blocks, /\.active-window-widget \{\s+background-color:/);
  assert.doesNotMatch(blocks, /\.systray \{\s+background-color:/);
  assert.doesNotMatch(blocks, /undefined/);

  const solid = gen.yasbStyles(normalize({ bar: { shape: 'solid', icons: 'mono', left: ['home', 'workspaces'], center: ['clock'], right: ['volume'] } }));
  assert.doesNotMatch(solid, /\.clock-widget \{\s+background-color:/);
  assert.doesNotMatch(solid, /\.volume-widget \{\s+background-color:/);
  assert.match(solid, /\.clock-widget \.icon \{\s+color:/);
  assert.match(solid, /\.volume-widget \.icon \{\s+color:/);
});
