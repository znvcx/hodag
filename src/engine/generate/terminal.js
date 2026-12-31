// Windows Terminal, l'invite PowerShell, fastfetch et btop.
import { inkOn, isLight, mix, toRgb } from '../../shared/color.js';
import { runs } from '../../shared/ascii.js';
import { EXPLORERS } from '../../shared/explorers.js';
import { logo } from '../../shared/logos.js';
import { FONTS, normalize, resolvePalette } from '../../shared/model.js';
import { APP, APP_DIR, PROFILE, PROFILE_FILES, PROFILE_MONITOR } from './names.js';

export function terminalFragment(config) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const t = c.terminal;
  const light = isLight(p.bg);
  const bright = (x) => mix(x, light ? '#000000' : '#ffffff', 0.18);
  const names = { red: p.red, green: p.green, yellow: p.yellow, blue: p.blue, purple: p.magenta, cyan: p.cyan };
  const scheme = {
    name: 'Hodag', background: p.bg, foreground: p.fg, cursorColor: p.main, selectionBackground: p.raised,
    // En thème clair, « noir » reste l'encre et « blanc » le papier : sinon les textes gris disparaissent.
    black: light ? p.fg : p.surface, brightBlack: p.dim, white: light ? p.raised : p.fg, brightWhite: light ? p.bg : bright(p.fg),
  };
  for (const [k, v] of Object.entries(names)) {
    scheme[k] = v;
    scheme['bright' + k[0].toUpperCase() + k.slice(1)] = bright(v);
  }
  const look = {
    colorScheme: 'Hodag', font: { face: FONTS[c.font].mono, size: t.fontSize }, opacity: t.opacity, useAcrylic: false,
    padding: String(t.padding), cursorShape: t.cursor, scrollbarState: 'hidden', suppressApplicationTitle: true,
    'experimental.retroTerminalEffect': t.retro,
  };
  const ps = '%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe -NoLogo -NoExit -ExecutionPolicy RemoteSigned -File';
  const profiles = [{ guid: '{8f1b5c52-3f0e-5a0b-9d61-72697a696572}', name: PROFILE, commandline: `${ps} "${APP}\\shell.ps1"`, startingDirectory: '%USERPROFILE%', ...look }];
  if (c.system.monitor) {
    profiles.push({ guid: '{8f1b5c52-3f0e-5a0b-9d61-62746f703477}', name: PROFILE_MONITOR, commandline: `"${APP}\\apps\\btop\\btop4win.exe"`, ...look, padding: '6' });
  }
  const { launcher } = EXPLORERS[c.explorer];
  if (launcher) {
    // /s et les guillemets doublés : le chemin reste entier, quel que soit le nom de l'utilisateur.
    profiles.push({ guid: '{8f1b5c52-3f0e-5a0b-9d61-79617a690000}', name: PROFILE_FILES, commandline: `%SystemRoot%\\System32\\cmd.exe /d /s /c ""${APP}\\${launcher}""`, startingDirectory: '%USERPROFILE%', ...look, padding: '6' });
  }
  return JSON.stringify({ profiles, schemes: [scheme] }, null, 2);
}

const ESC = '$([char]27)';
export function shellScript(config) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const fg = (h) => `${ESC}[38;2;${toRgb(h).join(';')}m`;
  const bg = (h) => `${ESC}[48;2;${toRgb(h).join(';')}m`;
  const off = `${ESC}[0m`;
  const [main, second] = [p.main, p.second];
  const bodies = {
    arrow: `  "${fg(main)}$dir${fg(p.dim)}$(if ($git) { " $git" }) $(if ($ok) { "${fg(p.green)}" } else { "${fg(p.red)}" })\u276f${off} "`,
    twoline: `  "\`n${fg(p.dim)}\u256d\u2500 ${fg(main)}\uf07c $dir$(if ($git) { "  ${fg(second)}\ue0a0 $git" })\`n${fg(p.dim)}\u2570\u2500$(if ($ok) { "${fg(p.green)}" } else { "${fg(p.red)}" })\u276f${off} "`,
    blocks: `  $a = "${bg(main)}${fg(inkOn(main, p))} \uf07c $dir "
  $b = if ($git) { "${bg(second)}${fg(main)}\ue0b0${fg(inkOn(second, p))} \ue0a0 $git ${off}${fg(second)}\ue0b0" } else { "${off}${fg(main)}\ue0b0" }
  "\`n$a$b$(if (-not $ok) { "${fg(p.red)} \uf00d" })${off} "`,
  };
  return `# Écrit par Hodag : l'invite et l'accueil du terminal.
function global:prompt {
  $ok = $?
  $dir = $PWD.Path
  if ($dir.StartsWith($HOME)) { $dir = '~' + $dir.Substring($HOME.Length) }
  $parts = $dir -split '\\\\'
  if ($parts.Count -gt 4) { $dir = $parts[0] + '\\\u2026\\' + ($parts[-2..-1] -join '\\') }
  $git = ''
  $d = $PWD.ProviderPath
  while ($d) {
    $head = [IO.Path]::Combine($d, '.git', 'HEAD')
    if ([IO.File]::Exists($head)) {
      $ref = [IO.File]::ReadAllText($head).Trim()
      $git = if ($ref.StartsWith('ref: refs/heads/')) { $ref.Substring(16) } else { $ref.Substring(0, 7) }
      # Ce fichier peut venir d'un dossier inconnu : aucune séquence de contrôle ne doit atteindre le terminal.
      $git = $git -replace '\\p{Cc}', ''
      break
    }
    $d = [IO.Path]::GetDirectoryName($d)
  }
${bodies[c.terminal.prompt]}
}
$Host.UI.RawUI.WindowTitle = 'Terminal'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
${c.terminal.fetch ? `$riz = Join-Path $env:LOCALAPPDATA '${APP_DIR}'\n& "$riz\\apps\\fastfetch\\fastfetch.exe" -c "$riz\\fastfetch.jsonc"` : ''}
`;
}

