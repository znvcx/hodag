// Déplacer une fenêtre en la tirant de n'importe où, touche principale enfoncée.
// Pendant le geste, les autres fenêtres font de la place et une zone colorée montre la destination (drop.js). Où qu'on lâche, il y en a toujours une.

const DOWN = 0x201;
const UP = 0x202;
const MOVE = 0x200;
const PACE = 4; // millisecondes entre deux pas : assez pour un écran à 240 Hz, sans suivre les 1000 messages d'une souris de jeu
const LEAST = 6; // pixels avant de croire à un déplacement : un simple clic ne bouge rien
const DWELL = 60; // millisecondes à viser la même place avant que les autres fenêtres bougent : en traversant l'écran, on ne dérange rien
const PEEK = 25; // millisecondes entre deux coups d'œil à la touche

/**
 * `api` : le peu de Windows nécessaire (voir desktop.js). `ready()` : le geste est-il permis maintenant ? `mods()` : les touches à tenir.
 * `owns(h)` : cette fenêtre est-elle rangée par GlazeWM ? `onHold(oui)` : un déplacement commence ou finit.
 * `planner` : où ranger la fenêtre (voir drop.js). `zone` : montre la destination.
 */
export class WindowDrag {
  constructor({ api, planner, zone, ready, mods, owns, onHold = () => {}, onError = () => {} }) {
    Object.assign(this, { api, planner, zone, ready, mods, owns, onHold, onError, unhook: null, drag: null, swallow: false, busy: false });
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
    if (message === MOVE) { this.move(); return false; }
    if (message === UP && this.swallow) {
      this.swallow = false;
      const { drag } = this;
      this.drag = null;
      if (drag) { this.busy = true; setTimeout(() => this.drop(drag, { x, y })); }
      return true;
    }
    if (message !== DOWN || this.swallow || this.busy || !this.ready() || !this.api.holds(this.mods())) return false;
    const h = this.api.windowAt(x, y);
    const r = h && this.owns(h) && !this.api.isMaximized(h) && this.api.rectOf(h);
    if (!r) return false;
    this.swallow = true;
    this.drag = { h, from: { x, y }, home: { x: r.left, y: r.top }, start: r, last: null, moving: false, at: 0, asked: false, plan: null, spot: null, shown: null };
    const { drag } = this;
    setTimeout(() => { this.api.activate(h); this.follow(drag); });
    return true;
  }

  /** La souris bouge : la fenêtre la suit aussitôt. Les minuteurs de Windows, à 15 ms près, la feraient avancer par à-coups. */
  move() {
    const { drag } = this;
    if (!drag || drag.asked || performance.now() - drag.at < PACE) return;
    drag.asked = true;
    setImmediate(() => { drag.asked = false; if (this.drag === drag) this.step(drag); });
  }

  /** Rattrape le dernier mouvement, quand la souris s'est arrêtée entre deux pas. */
  follow(drag) {
    if (this.drag !== drag) return;
    this.step(drag);
    setTimeout(() => this.follow(drag), 16);
  }

  step(drag) {
    drag.at = performance.now();
    const at = this.api.cursor();
    const [dx, dy] = [at.x - drag.from.x, at.y - drag.from.y];
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < LEAST) return;
      drag.moving = true;
      this.onHold(true);
      drag.ready = this.planner.begin(drag.h, drag.start).then((plan) => { drag.plan = plan; }).catch(this.onError);
    }
    const key = `${dx},${dy}`;
    if (key !== drag.last) {
      drag.last = key;
      this.api.moveTo(drag.h, drag.home.x + dx, drag.home.y + dy);
    }
    if (this.drag === drag) this.preview(drag, at);
  }

  /** Montre où la fenêtre irait si on lâchait maintenant. */
  preview(drag, at) {
    if (!drag.plan || drag.plan.free) return;
    const spot = this.planner.aim(drag.plan, at, drag.spot);
    if (spot.key !== drag.spot?.key) { drag.spot = spot; drag.since = performance.now(); }
    if (spot.key === drag.shown || (drag.shown && performance.now() - drag.since < DWELL)) return;
    drag.shown = spot.key;
    this.planner.show(drag.plan, spot);
    this.zone.show(spot.rect);
  }

  async drop(drag, at) {
    try {
      this.step(drag); // un geste très vif peut finir avant le premier pas
      this.api.calm();
      if (!drag.moving) return;
      await drag.ready;
      const { plan } = drag;
      if (plan?.free) return;
      // GlazeWM ne répond pas : la fenêtre revient d'où elle vient, plutôt que de rester en l'air.
      if (!plan) { this.api.moveTo(drag.h, drag.home.x, drag.home.y); return; }
      await plan.ready;
      const spot = this.planner.aim(plan, at, drag.spot);
      this.planner.show(plan, spot);
      this.zone.show(spot.rect);
      await this.planner.finish(plan, spot);
    } catch (e) {
      this.api.moveTo(drag.h, drag.home.x, drag.home.y);
      this.onError(e);
    } finally {
      this.zone.hide();
      if (drag.moving) this.onHold(false);
      this.busy = false;
    }
  }
}
