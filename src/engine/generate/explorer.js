// Ce que l'explorateur choisi écrit dans le dossier de Hodag : son lanceur et ses réglages, par leur chemin.
import { EXPLORERS } from '../../shared/explorers.js';
import { superfileFiles, superfileLauncher } from './superfile.js';
import { yaziFiles, yaziLauncher } from './yazi.js';

const WRITERS = { yazi: [yaziFiles, yaziLauncher], superfile: [superfileFiles, superfileLauncher] };

/** Vide pour l'explorateur de Windows. */
export function explorerFiles(config) {
  const id = config.explorer;
  if (!EXPLORERS[id].tool) return {};
  const [files, launcher] = WRITERS[id];
  return { ...Object.fromEntries(Object.entries(files(config)).map(([f, text]) => [`${id}/${f}`, text])), [EXPLORERS[id].launcher]: launcher() };
}
