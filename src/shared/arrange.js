// Répartit les fenêtres d'un bureau sur une ou deux lignes. Un écran plus haut que large se remplit dans l'autre sens.
// On avance étape par étape avec les commandes de GlazeWM, en relisant le bureau entre chacune : rien n'est supposé.
const isLeaf = (n) => n.type === 'window' && (!n.state || n.state.type === 'tiling');
export const leaves = (n) => (isLeaf(n) ? [n] : (n.children || []).flatMap(leaves));

/**
 * La prochaine étape pour ranger ce bureau, tel que GlazeWM le décrit : une liste de { id, set } (sens) ou { id, move } (déplacement).
 * Null quand tout est en place. `deep` : combien de fenêtres se partagent une colonne. `newest` : la dernière arrivée, celle qu'on bouge de préférence.
 * Un déplacement au-delà du bord enverrait la fenêtre sur l'écran voisin : chacun vise donc une place qui existe.
 */
export function nextStep(space, deep, newest = null) {
  const wide = space.width >= space.height;
  const [main, cross, back, on] = wide ? ['horizontal', 'vertical', 'left', 'right'] : ['vertical', 'horizontal', 'up', 'down'];
  const lanes = (space.children || []).map((node) => ({ node, wins: leaves(node) })).filter((l) => l.wins.length);
  const count = lanes.reduce((n, l) => n + l.wins.length, 0);
  if (!count) return null;
  if (space.tilingDirection !== main) return [{ id: space.id, set: main }];

  // Un groupe mal orienté ou imbriqué : sa première fenêtre en sort, et ainsi de suite.
  const odd = lanes.find(({ node, wins }) => wins.length > 1 && (node.tilingDirection !== cross || node.children.some((c) => c.type === 'split')));
  if (odd) return [{ id: odd.wins[0].id, move: back }];

  // Deux fenêtres restent côte à côte ; on n'empile qu'à partir de trois.
  const want = Math.max(Math.min(count, 2), Math.ceil(count / deep));
  const full = lanes.find((l) => l.wins.length > deep) || (lanes.length < want && lanes.find((l) => l.wins.length > 1));
  if (full) return [{ id: (full.wins.find((w) => w.id === newest) || full.wins.at(-1)).id, move: on }];
  if (lanes.length <= want) return null;

  // Deux fenêtres seules se rejoignent. Entre elles il n'y a que des colonnes pleines, à traverser : y entrer, puis en sortir.
  const alone = lanes.map((l, i) => (l.wins.length === 1 ? i : -1)).filter((i) => i >= 0);
  const k = alone.findIndex((i) => lanes[i].wins[0].id === newest);
  const from = alone[k < 0 ? 1 : k];
  const to = k < 0 ? alone[0] : alone[k - 1] ?? alone[k + 1];
  const target = lanes[to];
  const turn = { id: target.wins[0].id, set: cross };
  if (target.node.type === 'split' && target.node.tilingDirection !== cross) return [turn];
  const move = { id: lanes[from].wins[0].id, move: to < from ? back : on };
  return [...(target.node.type === 'split' ? [] : [turn]), ...Array(2 * (Math.abs(from - to) - 1) + 1).fill(move)];
}

const shape = (n) => [n.id, n.tilingDirection, (n.children || []).map(shape)];

/** Garde les bureaux répartis. Ne touche à un bureau que si ses fenêtres ont changé : ce qu'on déplace à la main reste en place. */
export class Arranger {
  /** `ask(texte)` envoie une demande à GlazeWM et rend sa réponse. */
  constructor(ask) {
    this.ask = ask;
    this.grid = false;
    this.known = new Map(); // bureau → ses fenêtres au dernier rangement
    this.undo = false;
  }

  setGrid(on) {
    if (on === this.grid) return;
    this.undo = !on; // retour à une seule ligne : on remet tout à plat une fois
    this.grid = on;
    this.known.clear();
  }

  async read() {
    const monitors = (await this.ask('query monitors')).data?.monitors;
    this.seen = Array.isArray(monitors) ? monitors : null;
    return this.seen ? monitors.flatMap((m) => m.children || []).filter((c) => c.type === 'workspace') : [];
  }

  /** Range si besoin. Rend les écrans tels que GlazeWM vient de les décrire, ou null s'il faut les relire. */
  async run() {
    if (!this.grid && !this.undo) return null;
    const deep = this.grid ? 2 : 1;
    this.undo = false;
    const spaces = await this.read();
    const all = (n) => (n.type === 'window' ? [n] : (n.children || []).flatMap(all));
    const before = spaces.flatMap(all).find((w) => w.hasFocus)?.id;
    let touched = false;
    for (const space of spaces) {
      // En plein écran, une fenêtre reprendra sa place en sortant : on attend.
      if (all(space).some((w) => w.state?.type === 'fullscreen')) continue;
      const ids = leaves(space).map((w) => w.id);
      const old = this.known.get(space.id);
      if (old && old.length === ids.length && ids.every((id) => old.includes(id))) continue;
      const fresh = old ? ids.filter((id) => !old.includes(id)) : [];
      const { moved, done } = await this.settle(space, deep, fresh.length === 1 ? fresh[0] : null);
      touched ||= moved;
      if (done) this.known.set(space.id, ids);
    }
    if (!touched) return this.seen;
    if (!before) return null;
    const after = (await this.read()).flatMap(all);
    if (after.some((w) => w.id === before && !w.hasFocus)) await this.ask(`command focus --container-id ${before}`);
    return null;
  }

  /** Ce que l'utilisateur vient de poser à la souris reste où il l'a mis : on en prend note sans rien ranger. */
  async accept() { for (const space of await this.read()) this.known.set(space.id, leaves(space).map((w) => w.id)); }

  async settle(space, deep, newest) {
    let now = space;
    for (let i = 0; i < 60; i++) {
      const step = nextStep(now, deep, newest);
      if (!step) return { moved: i > 0, done: true };
      for (const s of step) {
        const reply = await this.ask(`command --id ${s.id} ${s.set ? `set-tiling-direction ${s.set}` : `move --direction ${s.move}`}`);
        if (!reply.success) break; // fenêtre fermée entre-temps : on relit
      }
      const next = (await this.read()).find((x) => x.id === space.id);
      // Rien n'a bougé : GlazeWM est en pause. On réessaiera au prochain événement.
      if (!next || JSON.stringify(shape(next)) === JSON.stringify(shape(now))) return { moved: i > 0, done: false };
      now = next;
    }
    return { moved: true, done: true };
  }
}
