// Vérifie les panneaux, l'aperçu des fenêtres et les hooks de navigation de l'interface.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { normalize, resolvePalette } from '../src/shared/model.js';

const root = path.resolve(import.meta.dirname, '..');

function installDom() {
  class FakeClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...c) { c.forEach((x) => this.set.add(x)); }
    remove(...c) { c.forEach((x) => this.set.delete(x)); }
    toggle(c, force) {
      if (force === undefined) return this.set.has(c) ? (this.set.delete(c), false) : (this.set.add(c), true);
      if (force) this.set.add(c); else this.set.delete(c);
      return !!force;
    }
    contains(c) { return this.set.has(c); }
  }
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.style = { setProperty(k, v) { this[k] = v; } };
      this.dataset = {};
      this.classList = new FakeClassList(this);
      this.listeners = {};
      this.clientWidth = 800;
      this.clientHeight = 600;
      this._className = '';
    }
    set className(v) {
      this._className = v;
      this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean));
    }
    get className() { return this._className; }
    setAttribute(k, v) { this[k] = v; }
    addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'string') this.children.push({ textContent: n });
        else if (n) { n.parentNode = this; this.children.push(n); }
      }
    }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this); }
    querySelectorAll() { return []; }
    contains() { return false; }
  }
  const byId = new Map([
    ['#desk', new FakeEl('div')],
    ['#screen', new FakeEl('div')],
    ['#screenbox', new FakeEl('div')],
    ['#under', new FakeEl('div')],
    ['#body', new FakeEl('div')],
    ['#tabs', new FakeEl('div')],
    ['#steps', new FakeEl('div')],
    ['#foot', new FakeEl('div')],
  ]);
  globalThis.document = {
    createElement: (tag) => new FakeEl(tag),
    querySelector: (sel) => byId.get(sel) || new FakeEl('div'),
    body: new FakeEl('body'),
    documentElement: new FakeEl('html'),
    activeElement: null,
    fonts: { ready: Promise.resolve(), load: async () => [] },
  };
  globalThis.window = { addEventListener() {} };
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  globalThis.riz = {
    startInfo: async () => ({ displays: [{ w: 1920, h: 1080, scale: 1, primary: true }], state: {}, step: null, version: '1.0.0', hwctrl: false, participation: null }),
    onGo() {},
    onState() {},
    onProgress() {},
    onRender() {},
    onUpdateProgress() {},
    chrome() {},
    tools: async () => [],
  };
}

function textOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.textContent && !node.children?.length) return node.textContent;
  return (node.children || []).map(textOf).join(' ');
}

function flatten(nodes) {
  return [nodes].flat(5).filter((x) => x && typeof x === 'object');
}

