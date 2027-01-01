// Les logiciels libres que Hodag installe : où les prendre, et comment vérifier qu'ils sont intacts.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { EXPLORERS, SIGMA_DATA } from '../shared/explorers.js';
import { retry } from './files.js';
import { BIN, run } from './windows.js';

// Versions figées et empreintes vérifiées : les configs générées sont testées avec celles-ci.
export const TOOLS = {
  glazewm: {
    name: 'GlazeWM', role: 'range les fenêtres en mosaïque', version: '3.10.1', size: 5124096, exe: 'glazewm.exe',
    url: 'https://github.com/glzr-io/glazewm/releases/download/v3.10.1/standalone-glazewm-v3.10.1-x64.msi',
    sha256: 'ad4122dd4420690e502e7df3ce8d1e4772bf1246cc815db0dd2aaac0e4dc583f', inner: ['PFiles64', 'glzr.io', 'GlazeWM'],
  },
  yasb: {
    name: 'YASB', role: 'dessine la barre et la recherche', version: '2.1.0', size: 34758656, exe: 'yasb.exe',
    url: 'https://github.com/amnweb/yasb/releases/download/v2.1.0/yasb-2.1.0-x64.msi',
    sha256: '4a0b8550a1e2c431d5fcdb6328dfb816ea75bbaf7c925415e1842ed9c998ddf2', inner: [],
  },
  fastfetch: {
    name: 'fastfetch', role: 'affiche la fiche du PC dans le terminal', version: '2.73.1', size: 1523240, exe: 'fastfetch.exe',
    url: 'https://github.com/fastfetch-cli/fastfetch/releases/download/2.73.1/fastfetch-windows-amd64.zip',
    sha256: '1fa6d2e258d128c4853aa28e1adaa66e67aaa407efa87b30a4d742c71f3e593c', inner: [],
  },
  btop: {
    name: 'btop', role: 'surveille le PC avec de beaux graphiques', version: '1.0.5', size: 1040818, exe: 'btop4win.exe',
    url: 'https://github.com/aristocratos/btop4win/releases/download/v1.0.5/btop4win-x64.zip',
    sha256: '8275899f02ddc82523f23356836a427c9bba996ca17ef24057a1020dbcd3e951', inner: ['btop4win'],
  },
  yazi: {
    name: 'Yazi', role: 'montre tes fichiers dans le terminal', version: '26.9.1', size: 17126329, exe: 'yazi.exe',
    url: 'https://github.com/sxyazi/yazi/releases/download/v26.9.1/yazi-x86_64-pc-windows-msvc.zip',
    sha256: '7c033e5f2de6355fd03d865319053fc97db780275974ed17653c057f5d0f8d21', inner: ['yazi-x86_64-pc-windows-msvc'],
  },
  superfile: {
    name: 'superfile', role: 'montre tes fichiers dans le terminal', version: '1.6.1', size: 14683054, exe: 'spf.exe',
    url: 'https://github.com/yorukot/superfile/releases/download/v1.6.1/superfile-windows-v1.6.1-amd64.zip',
    sha256: 'dd7156c51bbbba7a0a0d1fcb10ebf60560762c4917729c40450641e27e2cb7c5', inner: ['dist', 'superfile-windows-v1.6.1-amd64'],
  },
  sigma: {
    name: 'Sigma', role: 'montre tes fichiers à tes couleurs', version: '2.4.0', size: 19864713, exe: 'Sigma File Manager.exe', keep: path.basename(SIGMA_DATA),
    url: 'https://github.com/aleksey-hoffman/sigma-file-manager/releases/download/v2.4.0/Sigma-File-Manager-2.4.0-windows-portable.zip',
    sha256: '57020507a12867cf53cefd45324393e36a9cba4dd886f6b41561a4da3f791c95', inner: ['Sigma File Manager'],
  },
};

export const neededTools = (c) => [
  c.windows.tiling && 'glazewm', c.bar.enabled && 'yasb', c.terminal.fetch && 'fastfetch', c.system.monitor && 'btop', EXPLORERS[c.explorer].tool,
].filter(Boolean);

/** Télécharge en mémoire et ne rend le contenu que s'il est exactement celui attendu. */
export async function download(tool, onProgress) {
  const chunks = [];
  let got = 0;
  try {
    const res = await fetch(tool.url, { signal: AbortSignal.timeout(600000) });
    if (!res.ok) throw new Error(`réponse ${res.status}`);
    for await (const chunk of res.body) {
      got += chunk.length;
      if (got > tool.size) break; // plus gros que prévu : ce n'est pas le bon fichier, inutile de tout recevoir
      chunks.push(chunk);
      onProgress(Math.min(99, Math.round((got / tool.size) * 100)));
    }
  } catch (e) {
    throw new Error(`Impossible de télécharger ${tool.name} (${e.cause?.code || e.message}). Vérifie ta connexion, puis relance : ton bureau n’a pas changé.`, { cause: e });
  }
  const data = Buffer.concat(chunks);
  if (got > tool.size || createHash('sha256').update(data).digest('hex') !== tool.sha256) {
    throw new Error(`Le fichier de ${tool.name} reçu n’est pas celui attendu. Rien n’a été installé. Réessaie, ou change de réseau.`);
  }
  return data;
}

