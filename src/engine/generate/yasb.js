import { inkOn, isLight, mix, onColor } from '../../shared/color.js';
import { HEATED, HWCTRL_PORT, SHORT, TINT, WIDGETS, WORKSPACE_STYLES, barEdge, lightZones, normalize, pills, resolvePalette, vivid } from '../../shared/model.js';
import { shortcuts } from '../../shared/shortcuts.js';
import { APP, APP_HOME, HELP, SETUP } from './names.js';
import { doc } from './yaml.js';

const span = (icon) => `<span>${icon}</span>`;
// Une seule famille d'icônes partout, Material Design : même trait, même gabarit.
const WEATHER = {
  sunnyDay: '\u{f0599}', clearNight: '\u{f0594}', cloudyDay: '\u{f0595}', cloudyNight: '\u{f0f31}', drizzleDay: '\u{f0f33}', drizzleNight: '\u{f0597}', rainyDay: '\u{f0597}', rainyNight: '\u{f0597}',
  snowyDay: '\u{f0598}', snowyNight: '\u{f0598}', foggyDay: '\u{f0591}', foggyNight: '\u{f0591}', thunderstormDay: '\u{f0593}', thunderstormNight: '\u{f0593}', default: '\u{f0590}',
};
const VOLUME = { muted: '\u{f0581}', 10: '\u{f057f}', 30: '\u{f0580}', 60: '\u{f0580}', 100: '\u{f057e}' };
const BATTERY = { icon_charging: '\u{f0084}', icon_critical: '\u{f008e}', icon_low: '\u{f007b}', icon_medium: '\u{f007e}', icon_high: '\u{f0080}', icon_full: '\u{f0079}' };
const MEDIA = { prev_track: '\u{f04ae}', next_track: '\u{f04ad}', play: '\u{f040a}', pause: '\u{f03e4}' };
const WIFI = ['\u{f092f}', '\u{f091f}', '\u{f0922}', '\u{f0925}', '\u{f0928}'];
const BLUETOOTH = { bluetooth_on: '\u{f00af}', bluetooth_off: '\u{f00b2}', bluetooth_connected: '\u{f00b1}' };
const forYasb = (c) => c.replace('lwin', 'win').replace('page_', 'page');

