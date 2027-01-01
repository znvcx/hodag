import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import path from 'node:path';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Écrit d'un coup : une coupure ne laisse jamais un fichier à moitié. */
export async function write(file, text) {
  // Fichier identique : ne pas y toucher évite à la barre de se recharger pour rien.
  const current = await fs.readFile(file, Buffer.isBuffer(text) ? undefined : 'utf8').catch(() => null);
  if (Buffer.isBuffer(text) ? current?.equals(text) : current === text) return;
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

/** Copie d'un coup vers un temporaire unique puis remplace la destination, en gardant les octets d'origine. */
export async function copyAtomic(src, dest) {
  const dir = path.dirname(dest);
  await fs.mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.hodag-${randomUUID()}.tmp`);
  let srcHandle;
  let dstHandle;
  try {
    srcHandle = await fs.open(src, 'r');
    dstHandle = await fs.open(tmp, 'wx');
    try {
      const buf = Buffer.allocUnsafe(64 * 1024);
      let pos = 0;
      for (;;) {
        const { bytesRead } = await srcHandle.read(buf, 0, buf.length, pos);
        if (!bytesRead) break;
        await dstHandle.write(buf, 0, bytesRead, pos);
        pos += bytesRead;
      }
      await dstHandle.sync();
    } finally {
      await srcHandle.close().catch(() => {});
      srcHandle = null;
      await dstHandle.close();
      dstHandle = null;
    }
    await retry(() => fs.rename(tmp, dest));
  } catch (error) {
    if (srcHandle) await srcHandle.close().catch(() => {});
    if (dstHandle) await dstHandle.close().catch(() => {});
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

export async function readJson(file, fallback) {
  let raw;
  try {
    raw = await retry(() => fs.readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    throw new Error(`Le fichier ${path.basename(file)} est illisible (${e.message}).`, { cause: e });
  }
}

/** Comme readJson, mais un contenu abîmé est mis de côté (« .abime ») et on repart de `fallback`. Un fichier seulement verrouillé reste une erreur : l'écraser perdrait tout. */
export async function readJsonOrReset(file, fallback) {
  try { return await readJson(file, fallback); } catch (e) {
    if (!(e.cause instanceof SyntaxError)) throw e;
    await fs.copyFile(file, `${file}.abime`).catch(() => {});
    return fallback;
  }
}
