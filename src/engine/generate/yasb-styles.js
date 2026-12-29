import { inkOn, mix, onColor, rgba } from '../../shared/color.js';
import { BARE, FONTS, HEATED, SELF_DRAWN, TINT, WORKSPACE_STYLES, iconSize, normalize, resolvePalette, vivid } from '../../shared/model.js';
import { barItems } from '../../shared/util.js';

const CLASS = {
  home: 'home-widget', workspaces: 'glazewm-workspaces', title: 'active-window-widget', taskbar: 'taskbar-widget', launcher: 'quick-launch-widget',
  clock: 'clock-widget', weather: 'open-meteo-widget', media: 'media-widget', visualizer: 'audio-visualizer-widget', volume: 'volume-widget', cpu: 'cpu-widget',
  memory: 'memory-widget', gpu: 'gpu-widget', network: 'traffic-widget', battery: 'battery-widget', systray: 'systray', help: 'help-widget', setup: 'setup-widget', microphone: 'microphone-widget', wifi: 'wifi-widget', bluetooth: 'bluetooth-widget', notifications: 'notification-widget', timer: 'pomodoro-widget', todo: 'todo-widget', power: 'power-menu-widget',
};

// Départ franc, arrivée douce : la même courbe partout.
const HOVER = '160ms ease-out';
const MOVE = '320ms cubic-bezier(0.2, 0.9, 0.25, 1)';

const POPUPS = ['.home-menu', '.clock-popup', '.audio-menu', '.media-menu', '.cpu-popup', '.memory-popup', '.gpu-popup', '.traffic-menu', '.open-meteo-card', '.systray-popup', '.power-menu-compact', '.context-menu', '.microphone-menu', '.wifi-menu', '.bluetooth-menu', '.notification-menu', '.pomodoro-menu', '.todo-menu'];
// Les menus de YASB sont en anglais, sans réglage pour les traduire : la feuille de style remplace leurs libellés.
const FRENCH = {
  Usage: 'Utilisation', Utilization: 'Utilisation', Frequency: 'Fréquence', 'Max frequency': 'Fréquence max', 'Cores (P / L)': 'Cœurs / fils',
  'In use': 'Utilisée', 'All memory': 'Totale', Cached: 'En cache', Available: 'Disponible', 'Swap used': 'Fichier d’échange',
  Memory: 'Mémoire', Temperature: 'Température', 'Power draw': 'Consommation', 'Fan speed': 'Ventilateur', 'Shared memory': 'Mémoire partagée',
};
const MENUS = [...POPUPS, '.quick-launch-popup', '.power-menu-popup', '.power-menu-overlay'];

