import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import path from 'node:path';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Écrit d'un coup : une coupure ne laisse jamais un fichier à moitié. */
export async function write(file, text) {
  // Fichier identique : ne pas y toucher évite à la barre de se recharger pour rien.
  if ((await fs.readFile(file, 'utf8').catch(() => null)) === text) return;
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.hodag-${randomUUID()}.tmp`);
  const handle = await fs.open(tmp, 'wx');
  try {
    try {
      await handle.writeFile(text);
      await handle.sync(); // jusqu'au disque avant de remplacer l'ancien
    } finally {
      await handle.close();
    }
    await retry(() => fs.rename(tmp, file));
  } catch (error) {
    await retry(() => fs.rm(tmp, { force: true })).catch(() => {});
    throw error;
  }
}

/** L'antivirus ou l'explorateur tiennent parfois un fichier une seconde. */
export async function retry(body, times = 12) {
  for (let i = 1; ; i++) {
    try { return await body(); } catch (e) {
      if (i >= times || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      await wait(250);
    }
  }
}

export const readJson = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; } };
