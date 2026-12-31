// superfile, l'explorateur à panneaux dans le terminal : réglages, touches, thème et lanceur.
import { inkOn, isLight } from '../../shared/color.js';
import { normalize, resolvePalette } from '../../shared/model.js';

const toml = (rows) => `# Écrit par Hodag\n${Object.entries(rows).map(([k, v]) => `${k} = ${Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v)}`).join('\n')}\n`;

const settings = () => toml({
  theme: 'hodag', auto_check_update: false, ignore_missing_fields: true, nerdfont: true, transparent_background: true,
  default_directory: '.', default_open_file_preview: true, show_image_preview: true, show_panel_footer_info: true,
  default_sort_type: 4, sidebar_width: 20, sidebar_sections: ['home', 'pinned', 'disks'], show_select_icons: true,
  file_panel_name_percent: 50, shell_close_on_success: false,
  border_top: '─', border_bottom: '─', border_left: '│', border_right: '│', border_top_left: '╭', border_top_right: '╮',
  border_bottom_left: '╰', border_bottom_right: '╯', border_middle_left: '├', border_middle_right: '┤',
});

// Les gestes de Yazi et de Windows d'abord. Ctrl+V est pris par le Terminal Windows, d'où « p ».
const HOTKEYS = {
  confirm: ['enter', 'right'], cd_quit: ['Q'], quit: ['q', 'esc'],
  list_down: ['down', 'j'], list_up: ['up', 'k'], page_down: ['pgdown'], page_up: ['pgup'],
  close_file_panel: ['w'], create_new_file_panel: ['n'], next_file_panel: ['tab', 'L'], previous_file_panel: ['shift+left', 'H'], split_file_panel: ['N'],
  open_sort_options_menu: ['o'], pinned_directory: ['P'], toggle_file_preview_panel: ['t'], toggle_reverse_sort: ['R'],
  focus_on_metadata: ['m'], focus_on_process_bar: ['b'], focus_on_sidebar: ['s'],
  file_panel_item_create: ['a', 'ctrl+n'], file_panel_item_rename: ['f2', 'ctrl+r'],
  copy_items: ['y', 'ctrl+c'], cut_items: ['x', 'ctrl+x'], paste_items: ['p', 'ctrl+v'], delete_items: ['delete', 'ctrl+d'], permanently_delete_items: ['D'],
  compress_file: ['ctrl+a'], extract_file: ['ctrl+e'], open_current_directory_with_editor: ['E'], open_file_with_editor: ['e'],
  change_panel_mode: ['v'], copy_path: ['ctrl+p'], copy_present_working_directory: ['c'], open_command_line: [':'], open_help_menu: ['?', 'f1'],
  open_spf_prompt: ['>'], open_zoxide: ['z'], toggle_dot_file: ['.'], toggle_footer: ['F'],
  confirm_typing: ['enter'], cancel_typing: ['ctrl+c', 'esc'],
  parent_directory: ['left', 'backspace', 'h'], search_bar: ['f', '/'],
  file_panel_select_mode_items_select_down: ['shift+down', 'J'], file_panel_select_mode_items_select_up: ['shift+up', 'K'], file_panel_select_all_items: ['A'],
};
/** superfile attend au moins deux cases par action. */
const hotkeys = () => toml(Object.fromEntries(Object.entries(HOTKEYS).map(([k, v]) => [k, v.length > 1 ? v : [...v, '']])));

export function superfileTheme(config) {
  const p = resolvePalette(normalize(config));
  const zone = (name, more) => Object.fromEntries(Object.entries({ fg: p.fg, bg: p.bg, ...more }).map(([k, v]) => [`${name}_${k}`, v]));
  return toml({
    code_syntax_highlight: isLight(p.bg) ? 'catppuccin-latte' : 'catppuccin-mocha',
    ...zone('full_screen'), gradient_color: [p.main, p.second], directory_icon_color: p.main,
    ...zone('file_panel', { border: p.raised, border_active: p.main, top_directory_icon: p.main, top_path: p.main, item_selected_fg: p.main, item_selected_bg: p.bg }),
    ...zone('footer', { border: p.dim, border_active: p.main }),
    ...zone('sidebar', { title: p.main, border: p.bg, border_active: p.main, item_selected_fg: p.main, item_selected_bg: p.bg, divider: p.dim }),
    ...zone('modal', { border_active: p.main, cancel_fg: inkOn(p.red, p), cancel_bg: p.red, confirm_fg: inkOn(p.main, p), confirm_bg: p.main }),
    help_menu_hotkey: p.main, help_menu_title: p.second, cursor: p.main, correct: p.green, error: p.red, hint: p.cyan, cancel: p.red,
  });
}

/** Le lanceur : superfile range tout sous ces dossiers, et ne touche pas aux réglages que l'utilisateur aurait déjà. */
export const superfileLauncher = () => ['@echo off', 'rem Écrit par Hodag', ...['CONFIG', 'DATA', 'STATE', 'CACHE'].map((k) => `set "XDG_${k}_HOME=%~dp0superfile"`), '"%~dp0apps\\superfile\\spf.exe" %*', ''].join('\r\n');

/** Les réglages, par leur chemin dans son dossier. `firstUseCheck` : pas d'écran de bienvenue en anglais. */
export const superfileFiles = (config) => ({
  'superfile/config.toml': settings(), 'superfile/hotkeys.toml': hotkeys(), 'superfile/theme/hodag.toml': superfileTheme(config), 'superfile/firstUseCheck': '',
});