/** Les éléments, un par un. `bottom` : la barre est en bas, les menus s'ouvrent vers le haut. `magic` : les touches de la barre magique. */
function widgets(c, theme, bottom, magic) {
  const { bar } = c;
  const p = onColor(theme, bar.color);
  const menus = onColor(theme, bar.menuColor);
  const round = c.windows.corners !== 'square';
  const popup = {
    blur: true, round_corners: round, round_corners_type: 'normal', border_color: 'None',
    direction: bottom ? 'up' : 'down', offset_top: 8, offset_left: 0,
  };
  const menu = (alignment) => ({ ...popup, alignment });
  const ring = (color) => ({ progress_bar: {
    enabled: bar.gauges !== 'number', progress_type: 'circular', size: Math.min(22, Math.round(bar.height * 0.5)), thickness: 3,
    // Sur un bloc coloré, l'anneau prend la couleur de l'encre pour rester visible.
    color: bar.shape === 'blocks' ? inkOn(p[color], p) : vivid(bar) ? p[color] : p.main, background_color: bar.shape === 'blocks' ? mix(p[color], inkOn(p[color], p), 0.3) : p.raised, position: 'left', animation: true,
  } });
  const stat = (type, icon, label, alt, key, color) => ({ type, options: {
    label: bar.gauges === 'ring' ? span(icon) : `${span(icon)} ${label}`, hide_decimal: true, ...ring(color), label_alt: `${span(icon)} ${alt}`, update_interval: 2000,
    [key]: { low: 25, medium: 60, high: 85 },
    menu: { enabled: true, ...menu('right'), show_graph: true, graph_history_size: 60 },
    callbacks: { on_left: 'toggle_menu', on_right: 'toggle_label' },
  } });
  // Le format est celui de LibreHardwareMonitor, mais c'est HWCTRL qui répond. S'il est fermé, un simple tiret.
  const temp = (id) => ({ type: 'yasb.libre_monitor.LibreHardwareMonitorWidget', options: {
    class_name: `temp-widget ${id}-temp`, label: '{info[value]}{info[unit]}', label_alt: '{info[value]}{info[unit]}', precision: 0, update_interval: 2000,
    server_host: '127.0.0.1', server_port: HWCTRL_PORT, sensor_id: `${id}.temp`,
    sensor_id_error_label: '–', connection_error_label: '–', auth_error_label: '–',
    callbacks: { on_left: 'do_nothing', on_middle: 'do_nothing', on_right: 'do_nothing' },
  } });
  const dots = !WORKSPACE_STYLES[bar.workspaces].labels;
  return {
    home: () => ({ type: 'yasb.home.HomeWidget', options: {
      label: span(WIDGETS.home.icon),
      menu_list: [
        { title: 'Configurer mon bureau', path: `${APP_HOME}\\${SETUP}` }, { title: 'Raccourcis clavier', path: `${APP_HOME}\\${HELP}` }, { separator: true },
        { title: 'Mes fichiers', path: '~' }, { title: 'Téléchargements', path: '~\\Downloads' }, { separator: true },
        { title: 'Réglages Windows', uri: 'ms-settings:' }, { title: 'Son', uri: 'ms-settings:sound' }, { title: 'Bluetooth', uri: 'ms-settings:bluetooth' },
      ],
      system_menu: true, power_menu: true, ...menu('left'),
      menu_labels: { shutdown: 'Éteindre', restart: 'Redémarrer', hibernate: 'Veille prolongée', logout: 'Se déconnecter', lock: 'Verrouiller', sleep: 'Veille', system: 'Infos système', about: 'À propos de ce PC', task_manager: 'Gestionnaire des tâches' },
    } }),
    workspaces: () => ({ type: 'glazewm.workspaces.GlazewmWorkspacesWidget', options: {
      offline_label: 'Mosaïque arrêtée', hide_if_offline: true, monitor_exclusive: true, enable_scroll_switching: true,
      ...(dots ? { populated_label: ' ', empty_label: ' ', active_populated_label: ' ', active_empty_label: ' ', focused_populated_label: ' ', focused_empty_label: ' ' } : {}),
    } }),
    title: () => ({ type: 'yasb.active_window.ActiveWindowWidget', options: { label: '{win[title]}', label_no_window: '', label_icon: true, label_icon_size: 16, max_length: 42, max_length_ellipsis: '…', monitor_exclusive: true } }),
    taskbar: () => ({ type: 'yasb.taskbar.TaskbarWidget', options: { icon_size: 18, tooltip: true, hide_empty: true, animation: { enabled: true, duration: 260 } } }),
    launcher: () => ({ type: 'yasb.quick_launch.QuickLaunchWidget', options: {
      label: span(WIDGETS.launcher.icon), search_placeholder: 'Une appli, une action, un calcul, une recherche…', max_results: 30, show_icons: true, icon_size: 32,
      providers: {
        // Préfixe « * » : répond sans préfixe. L'ordre des priorités est celui de la liste ; le web passe en dernier, quand rien d'autre ne correspond.
        calculator: { enabled: true, prefix: '*', priority: 0 }, apps: { enabled: true, prefix: '*', priority: 1, show_recent: true, max_recent: 6 },
        window_switcher: { enabled: true, prefix: '*', priority: 2 },
        web_search: { enabled: true, prefix: '*', priority: 4, engine: 'duckduckgo', remove_engines: ['google', 'bing', 'brave', 'github', 'reddit', 'x', 'stackoverflow'] },
        // Ceux-ci attendent leur préfixe puis une espace.
        settings: { enabled: true, prefix: '@' }, emoji: { enabled: true, prefix: ':' }, file_search: { enabled: true, prefix: '/' }, kill_process: { enabled: true, prefix: '!' }, system_commands: { enabled: true, prefix: '>' },
      },
      popup: { width: 720, height: 480, blur: true, round_corners: round, border_color: menus.main, dark_mode: !isLight(menus.bg) },
      keybindings: magic.map((keys) => ({ keys, action: 'toggle_quick_launch' })), callbacks: { on_left: 'toggle_quick_launch' },
    } }),
    clock: () => ({ type: 'yasb.clock.ClockWidget', options: { label: '{%H:%M}', label_alt: '{%A %d %B %Y}', locale: 'fr_FR', calendar: menu('center'), callbacks: { on_left: 'toggle_calendar', on_right: 'toggle_label' } } }),
    weather: () => ({ type: 'yasb.open_meteo.OpenMeteoWidget', options: { label: '<span>{icon}</span> {temp}', label_alt: '{location} {min_temp} / {max_temp}', icons: WEATHER, units: 'metric', hide_decimal: true, update_interval: 900, weather_card: { ...menu('center'), icon_size: 48, time_format: '24h', current_line_color: menus.main }, callbacks: { on_left: 'toggle_card', on_right: 'toggle_label' } } }),
    media: () => ({ type: 'yasb.media.MediaWidget', options: { label: '{title}{s}{artist}', label_alt: '{title}', icons: MEDIA, separator: ' · ', hide_empty: true, max_field_size: { label: 28, label_alt: 34 }, show_thumbnail: false, controls_only: false, controls_left: true, media_menu: { ...menu('center'), show_volume_slider: true }, callbacks: { on_left: 'toggle_media_menu', on_right: 'toggle_label' } } }),
    visualizer: () => ({ type: 'yasb.audio_visualizer.AudioVisualizerWidget', options: { style: 'bars', height: Math.max(12, Math.round(bar.height * 0.45)), smoothness: 70, auto_gain: true, framerate: 30, hide_idle: true, hide_idle_after: 3000, bars: { count: 18, width: 3, gap: 3 } } }),
    volume: () => ({ type: 'yasb.volume.VolumeWidget', options: { label: '<span>{icon}</span> {level}', label_alt: '{level}', mute_text: 'muet', icons: VOLUME, audio_menu: { ...menu('right'), show_apps: true }, callbacks: { on_left: 'toggle_volume_menu', on_right: 'toggle_mute' } } }),
    cpu: () => stat('yasb.cpu.CpuWidget', SHORT.cpu, '{info[percent][total]}%', '{info[freq][current]} MHz', 'cpu_thresholds', TINT.cpu),
    memory: () => stat('yasb.memory.MemoryWidget', SHORT.memory, '{virtual_mem_percent}%', '{virtual_mem_free} libres', 'memory_thresholds', TINT.memory),
    gpu: () => stat('yasb.gpu.GpuWidget', SHORT.gpu, '{info[utilization]}%', '{info[mem_used]} / {info[mem_total]}', 'gpu_thresholds', TINT.gpu),
    cpu_temp: () => temp('cpu'),
    gpu_temp: () => temp('gpu'),
    microphone: () => ({ type: 'yasb.microphone.MicrophoneWidget', options: { label: '<span>{icon}</span>', label_alt: '<span>{icon}</span> {level}%', mute_text: 'muet', icons: { normal: WIDGETS.microphone.icon, muted: '\u{f036d}' }, mic_menu: menu('right'), callbacks: { on_left: 'toggle_mic_menu', on_right: 'toggle_mute' } } }),
    wifi: () => ({ type: 'yasb.wifi.WifiWidget', options: { label: '<span>{wifi_icon}</span>', label_alt: '<span>{wifi_icon}</span> {wifi_name}', ethernet_label: '<span>{wifi_icon}</span>', ethernet_label_alt: '<span>{wifi_icon}</span> {ip_addr}', wifi_icons: WIFI, ethernet_icon: '\u{f0317}', update_interval: 5000, menu_config: menu('right'), callbacks: { on_left: 'toggle_menu', on_right: 'toggle_label' } } }),
    bluetooth: () => ({ type: 'yasb.bluetooth.BluetoothWidget', options: {
      label: '<span>{icon}</span>', label_alt: '<span>{icon}</span> {device_name}', label_no_device: 'Aucun appareil', icons: BLUETOOTH,
      menu_config: { ...menu('right'), labels: { title: 'Bluetooth', your_devices: 'Tes appareils', new_devices: 'Nouveaux appareils', not_connected: 'Non connecté', connected: 'Connecté', more_settings: 'Réglages Bluetooth', connect: 'Connecter', disconnect: 'Déconnecter', connecting: 'Connexion…', disconnecting: 'Déconnexion…', pair: 'Associer', manage: 'Gérer', power_on: 'Activé', power_off: 'Désactivé' } },
      callbacks: { on_left: 'toggle_menu', on_right: 'toggle_label' },
    } }),
    notifications: () => ({ type: 'yasb.notifications.NotificationsWidget', options: { label: '<span>{icon}</span> {count}', label_alt: '<span>{icon}</span> {count}', icons: { new: '\u{f009e}', default: '\u{f009c}', dnd_on: '\u{f009b}', dnd_off: '\u{f009a}', dismiss: '\u{f0156}' }, menu: menu('right'), callbacks: { on_left: 'toggle_menu' } } }),
    timer: () => ({ type: 'yasb.pomodoro.PomodoroWidget', options: {
      label: '<span>{icon}</span> {remaining}', label_alt: '<span>{icon}</span> {session} · {remaining}', icons: { work: WIDGETS.timer.icon, break: '\u{f06ca}', paused: '\u{f03e4}' }, auto_start_work: false,
      menu: { ...menu('center'), circle_background_color: menus.raised, circle_work_progress_color: menus.main, circle_break_progress_color: menus.green }, callbacks: { on_left: 'toggle_timer', on_middle: 'reset_timer', on_right: 'toggle_menu' },
    } }),
    todo: () => ({ type: 'yasb.todo.TodoWidget', options: {
      label: `${span(WIDGETS.todo.icon)} {count}`, label_alt: `${span(WIDGETS.todo.icon)} {completed} / {total}`,
      icons: { add: 'Nouvelle tâche', edit: 'Modifier', delete: 'Supprimer', date: '\u{f00ed}', category: '\u{f04fc}', checked: '\u{f0134}', unchecked: '\u{f0130}', sort: '\u{f04ba}', no_tasks: WIDGETS.todo.icon },
      categories: { default: { label: 'Sans urgence' }, urgent: { label: 'Urgent' }, important: { label: 'Important' }, soon: { label: 'Bientôt' }, today: { label: 'Aujourd’hui' } },
      menu: menu('center'), callbacks: { on_left: 'toggle_menu', on_right: 'toggle_label' },
    } }),
    network: () => ({ type: 'yasb.traffic.TrafficWidget', options: { label: `${span(WIDGETS.network.icon)} {download_speed}`, label_alt: `${span(WIDGETS.network.icon)} {upload_speed}`, update_interval: 1000, menu: menu('right'), callbacks: { on_left: 'toggle_menu', on_right: 'toggle_label' } } }),
    battery: () => ({ type: 'yasb.battery.BatteryWidget', options: { label: '<span>{icon}</span> {percent}%', label_alt: '{time_remaining}', status_icons: BATTERY } }),
    systray: () => ({ type: 'yasb.systray.SystrayWidget', options: { label_collapsed: WIDGETS.systray.icon, label_expanded: '\u{f0143}', icon_size: 16, show_in_popup: true, popup: { ...menu('center') } } }),
    help: () => ({ type: 'yasb.custom.CustomWidget', options: {
      class_name: 'help-widget', label: span(WIDGETS.help.icon), tooltip: true, tooltip_label: 'Raccourcis clavier',
      callbacks: { on_left: `exec explorer.exe ${APP}\\${HELP}` },
    } }),
    setup: () => ({ type: 'yasb.custom.CustomWidget', options: {
      class_name: 'setup-widget', label: span(WIDGETS.setup.icon), tooltip: true, tooltip_label: 'Configurer mon bureau',
      callbacks: { on_left: `exec explorer.exe ${APP}\\${SETUP}` },
    } }),
    power: () => ({ type: 'yasb.power_menu.PowerMenuWidget', options: {
      label: WIDGETS.power.icon, uptime: true, show_user: true, blur: true, blur_background: true, animation_duration: 260, button_row: 3,
      buttons: { lock: ['\u{f0341}', 'Verrouiller'], sleep: ['\u{f0594}', 'Veille'], signout: ['\u{f0343}', 'Se déconnecter'], restart: ['\u{f0709}', 'Redémarrer'], shutdown: [WIDGETS.power.icon, 'Éteindre'], cancel: ['\u{f0156}', 'Annuler'] },
    } }),
  };
}

