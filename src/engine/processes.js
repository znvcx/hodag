// Cycle de vie des processus gérés par Hodag (GlazeWM, YASB, compagnon de fond).
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { needsCompanion, normalize } from '../shared/model.js';
import { readJson, wait, write } from './files.js';

/** Parle à GlazeWM en cours d'exécution. */
export function runWm(ctx, ...args) {
  return ctx.windows.run(ctx.paths.glazewmExe, args, { windowsHide: true, timeout: 6000 });
}

/** Le lecteur de fond surveille ce fichier : il change de scène, ou s'éteint en fondu, sans qu'on ait à le tuer. */
export async function setPlayerOrder(paths, config) {
  if (config || existsSync(paths.order)) await write(paths.order, JSON.stringify(config ? { run: true, config } : { run: false }));
}

export async function startPlayer(ctx, config) {
  if (!ctx.player) return;
  await setPlayerOrder(ctx.paths, config);
  // Déjà lancé ? Le second s'efface de lui-même et le premier relit le fichier.
  ctx.windows.launch(ctx.player);
}

export async function stopProcesses(ctx) {
  if (!ctx.system) return;
  await setPlayerOrder(ctx.paths, null);
  const kill = (exe, ...how) => ctx.windows.run(ctx.windows.BIN.taskkill, ['/IM', exe, ...how], { windowsHide: true }).catch(() => {});
  if (ctx.windows.processes().has('glazewm.exe')) {
    // Sortie propre d'abord : elle rend visibles les fenêtres rangées sur les autres bureaux.
    await runWm(ctx, 'command', 'wm-exit').catch(() => {});
    if (!(await ctx.windows.until((names) => !names.has('glazewm.exe'), 4000))) await kill('glazewm.exe');
  }
  if (ctx.windows.processes().has('yasb.exe')) {
    await kill('yasb.exe', '/F');
    await ctx.windows.until((names) => !names.has('yasb.exe'), 3000);
  }
}

export async function startTools(ctx, config) {
  // Sans sa config, GlazeWM en crée une d'exemple et réclame Zebar : mieux vaut s'arrêter avant.
  if (config.windows.tiling && !existsSync(ctx.outside.glazewm)) throw new Error('Les réglages des fenêtres ont disparu. Applique à nouveau ton rice pour les réécrire.');
  // GlazeWM porte le droit « uiAccess » : Windows refuse de le lancer directement (EACCES), il faut passer par « start ».
  const go = (exe) => ctx.windows.run(ctx.windows.BIN.cmd, ['/d', '/s', '/c', `"start "" /d "${path.dirname(exe)}" "${exe}""`], { windowsHide: true, windowsVerbatimArguments: true, timeout: 15000 });
  if (config.windows.tiling) await go(ctx.exe('glazewm')); // GlazeWM lance lui-même la barre
  else if (config.bar.enabled) await go(ctx.exe('yasb'));
  else return;
  const want = [config.windows.tiling && 'glazewm.exe', config.bar.enabled && 'yasb.exe'].filter(Boolean);
  const up = await ctx.windows.until((names) => want.every((n) => names.has(n)), 12000);
  if (up && !config.windows.tiling) return;
  for (let i = 0; up && i < 30; i++) {
    if (await runWm(ctx, 'query', 'monitors').then(() => true, () => false)) return;
    await wait(200);
  }
  throw new Error('Les programmes ont été installés mais ne démarrent pas. Un antivirus peut les bloquer : autorise le dossier Hodag, puis réessaie.');
}

export async function startProcesses(ctx, config) {
  if (!ctx.system) return;
  await startTools(ctx, config);
  if (needsCompanion(config)) await startPlayer(ctx, config);
}

/**
 * Tout tourne déjà et rien d'essentiel ne change : les programmes peuvent relire leurs réglages sans s'arrêter.
 * Les fenêtres restent en place, au lieu de se défaire puis se ranger à nouveau.
 */
export async function canReloadProcesses(ctx, state, config) {
  if (!ctx.system) return false;
  if (!state.applied || !state.config) return false;
  const old = normalize(state.config);
  if (!old.windows.tiling || !config.windows.tiling || old.bar.enabled !== config.bar.enabled) return false;
  const names = ctx.windows.processes();
  return names.has('glazewm.exe') && (!config.bar.enabled || names.has('yasb.exe'));
}

export async function reloadProcesses(ctx, config) {
  // La barre ne voit pas un fichier remplacé, seulement un fichier retouché. Si le contenu est le même, elle l'ignore.
  const { styles, yasb } = ctx.outside;
  if (config.bar.enabled) for (const f of [styles, yasb]) await fs.utimes(f, new Date(), new Date());
  await runWm(ctx, 'command', 'wm-reload-config');
  if (needsCompanion(config)) await startPlayer(ctx, config);
  else await setPlayerOrder(ctx.paths, null);
}

/**
 * Pendant qu'on choisit une touche, GlazeWM l'attraperait avant l'application : on le met en pause, puis on le relance.
 * Rend vrai si la pause vient de nous.
 */
export async function hushWm(ctx, on) {
  if (!ctx.system || !ctx.windows.processes().has('glazewm.exe')) return false;
  const paused = JSON.parse((await runWm(ctx, 'query', 'paused')).stdout).data === true;
  if (paused === on) return false;
  await runWm(ctx, 'command', 'wm-toggle-pause');
  return true;
}

export async function isCompanionAlive(paths, { now = Date.now(), maxAge = 120_000 } = {}) {
  const { pid, beat } = await readJson(paths.companion, {}).catch(() => ({}));
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (typeof beat === 'number' && Math.abs(now - beat) > maxAge) return false;
  try { return process.kill(pid, 0); } catch (e) { return e.code === 'EPERM'; } // signal 0 : ne fait que vérifier
}

/** Demande à ce programme, reconnu à son chemin, de fermer sa fenêtre, et lui laisse quelques secondes. Rend « absent », « closed » ou « open ». */
export async function closeWindow(ctx, exe) {
  if (!ctx.windows.processes().has(path.basename(exe).toLowerCase())) return 'absent';
  const script = `$name = [IO.Path]::GetFileNameWithoutExtension($env:HODAG_EXE)
function Mine { @(Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:HODAG_EXE }) }
$all = Mine
if (-not $all.Count) { 'absent'; exit }
$all | ForEach-Object { $null = $_.CloseMainWindow() }
for ($i = 0; $i -lt 24 -and (Mine).Count; $i++) { Start-Sleep -Milliseconds 250 }
if ((Mine).Count) { 'open' } else { 'closed' }`;
  const { stdout } = await ctx.windows.run(ctx.windows.BIN.powershell, ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 20000, env: { ...process.env, HODAG_EXE: exe } }).catch(() => ({ stdout: 'open' }));
  return stdout.trim();
}