/** Les menus des éléments facultatifs : écrits seulement s'ils sont dans la barre. */
function extraMenus({ add, has, menu, menuInk, hover, rad, round, glyph }) {
  const fluent = "font-family: 'Segoe Fluent Icons'; font-weight: 400;";
  const card = `background-color: ${rgba(menu.surface, 0.7)}; border-radius: ${rad}px;`;
  const act = `background-color: ${menu.raised}; border-radius: ${round ? 6 : 0}px; padding: 6px 14px;`;
  const quiet = `background-color: transparent; color: ${menu.dim};`;
  if (has('microphone')) {
    add('.microphone-menu', 'min-width: 320px; padding: 6px;');
    add('.microphone-menu .volume-slider', 'margin: 8px;');
    add('.microphone-menu .volume-slider::groove', `background: ${menu.raised}; height: 6px; border-radius: 3px;`);
    add('.microphone-menu .volume-slider::handle', `background: ${menu.main}; width: 14px; margin: -4px 0; border-radius: 7px;`);
    add('.microphone-menu .device', `padding: 8px 10px; border-radius: ${rad}px; background-color: transparent;`);
    add('.microphone-menu .device:hover', `background-color: ${hover};`);
    add('.microphone-menu .device.selected', `background-color: ${rgba(menu.main, 0.3)};`);
  }
  for (const [id, name] of [['wifi', 'wifi'], ['bluetooth', 'bluetooth']]) {
    if (!has(id)) continue;
    const m = `.${name}-menu`;
    add(m, 'min-width: 370px; min-height: 400px;');
    add(`${m} .header`, 'font-size: 15px; padding: 14px 16px;');
    if (id === 'bluetooth') {
      add(`${m} .header .title`, 'font-size: 15px;');
      add(`${m} .header .power-button`, `${act} font-size: 12px;`);
      add(`${m} .header .power-button:checked`, `background-color: ${menu.main}; color: ${menuInk};`);
      add(`${m} .section, ${m} .bluetooth-list`, 'background-color: transparent;');
      add(`${m} .section-title`, `color: ${menu.dim}; font-size: 12px; padding: 10px 16px 4px 16px;`);
    } else add(`${m} .wifi-list`, 'background-color: transparent;');
    add(`${m} .progress-bar`, `min-height: 2px; max-height: 2px; color: ${menu.main};`);
    add(`${m} .error-message`, `background-color: ${menu.red}; color: ${inkOn(menu.red, menu)}; padding: 8px 16px;`);
    add(`${m} .${name}-item`, `min-height: 40px; padding: 4px 12px; margin: 2px 6px; border-radius: ${rad}px; background-color: transparent;`);
    add(`${m} .${name}-item:hover`, `background-color: ${hover};`);
    add(id === 'wifi' ? `${m} .wifi-item[active=true]` : `${m} .bluetooth-item.active`, `background-color: ${rgba(menu.surface, 0.9)};`);
    add(`${m} .${name}-item .icon, ${m} .${name}-item .battery-icon`, `${fluent} font-size: 20px; margin-right: 10px;`);
    add(`${m} .${name}-item .name`, 'font-size: 14px;');
    add(`${m} .${name}-item .status, ${m} .${name}-item .strength, ${m} .${name}-item .battery`, `color: ${menu.dim}; font-size: 12px;`);
    add(`${m} .${name}-item .controls-container`, 'padding: 8px 0;');
    add(`${m} .${name}-item .password`, `background-color: ${menu.raised}; border-radius: ${round ? 6 : 0}px; padding: 6px 10px;`);
    add(`${m} .${name}-item .connect`, act);
    add(`${m} .${name}-item .connect:hover`, `background-color: ${menu.main}; color: ${menuInk};`);
    add(`${m} .footer`, `padding: 10px 14px; border-top: 1px solid ${menu.raised};`);
    add(`${m} .footer .settings-button`, `${quiet} font-size: 12px;`);
    add(`${m} .footer .refresh-icon, ${m} .footer .scan-icon`, `${fluent} ${quiet} min-width: 28px; min-height: 28px;`);
    add(`${m} .footer .settings-button:hover, ${m} .footer .refresh-icon:hover, ${m} .footer .scan-icon:hover`, `color: ${menu.main};`);
  }
  if (has('notifications')) {
    const m = '.notification-menu';
    add(m, 'min-width: 400px; max-width: 400px; min-height: 560px; max-height: 560px;');
    add(`${m} .header`, 'padding: 14px 12px 8px 16px;');
    add(`${m} .header .title`, 'font-size: 15px;');
    add(`${m} .header .dnd, ${m} .header .clear-all`, `${act} margin-left: 6px; font-size: 12px;`);
    add(`${m} .header .dnd`, `${glyph} font-size: 16px; font-weight: 400;`);
    add(`${m} .header .dnd.active`, `color: ${menu.main};`);
    add(`${m} .contents, ${m} .section`, 'background-color: transparent;');
    add(`${m} .section`, 'margin: 0 12px 12px 12px;');
    add(`${m} .section-header`, 'padding: 4px 4px 8px 4px;');
    add(`${m} .section-header .icon`, 'margin-right: 8px;');
    add(`${m} .section-header .name, ${m} .item .time, ${m} .item .attribution`, `color: ${menu.dim}; font-size: 12px;`);
    add(`${m} .section-header .clear-app, ${m} .item .dismiss`, `${glyph} font-size: 14px; font-weight: 400; color: ${menu.dim}; padding: 2px;`);
    add(`${m} .item`, `${card} padding: 12px; margin-bottom: 4px;`);
    add(`${m} .item:hover`, `background-color: ${hover};`);
    add(`${m} .item .avatar`, 'margin-right: 12px;');
    add(`${m} .item .title`, 'font-size: 14px;');
    add(`${m} .item .body`, 'font-size: 13px; font-weight: 400; max-height: 72px;');
    add(`${m} .contents .more, ${m} .contents .empty .text`, `color: ${menu.dim}; padding: 6px;`);
    add(`${m} .contents .empty .icon`, `${glyph} font-size: 44px; font-weight: 400; color: ${menu.dim};`);
    add(`${m} .contents .empty .link`, `color: ${menu.main};`);
    add(`${m} .footer`, `padding: 10px 16px; border-top: 1px solid ${menu.raised};`);
    add(`${m} .footer .label`, `color: ${menu.dim}; font-size: 12px;`);
  }
  if (has('timer')) {
    const m = '.pomodoro-menu';
    add(m, 'padding: 12px;');
    add(`${m} .header`, 'max-height: 0;'); // son titre est en anglais, et le cercle parle de lui-même
    add(`${m} .status`, 'font-size: 18px;');
    add(`${m} .session`, `color: ${menu.dim}; font-size: 12px;`);
    add(`${m} .button`, `${act} margin: 4px;`);
    add(`${m} .button:hover`, `background-color: ${hover};`);
    add(`${m} .button.start, ${m} .button.pause`, `background-color: ${menu.main}; color: ${menuInk};`);
  }
  if (has('todo')) {
    const m = '.todo-menu';
    const field = `background-color: ${menu.surface}; border: 1px solid ${menu.raised}; border-radius: ${rad}px; padding: 8px 10px;`;
    add(m, 'min-width: 400px; max-width: 400px; min-height: 480px; max-height: 480px;');
    add(`${m} .header`, 'margin: 14px 12px;');
    add(`${m} .header .add-task-button`, `background-color: ${menu.main}; color: ${menuInk}; border-radius: ${round ? 6 : 0}px; padding: 6px 12px;`);
    add(`${m} .header .tab-buttons`, `${quiet} font-size: 12px; padding: 6px 8px;`);
    add(`${m} .header .tab-buttons:checked`, `color: ${menu.main};`);
    add(`${m} .header .tab-buttons.sort`, `${glyph} font-size: 16px; font-weight: 400;`);
    add(`${m} .scroll-widget`, 'background-color: transparent;');
    add(`${m} .no-tasks`, `color: ${menu.dim}; font-size: 14px;`);
    add(`${m} .no-tasks-icon`, `${glyph} font-size: 44px; font-weight: 400; color: ${menu.dim};`);
    add(`${m} .task-item`, `${card} padding: 8px 10px; margin: 3px 12px;`);
    add(`${m} .task-item:hover, ${m} .task-item.drop-highlight`, `background-color: ${hover};`);
    add(`${m} .task-item .title`, 'font-size: 14px;');
    add(`${m} .task-item .description`, `color: ${menu.dim}; font-size: 13px; font-weight: 400;`);
    add(`${m} .task-item.completed .title`, `color: ${menu.dim}; text-decoration: line-through;`);
    add(`${m} .task-checkbox`, `${glyph} background-color: transparent; color: ${menu.main}; font-size: 20px; font-weight: 400; padding-right: 8px;`);
    add(`${m} .task-info-row .date-text, ${m} .task-info-row .category-text`, `color: ${menu.dim}; font-size: 12px; padding-right: 6px;`);
    add(`${m} .task-info-row .date-icon, ${m} .task-info-row .category-icon`, `${glyph} color: ${menu.dim}; font-size: 14px; font-weight: 400; padding-right: 4px;`);
    for (const [k, color] of [['urgent', menu.red], ['important', menu.yellow], ['today', menu.cyan], ['soon', menu.green]]) add(`${m} .category-text.${k}, ${m} .category-icon.${k}`, `color: ${color};`);
    add(`${m} .edit-task-button, ${m} .delete-task-button`, `${quiet} font-size: 12px; padding: 4px;`);
    add(`${m} .edit-task-button:hover`, `color: ${menu.main};`);
    add(`${m} .delete-task-button:hover`, `color: ${menu.red};`);
    add(`${m} .app-dialog`, `background-color: ${menu.bg};`);
    add(`${m} .app-dialog .title-field, ${m} .app-dialog .desc-field`, field);
    add(`${m} .app-dialog .title-field:focus, ${m} .app-dialog .desc-field:focus`, `border: 1px solid ${menu.main};`);
    add(`${m} .app-dialog .button, ${m} .app-dialog .category-button`, `${act} font-size: 12px; margin: 4px;`);
    add(`${m} .app-dialog .button.add, ${m} .app-dialog .category-button:checked`, `background-color: ${menu.main}; color: ${menuInk};`);
  }
}

