// Ce que l'explorateur choisi écrit dans le dossier de Hodag : son lanceur et ses réglages, par leur chemin.
import { EXPLORERS } from '../../shared/explorers.js';
import { sigmaFiles } from './sigma.js';
import { superfileFiles, superfileLauncher } from './superfile.js';
import { yaziFiles, yaziLauncher } from './yazi.js';

const WRITERS = { yazi: [yaziFiles, yaziLauncher], superfile: [superfileFiles, superfileLauncher] };

/** Vide pour l'explorateur de Windows. `before` : ce que contiennent déjà les fichiers que Sigma partage avec nous. */
export function explorerFiles(config, before) {
  const id = config.explorer;
  if (!EXPLORERS[id].tool) return {};
  if (id === 'sigma') return Object.fromEntries(Object.entries(sigmaFiles(config, before)).map(([f, data]) => [f, JSON.stringify(data, null, 2)]));
  const [files, launcher] = WRITERS[id];
  return { ...Object.fromEntries(Object.entries(files(config)).map(([f, text]) => [`${id}/${f}`, text])), [EXPLORERS[id].launcher]: launcher() };
}