test('fond() : affiche le sélecteur d’écran seulement avec plusieurs écrans et la vitesse seulement si animé', async () => {
  installDom();
  const { setInfo, set } = await import(pathToFileURL(path.join(root, 'src', 'ui', 'state.js')).href);
  const { preview } = await import(pathToFileURL(path.join(root, 'src', 'ui', 'stage.js')).href);
  const { fond } = await import(pathToFileURL(path.join(root, 'src', 'ui', 'panels.js')).href);

  // 1 écran, non animé, palette sombre
  const d1 = { w: 1920, h: 1080, primary: true };
  const d2 = { w: 1280, h: 1024, primary: false };
  setInfo({ displays: [d1] });
  preview.setDisplay(d1);
  set({ palette: 'nord', wallpaper: { kind: 'aurora', animate: false, side: null } });
  const oneStatic = flatten(fond()).map(textOf).join(' | ');
  assert.ok(!oneStatic.includes('Écran principal'), 'pas de sélecteur avec un seul écran');
  assert.ok(!oneStatic.includes('Pour tous les écrans'), 'pas de section multi-écrans avec un seul écran');
  assert.ok(!oneStatic.includes('Vitesse'), 'pas de curseur de vitesse quand le fond est fixe');
  assert.ok(oneStatic.includes('Atténuer'), 'curseur Atténuer toujours présent');
  assert.ok(oneStatic.includes('Noirs profonds'), 'Noirs profonds visible sur palette sombre');
  assert.ok(oneStatic.includes('Redessiner autrement') && oneStatic.includes('Utiliser mon image'));
  assert.ok(!oneStatic.includes('Teinter avec ma palette') && !oneStatic.includes('Accorder les couleurs à cette image'));

  // 1 écran, animé
  set({ wallpaper: { animate: true } });
  const oneAnim = flatten(fond()).map(textOf).join(' | ');
  assert.ok(oneAnim.includes('Vitesse'), 'curseur de vitesse affiché quand le fond est animé');

  // 2 écrans, non animé
  setInfo({ displays: [d1, d2] });
  preview.setDisplay(d1);
  set({ wallpaper: { animate: false } });
  const two = flatten(fond()).map(textOf).join(' | ');
  assert.ok(two.includes('Écran principal') && two.includes('Autre écran'), 'sélecteur affiché avec deux écrans');
  assert.ok(two.includes('Pour tous les écrans'), 'section commune affichée avec plusieurs écrans');
  assert.ok(two.includes('Atténuer'));
  assert.ok(!two.includes('Vitesse'));

  // Écran secondaire sans fond dédié : cache les cartes mais garde la section commune
  preview.setDisplay(d2);
  const sideSame = flatten(fond()).map(textOf).join(' | ');
  assert.ok(sideSame.includes('Un fond différent ici'));
  assert.ok(!sideSame.includes('Fond animé') && !sideSame.includes('Redessiner autrement'));
  assert.ok(sideSame.includes('Pour tous les écrans') && sideSame.includes('Atténuer'));

  // Écran secondaire avec fond dédié : montre les choix de fond
  set({ wallpaper: { side: { kind: 'aurora', seed: 2, image: null } } });
  const sideOwn = flatten(fond()).map(textOf).join(' | ');
  assert.ok(sideOwn.includes('Fond animé') && sideOwn.includes('Redessiner autrement'));
  preview.setDisplay(d1);

  // 3 écrans
  setInfo({ displays: [d1, d2, d2] });
  const three = flatten(fond()).map(textOf).join(' | ');
  assert.ok(three.includes('Autres écrans'), 'pluriel à partir de trois écrans');

  // Image et palette claire : teinte visible, noirs profonds cachés
  set({ palette: 'latte', wallpaper: { kind: 'image', image: 'C:\\fake\\img.png' } });
  const lightImg = flatten(fond()).map(textOf).join(' | ');
  assert.ok(lightImg.includes('Teinter avec ma palette'));
  assert.ok(lightImg.includes('Changer d’image') && lightImg.includes('Accorder les couleurs à cette image'));
  assert.ok(!lightImg.includes('Redessiner autrement'));
  assert.ok(lightImg.includes('Atténuer'));
  assert.ok(!lightImg.includes('Noirs profonds'));
});

test('Preview.app() : traite terminal, btop et explorateurs en terminal, et laisse les autres fenêtres en mode appli', async () => {
  installDom();
  const { Preview } = await import(pathToFileURL(path.join(root, 'src', 'ui', 'preview.js')).href);
  const p = new Preview(globalThis.document.querySelector('#desk'), globalThis.document.querySelector('#screen'), globalThis.document.querySelector('#screenbox'));

  const base = normalize({ explorer: 'windows', terminal: { frameless: true, retro: true, padding: 14, fontSize: 12 }, windows: { hideTitle: false } });
  p.config = base;
  p.p = resolvePalette(base);

  // terminal -> isTerm = true (fond --term, crt, sans barre de titre car frameless)
  const term = p.app('terminal');
  assert.equal(term.length, 1, 'terminal sans barre de titre quand frameless');
  assert.equal(term[0].style.background, 'var(--term)');
  assert.equal(term[0].style.padding, '14px');
  assert.ok(term[0].classList.contains('crt'));

  // btop -> isTerm = true (fond --term, padding 6px, sans barre de titre quand frameless)
  const btop = p.app('btop');
  assert.equal(btop.length, 1);
  assert.equal(btop[0].style.background, 'var(--term)');
  assert.equal(btop[0].style.padding, '6px');

  // files avec explorateur Windows -> isTerm = false (fond p.bg, padding 0px, avec barre de titre même si terminal.frameless)
  const winFiles = p.app('files');
  assert.equal(winFiles.length, 2, 'barre de titre présente pour Explorateur Windows');
  assert.equal(winFiles[1].style.background, p.p.bg);
  assert.equal(winFiles[1].style.padding, 0);
  assert.equal(winFiles[1].style.fontFamily, 'Segoe UI');

  // files avec yazi -> inTerm = true, donc isTerm = true
  p.config = normalize({ ...base, explorer: 'yazi' });
  const yaziFiles = p.app('files');
  assert.equal(yaziFiles.length, 1, 'yazi hérite du mode sans bordure du terminal');
  assert.equal(yaziFiles[0].style.background, 'var(--term)');
  assert.equal(yaziFiles[0].style.padding, '6px');

  // editor -> isTerm = false, mais police mono
  const ed = p.app('editor');
  assert.equal(ed.length, 2);
  assert.equal(ed[1].style.background, p.p.bg);
  assert.notEqual(ed[1].style.fontFamily, 'Segoe UI');

  // hideTitle: true retire la barre de titre même pour les applis ; frameless: false la garde pour le terminal
  p.config = normalize({ ...base, terminal: { ...base.terminal, frameless: false }, windows: { hideTitle: true } });
  assert.equal(p.app('editor').length, 1);
  p.config = normalize({ ...base, terminal: { ...base.terminal, frameless: false }, windows: { hideTitle: false } });
  assert.equal(p.app('terminal').length, 2);
});

