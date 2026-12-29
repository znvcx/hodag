// Source unique des chemins locaux de Hodag (respecte HODAG_ESSAI).
import os from 'node:os';
import path from 'node:path';
import { APP_DIR } from './generate/names.js';

export const IPC = {
  state: 'state.json',
  styles: 'styles.json',
  order: 'fond.json',
  companion: 'compagnon.json',
  game: 'jeu.json',
  log: 'fond.log',
};

/** Dossiers d'exécution : en mode essai (`HODAG_ESSAI`), tout reste isolé. */
export function resolveEnv(env = process.env) {
  const dry = env.HODAG_ESSAI || null;
  const home = dry ? path.join(dry, 'home') : os.homedir();
  const local = dry ? path.join(dry, 'local') : env.LOCALAPPDATA;
  return { dry: !!dry, home, local, root: path.join(local, APP_DIR) };
}

export const hodagPaths = (root) => ({
  root,
  at: (...p) => path.join(root, ...p),
  state: path.join(root, IPC.state),
  styles: path.join(root, IPC.styles),
  order: path.join(root, IPC.order),
  companion: path.join(root, IPC.companion),
  game: path.join(root, IPC.game),
  log: path.join(root, IPC.log),
  glazewmExe: path.join(root, 'apps', 'glazewm', 'cli', 'glazewm.exe'),
  yasbcExe: path.join(root, 'apps', 'yasb', 'yasbc.exe'),
});
