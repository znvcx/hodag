// Vérifie les étapes Ambiance, Fenêtres, Barre, Terminal et Moniteur : ce qu'elles montrent, et ce que chaque réglage change.
import assert from 'node:assert/strict';
import test, { beforeEach, mock } from 'node:test';
import { AMBIANCES } from '../src/shared/ambiances.js';
import { contrast, mix } from '../src/shared/color.js';
import { LOGOS } from '../src/shared/logos.js';
import { DEFAULTS, normalize } from '../src/shared/model.js';
import { PALETTES } from '../src/shared/palettes.js';

// ------------------------------------------------------------- doublures

class FakeEl {
  constructor(tag) {
    Object.assign(this, { tagName: tag.toUpperCase(), children: [], listeners: {}, className: '', own: '' });
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children = []; this.own = v; }
  setAttribute(k, v) { this[k] = v; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  append(...nodes) { this.children.push(...nodes.map((n) => (n instanceof FakeEl ? n : { textContent: String(n) }))); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  querySelectorAll() { return []; }
  contains() { return false; }
}

const page = new Map();
const at = (sel) => { if (!page.has(sel)) page.set(sel, new FakeEl('div')); return page.get(sel); };
globalThis.document = { createElement: (tag) => new FakeEl(tag), querySelector: at, body: new FakeEl('body'), documentElement: new FakeEl('html'), activeElement: null };
globalThis.window = { addEventListener() {} };
globalThis.matchMedia = () => ({ matches: false });
globalThis.ResizeObserver = class { observe() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.devicePixelRatio = 1;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.riz = { chrome() {}, runningApps: async () => [] };
mock.timers.enable({ apis: ['setTimeout'] }); // les vignettes et les messages n'ont pas à se dessiner ni à s'effacer

const state = await import('../src/ui/state.js');
const { panels } = await import('../src/ui/nav.js');
const { preview } = await import('../src/ui/stage.js');
const { ambiance, barre, fenetres, moniteur, terminal } = await import('../src/ui/panels.js');
const { set } = state;

const MAIN = { w: 1920, h: 1080, primary: true };
const OTHER = { w: 1280, h: 1024, primary: false };
let changes = []; // pour chaque changement : le panneau est-il refait ?
let redrawn = 0;

beforeEach(() => {
  state.setInfo({ displays: [MAIN], hwctrl: false });
  preview.setDisplay(MAIN);
  set(normalize({}), { replace: true });
  at('#toast').textContent = '';
  panels.ambiance = () => { redrawn++; return []; };
  state.onChange((panel) => changes.push(panel));
  changes = [];
  redrawn = 0;
});

// --------------------------------------------------------------- lecture

const walk = (nodes) => [nodes].flat(6).filter((n) => n instanceof FakeEl).flatMap((n) => [n, ...walk(n.children)]);
const text = (nodes) => [nodes].flat(6).filter(Boolean).map((n) => n.textContent).join(' | ');
const has = (el, cls) => el.className.split(' ').includes(cls);
const byClass = (nodes, cls) => walk(nodes).filter((n) => has(n, cls));
const only = (list, what) => { assert.equal(list.length, 1, `${what} : un seul attendu, ${list.length} trouvé(s)`); return list[0]; };
const buttonOf = (nodes, label) => only(walk(nodes).filter((n) => n.tagName === 'BUTTON' && n.textContent === label), label);
const click = (el) => el.listeners.click();
const read = (path) => path.split('.').reduce((o, k) => o[k], state.config);
const pressed = (buttons) => buttons.filter((b) => b.ariaPressed === 'true');
const titles = (nodes) => walk(nodes).filter((n) => n.tagName === 'H2').map((n) => n.textContent);

const switches = (nodes) => walk(nodes).filter((n) => n.role === 'switch');
const switchName = (el) => el.children[0].children[0].textContent;
const sliders = (nodes) => walk(nodes).filter((n) => n.type === 'range');
const segments = (nodes) => walk(nodes).filter((n) => n.role === 'group' && n.children[1]?.className === 'seg');
const segmentOf = (nodes, label) => only(segments(nodes).filter((n) => n.ariaLabel === label), label);
const options = (group) => group.children[1].children;
const choiceOf = (nodes, name) => only(byClass(nodes, 'choice').filter((n) => n.children[0].children[0].textContent === name), name);
const cardOf = (nodes, name) => only(byClass(nodes, 'card').filter((n) => n.children[1].textContent === name), name);

/** Le panneau montre exactement ces réglages, et chacun lit et change la bonne valeur. */
function checkControls(panel, expected) {
  assert.deepEqual(switches(panel()).map(switchName), Object.keys(expected.switches), 'interrupteurs montrés');
  assert.deepEqual(sliders(panel()).map((n) => n.ariaLabel), Object.keys(expected.sliders), 'curseurs montrés');
  assert.deepEqual(segments(panel()).map((n) => n.ariaLabel), Object.keys(expected.segments), 'choix montrés');

  for (const [label, path] of Object.entries(expected.switches)) {
    const el = () => only(switches(panel()).filter((n) => switchName(n) === label), label);
    const before = read(path);
    assert.equal(el().ariaChecked, String(before), label);
    click(el());
    assert.equal(read(path), !before, label);
    // Un interrupteur peut se cacher avec son panneau : on remet la valeur par le rice.
    set(path.split('.').reverse().reduce((v, k) => ({ [k]: v }), before));
  }
  for (const [label, [path, min, max, unit, step = 1]] of Object.entries(expected.sliders)) {
    const el = only(sliders(panel()).filter((n) => n.ariaLabel === label), label);
    assert.deepEqual([el.min, el.max, el.step, el.value], [min, max, step, read(path)], label);
    changes = [];
    for (const v of [min, max, min + step]) {
      el.value = String(v);
      el.listeners.input();
      assert.equal(read(path), v, label);
    }
    assert.deepEqual(changes.filter(Boolean), [], `${label} : le panneau reste en place pendant le glissement`);
    const shown = only(sliders(panel()).filter((n) => n.ariaLabel === label), label);
    assert.equal(shown.value, min + step);
    assert.ok(walk(panel()).some((n) => n.tagName === 'OUTPUT' && n.textContent === `${min + step}${unit}`), `${label} : valeur affichée`);
  }
  for (const [label, [path, values]] of Object.entries(expected.segments)) {
    assert.deepEqual(options(segmentOf(panel(), label)).map((b) => b.textContent), Object.keys(values), label);
    const before = read(path);
    for (const [name, v] of [...Object.entries(values), ...Object.entries(values).filter(([, x]) => x === before)]) {
      click(only(options(segmentOf(panel(), label)).filter((b) => b.textContent === name), name));
      assert.equal(read(path), v, `${label} : ${name}`);
      assert.deepEqual(pressed(options(segmentOf(panel(), label))).map((b) => b.textContent), [name], label);
    }
  }
}

// -------------------------------------------------------------- ambiance

test('ambiance() : une carte par ambiance, avec son nom, sa note et sa propre vignette', () => {
  const cards = byClass(ambiance(), 'card');
  assert.deepEqual(cards.map((c) => [c.children[1].textContent, c.children[2].textContent]), AMBIANCES.map((a) => [a.name, a.note]));
  const canvases = cards.map((c) => c.children[0].children[0]);
  assert.ok(canvases.every((c) => c.tagName === 'CANVAS'));
  assert.equal(new Set(canvases).size, AMBIANCES.length);
});

test('ambiance() : une carte remplace tout le décor mais garde les habitudes', () => {
  const rules = [{ app: 'Discord', do: 'float' }];
  set({ accent: 'red', mod: 'ctrl+alt', keys: { web: 'alt+w' }, explorer: 'yazi', windows: { rules, layout: 'grid', drag: false }, bar: { temps: true, color: '#123456' }, system: { oled: true }, terminal: { retro: true }, monitor: { boxes: ['cpu'] } });
  changes = [];
  click(cardOf(ambiance(), 'Averse'));
  const c = state.config;
  assert.deepEqual([c.palette, c.font, c.wallpaper.kind, c.wallpaper.seed], ['tokyo', 'cascadia', 'city', 12]);
  assert.deepEqual([c.bar.shape, c.bar.workspaces, c.terminal.logo, c.terminal.prompt], ['pills', 'kanji', 'cat', 'blocks']);
  assert.deepEqual([c.accent, c.bar.color, c.terminal.retro], [null, null, false], 'rien ne reste du décor précédent');
  assert.deepEqual([c.mod, c.keys, c.explorer, c.bar.temps, c.system.oled], ['ctrl+alt', { web: 'alt+w' }, 'yazi', true, true]);
  assert.deepEqual([c.windows.rules, c.windows.layout, c.windows.drag, c.monitor.boxes], [rules, 'grid', false, ['cpu']]);
  assert.deepEqual(changes, [true]);
});

test('ambiance() : seule la carte du bureau actuel est cochée, quel que soit son nom', () => {
  const chosen = () => pressed(byClass(ambiance(), 'card')).map((c) => c.children[1].textContent);
  for (const { name } of AMBIANCES) {
    click(cardOf(ambiance(), name));
    assert.deepEqual(chosen(), [name]);
  }
  state.rename('Mon bureau à moi');
  assert.deepEqual(chosen(), [AMBIANCES.at(-1).name]);
  set({ windows: { gap: 33 } });
  assert.deepEqual(chosen(), []);
  assert.ok(byClass(ambiance(), 'card').every((c) => c.ariaPressed === 'false'));
});

test('ambiance() : le lien ouvre r/unixporn', () => {
  const opened = [];
  globalThis.riz.open = (id) => opened.push(id);
  click(buttonOf(ambiance(), 'r/unixporn'));
  assert.deepEqual(opened, ['unixporn']);
});

// -------------------------------------------------------------- fenêtres

test('fenetres() : sans rangement automatique, seuls deux réglages restent', () => {
  set({ windows: { tiling: false } });
  checkControls(fenetres, { switches: { 'Ranger les fenêtres automatiquement': 'windows.tiling', 'Mode jeu': 'system.games' }, sliders: {}, segments: {} });
  assert.ok(!text(fenetres()).includes('Règles par application'));
});

test('fenetres() : chaque réglage change la bonne valeur, dans ses limites', () => {
  checkControls(fenetres, {
    switches: {
      'Ranger les fenêtres automatiquement': 'windows.tiling', 'Mode jeu': 'system.games', 'Déplacer les fenêtres à la souris': 'windows.drag',
      'Entourer la fenêtre active': 'windows.border', 'Activer la fenêtre sous la souris': 'windows.follow', 'Cacher les barres de titre': 'windows.hideTitle',
    },
    sliders: {
      'Écart entre les fenêtres': ['windows.gap', 0, 60, ' px'], 'Écart avec le bord de l’écran': ['windows.outer', 0, 80, ' px'],
      'Opacité des fenêtres en retrait': ['windows.opacity', 50, 100, ' %'],
    },
    segments: {
      'Disposition': ['windows.layout', { 'Une ligne': 'row', 'Deux lignes': 'grid' }],
      'Coins': ['windows.corners', { 'Ronds': 'rounded', 'Adoucis': 'small_rounded', 'Carrés': 'square' }],
    },
  });
  assert.ok(text(fenetres()).includes('Règles par application'));
});

test('fenetres() : les explications suivent la disposition et la touche principale', () => {
  const hint = () => segmentOf(fenetres(), 'Disposition').children[2].textContent;
  assert.match(hint(), /^Chaque nouvelle fenêtre se met à côté/);
  set({ windows: { layout: 'grid' } });
  assert.match(hint(), /^À partir de trois fenêtres/);
  for (const [mod, label] of [['alt', 'Alt'], ['ctrl+alt', 'Ctrl + Alt'], ['lwin+alt', 'Windows + Alt']]) {
    set({ mod });
    assert.ok(text(fenetres()).includes(`Garde ${label} enfoncé`), mod);
  }
});

// ----------------------------------------------------------------- barre

const toneOf = (label) => only(walk(barre()).filter((n) => n.role === 'group' && n.ariaLabel === label), label).children[1].children;

for (const [key, label] of [['color', 'Fond de la barre'], ['menuColor', 'Fond des menus']]) {
  const other = key === 'color' ? 'menuColor' : 'color';

  test(`barre() : « ${label} » propose les nuances du thème et les applique`, () => {
    set({ palette: 'nord' });
    const p = state.palette;
    const expected = [
      ['Comme le thème', null, p.bg, 'Thème'], ['Noir', '#000000', '#000000', ''], ['Surface', p.surface, p.surface, ''], ['Relief', p.raised, p.raised, ''],
      ['Accent, discret', mix(p.bg, p.main, 0.22), mix(p.bg, p.main, 0.22), ''], ['Accent, vif', p.main, p.main, ''],
      ['Seconde couleur, discret', mix(p.bg, p.second, 0.22), mix(p.bg, p.second, 0.22), ''], ['Seconde couleur, vif', p.second, p.second, ''],
    ];
    const shades = () => toneOf(label).slice(0, -1);
    assert.deepEqual(shades().map((b) => [b.title, b.style.background, b.textContent]), expected.map(([name, , shown, word]) => [name, shown, word]));
    assert.deepEqual(pressed(shades()).map((b) => b.title), ['Comme le thème']);
    for (const [name, value] of [...expected].reverse()) {
      click(shades().find((b) => b.title === name));
      assert.equal(state.config.bar[key], value, name);
      assert.equal(state.config.bar[other], null, 'l’autre fond ne bouge pas');
      assert.deepEqual(pressed(shades()).map((b) => b.title), [name]);
    }
  });

  test(`barre() : « ${label} » accepte une autre couleur, sans refaire le panneau pendant le choix`, () => {
    const input = () => toneOf(label).at(-1).children[0];
    assert.equal(input().ariaLabel, `${label} : autre couleur`);
    assert.equal(input().value, state.palette.bg, 'sans choix : la couleur du thème');
    input().listeners.input({ target: { value: '#12ab34' } });
    assert.equal(state.config.bar[key], '#12ab34');
    assert.equal(state.config.bar[other], null);
    assert.deepEqual(changes, [false]);
    assert.equal(input().value, '#12ab34');
    assert.deepEqual(pressed(toneOf(label).slice(0, -1)), [], 'aucune nuance cochée');
    input().listeners.input({ target: { value: 'rouge' } });
    assert.equal(state.config.bar[key], '#12ab34', 'une couleur illisible est ignorée');
    assert.equal(redrawn, 0);
    input().listeners.change();
    assert.equal(redrawn, 1);
  });
}

test('barre() : toute nuance choisie reste cochée, quel que soit le thème', () => {
  for (const palette of Object.keys(PALETTES)) {
    set({ palette, bar: { color: null } });
    for (const i of [2, 3, 5]) {
      click(toneOf('Fond de la barre')[i]);
      assert.equal(toneOf('Fond de la barre')[i].ariaPressed, 'true', `${palette}, nuance ${i}`);
    }
  }
});

test('barre() : l’exemple de menu montre la couleur, la transparence et les coins choisis', () => {
  const menu = () => only(byClass(barre(), 'menusample'), 'menu').children[1];
  set({ palette: 'nord', bar: { menuOpacity: 92 } });
  const p = state.palette;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
  assert.equal(menu().style.background, `rgba(${rgb(p.bg)}, 0.92)`);
  assert.equal(menu().style.color, p.fg);
  assert.equal(menu().style.borderRadius, '8px');
  assert.deepEqual(menu().children.map((l) => l.textContent), ['\uf1deConfigurer mon bureau', '\uf11cRaccourcis clavier', '\uf07bMes fichiers']);
  assert.deepEqual(menu().children.map((l) => [l.style.background, l.style.color]), [[`rgba(${rgb(p.raised)}, 0.65)`, p.main], [undefined, undefined], [undefined, undefined]]);

  set({ bar: { menuColor: '#ffffff', menuOpacity: 50, color: '#ff0000' }, windows: { corners: 'square' } });
  assert.equal(menu().style.background, 'rgba(255, 255, 255, 0.5)');
  assert.ok(contrast(menu().style.color, '#ffffff') >= 4.5, 'le texte reste lisible');
  assert.ok(contrast(menu().children[0].style.color, '#ffffff') >= 3);
  assert.equal(menu().style.borderRadius, 0);
  set({ windows: { corners: 'small_rounded' } });
  assert.equal(menu().style.borderRadius, '8px');
});

test('barre() : le fond de l’exemple de menu n’est redessiné que si le décor change', () => {
  const canvas = () => only(byClass(barre(), 'menusample'), 'menu').children[0].children[0];
  const first = canvas();
  set({ bar: { menuOpacity: 60, menuColor: '#123456' } });
  assert.equal(canvas(), first);
  set({ palette: 'nord' });
  const second = canvas();
  assert.notEqual(second, first);
  set({ wallpaper: { kind: 'city' } });
  assert.notEqual(canvas(), second);
});

const BAR = {
  switches: { 'Afficher la barre': 'bar.enabled', 'Protéger un écran OLED': 'system.oled', 'Cacher la barre quand elle ne sert pas': 'bar.autohide', 'Flouter derrière la barre': 'bar.blur' },
  sliders: {
    'Opacité de la barre': ['bar.opacity', 0, 100, ' %'], 'Opacité des menus': ['bar.menuOpacity', 40, 100, ' %'], 'Hauteur': ['bar.height', 24, 60, ' px'],
    'Taille du texte': ['bar.fontSize', 10, 20, ' px'], 'Distance au bord': ['bar.margin', 0, 40, ' px'], 'Arrondi': ['bar.radius', 0, 30, ' px'],
  },
  segments: {
    'Place': ['bar.position', { 'En haut': 'top', 'En bas': 'bottom' }],
    'Style des bureaux': ['bar.workspaces', { '1 2 3': 'numbers', '\uf111 \uf10c \uf10c': 'dots', 'I II III': 'roman', '一 二 三': 'kanji', '\u{f018d} \u{f059f} \u{f0174}': 'icons' }],
    'Icônes': ['bar.icons', { 'Sobres': 'plain', 'Colorées': 'color' }],
    'Processeur, mémoire, carte graphique': ['bar.gauges', { 'Les deux': 'both', 'Anneau': 'ring', 'Chiffre': 'number' }],
    'Texte de la barre': ['bar.font', { 'Police de Windows': 'ui', 'JetBrains Mono': 'rice' }],
  },
};

test('barre() : chaque réglage change la bonne valeur, dans ses limites', () => {
  checkControls(barre, BAR);
  assert.deepEqual(options(segmentOf(barre(), 'Style des bureaux')).map((b) => b.title), ['Chiffres', 'Points', 'Romains', 'Kanji', 'Icônes']);
  set({ font: 'victor' });
  assert.equal(options(segmentOf(barre(), 'Texte de la barre'))[1].textContent, 'Victor Mono');
});

test('barre() : barre cachée, il ne reste que l’interrupteur', () => {
  set({ bar: { enabled: false } });
  checkControls(barre, { switches: { 'Afficher la barre': 'bar.enabled' }, sliders: {}, segments: {} });
  assert.deepEqual([byClass(barre(), 'choice'), byClass(barre(), 'tone'), byClass(barre(), 'zones')], [[], [], []]);
});

test('barre() : chaque forme s’applique et ne garde que les réglages qui la concernent', () => {
  const shapes = { Flottante: ['floating', 'margin', 'radius', 'blur', 'icons'], Pilules: ['pills', 'margin', 'radius', 'icons'], Îlots: ['islands', 'icons'], Blocs: ['blocks', 'margin'], Pleine: ['solid', 'blur', 'icons'] };
  for (const [name, [shape, ...kept]] of Object.entries(shapes).reverse()) {
    click(choiceOf(barre(), name));
    assert.equal(state.config.bar.shape, shape);
    const b = barre();
    assert.deepEqual(pressed(byClass(b, 'choice')).map((n) => n.children[0].children[0].textContent), [name]);
    const shown = { margin: sliders(b).some((n) => n.ariaLabel === 'Distance au bord'), radius: sliders(b).some((n) => n.ariaLabel === 'Arrondi'), blur: switches(b).some((n) => switchName(n) === 'Flouter derrière la barre'), icons: segments(b).some((n) => n.ariaLabel === 'Icônes') };
    assert.deepEqual(Object.keys(shown).filter((k) => shown[k]), kept, name);
  }
});

test('barre() : l’explication sur l’opacité ne vaut que pour la couleur du thème', () => {
  assert.ok(text(barre()).includes('À 0 %, il ne reste que le texte'));
  set({ bar: { color: '#123456' } });
  assert.ok(!text(barre()).includes('À 0 %, il ne reste que le texte'));
});

test('barre() : les autres écrans n’ont leurs réglages que s’ils existent', () => {
  assert.deepEqual(titles(barre()), ['Couleur et transparence', 'Éléments']);
  state.setInfo({ displays: [MAIN, OTHER] });
  assert.deepEqual(titles(barre()), ['Couleur et transparence', 'Éléments', 'Autre écran', 'Détails']);
  state.setInfo({ displays: [MAIN, OTHER, OTHER] });
  assert.ok(titles(barre()).includes('Autres écrans'));

  const choices = { 'Allégée': 'light', 'Identique': 'same', 'Sur mesure': 'own', 'Aucune': 'none' };
  assert.deepEqual(options(segmentOf(barre(), 'Barre')).map((b) => b.textContent), Object.keys(choices));
  for (const [name, value] of Object.entries(choices).reverse()) {
    click(options(segmentOf(barre(), 'Barre')).find((b) => b.textContent === name));
    assert.equal(state.config.bar.others, value);
    const b = barre();
    assert.equal(byClass(b, 'zones').length, value === 'own' ? 2 : 1, name);
    assert.equal(segments(b).filter((n) => n.ariaLabel === 'Place').length, value === 'own' ? 2 : 1, name);
    assert.equal(byClass(b, 'link').length, value === 'none' ? 0 : 1, name);
  }
});

test('barre() : la barre sur mesure a sa propre place, et le lien montre son écran', () => {
  state.setInfo({ displays: [MAIN, OTHER] });
  set({ bar: { others: 'own' } });
  const place = () => segments(barre()).filter((n) => n.ariaLabel === 'Place')[1];
  click(options(place())[1]);
  assert.deepEqual([state.config.bar.side.position, state.config.bar.position], ['bottom', 'top']);
  assert.deepEqual(pressed(options(place())).map((b) => b.textContent), ['En bas']);
  click(buttonOf(barre(), 'Voir cet écran dans l’aperçu'));
  assert.equal(preview.display, OTHER);
});

test('barre() : les températures demandent HWCTRL, ou d’être déjà choisies, et un élément qui chauffe', () => {
  const shown = () => switches(barre()).some((n) => switchName(n) === 'Afficher les températures');
  const zones = { left: ['home'], center: ['clock'], right: ['volume'] };
  assert.equal(shown(), false, 'sans HWCTRL');
  state.setInfo({ hwctrl: true });
  assert.equal(shown(), true);
  click(switches(barre()).find((n) => switchName(n) === 'Afficher les températures'));
  assert.equal(state.config.bar.temps, true);
  state.setInfo({ hwctrl: false });
  assert.equal(shown(), true, 'déjà choisies : on peut encore les retirer');
  set({ bar: zones });
  assert.equal(shown(), false, 'ni processeur ni carte graphique');
  set({ bar: { side: { right: ['gpu'] } } });
  assert.equal(shown(), false, 'la barre des autres écrans n’est pas utilisée');
  set({ bar: { others: 'own' } });
  assert.equal(shown(), true);
});

// -------------------------------------------------------------- terminal

const MOSAIC = { w: 2, h: 2, data: 'ff0000'.repeat(4) };
const logos = (nodes) => byClass(nodes, 'logo');

test('terminal() : chaque réglage change la bonne valeur, dans ses limites', () => {
  checkControls(terminal, {
    switches: { 'Montrer la fiche du PC à l’ouverture': 'terminal.fetch', 'Écran cathodique': 'terminal.retro', 'Sans barre de titre': 'terminal.frameless' },
    sliders: { 'Opacité': ['terminal.opacity', 30, 100, ' %'], 'Taille du texte': ['terminal.fontSize', 8, 24, ' pt'], 'Marge intérieure': ['terminal.padding', 0, 60, ' px'] },
    segments: { 'Curseur': ['terminal.cursor', { 'Barre': 'bar', 'Bloc': 'filledBox', 'Trait': 'underscore', 'Rétro': 'vintage' }] },
  });
  for (const [name, id] of [['Flèche', 'arrow'], ['Rubans', 'blocks'], ['Deux lignes', 'twoline']]) {
    click(choiceOf(terminal(), name));
    assert.equal(state.config.terminal.prompt, id);
    assert.deepEqual(pressed(byClass(terminal(), 'choice')).map((n) => n.children[0].children[0].textContent), [name]);
  }
});

test('terminal() : les dessins ne se choisissent que si la fiche du PC est montrée', () => {
  assert.ok(logos(terminal()).length > 0);
  set({ terminal: { fetch: false } });
  assert.deepEqual(logos(terminal()), []);
  assert.ok(!text(terminal()).includes('Utiliser mon image'));
  assert.ok(text(terminal()).includes('Ligne de commande'));
});

test('terminal() : tous les dessins sont rangés par famille, chacun avec sa vignette', () => {
  const list = only(byClass(terminal(), 'logolist'), 'liste').children;
  const groups = [['Pixels', 'pixels', false], ['Paysages et espace', 'scenes', false], ['ASCII art', 'texte', true], ['ASCII en relief', 'relief', true]];
  assert.equal(list.length, groups.length * 2);
  groups.forEach(([title, group, wide], i) => {
    const [heading, box] = list.slice(i * 2, i * 2 + 2);
    assert.equal(heading.textContent, title);
    assert.equal(has(box, 'wide'), wide, title);
    assert.deepEqual(box.children.map((c) => c.title), Object.values(LOGOS).filter((l) => l.group === group).map((l) => l.name));
    assert.ok(box.children.every((c) => c.children[1].textContent === c.title));
  });
  const thumbs = logos(terminal()).map((c) => c.children[0].children[0]);
  assert.ok(thumbs.every((c) => c.tagName === 'CANVAS'));
  assert.equal(new Set(thumbs).size, Object.keys(LOGOS).length);
});

test('terminal() : cliquer sur un dessin le choisit, et lui seul est coché', () => {
  const ids = ['pixels', 'scenes', 'texte', 'relief'].flatMap((g) => Object.keys(LOGOS).filter((id) => LOGOS[id].group === g));
  ids.forEach((id, i) => {
    click(logos(terminal())[i]);
    assert.equal(state.config.terminal.logo, id);
    assert.deepEqual(logos(terminal()).flatMap((c, n) => (c.ariaPressed === 'true' ? [n] : [])), [i]);
  });
});

test('terminal() : « Mon image » n’apparaît qu’avec une image, et se reprend après un autre dessin', () => {
  const mine = () => logos(terminal()).filter((c) => c.title === 'Mon image');
  assert.equal(mine().length, 0);
  buttonOf(terminal(), 'Utiliser mon image');
  set({ terminal: { mosaic: MOSAIC } });
  buttonOf(terminal(), 'Changer d’image');
  assert.ok(!text(terminal()).includes('Utiliser mon image'));
  const card = only(mine(), 'Mon image');
  assert.equal(card.ariaPressed, 'false');
  assert.equal(card.children[0].children[0].tagName, 'CANVAS');
  click(card);
  assert.equal(state.config.terminal.logo, 'image');
  assert.equal(mine()[0].ariaPressed, 'true');
  click(logos(terminal())[0]);
  assert.notEqual(state.config.terminal.logo, 'image');
  assert.deepEqual(state.config.terminal.mosaic, MOSAIC, 'l’image reste disponible');
});

test('terminal() : une image choisie devient le dessin ; renoncer ou échouer ne change rien', async () => {
  const before = state.config;
  let file = null;
  let closed = 0;
  globalThis.riz.pickImage = async () => file;
  globalThis.riz.readImage = async () => { throw new Error('Image introuvable.'); };
  globalThis.createImageBitmap = async () => ({ width: 100, height: 100, close() { closed++; } });
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { Object.assign(this, { w, h }); }
    getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(this.w * this.h * 4).fill(255) }) }; }
  };
  await click(buttonOf(terminal(), 'Utiliser mon image'));
  assert.equal(state.config, before);
  file = 'C:/photos/logo.png';
  await click(buttonOf(terminal(), 'Utiliser mon image'));
  assert.equal(state.config, before);
  assert.equal(at('#toast').textContent, 'Image introuvable.');
  globalThis.riz.readImage = async () => ({ data: new Uint8Array(), type: 'image/png' });
  await click(buttonOf(terminal(), 'Utiliser mon image'));
  assert.equal(state.config.terminal.logo, 'image');
  assert.deepEqual(state.config.terminal.mosaic, { w: 26, h: 26, data: 'f'.repeat(26 * 26 * 6) });
  assert.equal(closed, 1);
});