export function fastfetch(config, root, version) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const ansi = (h) => `38;2;${toRgb(h).join(';')}`;
  const size = logo(c.terminal, p);
  const row = (type, key, col, extra = {}) => ({ type, key, keyColor: ansi(p[col]), ...extra });
  return JSON.stringify({
    $schema: 'https://github.com/fastfetch-cli/fastfetch/raw/master/doc/json_schema.json',
    logo: { type: 'file-raw', source: `${root}\\logo.txt`.replace(/\\/g, '/'), width: size.w, height: size.lines ? size.h : size.h / 2, padding: { top: 1, left: 2, right: 4 } },
    display: { separator: '  ', key: { width: 17 }, color: { output: ansi(p.fg) } },
    modules: [
      'break',
      { type: 'title', color: { user: ansi(p.main), at: ansi(p.dim), host: ansi(p.second) } },
      { type: 'custom', format: '{#' + ansi(p.dim) + '}' + '─'.repeat(28) },
      row('os', '\uf17a  Système', 'blue', { format: '{pretty-name}' }), row('cpu', '\uf4bc  Processeur', 'cyan', { format: '{name}' }),
      row('gpu', '\u{f08ae}  Graphique', 'green', { format: '{name}' }), row('memory', '\uefc5  Mémoire', 'yellow'),
      row('uptime', '\uf017  Allumé', 'magenta'), row('packages', '\uf487  Paquets', 'red'),
      { type: 'custom', key: '\u{f03d8}  Palette', keyColor: ansi(p.main), format: p.name },
      ...(version ? [{ type: 'custom', key: '\u{f07ea}  Hodag', keyColor: ansi(p.second), format: version }] : []),
      'break', { type: 'colors', symbol: 'circle' },
    ],
  }, null, 2);
}

/** Le dessin, couleurs comprises : fastfetch l'affiche tel quel. */
export function logoFile(config) {
  const c = normalize(config);
  const p = resolvePalette(c);
  const l = logo(c.terminal, p);
  const esc = (code) => `\x1b[${code}m`;
  const ink = (h, on = 38) => `${on};2;${toRgb(h).join(';')}`;
  if (l.lines) return l.lines.map((x, y) => `${runs(x, l.tint[y]).map(([s, col]) => `${esc(ink(col))}${s}`).join('')}${esc(0)}\n`).join('');
  const cell = (up, down) => {
    if (!up && !down) return `${esc(0)} `;
    if (!up || !down) return `${esc(`0;${ink(up || down)}`)}${up ? '▀' : '▄'}`; // l'autre moitié laisse voir le terminal
    return `${esc(`${ink(up)};${ink(down, 48)}`)}▀`;
  };
  return Array.from({ length: l.h / 2 }, (_, y) => `${Array.from({ length: l.w }, (_x, x) => cell(l.px[2 * y * l.w + x], l.px[(2 * y + 1) * l.w + x])).join('')}${esc(0)}\n`).join('');
}

export function btopTheme(config) {
  const p = resolvePalette(normalize(config));
  const t = {
    main_bg: '', main_fg: p.fg, title: p.main, hi_fg: p.main, selected_bg: p.raised, selected_fg: p.fg, inactive_fg: p.dim, proc_misc: p.second, graph_text: p.fg, meter_bg: p.surface,
    cpu_box: p.blue, mem_box: p.magenta, net_box: p.cyan, proc_box: p.raised, div_line: p.raised,
  };
  const ramp = (k, a, b, c) => Object.assign(t, { [`${k}_start`]: a, [`${k}_mid`]: b, [`${k}_end`]: c });
  for (const k of ['temp', 'cpu', 'used', 'process']) ramp(k, p.green, p.yellow, p.red);
  ramp('free', p.green, p.green, p.cyan); ramp('cached', p.cyan, p.cyan, p.blue); ramp('available', p.yellow, p.yellow, p.magenta);
  ramp('download', p.blue, p.cyan, p.green); ramp('upload', p.magenta, p.red, p.yellow);
  return '# Écrit par Hodag\n' + Object.entries(t).map(([k, v]) => `theme[${k}]="${v}"`).join('\n') + '\n';
}
