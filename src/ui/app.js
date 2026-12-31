// Assemble l'interface : les étapes et leurs réglages à gauche, l'aperçu à droite.
import { FONTS } from '../shared/model.js';
import { forget, installPanel, installing } from './install.js';
import { shortcutsPanel, stopRecording } from './keys.js';
import { aboutPanel } from './about.js';
import { deskPanel, loadDesk } from './desk.js';
import { announce, newsPanel } from './news.js';
import { askParticipation } from './participation.js';
import { hooks, jump, panels, renderAll, renderPanel } from './nav.js';
import * as compose from './panels.js';
import { isWide, preview, refresh, renderUnder, showApp, skin, wide } from './stage.js';
import { config, onChange, restore, setInfo } from './state.js';
import { lookForUpdate } from './update.js';

Object.assign(panels, { ...compose, raccourcis: shortcutsPanel, installer: installPanel, bureau: deskPanel, nouveautes: newsPanel, apropos: aboutPanel });
hooks.busy = installing;
hooks.leave = (moved) => { stopRecording(); if (moved) forget(); };
hooks.enter = (id) => { if (isWide()) wide(false); if (id === 'bureau') loadDesk(); showApp({ fichiers: 'files', moniteur: 'btop' }[id] || null); };
onChange((panel) => {
  skin();
  refresh();
  if (panel) renderPanel();
  renderUnder();
});

const { displays, state, step, version, hwctrl, participation } = await riz.startInfo();
setInfo({ displays: displays.sort((a, b) => b.primary - a.primary), state, version, hwctrl, participation });
preview.setDisplay(displays[0]);
await restore();
skin();
await document.fonts.ready;
riz.onGo(jump);
riz.onState((s) => { setInfo({ state: s }); renderAll(); });
renderAll();
renderUnder();
refresh();
// Les glyphes arrivent après le premier rendu : une seconde passe suffit.
document.fonts.load(`16px '${FONTS[config.font].mono}'`).then(() => preview.repaint());
document.body.dataset.ready = '1';
await askParticipation(); // seule à l'écran : le reste attend la réponse
if (step) jump(step); else announce();
lookForUpdate();
