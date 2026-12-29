// Le peu de Win32 nécessaire pour glisser une fenêtre entre le fond d'écran et les icônes.
import koffi from 'koffi';

const user = koffi.load('user32.dll');
const shell = koffi.load('shell32.dll');
koffi.struct('RIZ_RECT', { left: 'int', top: 'int', right: 'int', bottom: 'int' });
const f = (sig, lib = user) => lib.func(sig);
const FindWindowExW = f('intptr FindWindowExW(intptr parent, intptr after, str16 cls, str16 title)');
const SendMessageTimeoutW = f('intptr SendMessageTimeoutW(intptr h, uint32 msg, uintptr w, intptr l, uint32 flags, uint32 ms, _Out_ uintptr *res)');
const SetParent = f('intptr SetParent(intptr h, intptr parent)');
const SetWindowPos = f('bool SetWindowPos(intptr h, intptr after, int x, int y, int w, int hh, uint32 flags)');
const GetWindowLongPtrW = f('intptr GetWindowLongPtrW(intptr h, int i)');
const SetWindowLongPtrW = f('intptr SetWindowLongPtrW(intptr h, int i, intptr v)');
const SetLayeredWindowAttributes = f('bool SetLayeredWindowAttributes(intptr h, uint32 key, uint8 alpha, uint32 flags)');
const GetWindowRect = f('bool GetWindowRect(intptr h, _Out_ RIZ_RECT *r)');
const GetForegroundWindow = f('intptr GetForegroundWindow()');
const GetClassNameW = f('int GetClassNameW(intptr h, _Out_ uint16 *s, int n)');
const IsWindow = f('bool IsWindow(intptr h)');
const SHQueryUserNotificationState = f('int SHQueryUserNotificationState(_Out_ int *state)', shell);

const GetWindowThreadProcessId = f('uint32 GetWindowThreadProcessId(intptr h, _Out_ uint32 *pid)');
const IsWindowVisible = f('bool IsWindowVisible(intptr h)');
const kernel = koffi.load('kernel32.dll');
const OpenProcess = f('intptr OpenProcess(uint32 access, bool inherit, uint32 pid)', kernel);
const CloseHandle = f('bool CloseHandle(intptr h)', kernel);
const QueryFullProcessImageNameW = f('bool QueryFullProcessImageNameW(intptr h, uint32 flags, _Out_ uint16 *s, _Inout_ uint32 *n)', kernel);

const NOACTIVATE = 0x10;
export const rectOf = (h) => { const r = {}; return GetWindowRect(h, r) ? r : null; };
const child = (parent, cls, after = 0) => Number(FindWindowExW(parent, after, cls, null));

export const handleOf = (win) => Number(win.getNativeWindowHandle().readBigUInt64LE());
export const alive = (h) => IsWindow(h);

export function setAlpha(h, a) { SetLayeredWindowAttributes(h, 0, Math.round(Math.min(1, Math.max(0, a)) * 255), 2); }

/** Avant l'affichage : transparente, sans activation, absente de la barre des tâches. */
export function ghost(h) {
  SetWindowLongPtrW(h, -20, Number(GetWindowLongPtrW(h, -20)) | 0x80000 | 0x8000000 | 0x80);
  setAlpha(h, 0);
}

export function embed(h, { x, y, width, height }) {
  const progman = child(0, 'Progman');
  if (!progman) throw new Error('Le bureau de Windows est introuvable.');
  // Demande à l'explorateur de séparer le fond des icônes.
  SendMessageTimeoutW(progman, 0x052c, 0xd, 1, 0, 1000, [0]);
  const icons = child(progman, 'SHELLDLL_DefView');
  let parent = progman;
  if (!icons) {
    // Avant Windows 11 24H2 : les icônes ont leur propre WorkerW, le fond est dans le suivant.
    for (let w = child(0, 'WorkerW'); w; w = child(0, 'WorkerW', w)) {
      if (child(w, 'SHELLDLL_DefView')) { parent = child(0, 'WorkerW', w) || progman; break; }
    }
  }
  const style = Number(GetWindowLongPtrW(h, -16));
  SetWindowLongPtrW(h, -16, ((style & ~0x80000000 & ~0xcf0000) | 0x40000000) >>> 0);
  if (!Number(SetParent(h, parent))) throw new Error('Windows a refusé de placer le fond.');
  const o = rectOf(parent);
  // Juste sous les icônes, donc au-dessus de l'image fixe.
  SetWindowPos(h, icons || 0, x - o.left, y - o.top, width, height, NOACTIVATE | 0x20);
}

/** L'adresse d'un programme. Le droit demandé est le plus faible qui soit : lire son nom, rien d'autre. */
function pathOf(h) {
  const pid = [0];
  GetWindowThreadProcessId(h, pid);
  const proc = pid[0] && Number(OpenProcess(0x1000, false, pid[0]));
  if (!proc) return '';
  const buf = new Uint16Array(1024);
  const n = [buf.length];
  const ok = QueryFullProcessImageNameW(proc, 0, buf, n);
  CloseHandle(proc);
  return ok ? String.fromCharCode(...buf.subarray(0, n[0])) : '';
}

const within = (r, b) => r.left <= b.x && r.top <= b.y && r.right >= b.x + b.width && r.bottom >= b.y + b.height;

/**
 * La fenêtre au premier plan : `hidden`, les écrans qu'elle recouvre entièrement ; `busy`, Windows se dit occupé (plein écran fenêtré) ;
 * `exclusive`, un jeu en plein écran exclusif. `bounds` en pixels réels.
 */
export function front(bounds) {
  const state = [0];
  SHQueryUserNotificationState(state);
  const none = { path: '', full: false, exclusive: state[0] === 3, busy: false, hidden: bounds.map(() => false) };
  const h = Number(GetForegroundWindow());
  const r = h && rectOf(h);
  if (!r) return none;
  const buf = new Uint16Array(64);
  const cls = String.fromCharCode(...buf.subarray(0, GetClassNameW(h, buf, 64)));
  if (['Progman', 'WorkerW', 'XamlExplorerHostIslandWindow'].includes(cls)) return none;
  const hidden = bounds.map((b) => within(r, b));
  const full = none.exclusive || hidden.includes(true);
  return { ...none, hidden, full, busy: state[0] === 2, path: full ? pathOf(h) : '' };
}

/** Les écrans où le fond est invisible : inutile d'y dessiner. Pendant un jeu, tous, pour lui laisser la carte graphique. */
export const covered = ({ hidden, exclusive, busy }) => (exclusive || (busy && hidden.includes(true)) ? hidden.map(() => true) : hidden);

/** Les barres de YASB, une par écran. */
export function barWindows() {
  const out = [];
  for (let h = Number(FindWindowExW(0, 0, null, 'YasbBar')); h; h = Number(FindWindowExW(0, h, null, 'YasbBar'))) if (IsWindowVisible(h) && /\\yasb\.exe$/i.test(pathOf(h))) out.push(h);
  return out;
}
/** Déplace sans redimensionner, ni activer, ni changer l'ordre des fenêtres. */
export const moveTo = (h, x, y) => SetWindowPos(h, 0, x, y, 0, 0, 0x4000 | NOACTIVATE | 0x5);