/** `pills`, pour les noms de la barre : ceux des autres écrans finissent par « _autre ». */
const together = (names) => {
  let i = 0;
  return pills(names.map((n) => n.replace('_autre', ''))).map((g) => g.map(() => names[i++]));
};

/** Chaque température suit son élément, dans toutes les zones d'une barre. */
const withTemps = (bar, zones) => (bar.temps ? Object.fromEntries(Object.entries(zones).map(([z, ids]) => [z, ids.flatMap((id) => (HEATED.includes(id) ? [id, `${id}_temp`] : [id]))])) : zones);

export function yasbConfig(config) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const { bar } = c;
  const zones = withTemps(bar, { left: bar.left, center: bar.center, right: bar.right });
  const edge = barEdge(bar);
  const skeleton = (screens, items, position = bar.position) => ({
    enabled: true, screens, class_name: 'yasb-bar', style: bar.shape === 'islands' ? 'adaptive' : 'bar', context_menu: true,
    alignment: { position, align: 'center' },
    blur_effect: { enabled: bar.blur && ['floating', 'solid'].includes(bar.shape), dark_mode: !isLight(bar.color || p.bg), round_corners: bar.shape === 'floating' && bar.radius > 0, round_corners_type: 'normal', border_color: 'None' },
    window_flags: { always_on_top: false, windows_app_bar: !bar.autohide, hide_on_fullscreen: true, auto_hide: bar.autohide },
    dimensions: { width: '100%', height: bar.height },
    padding: { top: position === 'bottom' ? 0 : edge, bottom: position === 'bottom' ? edge : 0, left: edge, right: edge },
    animation: { enabled: true, duration: 420, type: 'slide' },
    widgets: items,
  });
  const bars = {};
  if (bar.others === 'same') bars.principale = skeleton(['*'], zones);
  else {
    bars.principale = skeleton(['primary'], zones);
    if (bar.others === 'light') bars.secondaire = skeleton(['*'], lightZones(bar));
  }
  const keys = shortcuts(c).filter((s) => s.id === 'launcher').flatMap((s) => s.binds.flatMap((x) => x.combos.map(forYasb)));
  const all = (z) => Object.values(z).flat();
  const make = widgets(c, p, bar.position === 'bottom', keys);
  const items = Object.fromEntries(all(zones).map((id) => [id, make[id]()]));
  if (bar.others === 'light') for (const id of all(lightZones(bar))) items[id] ??= make[id]();
  if (bar.others === 'own') {
    // Des éléments à part : l'autre barre peut être sur le bord opposé. Les touches ne sont écoutées qu'une fois.
    const { position, ...sideZones } = bar.side;
    const side = withTemps(bar, sideZones);
    const own = widgets(c, p, position === 'bottom', all(zones).includes('launcher') ? [] : keys);
    for (const id of all(side)) items[`${id}_autre`] = own[id]();
    bars.secondaire = skeleton(['*'], Object.fromEntries(Object.entries(side).map(([z, ids]) => [z, ids.map((id) => `${id}_autre`)])), position);
  }
  if (bar.shape === 'pills') {
    for (const b of Object.values(bars)) {
      b.widgets = Object.fromEntries(Object.entries(b.widgets).map(([z, ids]) => [z, together(ids).map((group) => {
        if (group.length < 2) return group[0];
        const name = `groupe_${group[0]}`;
        items[name] = { type: 'yasb.grouper.GrouperWidget', options: { class_name: 'group-widget', widgets: group } };
        return name;
      })]));
    }
  }
  return doc({
    watch_stylesheet: true, watch_config: true, debug: false, update_check: false, show_systray: true,
    tooltip: { blur_effect: { enabled: false } },
    bars,
    widgets: items,
  });
}
