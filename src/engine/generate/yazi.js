// Yazi, l'explorateur dans le terminal : réglages, touches, thème, et ce qu'il faut pour se passer de Git et de VS Code.
import { inkOn } from '../../shared/color.js';
import { FOLDER, KINDS, OTHER } from '../../shared/explorers.js';
import { normalize, resolvePalette } from '../../shared/model.js';

const toml = (v) => (Array.isArray(v) ? `[ ${v.map(toml).join(', ')} ]`
  : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k} = ${toml(x)}`).join(', ')} }` : JSON.stringify(v));
const list = (rows) => `[\n${rows.map((r) => `  ${toml(r)},\n`).join('')}]`;
const table = (name, rows) => `[${name}]\n${Object.entries(rows).map(([k, v]) => `${k} = ${Array.isArray(v) && v[0] && typeof v[0] === 'object' ? list(v) : toml(v)}`).join('\n')}\n`;
const file = (...tables) => `# Écrit par Hodag\n${tables.join('\n')}`;

// Ces aperçus demandent des logiciels absents de Windows (7-Zip, FFmpeg, Poppler…) : une petite fiche les remplace.
const NO_PREVIEW = ['image/{avif,hei?,jxl,svg+xml}', 'video/*', 'font/*', 'application/ms-opentype', 'application/pdf'];
const ARCHIVES = 'application/{zip,rar,7z*,tar,gzip,xz,zstd,bzip*,lzma,compress,archive,cpio,arj,xar,ms-cab*,iso9660-image}';

const settings = () => file(
  table('mgr', { ratio: [2, 4, 4], sort_by: 'natural', linemode: 'size' }),
  // Entrée ouvre avec l'application choisie dans Windows, quel que soit le fichier.
  table('opener', { edit: [{ run: 'start "" %s1', desc: 'Ouvrir', for: 'windows', orphan: true }] }),
  table('open', { prepend_rules: [{ mime: ARCHIVES, use: ['open', 'reveal'] }] }),
  table('plugin', {
    // Reconnaît les fichiers à leur extension : sans cela, Yazi réclame un outil fourni avec Git.
    prepend_fetchers: ['local', 'remote'].map((where) => ({ url: `${where}://*`, run: `mime-ext.${where}`, prio: 'high', group: 'mime' })),
    prepend_preloaders: NO_PREVIEW.map((mime) => ({ mime, run: 'noop' })),
    prepend_previewers: [
      ...[...NO_PREVIEW, ARCHIVES, 'application/{debian*-package,redhat-package-manager,rpm,android.package-archive,qemu-disk,ms-wim,apple-diskimage,virtualbox-*}'].map((mime) => ({ mime, run: 'hodag-fiche' })),
      { url: '*.{img,vhd,vhdx}', run: 'hodag-fiche' },
    ],
    append_previewers: [{ url: '*', run: 'hodag-fiche' }],
  }),
  table('input', {
    cd_title: 'Aller au dossier :', create_title: ['Créer :', 'Créer un dossier :'], rename_title: 'Renommer :', filter_title: 'Filtrer :',
    find_title: ['Chercher après :', 'Chercher avant :'], search_title: 'Chercher avec {n} :', shell_title: ['Commande :', 'Commande (attendre la fin) :'],
  }),
  table('confirm', {
    trash_title: 'Mettre {n} élément(s) à la corbeille ?', delete_title: 'Supprimer {n} élément(s) pour toujours ?',
    overwrite_title: 'Remplacer le fichier ?', overwrite_body: 'Ce fichier existe déjà :',
    quit_title: 'Fermer ?', quit_body: 'Des opérations sont en cours. Fermer quand même ?',
  }),
  table('pick', { open_title: 'Ouvrir avec :' }),
);

const keymap = () => file(table('mgr', { prepend_keymap: [
  { on: '<Enter>', run: 'plugin hodag-entrer', desc: 'Ouvrir le fichier ou le dossier' },
  { on: '<Backspace>', run: 'leave', desc: 'Remonter au dossier parent' },
  { on: '<Delete>', run: 'remove', desc: 'Mettre à la corbeille' },
  { on: '<F2>', run: 'rename --cursor=before_ext', desc: 'Renommer' },
] }));

