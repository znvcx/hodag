// Les règles par application : laquelle, et ce qu'on en fait.
import { RULES } from '../shared/model.js';
import { attempt, button, h, toast } from './dom.js';
import { at, renderPanel } from './nav.js';
import { config, set } from './state.js';

let running = null; // les programmes ouverts, pour proposer leur nom
const save = (rules) => set({ windows: { rules } });
const select = (value, label, onchange) => h('select', { ariaLabel: label, onchange }, Object.entries(RULES).map(([v, name]) => h('option', { value: v, selected: v === value }, name)));

const loadRunning = attempt(async () => { running = []; running = await riz.runningApps(); if (at('fenetres')) renderPanel(); });

export function rulesEditor() {
  if (!running) loadRunning();
  const { rules } = config.windows;
  const name = h('input', { type: 'text', list: 'ouvertes', placeholder: 'Discord', ariaLabel: 'Nom de l’application', onkeydown: (e) => { if (e.key === 'Enter') add(); } });
  const what = select('float', 'Que faire de cette application', null);
  const add = () => {
    const app = name.value.trim();
    if (!app) return toast('Écris le nom d’une application, ou choisis-la dans la liste.');
    const kept = rules.filter((r) => r.app.toLowerCase() !== app.replace(/\.exe$/i, '').toLowerCase());
    save([...kept, { app, do: what.value }]);
    if (config.windows.rules.length <= kept.length) {
      return toast(kept.length >= 40 ? 'Tu as déjà 40 règles. Retire-en une avant d’en ajouter.' : 'Ce nom ne peut pas servir.');
    }
    return undefined;
  };
  return h('div', { class: 'field' },
    h('h2', {}, 'Règles par application'),
    rules.map((r) => h('div', { class: 'rule' }, h('b', {}, r.app),
      select(r.do, `Que faire de ${r.app}`, (e) => save(rules.map((x) => (x === r ? { ...r, do: e.target.value } : x)))),
      h('button', { class: 'btn flat', ariaLabel: `Retirer la règle de ${r.app}`, onclick: () => save(rules.filter((x) => x !== r)) }, 'Retirer'))),
    h('div', { class: 'rule' }, name, what, button('Ajouter', add)),
    h('datalist', { id: 'ouvertes' }, (running || []).map((n) => h('option', { value: n }))),
    h('small', {}, 'Une règle s’applique aux fenêtres ouvertes après « Appliquer ». « Laisser tranquille » : ni rangée, ni déplacée.'));
}