// -------------------------------------------------------------- moniteur

const box = (name) => only(switches(moniteur()).filter((n) => switchName(n) === name), name);
const shownSegments = () => segments(moniteur()).map((n) => n.ariaLabel);

test('moniteur() : sans moniteur installé, seul l’interrupteur reste', () => {
  set({ system: { monitor: false } });
  checkControls(moniteur, { switches: { 'Installer le moniteur système': 'system.monitor' }, sliders: {}, segments: {} });
  assert.deepEqual([byClass(moniteur(), 'card'), byClass(moniteur(), 'swatch'), byClass(moniteur(), 'short')], [[], [], []]);
});

test('moniteur() : chaque réglage change la bonne valeur, dans ses limites', () => {
  const names = switches(moniteur()).map(switchName);
  assert.deepEqual(names, ['Installer le moniteur système', 'Processeur', 'Mémoire', 'Disques', 'Réseau', 'Programmes en cours', 'En arbre', 'Afficher l’heure']);
  for (const [name, path] of [['Installer le moniteur système', 'system.monitor'], ['Disques', 'monitor.disks'], ['En arbre', 'monitor.tree'], ['Afficher l’heure', 'monitor.clock']]) {
    const before = read(path);
    click(box(name));
    assert.equal(read(path), !before, name);
    set({ system: { monitor: true } });
  }
  checkControls(() => moniteur().flat(6).filter((n) => n && n.role !== 'switch' && !switches(n).length), {
    switches: {}, sliders: {},
    segments: {
      'Processeur': ['monitor.cpuBottom', { 'En haut': false, 'En bas': true }], 'Programmes': ['monitor.procLeft', { 'À gauche': true, 'À droite': false }],
      'Mémoire': ['monitor.memBelow', { 'Au-dessus du réseau': false, 'En dessous': true }], 'Graphiques': ['monitor.graph', { 'Points fins': 'braille', 'Blocs': 'block', 'Gros pixels': 'tty' }],
      'Coins': ['monitor.rounded', { 'Carrés': false, 'Ronds': true }], 'Classée par': ['monitor.sort', { 'Processeur': 'cpu', 'Mémoire': 'memory', 'Nom': 'name' }],
    },
  });
  const speed = only(sliders(moniteur()), 'vitesse');
  assert.deepEqual([speed.ariaLabel, speed.min, speed.max, speed.step, speed.value], ['Mise à jour toutes les', 500, 5000, 250, 1000]);
  speed.value = '2250';
  speed.listeners.input();
  assert.equal(state.config.monitor.speed, 2250);
});

