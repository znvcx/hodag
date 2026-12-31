// Des milliers de rices abîmés ou piégés : rien ne doit planter, ni laisser passer une commande.
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'js-yaml';
import * as gen from '../src/engine/generate.js';
import { AMBIANCES, fromAmbiance } from '../src/shared/ambiances.js';
import { DEFAULTS, normalize } from '../src/shared/model.js';
import { shortcuts } from '../src/shared/shortcuts.js';

let dice = 11;
const roll = (n) => (dice = (dice * 48271) % 2147483647) % n;
const MARK = 'PIEGE';
const poison = [
  null, undefined, true, -1, 1e308, NaN, '', [], {}, [[]], '__proto__', 'constructor', `"\n- ${MARK}`, `'; ${MARK} #`, `$(${MARK})`, `\`${MARK}\``, `} * { ${MARK}`, `%${MARK}%`, `</style>${MARK}`,
  `C:\\a\\..\\${MARK}.png`, `\\\\serveur\\${MARK}.png`, `\u202e${MARK}\0`, 'x'.repeat(5000), { toString: 1 }, [MARK, { a: MARK }], `alt+${MARK}`, 'ctrl+alt+x',
];
const paths = (o, at = []) => Object.entries(o).flatMap(([k, v]) => [[...at, k], ...(v && typeof v === 'object' && !Array.isArray(v) ? paths(v, [...at, k]) : [])]);
const all = [...paths(DEFAULTS), ['wallpaper', 'side'], ...['close', 'web', 'exit', 'launcher', 'workspace'].map((k) => ['keys', k])];

function spoil(rice) {
  const out = structuredClone(rice);
  for (let i = 0; i <= roll(6); i++) {
    const at = all[roll(all.length)];
    let o = out;
    for (const k of at.slice(0, -1)) o = o?.[k];
    if (o && typeof o === 'object') o[at.at(-1)] = poison[roll(poison.length)];
  }
  return out;
}
const texts = (c) => [gen.glazewm(c), gen.yasbConfig(c), gen.yasbStyles(c), gen.terminalFragment(c), gen.shellScript(c), gen.fastfetch(c, 'C:\\x'), gen.btopTheme(c), gen.btopConf(c, ''), gen.logoFile(c), ...['yazi', 'superfile', 'sigma'].flatMap((explorer) => Object.values(gen.explorerFiles({ ...c, explorer })))];

test('un rice abîmé redevient un rice sain', () => {
  const commands = new Set(AMBIANCES.map(fromAmbiance).flatMap((c) => load(gen.glazewm(c)).keybindings.flatMap((k) => k.commands)));
  for (const n of ['float', 'leave', 'game', ...'123456789']) load(gen.glazewm({ windows: { rules: [{ app: 'x', do: n }] } })).window_rules.forEach((r) => r.commands.forEach((x) => commands.add(x)));
  for (const frameless of [true, false]) load(gen.glazewm({ terminal: { frameless } })).keybindings.forEach((k) => k.commands.forEach((x) => commands.add(x)));
  load(gen.glazewm({ explorer: 'yazi' })).keybindings.forEach((k) => k.commands.forEach((x) => commands.add(x)));
  load(gen.glazewm({ explorer: 'sigma' })).keybindings.forEach((k) => k.commands.forEach((x) => commands.add(x)));
  load(gen.glazewm({ explorer: 'yazi', terminal: { frameless: false } })).keybindings.forEach((k) => k.commands.forEach((x) => commands.add(x)));
  for (let i = 0; i < 3000; i++) {
    const c = normalize(spoil(fromAmbiance(AMBIANCES[i % AMBIANCES.length])));
    assert.deepEqual(normalize(structuredClone(c)), c, 'normalize est stable');
    shortcuts(c);
    if (i % 5) continue;
    const [wm, bar, css, terminal, shell, fetch, ...rest] = texts(c);
    for (const k of [...load(wm).keybindings, ...load(wm).window_rules]) for (const x of k.commands) assert.ok(commands.has(x), x);
    load(bar);
    JSON.parse(terminal);
    JSON.parse(fetch);
    assert.doesNotMatch(css, /undefined|NaN|null/);
    // Le seul texte libre qui atteint un fichier est la liste des applis à ignorer, sans aucun signe actif.
    for (const t of [bar, css, terminal, shell, fetch, ...rest]) assert.ok(!t.includes(MARK), 'aucun texte libre ici');
    assert.doesNotMatch(wm, new RegExp(`[$%\`\\\\;}]\\(?${MARK}`));
  }
  assert.equal({}.polluted, undefined);
});

test('l’invite retire les caractères de contrôle lus dans .git/HEAD', () => {
  const script = gen.shellScript(DEFAULTS);
  assert.ok(script.includes("$git = $git -replace '\\p{Cc}', ''"));
});
