// Les portes vers Windows : programmes système, liste des processus, script PowerShell, registre.
import { execFile, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import koffi from 'koffi';
import { isLight, mix, toRgb } from '../shared/color.js';
import { wait } from './files.js';

export const run = promisify(execFile);
/** Lance un programme qui nous survit. */
export const launch = ({ exe, args }) => spawn(exe, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();

// Toujours par leur adresse complète : sinon, Windows prendrait d'abord un « tar.exe » posé dans le dossier courant,
// par exemple celui des téléchargements pour la version portable.
const SYSTEM = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
export const BIN = {
  cmd: path.join(SYSTEM, 'cmd.exe'), msiexec: path.join(SYSTEM, 'msiexec.exe'), tar: path.join(SYSTEM, 'tar.exe'), reg: path.join(SYSTEM, 'reg.exe'), taskkill: path.join(SYSTEM, 'taskkill.exe'),
  powershell: path.join(SYSTEM, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
};

// ------------------------------------------------------------- processus

const kernel = koffi.load('kernel32.dll');
const Entry = koffi.struct('RIZ_PROCESS', {
  size: 'uint32', usage: 'uint32', pid: 'uint32', heap: 'uintptr', module: 'uint32', threads: 'uint32', parent: 'uint32', priority: 'int32', flags: 'uint32',
  name: koffi.array('char16', 260, 'String'),
});
const Snapshot = kernel.func('intptr CreateToolhelp32Snapshot(uint32 flags, uint32 pid)');
const First = kernel.func('bool Process32FirstW(intptr snap, _Inout_ RIZ_PROCESS *e)');
const Next = kernel.func('bool Process32NextW(intptr snap, _Inout_ RIZ_PROCESS *e)');
const Close = kernel.func('bool CloseHandle(intptr h)');

/** Noms des programmes en cours, en minuscules. Quelques millisecondes, contre une seconde pour tasklist. */
export function processes() {
  const names = new Set();
  const snap = Snapshot(2, 0);
  const e = { size: koffi.sizeof(Entry), usage: 0, pid: 0, heap: 0, module: 0, threads: 0, parent: 0, priority: 0, flags: 0, name: '' };
  for (let ok = First(snap, e); ok; ok = Next(snap, e)) names.add(e.name.toLowerCase());
  Close(snap);
  return names;
}

/** Attend que `test(processus)` soit vrai ; rend faux si le délai passe. */
export async function until(test, ms) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (test(processes())) return true;
  return test(processes());
}

// ------------------------------------------------------------ PowerShell

// Hors de l'archive du paquet, pour que PowerShell puisse le lire.
const SCRIPT = fileURLToPath(new URL('./system.ps1', import.meta.url)).replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);

/** Lance system.ps1 : données et réponse passent en JSON par l'entrée et la sortie, sans fichier intermédiaire. */
export async function powershell(action, data = null) {
  const job = run(BIN.powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Action', action], { windowsHide: true, timeout: 60000, maxBuffer: 8e6 });
  job.child.stdin.on('error', () => {}); // PowerShell s'est arrêté avant de lire : l'erreur utile est la sienne
  job.child.stdin.end(JSON.stringify(data));
  try { return JSON.parse((await job).stdout); } catch (e) {
    // Délai dépassé : le message de Node ne montre que la ligne de commande, avec les chemins du compte.
    if (e.killed) throw new Error(`Windows n’a pas répondu à temps pour l’opération « ${action} ». Ferme les programmes les plus lourds, ou redémarre le PC, puis réessaie.`, { cause: e });
    throw new Error(`Windows a refusé l’opération « ${action} ». ${String(e.stderr || e.message).split('\n')[0]}`, { cause: e });
  }
}

// -------------------------------------------------------------- registre

/** Les valeurs du registre qui accordent Windows à la palette. */
export function accentRegistry(p) {
  const dword = (rgb, a) => (((a << 24) | (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]) | 0);
  const [r, g, b] = toRgb(p.main);
  const abgr = dword([b, g, r], 0xff);
  const light = isLight(p.bg) ? 1 : 0;
  // Windows attend huit nuances, de la plus claire à la plus sombre ; la quatrième est la couleur de base.
  const shades = [0.6, 0.4, 0.2, 0, -0.2, -0.4, -0.6].map((t) => (t >= 0 ? mix(p.main, '#ffffff', t) : mix(p.main, '#000000', -t)));
  const palette = Buffer.from([...shades, p.second].flatMap((h) => [...toRgb(h), 0]));
  const dwm = 'HKCU:\\Software\\Microsoft\\Windows\\DWM';
  const accent = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent';
  const theme = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize';
  const d = (key, name, value) => ({ path: key, name, exists: true, kind: 'DWord', value });
  const [mr, mg, mb] = toRgb(shades[4]);
  return [
    d('HKCU:\\Control Panel\\Desktop', 'AutoColorization', 0),
    d(dwm, 'AccentColor', abgr), d(dwm, 'ColorizationColor', dword([r, g, b], 0xc4)), d(dwm, 'ColorizationAfterglow', dword([r, g, b], 0xc4)),
    d(accent, 'AccentColorMenu', abgr), d(accent, 'StartColorMenu', dword([mb, mg, mr], 0xff)),
    { path: accent, name: 'AccentPalette', exists: true, kind: 'Binary', value: palette.toString('base64') },
    d(theme, 'AppsUseLightTheme', light), d(theme, 'SystemUsesLightTheme', light),
  ];
}