test('moniteur() : un cadre s’ajoute et se retire, mais le dernier reste', () => {
  const ids = { 'Processeur': 'cpu', 'Mémoire': 'mem', 'Réseau': 'net', 'Programmes en cours': 'proc' };
  for (const [name, id] of Object.entries(ids)) {
    assert.equal(box(name).ariaChecked, 'true');
    click(box(name));
    assert.deepEqual(state.config.monitor.boxes, Object.values(ids).filter((x) => x !== id));
    assert.equal(box(name).ariaChecked, 'false');
    click(box(name));
    assert.deepEqual(state.config.monitor.boxes, Object.values(ids));
  }
  assert.equal(at('#toast').textContent, '');
  set({ monitor: { boxes: ['net'] } });
  changes = [];
  click(box('Réseau'));
  assert.deepEqual(state.config.monitor.boxes, ['net']);
  assert.deepEqual(changes, []);
  assert.equal(at('#toast').textContent, 'Garde au moins un cadre.');
  click(box('Mémoire'));
  assert.deepEqual(state.config.monitor.boxes, ['mem', 'net']);
});

test('moniteur() : seuls les réglages des cadres montrés apparaissent', () => {
  const always = ['Graphiques', 'Coins'];
  for (const [boxes, places, sort, extra] of [
    [['cpu'], [], [], ['Afficher l’heure']],
    [['mem'], [], [], ['Disques']],
    [['net'], [], [], []],
    [['proc'], [], ['Classée par'], ['En arbre']],
    [['cpu', 'proc'], ['Processeur'], ['Classée par'], ['En arbre', 'Afficher l’heure']],
    [['mem', 'proc'], ['Programmes'], ['Classée par'], ['Disques', 'En arbre']],
    [['net', 'proc'], ['Programmes'], ['Classée par'], ['En arbre']],
    [['mem', 'net'], ['Mémoire'], [], ['Disques']],
    [['cpu', 'net'], ['Processeur'], [], ['Afficher l’heure']],
  ]) {
    set({ monitor: { boxes } });
    assert.deepEqual(shownSegments(), [...places, ...always, ...sort], boxes.join());
    assert.deepEqual(switches(moniteur()).map(switchName).filter((n) => ['Disques', 'En arbre', 'Afficher l’heure'].includes(n)), extra, boxes.join());
    assert.equal(titles(moniteur()).includes('Liste des programmes'), boxes.includes('proc'), boxes.join());
  }
});

