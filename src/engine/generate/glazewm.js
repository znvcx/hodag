import { EXPLORERS } from '../../shared/explorers.js';
import { APP_TITLE, WORKSPACE_STYLES, normalize, resolvePalette } from '../../shared/model.js';
import { shortcuts } from '../../shared/shortcuts.js';
import { APP, HELP, NEXT, PROFILE, PROFILE_FILES, PROFILE_MONITOR, SETUP } from './names.js';
import { doc } from './yaml.js';

/** Pour chaque bureau : quel écran, et s'il reste affiché quand il est vide. */
function assignWorkspaces(monitors) {
  if (!monitors || monitors.length < 2) return Array.from({ length: 9 }, (_, i) => ({ keep: i < 5 }));
  // GlazeWM numérote les écrans de gauche à droite.
  const sorted = [...monitors].sort((a, b) => a.x - b.x || a.y - b.y);
  const main = Math.max(0, sorted.findIndex((m) => m.primary));
  const others = sorted.map((_, i) => i).filter((i) => i !== main);
  const share = Math.max(1, Math.floor(4 / others.length));
  return Array.from({ length: 9 }, (_, i) => {
    if (i < 5) return { monitor: main, keep: i < 4 };
    const slot = i - 5;
    return { monitor: others[Math.min(others.length - 1, Math.floor(slot / share))], keep: slot % share === 0 };
  });
}

/** AltGr vaut Ctrl + Alt pour Windows : viser les touches de gauche laisse écrire @, # ou €. */
const forGlaze = (c) => (/ctrl\+alt\+/.test(c) ? c.replace('ctrl+alt+', 'lctrl+lalt+') : c);

/** Le nom d'un programme, sans tenir compte des majuscules. normalize() n'y laisse que lettres, chiffres, espace, point et tirets. */
const named = ({ app }) => ({ window_process: { regex: `(?i)^${app.replaceAll('.', '\\.')}$` } });

