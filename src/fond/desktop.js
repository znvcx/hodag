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

/** Avant l'affichage : transparente, sans activation, absente de la barre des tâches. `through` : les clics passent au travers. */
export function ghost(h, through = false) {
  SetWindowLongPtrW(h, -20, Number(GetWindowLongPtrW(h, -20)) | 0x80000 | 0x8000000 | 0x80 | (through ? 0x20 : 0));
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
  if (!o) throw new Error('Le bureau de Windows a disparu.');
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

const DESKTOP = ['Progman', 'WorkerW', 'XamlExplorerHostIslandWindow'];
function classOf(h) {
  const buf = new Uint16Array(64);
  return String.fromCharCode(...buf.subarray(0, GetClassNameW(h, buf, 64)));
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
  if (DESKTOP.includes(classOf(h))) return none;
  const hidden = bounds.map((b) => within(r, b));
  const full = none.exclusive || hidden.includes(true);
  return { ...none, hidden, full, busy: state[0] === 2, path: full ? pathOf(h) : '' };
}

const GetWindow = f('intptr GetWindow(intptr h, uint32 what)');
const GetTopWindow = f('intptr GetTopWindow(intptr h)');
const IsIconic = f('bool IsIconic(intptr h)');
const GetWindowTextLengthW = f('int GetWindowTextLengthW(intptr h)');
const GetLayeredWindowAttributes = f('bool GetLayeredWindowAttributes(intptr h, _Out_ uint32 *key, _Out_ uint8 *alpha, _Out_ uint32 *flags)');
const dwm = koffi.load('dwmapi.dll');
const frameOf = f('int DwmGetWindowAttribute(intptr h, uint32 what, _Out_ RIZ_RECT *out, uint32 size)', dwm);
const DwmCloaked = dwm.func('DwmGetWindowAttribute', 'int', ['intptr', 'uint32', koffi.out('int *'), 'uint32']);
// Transparente aux clics, outil ou jamais active : une surimpression, qui ne cache rien.
const OVERLAY = 0x20 | 0x80 | 0x8000000;

/** Les fenêtres qui cachent ce qu'il y a derrière, tous écrans confondus. Dans le doute, une fenêtre ne cache rien : mieux vaut un fond animé pour rien qu'un fond figé. */
export function opaque(seeThrough = () => false) {
  const out = [];
  let left = 500;
  for (let h = Number(GetTopWindow(0)); h && left--; h = Number(GetWindow(h, 2))) {
    if (!IsWindowVisible(h) || IsIconic(h) || !GetWindowTextLengthW(h)) continue;
    const style = Number(GetWindowLongPtrW(h, -20));
    if (style & OVERLAY) continue;
    if (style & 0x80000) {
      const [alpha, flags] = [[0], [0]];
      if (!GetLayeredWindowAttributes(h, [0], alpha, flags) || flags[0] & 1 || (flags[0] & 2 && alpha[0] < 200)) continue;
    }
    const cloaked = [0];
    DwmCloaked(h, 14, cloaked, 4);
    const r = {};
    if (cloaked[0] || frameOf(h, 9, r, 16)) continue;
    const cls = classOf(h);
    if (!DESKTOP.includes(cls) && !seeThrough(cls)) out.push(r);
  }
  return out;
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

/** Déplace et redimensionne, sans activer ni changer l'ordre des fenêtres. */
const place = (h, { x, y, width, height }) => SetWindowPos(h, 0, x, y, width, height, 0x4000 | NOACTIVATE | 0x4);

// ------------------------------------------------- la zone de destination (zone.js)

/** Affiche au-dessus de tout, sans prendre la main. */
export const float = (h, { x, y, width, height }) => SetWindowPos(h, -1, x, y, width, height, NOACTIVATE | 0x40);
export const hide = (h) => SetWindowPos(h, 0, 0, 0, 0, 0, NOACTIVATE | 0x80 | 0x7);
const setFrame = dwm.func('DwmSetWindowAttribute', 'int', ['intptr', 'uint32', koffi.pointer('uint32'), 'uint32']);
/** Les coins et le bord, comme les fenêtres du rice. Sans effet avant Windows 11. */
export function dress(h, color, corners) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  setFrame(h, 33, [{ square: 1, rounded: 2, small_rounded: 3 }[corners] ?? 2], 4);
  setFrame(h, 34, [r | (g << 8) | (b << 16)], 4);
}

// ------------------------------------------------ déplacer à la souris (drag.js)

koffi.struct('RIZ_POINT', { x: 'int', y: 'int' });
koffi.struct('RIZ_MOUSE', { pt: 'RIZ_POINT', data: 'uint32', flags: 'uint32', time: 'uint32', extra: 'uintptr' });
const MouseProc = koffi.proto('intptr RIZ_MouseProc(int code, uintptr message, RIZ_MOUSE *info)');
const SetWindowsHookExW = f('intptr SetWindowsHookExW(int id, RIZ_MouseProc *fn, intptr mod, uint32 thread)');
const UnhookWindowsHookEx = f('bool UnhookWindowsHookEx(intptr hook)');
const CallNextHookEx = f('intptr CallNextHookEx(intptr hook, int code, uintptr message, RIZ_MOUSE *info)');
const GetModuleHandleW = f('intptr GetModuleHandleW(str16 name)', kernel);
const GetAsyncKeyState = f('int16 GetAsyncKeyState(int vk)');
const WindowFromPoint = f('intptr WindowFromPoint(RIZ_POINT p)');
const GetAncestor = f('intptr GetAncestor(intptr h, uint32 what)');
const GetCursorPos = f('bool GetCursorPos(_Out_ RIZ_POINT *p)');
const IsZoomed = f('bool IsZoomed(intptr h)');
const SetForegroundWindow = f('bool SetForegroundWindow(intptr h)');
const keybd_event = f('void keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr extra)');

const pressed = (vk) => (GetAsyncKeyState(vk) & 0x8000) !== 0;
const [SHIFT, CTRL, LCTRL, LALT, RALT, LWIN, RWIN] = [0x10, 0x11, 0xa2, 0xa4, 0xa5, 0x5b, 0x5c];
/** Une touche sans effet : sans elle, relâcher Alt ouvrirait le menu de l'application, et Windows le menu Démarrer. */
const calm = () => { keybd_event(0xe8, 0, 0, 0); keybd_event(0xe8, 0, 2, 0); };

export const mouseApi = {
  rectOf, moveTo, place, calm,
  /** Exactement ces touches, et pas une de plus. AltGr vaut Ctrl + Alt : seules les touches de gauche comptent alors. */
  holds: (mods) => pressed(LALT) && !pressed(RALT) && !pressed(SHIFT) && (mods.includes('ctrl') ? pressed(LCTRL) : !pressed(CTRL)) && (mods.includes('lwin') ? pressed(LWIN) : !pressed(LWIN) && !pressed(RWIN)),
  hookMouse(onMouse) {
    const fn = koffi.register((code, message, info) => {
      try {
        if (code >= 0) {
          const { pt } = koffi.decode(info, 'RIZ_MOUSE');
          if (onMouse(Number(message), pt.x, pt.y)) return 1;
        }
      } catch { /* dans le doute, le clic passe */ }
      return CallNextHookEx(0, code, message, info);
    }, koffi.pointer(MouseProc));
    const hook = SetWindowsHookExW(14, fn, GetModuleHandleW(null), 0);
    return () => { UnhookWindowsHookEx(hook); koffi.unregister(fn); };
  },
  windowAt: (x, y) => Number(GetAncestor(WindowFromPoint({ x, y }), 2)),
  isMaximized: (h) => IsZoomed(h),
  cursor: () => { const p = {}; GetCursorPos(p); return p; },
  /** Windows ne laisse passer devant que le programme qui vient de recevoir une touche : `calm` en est une. */
  activate: (h) => { calm(); SetForegroundWindow(h); },
};