test('app.js hooks.enter : ferme le mode large, charge le bureau et montre la bonne appli dans l’aperçu', async (t) => {
  installDom();
  const calls = { wide: [], loadDesk: 0, showApp: [], stopRecording: 0, forget: 0 };
  let wideState = true;

  const stubs = {
    [pathToFileURL(path.join(root, 'src', 'ui', 'stage.js')).href]: () => ({
      isWide: () => wideState,
      wide: (v) => { wideState = v; calls.wide.push(v); },
      showApp: (app) => calls.showApp.push(app),
      preview: { setDisplay() {}, repaint() {} },
      refresh() {},
      renderUnder() {},
      skin() {},
      lookAt() {},
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'desk.js')).href]: () => ({
      deskPanel: () => [],
      loadDesk: () => { calls.loadDesk++; },
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'keys.js')).href]: () => ({
      shortcutsPanel: () => [],
      stopRecording: () => { calls.stopRecording++; },
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'install.js')).href]: () => ({
      forget: () => { calls.forget++; },
      installPanel: () => [],
      installing: () => false,
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'participation.js')).href]: () => ({
      askParticipation: async () => {},
      participationSection: () => [],
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'news.js')).href]: () => ({
      announce() {},
      newsPanel: () => [],
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'update.js')).href]: () => ({
      lookForUpdate() {},
    }),
    [pathToFileURL(path.join(root, 'src', 'ui', 'panels.js')).href]: () => ({
      ambiance: () => [],
    }),
  };

  const reg = registerHooks({
    resolve(specifier, context, nextResolve) {
      const next = nextResolve(specifier, context);
      if (stubs[next.url]) return { url: `stub-ui:${next.url}`, shortCircuit: true };
      return next;
    },
    load(url, context, nextLoad) {
      if (url.startsWith('stub-ui:')) {
        const key = url.slice(8);
        const mod = stubs[key]();
        globalThis.__uiTestStubs = globalThis.__uiTestStubs || {};
        globalThis.__uiTestStubs[key] = mod;
        return {
          format: 'module',
          shortCircuit: true,
          source: Object.keys(mod).map((n) => `export const ${n} = globalThis.__uiTestStubs[${JSON.stringify(key)}][${JSON.stringify(n)}];`).join('\n'),
        };
      }
      return nextLoad(url, context);
    },
  });
  t.after(() => reg.deregister());

  const { hooks, panels } = await import(pathToFileURL(path.join(root, 'src', 'ui', 'nav.js')).href);
  await import(pathToFileURL(path.join(root, 'src', 'ui', 'app.js')).href);

  for (const id of ['ambiance', 'raccourcis', 'installer', 'bureau', 'nouveautes', 'apropos']) {
    assert.equal(typeof panels[id], 'function', `panneau ${id} enregistré`);
  }

  calls.wide.length = 0;
  calls.showApp.length = 0;
  calls.loadDesk = 0;
  calls.stopRecording = 0;
  calls.forget = 0;

  wideState = true;
  hooks.enter('fichiers');
  assert.deepEqual(calls.wide, [false]);
  assert.deepEqual(calls.showApp, ['files']);
  assert.equal(calls.loadDesk, 0);

  wideState = false;
  hooks.enter('moniteur');
  assert.deepEqual(calls.wide, [false]);
  assert.deepEqual(calls.showApp, ['files', 'btop']);

  hooks.enter('bureau');
  assert.equal(calls.loadDesk, 1);
  assert.deepEqual(calls.showApp, ['files', 'btop', null]);

  hooks.enter('ambiance');
  assert.equal(calls.loadDesk, 1);
  assert.deepEqual(calls.showApp, ['files', 'btop', null, null]);

  hooks.leave(false);
  assert.equal(calls.stopRecording, 1);
  assert.equal(calls.forget, 0);
  hooks.leave(true);
  assert.equal(calls.stopRecording, 2);
  assert.equal(calls.forget, 1);
});
