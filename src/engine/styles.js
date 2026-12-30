// Les styles de l'utilisateur, dans %LOCALAPPDATA%\Hodag\styles.json. Un style appliqué est un style enregistré.
import { randomUUID } from 'node:crypto';
import { AMBIANCES } from '../shared/ambiances.js';
import { keepHabits, normalize } from '../shared/model.js';
import { isObj } from '../shared/util.js';
import { readJson, write } from './files.js';
import { AsyncLock } from './lock.js';

const MAX = 40;
const WORDS = `Ambre Anis Aube Azur Basalte Boussole Braise Brindille Brume Calanque Cannelle Cascade Cassis Cerisier Comète Corail Crépuscule Delta Dune Écume Embrun Fjord Fougère Galet Garrigue Givre
Glycine Halo Hibou Indigo Jade Lagune Lanterne Lichen Luciole Lune Marée Mirage Mousse Nacre Nénuphar Nuage Olivier Onyx Orage Origami Papaye Pinède Pivoine Pollen Prairie Quartz Rivage Rosée Safran
Saule Sésame Silex Sirocco Sorbet Tempête Thym Tilleul Tourmaline Tundra Vanille Verger Volcan Zéphyr`.split(/\s+/);
// Ces noms désignent un point de départ, pas le style que l'utilisateur en a fait.
const STARTS = new Set([...AMBIANCES.map((a) => a.name), 'Tirage au sort'].map((n) => n.toLowerCase()));

const low = (s) => s.toLowerCase();
/** Ce qui fait un style : tout, sauf son nom et les habitudes, communes à tous. */
const look = (c, ref) => JSON.stringify(keepHabits({ ...c, name: '' }, ref));

const parseList = (raw) => (Array.isArray(raw) ? raw : []).filter((s) => isObj(s) && typeof s.id === 'string').slice(0, MAX).map((s) => ({ id: s.id, ...(s.auto === true ? { auto: true } : {}), config: normalize(s.config) }));

export class Styles {
  constructor(file, random = Math.random) { this.file = file; this.random = random; this.lock = new AsyncLock(); }

  /** Une écriture à la fois : deux ajouts simultanés ne s'effacent pas. */
  alone(body) { return this.lock.acquire(body); }

  async readForWrite() {
    return parseList(await readJson(this.file, []));
  }

  async list() {
    try {
      return await this.readForWrite();
    } catch (e) {
      if (e.cause instanceof SyntaxError) return [];
      throw e;
    }
  }

  async save(list) { await write(this.file, JSON.stringify(list, null, 2)); return list; }

  /** Le style enregistré qui a cette apparence, s'il existe. */
  async find(config) {
    const c = normalize(config);
    return (await this.list()).find((s) => look(s.config, c) === look(c, c)) || null;
  }

  /** Enregistre sous le nom choisi. Même nom : remplacé. Même apparence sous un autre nom : renommé. */
  add(config) {
    return this.alone(async () => {
      const c = normalize(config);
      const list = await this.readForWrite();
      const same = list.find((s) => low(s.config.name) === low(c.name)) || list.find((s) => look(s.config, c) === look(c, c));
      if (same) { same.config = c; delete same.auto; } else {
        if (list.length >= MAX) throw new Error(`Tu as déjà ${MAX} styles. Supprimes-en un d’abord.`);
        list.push({ id: randomUUID(), config: c });
      }
      return this.save(list);
    });
  }

  /** Le même style, avec le nom sous lequel il est ou sera enregistré : un mot au hasard s'il n'en a pas à lui. */
  async named(config) {
    const c = normalize(config);
    const known = await this.find(c);
    if (known) return { ...c, name: known.config.name };
    const used = new Set((await this.list()).map((s) => low(s.config.name)));
    if (!used.has(low(c.name)) && !STARTS.has(low(c.name))) return c;
    const pick = (words) => words[Math.floor(this.random() * words.length)];
    const free = WORDS.filter((w) => !used.has(low(w)));
    if (free.length) return { ...c, name: pick(free) };
    let n = 2;
    while (WORDS.every((w) => used.has(low(`${w} ${n}`)))) n++;
    return { ...c, name: pick(WORDS.map((w) => `${w} ${n}`).filter((w) => !used.has(low(w)))) };
  }

  /** Garde un style appliqué. Quand la liste est pleine, le plus ancien enregistré tout seul laisse sa place. */
  keep(config) {
    return this.alone(async () => {
      const list = await this.readForWrite();
      const c = await this.named(config);
      if (list.find((s) => look(s.config, c) === look(c, c))) return c;
      if (list.length >= MAX) {
        const old = list.findIndex((s) => s.auto);
        if (old < 0) throw new Error(`Ce style n’a pas été enregistré : tu en as déjà ${MAX}. Supprimes-en un dans « Mon bureau ».`);
        list.splice(old, 1);
      }
      await this.save([...list, { id: randomUUID(), auto: true, config: c }]);
      return c;
    });
  }

  remove(id) { return this.alone(async () => this.save((await this.readForWrite()).filter((s) => s.id !== id))); }

  /** Retire d'un coup les styles enregistrés tout seuls, sauf les `last` plus récents. Ceux que l'utilisateur a nommés et celui en place restent. */
  tidy(last, current) {
    return this.alone(async () => {
      const list = await this.readForWrite();
      const loose = list.filter((s) => s.auto && s.id !== current);
      const gone = new Set(loose.slice(0, Math.max(0, loose.length - last)));
      return this.save(list.filter((s) => !gone.has(s)));
    });
  }

  /** Le style qui suit celui en place, avec les habitudes actuelles. Null s'il n'y a rien d'autre à montrer. */
  async after(now) {
    const list = await this.list();
    const at = list.findIndex((s) => look(s.config, now) === look(now, now));
    const next = list[(at + 1) % list.length];
    return next && look(next.config, now) !== look(now, now) ? normalize(keepHabits(next.config, now)) : null;
  }
}
