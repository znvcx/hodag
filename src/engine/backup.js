// Persistance de l'état Hodag et sauvegarde du bureau d'origine.
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { readJson, write } from './files.js';

export const readState = (paths) => readJson(paths.state, {});

export async function saveState(paths, patch) {
  let current;
  try {
    current = await readState(paths);
  } catch (e) {
    if (e.cause instanceof SyntaxError) {
      await fs.copyFile(paths.state, `${paths.state}.abime`).catch(() => {});
      current = {};
    } else throw e;
  }
  const next = { ...current, ...patch };
  await write(paths.state, JSON.stringify(next, null, 2));
  return next;
}

/** Le bureau d'origine. Gardé en double : si state.json s'abîme, on ne prendra pas le rice en place pour l'original. */
export async function readOriginal(paths) {
  const state = await readState(paths).catch(() => null);
  if (state?.restored) return null;
  return state?.backup || readJson(paths.at('sauvegarde', 'origine.json'), null);
}

export async function keepOriginal(paths, backup) {
  await write(paths.at('sauvegarde', 'origine.json'), JSON.stringify(backup, null, 2));
  await saveState(paths, { backup, restored: false });
  return backup;
}

/** Photographie l'ordinateur avant la toute première modification, jamais ensuite. */
export async function captureBackup({ paths, outside, system, windows }) {
  const known = await readOriginal(paths);
  if (known) return keepOriginal(paths, known);
  const dir = paths.at('sauvegarde');
  await fs.mkdir(dir, { recursive: true });
  const files = {};
  for (const [k, f] of Object.entries(outside)) {
    if (existsSync(f)) {
      await fs.copyFile(f, path.join(dir, `${k}-${path.basename(f)}`));
      files[k] = `${k}-${path.basename(f)}`;
    } else files[k] = null;
  }
  let before = null;
  if (system) {
    before = (await windows.powershell('snapshot')).snapshot;
    for (const [i, m] of before.monitors.entries()) {
      // Windows réutilise le même fichier temporaire : il faut une vraie copie.
      if (m.wallpaper && existsSync(m.wallpaper)) {
        const copy = path.join(dir, `fond-${i}${path.extname(m.wallpaper) || '.jpg'}`);
        await fs.copyFile(m.wallpaper, copy);
        m.wallpaper = copy;
      }
    }
  }
  return keepOriginal(paths, { date: new Date().toISOString(), files, system: before });
}