export function yaziTheme(config) {
  const p = resolvePalette(normalize(config));
  const on = (c) => ({ fg: inkOn(c, p), bg: c, bold: true });
  const mark = (c) => ({ fg: c, bg: c });
  const frame = { border: { fg: p.main }, title: { fg: p.main } };
  const icon = ({ icon: text, color }) => ({ text, fg: p[color] });
  const folders = { Desktop: '\uf108', Documents: '\uf07c', Downloads: '\uf019', Music: '\uf001', Pictures: '\uf03e', Videos: '\uf008' };
  return file(
    table('mgr', {
      cwd: { fg: p.main, bold: true }, find_keyword: { fg: p.yellow, bold: true, underline: true }, find_position: { fg: p.second, bold: true },
      marker_copied: mark(p.green), marker_cut: mark(p.red), marker_marked: mark(p.cyan), marker_selected: mark(p.yellow),
      count_copied: on(p.green), count_cut: on(p.red), count_selected: on(p.yellow), border_style: { fg: p.raised },
    }),
    table('tabs', { active: on(p.main), inactive: { fg: p.fg, bg: p.raised } }),
    table('mode', {
      normal_main: on(p.main), normal_alt: { fg: p.fg, bg: p.raised }, select_main: on(p.second), select_alt: { fg: p.fg, bg: p.raised },
      unset_main: on(p.red), unset_alt: { fg: p.fg, bg: p.raised },
    }),
    table('indicator', { parent: { bg: p.surface }, current: { bg: p.raised, bold: true }, preview: { bg: p.surface } }),
    table('status', {
      perm_sep: { fg: p.dim }, perm_type: { fg: p.green }, perm_read: { fg: p.yellow }, perm_write: { fg: p.red }, perm_exec: { fg: p.cyan },
      progress_label: { fg: p.fg, bold: true }, progress_normal: { fg: p.green, bg: p.surface }, progress_error: { fg: p.red, bg: p.surface },
    }),
    table('which', { border: { fg: p.main }, cand: { fg: p.main }, rest: { fg: p.dim }, desc: { fg: p.fg }, separator_style: { fg: p.dim } }),
    table('confirm', { ...frame, btn_yes: on(p.main), btn_no: { fg: p.fg }, btn_labels: ['  [Y] Oui  ', '  (N) Non  '] }),
    table('spot', { ...frame, tbl_col: { fg: p.main }, tbl_cell: on(p.main) }),
    table('notify', { title_info: { fg: p.green }, title_warn: { fg: p.yellow }, title_error: { fg: p.red } }),
    table('pick', { border: { fg: p.main }, active: { fg: p.main, bold: true } }),
    table('input', { ...frame, value: { fg: p.fg }, selected: { bg: p.raised } }),
    table('cmp', { border: { fg: p.main }, active: { bg: p.raised } }),
    table('tasks', { ...frame, hovered: { fg: p.main, bold: true } }),
    table('help', { border: { fg: p.main }, chord: { fg: p.main }, action: { fg: p.fg }, hovered: { bg: p.raised, bold: true } }),
    table('filetype', { rules: [
      { url: '*', is: 'orphan', fg: p.red }, { url: '*/', fg: p[FOLDER.color] }, { url: '*', fg: p.fg },
    ] }),
    table('icon', {
      globs: [], files: [],
      dirs: Object.entries(folders).map(([name, text]) => ({ name, text, fg: p[FOLDER.color] })),
      exts: Object.values(KINDS).flatMap((k) => k.exts.map((name) => ({ name, ...icon(k) }))),
      conds: [{ if: 'orphan', text: '\uf127', fg: p.red }, { if: 'dir', ...icon(FOLDER) }, { if: '!dir', ...icon(OTHER) }],
    }),
  );
}

// « @sync » doit rester la toute première ligne : ailleurs, Yazi l'ignore et Entrée n'ouvre plus rien.
const ENTER = `--- @sync entry
-- Écrit par Hodag : Entrée ouvre aussi les dossiers.
return {
	entry = function()
		local h = cx.active.current.hovered
		ya.emit(h and h.cha.is_dir and "enter" or "open", { hovered = true })
	end,
}
`;

const CARD = `--- Écrit par Hodag : une fiche pour les fichiers que Yazi ne sait pas montrer seul.
local M = {}

function M:peek(job)
	local cha, lines = job.file.cha, { "", "  " .. tostring(job.file.name), "" }
	lines[#lines + 1] = "  Taille    " .. ya.readable_size(cha.len or 0)
	if cha.mtime then
		lines[#lines + 1] = "  Modifié   " .. os.date("%d/%m/%Y %H:%M", math.floor(cha.mtime))
	end
	lines[#lines + 1] = ""
	lines[#lines + 1] = "  Entrée pour l’ouvrir"
	ya.preview_widget(job, ui.Text(table.concat(lines, "\\n")):area(job.area))
end

function M:seek() end

return M
`;

/** Le lanceur : Yazi lit nos réglages, jamais ceux que l'utilisateur aurait déjà. */
export const yaziLauncher = () => ['@echo off', 'rem Écrit par Hodag', 'set "YAZI_CONFIG_HOME=%~dp0yazi"', 'set "PATH=%~dp0apps\\yazi;%PATH%"', '"%~dp0apps\\yazi\\yazi.exe" %*', ''].join('\r\n');

/** Les réglages de Yazi, par leur chemin dans son dossier. */
export const yaziFiles = (config) => ({
  'yazi.toml': settings(), 'keymap.toml': keymap(), 'theme.toml': yaziTheme(config),
  'plugins/hodag-entrer.yazi/main.lua': ENTER, 'plugins/hodag-fiche.yazi/main.lua': CARD,
});
/** Livrés tels quels avec l'application (assets/yazi) : github.com/yazi-rs/plugins, révision 4dc7f1b, celle écrite pour Yazi 26.9.1. */
export const YAZI_PLUGIN = ['main.lua', 'local.lua', 'remote.lua', 'LICENSE'].map((f) => `mime-ext.yazi/${f}`);