export function glazewm(config, monitors) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const { windows: w, bar } = c;
  const effects = (focused) => ({
    border: { enabled: w.border, color: focused ? p.main : p.raised },
    hide_title_bar: { enabled: w.hideTitle },
    corner_style: { enabled: true, style: w.corners },
    transparency: { enabled: !focused && w.opacity < 100, opacity: `${focused ? 100 : w.opacity}%` },
  });
  const labels = WORKSPACE_STYLES[bar.workspaces].labels;
  const px = (n) => `${n}px`;
  const term = `shell-exec wt.exe ${c.terminal.frameless ? '--focus ' : ''}-p`;
  // Sans guillemets, même avec des espaces : GlazeWM cherche lui-même où finit le chemin, et refuse ceux entre guillemets.
  const { launcher, program } = EXPLORERS[c.explorer];
  const commands = {
    terminal: () => [`${term} ${PROFILE}`],
    files: () => [launcher ? `${term} "${PROFILE_FILES}"` : program ? `shell-exec ${APP}\\${program}` : 'shell-exec explorer.exe'],
    web: () => ['shell-exec explorer.exe https://duckduckgo.com'],
    btop: () => [`${term} "${PROFILE_MONITOR}"`],
    help: () => [`shell-exec ${APP}\\${HELP}`],
    setup: () => [`shell-exec ${APP}\\${SETUP}`],
    next: () => [`shell-exec ${APP}\\${NEXT}`],
    focus: (d) => [`focus --direction ${d}`],
    move: (d) => [`move --direction ${d}`],
    close: () => ['close'],
    fullscreen: () => ['toggle-fullscreen'],
    float: () => ['toggle-floating --centered'],
    split: () => ['toggle-tiling-direction'],
    resize: () => ['wm-enable-binding-mode --name taille'],
    workspace: (n) => [`focus --workspace ${n}`],
    send: (n) => [`move --workspace ${n}`, `focus --workspace ${n}`],
    pause: () => ['wm-toggle-pause'],
    reload: () => ['wm-reload-config'],
    exit: () => ['wm-exit'],
  };
  const list = shortcuts(c);
  // La barre magique appartient à YASB, qui écoute ses propres touches.
  const keys = list.filter((s) => commands[s.id]).flatMap((s) => s.binds.map(({ arg, combos }) => ({ commands: commands[s.id](arg), bindings: combos.map(forGlaze) })));
  const resize = list.find((s) => s.id === 'resize')?.binds.flatMap((x) => x.combos.map(forGlaze)) || [];
  return doc({
    general: {
      startup_commands: bar.enabled ? [`shell-exec ${APP}\\apps\\yasb\\yasb.exe`] : [],
      shutdown_commands: bar.enabled ? ['shell-exec --hide-window taskkill /IM yasb.exe /F'] : [],
      config_reload_commands: [],
      focus_follows_cursor: w.follow,
      toggle_workspace_on_refocus: false,
      cursor_jump: { enabled: true, trigger: 'monitor_focus' },
      hide_method: 'cloak',
      show_all_in_taskbar: false,
    },
    gaps: {
      scale_with_dpi: true,
      inner_gap: px(w.gap),
      // La barre réserve sa propre place, l'écart extérieur suffit donc partout.
      outer_gap: { top: px(w.outer), right: px(w.outer), bottom: px(w.outer), left: px(w.outer) },
    },
    window_effects: { focused_window: effects(true), other_windows: effects(false) },
    window_behavior: {
      initial_state: 'tiling',
      state_defaults: { floating: { centered: true, shown_on_top: false }, fullscreen: { maximized: false, shown_on_top: false } },
    },
    workspaces: assignWorkspaces(monitors).map((ws, i) => ({
      name: String(i + 1),
      display_name: labels ? labels[i] : String(i + 1),
      bind_to_monitor: ws.monitor,
      keep_alive: ws.keep,
    })),
    window_rules: [
      { commands: ['ignore'], match: [
        { window_process: { regex: '(?i)^(yasb|yasb_themes|zebar)$' } },
        // Le fond animé, l'aide-mémoire et les messages restent libres ; la fenêtre de l'application, elle, se range comme les autres.
        { window_process: { regex: '(?i)^Hodag$' }, window_title: { not_regex: `^${APP_TITLE}$` } },
        // La classe en plus du titre : le terminal s'appelle « Hodag » lui aussi, et doit être rangé.
        { window_title: { equals: 'Hodag' }, window_class: { equals: 'Chrome_WidgetWin_1' } },
        { window_title: { regex: '[Pp]icture.in.[Pp]icture|Image dans l.image' }, window_class: { regex: 'Chrome_WidgetWin_1|MozillaDialogClass' } },
        { window_process: { equals: 'PowerToys' } },
        { window_process: { equals: 'EXCEL' }, window_class: { not_regex: 'XLMAIN' } },
        { window_process: { equals: 'WINWORD' }, window_class: { not_regex: 'OpusApp' } },
        { window_process: { equals: 'POWERPNT' }, window_class: { not_regex: 'PPTFrameClass' } },
        ...w.rules.filter((r) => ['leave', 'game'].includes(r.do)).map(named),
      ] },
      // Un navigateur rouvre à sa dernière taille. Si elle couvrait l'écran, GlazeWM le croirait en plein écran et le poserait sur la barre.
      { commands: ['set-tiling'], match: [{ window_process: { regex: '(?i)^(chrome|msedge|brave|firefox|vivaldi|opera)$' } }], on: ['manage'] },
      ...w.rules.filter((r) => r.do === 'float').map((r) => ({ commands: ['set-floating --centered'], match: [named(r)] })),
      ...w.rules.filter((r) => /^[1-9]$/.test(r.do)).map((r) => ({ commands: [`move --workspace ${r.do}`], match: [named(r)] })),
    ],
    binding_modes: [{
      name: 'taille',
      keybindings: [
        { commands: ['resize --width -2%'], bindings: ['left', 'h'] },
        { commands: ['resize --width +2%'], bindings: ['right', 'l'] },
        { commands: ['resize --height +2%'], bindings: ['up', 'k'] },
        { commands: ['resize --height -2%'], bindings: ['down', 'j'] },
        { commands: ['wm-disable-binding-mode --name taille'], bindings: ['escape', 'enter', ...resize] },
      ],
    }],
    keybindings: keys,
  });
}