test('moniteur() : un modèle s’applique sans toucher au reste, et se montre tel qu’il sera', () => {
  set({ monitor: { graph: 'block', speed: 2000, colors: { cpu: '#123456' } } });
  const frames = { cpu: '¹cpu', mem: '²mem', net: '³net', proc: '⁴proc' };
  const chosen = () => pressed(byClass(moniteur(), 'card')).map((c) => c.children[1].textContent);
  assert.deepEqual(chosen(), ['Complet']);
  for (const [name, note, boxes, disks] of [
    ['Essentiel', 'Processeur et mémoire, pour une petite fenêtre', ['cpu', 'mem'], false], ['Programmes', 'Qui occupe ton processeur', ['cpu', 'proc'], true],
    ['Graphiques', 'Des courbes, sans la liste des programmes', ['cpu', 'mem', 'net'], false], ['Complet', 'Tout, en un coup d’œil', ['cpu', 'mem', 'net', 'proc'], true],
  ]) {
    const card = cardOf(moniteur(), name);
    assert.equal(card.children[2].textContent, note);
    assert.deepEqual(Object.keys(frames).filter((id) => card.children[0].textContent.includes(frames[id])), boxes, `vignette ${name}`);
    click(card);
    const m = state.config.monitor;
    assert.deepEqual([m.boxes, m.disks, m.graph, m.speed, m.colors.cpu], [boxes, disks, 'block', 2000, '#123456'], name);
    assert.deepEqual(chosen(), [name]);
  }
  click(box('Disques'));
  assert.deepEqual(chosen(), [], 'un modèle retouché n’est plus coché');
});