const backupPath = (dest) => `${dest}.sauvegarde`;

async function isEmptyDir(dir) {
  try {
    return (await fs.readdir(dir)).length === 0;
  } catch (e) {
    if (e.code === 'ENOENT') return true;
    throw e;
  }
}

async function preserveConflictBackup(backup, tool, warnings) {
  let i = 1;
  while (existsSync(`${backup}-${i}`)) i += 1;
  const kept = `${backup}-${i}`;
  await retry(() => fs.rename(backup, kept));
  warnings?.push(`${tool.name} : deux profils existaient après une interruption. L’ancien a été conservé dans ${kept}.`);
  return kept;
}

/** Supprime `dir` seulement s'il reste vide jusqu'à la suppression ; rend faux s'il contient des fichiers. */
async function removeEmptyDir(dir) {
  if (!(await isEmptyDir(dir))) return false;
  try {
    await fs.rmdir(dir);
    return true;
  } catch (e) {
    if (e.code === 'ENOTEMPTY' || e.code === 'EEXIST') return false;
    if (e.code === 'ENOENT') return true;
    throw e;
  }
}

/** Restaure la sauvegarde de `tool.keep` dans `dest` si elle existe, ou conserve les deux profils en cas de conflit. */
export async function restoreKeep(id, dest, warnings = []) {
  const tool = TOOLS[id];
  if (!tool.keep) return;
  const backup = backupPath(dest);
  if (!existsSync(backup) || !existsSync(dest)) return;
  const keepDest = path.join(dest, tool.keep);
  if (existsSync(keepDest) && !(await removeEmptyDir(keepDest))) {
    await preserveConflictBackup(backup, tool, warnings);
    return;
  }
  await retry(() => fs.rename(backup, keepDest));
}

/** La bonne version est-elle déjà dans `dest` ? */
export async function isInstalled(id, dest) {
  const tool = TOOLS[id];
  if (tool.keep && existsSync(backupPath(dest))) return false;
  return existsSync(path.join(dest, tool.exe)) && (await fs.readFile(path.join(dest, '.version'), 'utf8').catch(() => '')) === tool.version;
}

/** Installe dans `dest` en passant par un dossier de travail sous `work`. */
export async function install(id, dest, work, onProgress = () => {}, warnings = []) {
  const tool = TOOLS[id];
  const data = await download(tool, onProgress);
  const tmp = path.join(work, randomUUID());
  const file = path.join(tmp, path.basename(new URL(tool.url).pathname));
  const out = path.join(tmp, 'contenu');
  await fs.mkdir(out, { recursive: true });
  try {
    await fs.writeFile(file, data);
    const extraction = file.endsWith('.msi')
      ? run(BIN.msiexec, ['/a', `"${file}"`, '/qn', `TARGETDIR="${out}"`], { timeout: 180000, windowsVerbatimArguments: true })
      : run(BIN.tar, ['-xf', file, '-C', out], { timeout: 120000 });
    await extraction.catch((e) => {
      const why = e.killed ? 'délai dépassé' : `code ${e.code}`;
      throw new Error(`Impossible d’extraire ${tool.name} (${why}). Termine les autres installations en cours, vérifie que ton antivirus ne bloque pas le dossier Hodag, puis réessaie.`, { cause: e });
    });
    const inner = path.join(out, ...tool.inner);
    if (!existsSync(path.join(inner, tool.exe))) throw new Error(`${tool.name} : le programme manque dans l’archive.`);
    await fs.writeFile(path.join(inner, '.version'), tool.version);
    // Ce que l'utilisateur a réglé dans le logiciel est mis à l'abri hors de `tmp` avant de remplacer `dest`.
    const backup = tool.keep ? backupPath(dest) : null;
    const keepDest = tool.keep ? path.join(dest, tool.keep) : null;
    if (backup) {
      if (existsSync(keepDest)) {
        if (existsSync(backup) && !(await removeEmptyDir(keepDest))) {
          await preserveConflictBackup(backup, tool, warnings);
        }
        if (!existsSync(backup)) {
          await fs.mkdir(path.dirname(backup), { recursive: true });
          await retry(() => fs.rename(keepDest, backup));
        }
      }
      if (existsSync(backup)) await fs.rm(path.join(inner, tool.keep), { recursive: true, force: true });
    }
    try {
      await fs.rm(dest, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await retry(() => fs.rename(inner, dest));
    } catch (e) {
      if (backup && existsSync(backup) && !existsSync(keepDest)) {
        await fs.mkdir(dest, { recursive: true }).then(() => retry(() => fs.rename(backup, keepDest))).catch(() => {});
      }
      throw e;
    }
    if (backup && existsSync(backup)) await retry(() => fs.rename(backup, keepDest));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}
