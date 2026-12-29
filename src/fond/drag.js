// Déplacer une fenêtre en la tirant de n'importe où, touche principale enfoncée.
// GlazeWM sait ranger une fenêtre là où on la lâche, mais seulement quand on la tire par sa barre de titre : on lui annonce le même geste.
import { wait } from '../engine/files.js';

const DOWN = 0x201;
const UP = 0x202;
const LEAST = 6; // pixels avant de croire à un déplacement : un simple clic ne bouge rien
const PEEK = 25; // millisecondes entre deux coups d'œil à la touche

/**
 * `api` : le peu de Windows nécessaire (voir desktop.js). `ready()` : le geste est-il permis maintenant ? `mods()` : les touches à tenir.
 * `owns(h)` : cette fenêtre est-elle rangée par GlazeWM ? `onHold(oui)` : un déplacement commence ou finit.
 */
export class WindowDrag {
  constructor({ api, ready, mods, owns, onHold = () => {} }) {
    Object.assign(this, { api, ready, mods, owns, onHold, unhook: null, drag: null, swallow: false });
    this.mouse = this.mouse.bind(this);
  }

  start() { this.timer ??= setInterval(() => this.peek(), PEEK); }

  /** L'écoute de la souris ne dure que le temps où la touche est tenue : le reste du temps, rien ne passe par ici. */
  peek() {
    const want = this.swallow || (this.ready() && this.api.holds(this.mods()));
    if (want && !this.unhook) this.unhook = this.api.hookMouse(this.mouse);
    else if (!want && this.unhook) { this.unhook(); this.unhook = null; }
  }

  /** Rend vrai pour garder le clic : l'application en dessous ne le reçoit pas. Doit répondre très vite, la souris attend. */
  mouse(message, x, y) {
    if (message === UP && this.swallow) {
      this.swallow = false;
      const { drag } = this;
      this.drag = null;
      if (drag) setTimeout(() => this.drop(drag));
      return true;
    }
    if (message !== DOWN || this.swallow || !this.ready() || !this.api.holds(this.mods())) return false;
    const h = this.api.windowAt(x, y);
    const r = h && this.owns(h) && !this.api.isMaximized(h) && this.api.rectOf(h);
    if (!r) return false;
    this.swallow = true;
    this.drag = { h, from: { x, y }, home: { x: r.left, y: r.top }, last: null, moving: false };
    const { drag } = this;
    setTimeout(() => { this.api.activate(h); this.follow(drag); });
    return true;
  }

  /** La fenêtre suit la souris, à son rythme et non à celui des messages. */
  follow(drag) {
    if (this.drag !== drag) return;
    this.step(drag);
    setTimeout(() => this.follow(drag), 8);
  }

  step(drag) {
    const at = this.api.cursor();
    const [dx, dy] = [at.x - drag.from.x, at.y - drag.from.y];
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < LEAST) return;
      drag.moving = true;
      this.onHold(true);
      this.api.announce(drag.h, true);
    }
    const key = `${dx},${dy}`;
    if (key === drag.last) return;
    drag.last = key;
    this.api.moveTo(drag.h, drag.home.x + dx, drag.home.y + dy);
  }

  async drop(drag) {
    this.step(drag); // un geste très vif peut finir avant le premier pas
    this.api.calm();
    if (!drag.moving) return;
    await wait(60); // la fenêtre finit d'arriver avant que GlazeWM ne lise sa place
    this.api.announce(drag.h, false);
    await wait(250);
    this.onHold(false);
  }
}