test('moniteur() : les couleurs suivent la palette, se changent une par une et se remettent', () => {
  set({ palette: 'nord' });
  const p = state.palette;
  const inputs = () => byClass(moniteur(), 'swatch').map((l) => l.children[0]);
  const names = ['Processeur', 'Mémoire', 'Réseau', 'Programmes', 'Calme', 'Occupé', 'À fond'];
  const keys = ['cpu', 'mem', 'net', 'proc', 'low', 'mid', 'high'];
  const themed = [p.blue, p.magenta, p.cyan, p.raised, p.green, p.yellow, p.red];
  assert.deepEqual(byClass(moniteur(), 'swatch').map((l) => [l.title, l.children[0].ariaLabel, l.textContent]), names.map((n) => [`Changer : ${n}`, n, n]));
  assert.deepEqual(inputs().map((i) => i.value), themed);
  assert.ok(!text(moniteur()).includes('Revenir à ma palette'));

  changes = [];
  keys.forEach((k, i) => {
    inputs()[i].listeners.input({ target: { value: `#00000${i + 1}` } });
    assert.equal(state.config.monitor.colors[k], `#00000${i + 1}`);
    assert.deepEqual(inputs().map((x) => x.value), themed.map((c, n) => (n <= i ? `#00000${n + 1}` : c)));
  });
  assert.deepEqual(changes, keys.map(() => false), 'le panneau reste en place pendant le choix');
  inputs()[0].listeners.input({ target: { value: '#12' } });
  assert.equal(state.config.monitor.colors.cpu, '#000001', 'une couleur illisible est ignorée');
  assert.equal(redrawn, 0);
  inputs()[0].listeners.change();
  assert.equal(redrawn, 1);

  click(buttonOf(moniteur(), 'Revenir à ma palette'));
  assert.deepEqual(state.config.monitor.colors, DEFAULTS.monitor.colors);
  assert.deepEqual(inputs().map((i) => i.value), themed);
  assert.ok(!text(moniteur()).includes('Revenir à ma palette'));
});

test('moniteur() : le raccourci affiché est celui qui marche vraiment', () => {
  const shown = () => byClass(moniteur(), 'short').map((n) => [n.children[0].textContent, n.children[1].children.map((k) => k.textContent)]);
  assert.deepEqual(shown(), [['Ouvrir le moniteur système', ['Alt', 'G']]]);
  set({ mod: 'ctrl+alt', keys: { btop: 'lwin+shift+m' } });
  assert.deepEqual(shown(), [['Ouvrir le moniteur système', ['Win', 'Maj', 'M']]]);
  set({ keys: { btop: '' } });
  assert.deepEqual(shown(), [], 'raccourci retiré');
  set({ ...normalize({}), keys: { web: 'alt+g' } }, { replace: true });
  assert.deepEqual(shown(), [], 'touches prises par un autre raccourci');
  set({ ...normalize({}), windows: { tiling: false } }, { replace: true });
  assert.deepEqual(shown(), [], 'sans rangement automatique, pas de raccourcis');
});