export function yasbStyles(config) {
  const c = normalize(config);
  const theme = resolvePalette(c);
  const { bar } = c;
  const p = onColor(theme, bar.color);
  const menu = onColor(theme, bar.menuColor);
  const font = FONTS[c.font];
  const a = bar.opacity / 100;
  const round = c.windows.corners !== 'square';
  const r = Math.min(bar.radius, Math.floor(bar.height / 2));
  const pop = rgba(menu.bg, bar.menuOpacity / 100);
  const used = barItems(bar);
  const inner = bar.shape === 'pills' ? Math.min(r, Math.floor((bar.height - 4) / 2)) : Math.max(0, r - 4);
  const chip = Math.min(inner, 10);
  const big = iconSize(bar);
  const plain = mix(p.dim, p.fg, 0.35);
  const dots = !WORKSPACE_STYLES[bar.workspaces].labels;
  const barCss = {
    floating: `background-color: ${rgba(p.bg, a)};\n  border-radius: ${r}px;\n  border: 1px solid ${rgba(p.raised, Math.max(0.3, a))};`,
    solid: `background-color: ${rgba(p.bg, a)};`,
    pills: 'background-color: transparent;',
    blocks: `background-color: ${rgba(p.bg, a)};`,
    islands: `background-color: ${rgba(p.bg, a)};\n  border: none;\n  -qproperty-railheight: 4;\n  -qproperty-islandradius: ${Math.max(2, Math.min(16, Math.floor((bar.height - 4) / 2)))};\n  -qproperty-grouppadding: 10;`,
  }[bar.shape];

  const parts = [];
  const add = (sel, body) => parts.push(`${sel} {\n  ${body.trim().replace(/\n\s*/g, '\n  ')}\n}`);
  // Les symboles viennent toujours de la police à icônes ; le texte, de celle choisie pour la barre.
  const text = bar.font === 'ui' ? `'Segoe UI Variable Text', 'Segoe UI', '${font.propo}'` : `'${font.propo}', 'Segoe UI'`;
  const glyph = `font-family: '${font.propo}';`;
  add('*', `font-family: ${text};
    font-size: ${bar.fontSize}px;
    color: ${p.fg};
    font-weight: ${bar.font === 'ui' || font.bold ? 600 : 400};
    border: none; margin: 0; padding: 0;`);
  add(bar.shape === 'islands' ? '.yasb-bar.adaptive' : '.yasb-bar', barCss);
  const pill = rgba(p.bg, a);
  const rest = { pills: pill, blocks: 'transparent' }[bar.shape] || 'transparent';
  const lit = { pills: rgba(mix(p.bg, p.raised, 0.75), Math.max(a, 0.6)), blocks: rgba(p.raised, 0.6) }[bar.shape] || rgba(p.raised, 0.55);
  add('.widget', `background-color: ${rest}; ${bar.shape === 'pills'
    ? `border: 1px solid ${rgba(p.raised, Math.max(0.35, a * 0.7))}; border-radius: ${inner}px; margin: 2px 3px; padding: 0 12px;`
    : bar.shape === 'blocks' ? 'padding: 0 12px; margin: 0;' : `border-radius: ${chip}px; padding: 0 9px; margin: ${bar.shape === 'solid' ? 0 : 4}px 1px;`} transition: background-color ${HOVER}, border-color ${HOVER};`);
  const live = used.filter((id) => !SELF_DRAWN.includes(id));
  if (live.length) add(live.map((id) => `.${CLASS[id]}:hover`).join(', '), `background-color: ${lit};${bar.shape === 'pills' ? ` border-color: ${rgba(p.main, 0.55)};` : ''}`);
  add('.icon', `${glyph} font-size: ${big}px; font-weight: 400; padding-right: 6px;`);
  add('.cpu-widget .icon, .memory-widget .icon, .gpu-widget .icon', `font-family: ${text}; font-size: ${Math.max(10, bar.fontSize - 2)}px; font-weight: 600;`);
  add('.clock-widget .label', `font-size: ${bar.fontSize + 2}px;`);
  if (bar.gauges === 'ring') add('.cpu-widget .icon, .memory-widget .icon, .gpu-widget .icon', 'padding-right: 0;');
  add('.progress-container', 'padding-right: 6px;');
  add(['home', ...BARE].map((id) => `.${CLASS[id]} .icon`).join(', '), 'padding-right: 0;'); // une icône seule reste centrée
  // Largeur réservée : la barre ne tremble plus quand un chiffre s'ajoute.
  if (bar.gauges !== 'ring') add('.cpu-widget .label, .memory-widget .label, .gpu-widget .label', `min-width: ${Math.round(bar.fontSize * 2.1)}px;`);
  add('.volume-widget .label', `min-width: ${Math.round(bar.fontSize * 2.6)}px;`);
  add('.traffic-widget .label', `min-width: ${Math.round(bar.fontSize * 5.4)}px;`);
  for (const id of ['cpu', 'memory', 'gpu', 'volume']) add(`.${CLASS[id]} .icon`, 'min-width: 0;');

  for (const id of used) {
    const col = p[TINT[id]];
    const cls = `.${CLASS[id]}`;
    if (bar.shape === 'blocks' && !SELF_DRAWN.includes(id)) {
      const ink = inkOn(col, p);
      add(cls, `background-color: ${col};`);
      add(`${cls}:hover`, `background-color: ${mix(col, p.fg, 0.28)};`);
      add(`${cls} .label, ${cls} .icon, ${cls} .btn`, `color: ${ink};`);
    } else add(`${cls} .icon`, `color: ${vivid(bar) || id === 'home' ? col : BARE.includes(id) ? p.fg : plain};`);
  }
  const focusInk = inkOn(p.main, p);
  const flatWs = bar.shape === 'blocks';
  if (dots) {
    // Des pastilles dessinées, pas des caractères : la pastille active s'étire en glissant.
    const d = Math.max(6, Math.round(bar.height * 0.22));
    const v = Math.max(0, Math.floor((bar.height - d) / 2) - (bar.shape === 'pills' ? 3 : 0) - (['floating', 'islands'].includes(bar.shape) ? 4 : 0));
    const width = (w) => `min-width: ${w}px; max-width: ${w}px;`;
    add('.glazewm-workspaces .ws-btn', `${width(d)} min-height: ${d}px; max-height: ${d}px; padding: 0; margin: ${v}px 4px; border-radius: ${Math.floor(d / 2)}px; background-color: ${p.raised}; transition: all ${MOVE};`);
    add('.glazewm-workspaces .ws-btn.populated, .glazewm-workspaces .ws-btn.active_populated', `background-color: ${p.dim};`);
    add('.glazewm-workspaces .ws-btn:hover', `background-color: ${p.fg};`);
    add('.glazewm-workspaces .ws-btn.focused_populated, .glazewm-workspaces .ws-btn.focused_empty', `${width(d * 3)} background-color: ${p.main};`);
  } else {
    const icons = ['icons', 'kanji'].includes(bar.workspaces);
    add('.glazewm-workspaces .ws-btn', `${bar.workspaces === 'icons' ? `${glyph} font-size: ${big}px; font-weight: 400;` : ''} color: ${p.dim}; background-color: transparent; padding: 0 ${icons ? 8 : 9}px; margin: ${flatWs ? 0 : 5}px 1px; border-radius: ${flatWs ? 0 : chip}px; transition: all ${MOVE};`);
    add('.glazewm-workspaces .ws-btn.populated, .glazewm-workspaces .ws-btn.active_populated', `color: ${p.fg};`);
    add('.glazewm-workspaces .ws-btn:hover', `background-color: ${rgba(p.raised, 0.8)};`);
    add('.glazewm-workspaces .ws-btn.focused_populated, .glazewm-workspaces .ws-btn.focused_empty', `color: ${focusInk}; background-color: ${p.main}; padding: 0 ${flatWs ? 14 : 18}px;`);
  }
  add('.active-window-widget .label', `color: ${p.fg}; font-weight: 400;`);
  add('.taskbar-widget .app-container', `padding: 0 6px; margin: 4px 1px; border-radius: ${chip}px; background-color: transparent; transition: background-color ${HOVER};`);
  add('.taskbar-widget .app-container:hover', `background-color: ${rgba(p.raised, 0.8)};`);
  add('.taskbar-widget .app-container.foreground', `background-color: ${rgba(p.main, 0.3)};`);
  add('.media-widget .btn', `color: ${bar.shape === 'blocks' ? inkOn(p.magenta, p) : vivid(bar) ? p.magenta : p.fg}; ${glyph} font-size: ${big}px; font-weight: 400; padding: 0 3px;`);
  add('.media-widget .label', 'padding-left: 8px;');
  add('.audio-visualizer-widget .audio-visualizer-canvas', `-qproperty-fillbrush: linear-gradient(to top, ${p.main}, ${p.second});`);
  add('.power-menu-widget .label', `${glyph} font-size: ${big}px; font-weight: 400; color: ${bar.shape === 'blocks' ? inkOn(p.red, p) : vivid(bar) ? p.red : p.fg};`);
  if (!vivid(bar)) add('.power-menu-widget .label:hover', `color: ${p.red};`);
  add('.systray .unpinned-visibility-btn', `${glyph} font-size: ${big}px; font-weight: 400;${vivid(bar) ? '' : ` color: ${p.fg};`}`);
  if (bar.shape === 'pills') {
    // La pilule est celle du groupe : dedans, chaque élément garde seulement sa réaction au survol.
    add('.group-widget', 'padding: 0 4px;');
    add('.group-widget .widget', `background-color: transparent; border: none; border-radius: ${Math.max(0, inner - 4)}px; margin: 4px 0; padding: 0 8px;`);
    const grouped = live.map((id) => `.group-widget .${CLASS[id]}:hover`);
    if (grouped.length) add(grouped.join(', '), `background-color: ${rgba(p.raised, 0.8)};`);
  }
  if (bar.temps) {
    // Collée à sa mesure et plus discrète qu'elle : une précision, pas un élément de plus.
    const tail = bar.shape === 'blocks' ? 'padding: 0 12px 0 0;' : 'padding: 0 9px 0 0;';
    add('.temp-widget', tail);
    if (bar.shape === 'pills') add('.group-widget .temp-widget', 'padding: 0 8px 0 0;');
    add('.temp-widget .label', `min-width: ${Math.round(bar.fontSize * 2.1)}px; color: ${plain};`);
    for (const id of HEATED) {
      const col = p[TINT[id]];
      if (bar.shape === 'blocks') { add(`.${id}-temp`, `background-color: ${col};`); add(`.${id}-temp .label`, `color: ${inkOn(col, p)};`); }
    }
  }
  if (bar.shape !== 'blocks') {
    for (const id of ['cpu', 'memory', 'gpu']) if (used.includes(id)) add(`.${CLASS[id]} .label.status-critical`, `color: ${p.red};`);
  }

  if (bar.shape !== 'blocks') {
    // Un état qui compte se voit sans cliquer.
    const state = (id, sel, color) => used.includes(id) && add(sel, `color: ${color};`);
    state('microphone', '.microphone-widget .icon.muted', p.red);
    state('microphone', '.microphone-widget .icon.no-device', p.dim);
    state('bluetooth', '.bluetooth-widget .icon.bt-off', p.dim);
    state('bluetooth', '.bluetooth-widget .icon.bt-connected', p.main);
    state('notifications', '.notification-widget .icon.new-notification', p.main);
    state('timer', '.pomodoro-widget .icon.work', p.main);
    state('timer', '.pomodoro-widget .icon.break', p.green);
    state('timer', '.pomodoro-widget .icon.paused', plain);
  }

  // Fenêtres surgissantes : une seule peau pour toutes.
  const menuInk = inkOn(menu.main, menu);
  const hover = rgba(menu.raised, 0.65);
  const rad = round ? 8 : 0;
  add(POPUPS.join(', '), `background-color: ${pop};`);
  // La règle générale donne au texte la couleur de la barre : les menus ont la leur.
  if (menu.fg !== p.fg) add(MENUS.flatMap((m) => [m, `${m} *`]).join(', '), `color: ${menu.fg};`);
  add('.context-menu', 'padding: 4px 0;');
  add('.context-menu::item', `padding: 6px 16px; color: ${menu.fg}; background-color: transparent;`);
  add('.context-menu::item:selected', `background-color: ${hover};`);
  add('.context-menu::separator', `height: 1px; background-color: ${menu.raised}; margin: 4px 8px;`);
  add('.tooltip', `background-color: ${menu.surface}; border: 1px solid ${menu.raised}; border-radius: ${round ? 6 : 0}px; color: ${menu.fg}; padding: 6px 12px;`);
  add('.home-menu .menu-item', 'padding: 8px 48px 8px 16px;');
  add('.home-menu .menu-item, .audio-menu .audio-container .device, .media-menu .btn, .systray .button, .systray-popup .button, .open-meteo-card .open-meteo-card-day', `transition: background-color ${HOVER}, color ${HOVER};`);
  add('.home-menu .menu-item:hover', `background-color: ${hover}; color: ${menu.main};`);
  add('.home-menu .separator', `max-height: 1px; background-color: ${menu.raised};`);
  add('.clock-popup.calendar .calendar-table, .clock-popup.calendar .calendar-table::item', `background-color: transparent; color: ${menu.fg};`);
  add('.clock-popup.calendar .calendar-table::item:selected', `background-color: ${menu.main}; color: ${menuInk}; border-radius: ${round ? 12 : 0}px;`);
  add('.clock-popup.calendar .day-label, .clock-popup.calendar .month-label, .clock-popup.calendar .year-label', 'font-size: 16px; min-width: 180px; max-width: 180px;');
  add('.clock-popup.calendar .day-label', 'margin-top: 20px;');
  add('.clock-popup.calendar .date-label', `font-size: 84px; color: ${menu.main}; min-width: 180px; max-width: 180px;`);
  add('.audio-menu', 'min-width: 320px;');
  add('.audio-menu .system-volume-container .volume-slider, .audio-menu .apps-container .app-volume .app-slider', 'margin: 8px;');
  add('.audio-menu .volume-slider::groove', `background: ${menu.raised}; height: 6px; border-radius: 3px;`);
  add('.audio-menu .volume-slider::handle', `background: ${menu.main}; width: 14px; margin: -4px 0; border-radius: 7px;`);
  add('.audio-menu .audio-container .device', `padding: 8px 10px; border-radius: ${rad}px; background-color: transparent;`);
  add('.audio-menu .audio-container .device:hover', `background-color: ${hover};`);
  add('.audio-menu .audio-container .device.selected', `background-color: ${rgba(menu.main, 0.3)};`);
  extraMenus({ add, has: (id) => used.includes(id), menu, menuInk, hover, rad, round, glyph });
  add('.cpu-popup, .memory-popup, .gpu-popup', 'min-width: 400px;');
  for (const id of ['cpu', 'memory', 'gpu']) {
    add(`.${id}-popup .header, .${id}-popup .stats, .${id}-popup .graph-container`, 'background: transparent; padding: 12px 16px;');
    add(`.${id}-popup .header .text`, 'font-size: 16px;');
    add(`.${id}-popup .header .pin-btn`, `font-family: 'Segoe Fluent Icons'; background: transparent; color: ${menu.dim}; padding: 6px;`);
    add(`.${id}-popup .${id}-graph`, `color: ${menu[TINT[id]]};`);
    add(`.${id}-popup .stats .stat-item`, `background-color: ${rgba(menu.surface, 0.7)}; border-radius: ${rad}px; padding: 8px 12px; margin: 6px;`);
    add(`.${id}-popup .stats .stat-label`, `color: ${menu.dim}; font-size: 12px;`);
    add(`.${id}-popup .stats .stat-value`, 'font-size: 19px;');
  }
  for (const [id, name] of [['cpu', 'Processeur'], ['memory', 'Mémoire'], ['gpu', 'Carte graphique']]) add(`.${id}-popup .header .text`, `-qproperty-text: "${name}";`);
  add('.graph-title', `padding: 0 16px; color: ${menu.dim}; font-size: 12px;`);
  for (const [en, fr] of Object.entries(FRENCH)) add(`.stat-label[text="${en}"], .graph-title[text="${en}"]`, `-qproperty-text: "${fr}";`);
  add('.traffic-menu', 'min-width: 300px; padding: 12px;');
  add('.traffic-menu .header .title', 'font-size: 15px; padding: 4px;');
  add('.traffic-menu .section', `background-color: ${rgba(menu.surface, 0.7)}; border-radius: ${rad}px; padding: 8px; margin: 4px;`);
  add('.traffic-menu .section-title, .traffic-menu .data-text', `color: ${menu.dim}; font-size: 12px;`);
  add('.traffic-menu .speed-value', `font-size: 22px; color: ${menu.cyan};`);
  add('.media-menu', 'min-width: 420px; max-width: 420px; padding: 12px;');
  add('.media-menu .title', `font-size: 15px; color: ${menu.main};`);
  add('.media-menu .artist, .media-menu .source', `font-size: 12px; color: ${menu.dim};`);
  add('.media-menu .btn', `font-family: 'Segoe Fluent Icons'; font-size: 16px; min-width: 40px; min-height: 40px; max-width: 40px; max-height: 40px; border-radius: ${round ? 20 : 0}px;`);
  add('.media-menu .btn:hover', `background-color: ${hover};`);
  add('.open-meteo-card', 'padding: 12px;');
  add('.open-meteo-card .open-meteo-card-day', `background-color: ${rgba(menu.surface, 0.7)}; border-radius: ${rad}px; padding: 8px; margin: 3px;`);
  add('.open-meteo-card .open-meteo-card-day.active, .open-meteo-card .open-meteo-card-day:hover', `background-color: ${rgba(menu.main, 0.28)};`);
  add('.open-meteo-card .open-meteo-card-today .label', 'font-size: 16px; padding: 2px 4px;');
  add('.open-meteo-card .search-head', 'font-size: 16px; padding: 12px;');
  add('.open-meteo-card .search-description', `color: ${menu.dim}; padding: 0 12px 12px 12px;`);
  add('.open-meteo-card .search-input', `background-color: ${menu.surface}; border: 1px solid ${menu.raised}; border-radius: ${rad}px; padding: 8px 12px; margin: 0 12px;`);
  add('.systray-popup', 'padding: 6px;');
  add('.systray .button, .systray-popup .button', `padding: 6px; border-radius: ${round ? 4 : 0}px;`);
  add('.systray .button:hover, .systray-popup .button:hover', `background-color: ${hover};`);

  add('.quick-launch-popup .container', `background-color: ${pop};`);
  add('.quick-launch-popup .search', `padding: 14px 18px; border-bottom: 1px solid ${menu.raised};`);
  add('.quick-launch-popup .search .loader-line', `color: ${menu.main};`);
  add('.quick-launch-popup .search .search-icon, .quick-launch-popup .search .search-submit-icon', `font-family: 'Segoe Fluent Icons'; font-size: 18px; color: ${menu.main}; padding-right: 8px;`);
  add('.quick-launch-popup .search .search-input', `background: transparent; color: ${menu.fg}; font-size: 17px; font-weight: 400;`);
  add('.quick-launch-popup .search .prefix', `background: ${menu.main}; color: ${menuInk}; border-radius: ${round ? 6 : 0}px; padding: 0 8px; margin-right: 6px;`);
  add('.quick-launch-popup .results', 'padding: 8px; background: transparent;');
  add('.quick-launch-popup .results-list-view', `font-size: 15px; color: ${menu.fg};`);
  add('.quick-launch-popup .results-list-view .description, .quick-launch-popup .results-list-view .separator', `color: ${menu.dim}; font-size: 12px;`);
  add('.quick-launch-popup .results-list-view::item', `padding: 10px; border-radius: ${rad}px;`);
  add('.quick-launch-popup .results-list-view::item:hover, .quick-launch-popup .results-list-view::item:selected', `background-color: ${rgba(menu.main, 0.25)};`);
  add('.quick-launch-popup .results-empty-text', `font-size: 18px; color: ${menu.dim};`);

  add('.power-menu-overlay', `background-color: ${rgba(menu.bg, 0.6)};`);
  add('.power-menu-overlay .uptime', `color: ${menu.dim}; font-size: 15px;`);
  add('.power-menu-popup', `background-color: ${pop}; padding: 32px; border-radius: ${round ? 18 : 0}px;`);
  add('.power-menu-popup .profile-info .profile-username', 'font-size: 22px;');
  add('.power-menu-popup .button', `min-width: 140px; max-width: 140px; min-height: 90px; margin: 6px; background-color: ${menu.surface}; border-radius: ${round ? 12 : 0}px; transition: background-color ${HOVER};`);
  add('.power-menu-popup .button.hover', `background-color: ${menu.main};`);
  add('.power-menu-popup .button .icon', `font-size: 26px; padding: 0; color: ${menu.main};`);
  add('.power-menu-popup .button.hover .icon, .power-menu-popup .button.hover .label', `color: ${menuInk};`);
  return `/* Écrit par Hodag — palette ${theme.name}. */\n${parts.join('\n')}\n`;
}
