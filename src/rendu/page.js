// Une page sans fenêtre : elle dessine les fonds quand on change de style au clavier, application fermée.
import { renderScreens } from '../shared/render.js';

riz.onRender((job) => renderScreens(job, riz.readImage));
