// Fabriquer et mettre à jour des éléments de page.
export const $ = (s) => document.querySelector(s);

export const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([p, x]) => (p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x)));
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
};

/** `kind` : « main » pour l'action principale, « flat » pour une action discrète. */
export const button = (text, onclick, kind = '') => h('button', { class: `btn ${kind}`.trim(), onclick }, text);
export const link = (text, onclick, title) => h('button', { class: 'link', onclick, title }, text);
export const row = (...kids) => h('div', { class: 'row' }, ...kids);

/** Ajoute et retire ce qu'il faut, sans toucher aux éléments déjà là : les déplacer couperait leur animation. */
export function sync(parent, nodes) {
  const keep = new Set(nodes);
  for (const c of [...parent.children]) if (!keep.has(c)) c.remove();
  for (const n of nodes) if (n.parentNode !== parent) parent.append(n);
}

/** Refait un menu. Le bouton qui avait le focus clavier le garde, à la même place. */
export function refill(parent, ...nodes) {
  const list = () => [...parent.querySelectorAll('button')];
  const focused = list().indexOf(document.activeElement);
  parent.replaceChildren(...nodes);
  if (focused >= 0) list()[focused]?.focus({ preventScroll: true });
}

const keys = new WeakMap();
/** Vrai si `key` diffère de la dernière fois pour cet élément : il faut alors le refaire. */
export function stale(el, key) {
  if (keys.get(el) === key) return false;
  keys.set(el, key);
  return true;
}

let toastTimer;
export function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 4200);
}

export function ask(title, body, yes, no = 'Annuler', cancel = null) {
  const d = $('#ask');
  return new Promise((ok) => {
    const end = (v) => { d.close(); ok(v); };
    const buttons = cancel
      ? [button(cancel, () => end(null), 'flat'), button(no, () => end(false)), button(yes, () => end(true), 'main')]
      : [button(no, () => end(false), 'flat'), button(yes, () => end(true), 'main')];
    buttons[0].autofocus = true; // Entrée, tapée trop vite, ne doit rien engager
    d.replaceChildren(h('h1', {}, title), ...body.filter(Boolean).map((t) => (t.tagName === 'UL' ? t : h('p', {}, t))), row(...buttons));
    d.oncancel = () => ok(cancel ? null : false);
    d.showModal();
  });
}

/** Une erreur attendue devient un message, pas une panne. */
export const attempt = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message); return undefined; } };
