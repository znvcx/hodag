// Les mises à jour de Hodag : demander à GitHub, télécharger, vérifier, remplacer.
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { retry } from './files.js';
import { download } from './tools.js';

const LATEST = 'https://api.github.com/repos/znvcx/hodag/releases/latest';
const FILES = 'https://github.com/znvcx/hodag/releases/download';
const INSTALLER = 'Hodag-installation.exe';
const PORTABLE = 'Hodag-portable.exe';

/** « 1.10.0 » est plus récent que « 1.9.3 ». */
export function newer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

/**
 * La version à proposer, ou null. L'adresse n'est pas prise dans la réponse mais reconstruite :
 * seuls le numéro, la taille et l'empreinte viennent de GitHub, et leur forme est contrôlée.
 */
export async function findUpdate(current, portable = false) {
  const res = await fetch(LATEST, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`GitHub a répondu ${res.status}.`);
  const release = await res.json();
  const version = /^v(\d{1,4}\.\d{1,4}\.\d{1,4})$/.exec(release.tag_name)?.[1];
  if (!version || !newer(version, current)) return null;
  const file = portable ? PORTABLE : INSTALLER;
  const asset = release.assets?.find((a) => a.name === file);
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(asset?.digest)?.[1];
  if (!sha256 || !Number.isInteger(asset.size) || asset.size <= 0 || asset.size > 400e6) return null;
  // Les notes viennent du réseau : quelques lignes de texte, affichées telles quelles, jamais comme du HTML.
  const changes = String(release.body ?? '').split(/\r?\n/).filter((l) => l.startsWith('- ')).slice(0, 6).map((l) => l.slice(2, 260).replace(/[*`]/g, '').trim());
  return { name: `Hodag ${version}`, version, changes, size: asset.size, sha256, url: `${FILES}/v${version}/${file}` };
}

export const fetchUpdate = (update, onProgress = () => {}) => download(update, onProgress);

async function save(data, dir, name) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  const exe = path.join(dir, name);
  await fs.writeFile(exe, data, { flush: true });
  return exe;
}

/** Installation classique : l'installateur travaille sans fenêtre, puis rouvre l'application. */
export const placeInstaller = async (data, dir) => ({ exe: await save(data, dir, INSTALLER), args: ['--updated', '/S', '--force-run'] });

/**
 * Version portable : tant qu'elle tourne, son fichier est verrouillé, même contre un renommage.
 * La nouvelle démarre donc d'ailleurs, et prend la place de l'ancienne une fois celle-ci fermée : voir takePlace().
 */
export async function placePortable(data, dir, target) {
  const probe = `${target}.essai`;
  try { await fs.writeFile(probe, ''); await fs.rm(probe); } catch (e) {
    throw new Error('Hodag ne peut pas écrire dans son dossier. Déplace le programme dans un dossier à toi, puis réessaie.', { cause: e });
  }
  return { exe: await save(data, dir, PORTABLE), args: ['--updated', REPLACE + target] };
}

const REPLACE = '--remplace=';
/** Le programme dont cette version portable doit prendre la place, s'il y en a un. */
export const replaced = (argv) => argv.find((a) => a.startsWith(REPLACE) && a.endsWith('.exe'))?.slice(REPLACE.length) || null;

/** Se recopie à la place de l'ancienne version. Celle-ci met quelques secondes à se fermer et à ranger ses fichiers. */
export async function takePlace(self, target, tries = 160) {
  const fresh = `${target}.nouveau`;
  try {
    await fs.copyFile(self, fresh);
    await retry(() => fs.rename(fresh, target), tries);
  } catch (e) {
    await fs.rm(fresh, { force: true }).catch(() => {});
    throw new Error('La nouvelle version fonctionne, mais n’a pas pu remplacer l’ancien fichier. Ferme Hodag, puis relance la mise à jour.', { cause: e });
  }
}

/** Efface ce que la mise à jour précédente a laissé. Un fichier encore ouvert attendra la fois suivante. */
export const sweep = (dir) => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }).catch(() => {});
