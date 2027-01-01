// Vérifie la navigation au clavier : un menu refait garde le focus, et chaque étape a son raccourci.
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

const document = globalThis.document = {};

class FakeEl {
  constructor(tag) {
    Object.assign(this, { tagName: tag.toUpperCase(), children: [], listeners: {}, disabled: false });
    this.style = { setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  setAttribute(k, v) { this[k] = v; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  append(...nodes) { this.children.push(...nodes); }
  // Comme dans un navigateur : retirer l'élément actif rend le focus à la page.
  replaceChildren(...nodes) {
    if (this.contains(document.activeElement)) document.activeElement = document.body;
    this.children = nodes;
  }
  all() { return this.children.filter((c) => c instanceof FakeEl).flatMap((c) => [c, ...c.all()]); }
  contains(el) { return el === this || this.all().includes(el); }
  querySelectorAll() { return this.all().filter((c) => c.tagName === 'BUTTON'); }
  // Sans `preventScroll`, le navigateur fait défiler jusqu'à l'élément : il devient visible.
  focus({ preventScroll = false } = {}) { if (!this.disabled) { document.activeElement = this; this.shown = !preventScroll; } }
  get label() { return this.ariaLabel || this.children.map((c) => (c instanceof FakeEl ? c.label : c)).join(''); }
}

const page = new Map();
const at = (sel) => {
  if (sel === '#steps [aria-current]') return at('#steps').all().find((b) => b.ariaCurrent) || null;
  if (!page.has(sel)) page.set(sel, new FakeEl('div'));
  return page.get(sel);
};
const onWindow = {};
const body = new FakeEl('body');
Object.assign(document, { createElement: (tag) => new FakeEl(tag), querySelector: at, querySelectorAll: () => [], body, documentElement: new FakeEl('html'), activeElement: body });
globalThis.window = { addEventListener: (name, fn) => { onWindow[name] = fn; } };
globalThis.matchMedia = () => ({ matches: false });
globalThis.ResizeObserver = class { observe() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.riz = { chrome() {} };

const state = await import('../src/ui/state.js');
const nav = await import('../src/ui/nav.js');
const { preview, renderUnder } = await import('../src/ui/stage.js');
await import('../src/ui/keys.js');

const IDS = ['ambiance', 'style', 'fond', 'fenetres', 'barre', 'terminal', 'moniteur', 'fichiers', 'installer'];
for (const id of [...IDS, 'bureau', 'raccourcis', 'nouveautes', 'apropos']) nav.panels[id] = () => [];
const SCREEN = { w: 1920, h: 1080, primary: true };
state.setInfo({ displays: [SCREEN] });
preview.setDisplay(SCREEN);

/** Comme Entrée sur un bouton : il a le focus, puis il agit. */
const press = (menu, label) => {
  const el = at(menu).querySelectorAll().find((b) => b.label.startsWith(label));
  assert.ok(el && !el.disabled, label);
  el.focus();
  el.listeners.click();
};
const focused = () => document.activeElement.label;

beforeEach(() => { document.activeElement = body; nav.jump('ambiance'); });

test('ouvrir une étape ou une page garde le focus sur son bouton', () => {
  press('#steps', '3. Fond');
  assert.ok(nav.at('fond'));
  assert.equal(focused(), '3. Fond');
  press('#tabs', 'Raccourcis');
  assert.ok(nav.at('raccourcis'));
  assert.equal(focused(), 'Raccourcis');
});

test('« Suivant » puis « Retour » se suivent au clavier, jusqu’aux deux bouts', () => {
  for (const id of IDS.slice(1, -1)) {
    press('#foot', 'Suivant');
    assert.ok(nav.at(id));
    assert.match(focused(), /^Suivant/);
  }
  press('#foot', 'Suivant');
  assert.equal(focused(), '9. Installer', 'plus de « Suivant » : l’étape ouverte prend le focus');
  assert.ok(document.activeElement.shown, 'la colonne défile jusqu’à l’étape qui prend le focus');
  for (const id of IDS.slice(1, -1).reverse()) {
    press('#foot', 'Retour');
    assert.ok(nav.at(id));
    assert.equal(focused(), 'Retour');
  }
  press('#foot', 'Retour');
  assert.equal(focused(), '1. Ambiance', '« Retour » est désactivé à la première étape');
});

test('un menu refait ne prend pas le focus à ce qui l’a', () => {
  nav.renderAll();
  assert.equal(document.activeElement, body);
});

test('les boutons de l’aperçu gardent le focus quand leur texte change', () => {
  preview.zoom = false;
  renderUnder();
  press('#under', 'Voir en plus gros');
  assert.equal(focused(), 'Voir en taille réelle');
  press('#under', 'Voir en taille réelle');
  assert.equal(focused(), 'Voir en plus gros');
});

/** Presse Ctrl et un chiffre ; vrai si l'application a pris la touche. */
const ctrl = (n) => {
  let stopped = false;
  onWindow.keydown({ ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, key: String(n), code: `Digit${n}`, keyCode: 48 + n, target: {}, getModifierState: () => false, preventDefault() { stopped = true; } });
  return stopped;
};

test('Ctrl et un chiffre ouvrent chacune des étapes, la dernière comprise', () => {
  IDS.forEach((id, i) => {
    assert.ok(ctrl(i + 1));
    assert.ok(nav.at(id), `Ctrl + ${i + 1}`);
  });
});

test('Ctrl et un chiffre ne changent pas de page derrière une question ouverte', () => {
  nav.jump('bureau');
  at('#ask').open = true;
  try {
    for (const n of [1, 9]) {
      ctrl(n);
      assert.ok(nav.at('bureau'), `Ctrl + ${n}`);
    }
  } finally { at('#ask').open = false; }
  ctrl(9);
  assert.ok(nav.at('installer'), 'le raccourci revient une fois la question fermée');
});
