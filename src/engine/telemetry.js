// Être compté parmi les utilisateurs : avec son accord, et seulement avec lui, l'installation envoie
// une fois par semaine au plus le nom du logiciel, sa version et un numéro tiré au hasard.
// Rien ne part tant que la question n'a pas reçu un oui. Un non, ou un retrait, efface l'installation des chiffres.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DAY = 86400_000;
const pause = new Int32Array(new SharedArrayBuffer(4));

function retrySync(body, times = 12) {
  for (let i = 1; ; i++) {
    try { return body(); } catch (e) {
      if (i >= times || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(pause, 0, 0, 50);
    }
  }
}

/** `url` vide : ni question, ni envoi. `file` garde la réponse : { enabled, instance, lastSentAt, forget, forgetUntil }. */
export function createTelemetry({ app, version, file, url }) {
  // Absent ou illisible : la question n'a pas encore été posée.
  const load = () => {
    try {
      const s = JSON.parse(fs.readFileSync(file, 'utf8'));
      return typeof s?.enabled === 'boolean' ? s : null;
    } catch {
      return null;
    }
  };
  const save = (s, { retry = false } = {}) => {
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, `.${path.basename(file)}-${crypto.randomUUID()}.tmp`);
    let fd;
    try {
      fd = fs.openSync(tmp, 'wx');
      fs.writeFileSync(fd, JSON.stringify(s));
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
      if (retry) retrySync(() => fs.renameSync(tmp, file));
      else fs.renameSync(tmp, file);
    } catch (error) {
      if (fd !== undefined) try { fs.closeSync(fd); } catch {}
      try { fs.rmSync(tmp, { force: true }); } catch {}
      throw error;
    }
  };
  const status = () => {
    const s = load();
    return { available: !!url, ask: !!url && !s, enabled: !!s?.enabled, lastSentAt: s?.lastSentAt || null, version };
  };

  async function post(body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': `${app}/${version}` },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.ok !== true) throw new Error(`réponse ${res.status}`);
  }

  async function step() {
    let s = load();
    if (s?.forget) {
      // Au-delà de 30 jours, le service a déjà effacé une installation silencieuse.
      if (Date.now() < s.forgetUntil) await post({ instance: s.forget, retirer: true });
      const cur = load();
      if (cur?.forget === s.forget) save({ enabled: cur.enabled, ...(cur.instance && { instance: cur.instance }) });
      s = load();
    }
    const last = Date.parse(s?.lastSentAt) || 0;
    const elapsed = Date.now() - last;
    if (!s?.enabled || (elapsed >= 0 && elapsed < 7 * DAY)) return;
    await post({ instance: s.instance, app, version });
    const cur = load();
    if (cur?.instance === s.instance) save({ ...cur, lastSentAt: new Date().toISOString() });
    // Accord retiré pendant l'envoi, peut-être depuis un autre processus : on efface ce qui vient de partir.
    else await post({ instance: s.instance, retirer: true });
  }

  let running = false;
  let again = false;
  /** Envoie ce qui doit l'être. Un échec n'a aucun effet : nouvel essai une heure plus tard. */
  async function sync() {
    if (!url) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        // Hors ligne ou service en panne : ce n'est pas ce que l'utilisateur est venu faire.
        // Une demande arrivée pendant l'échec, comme un retrait, part quand même aussitôt.
        await step().catch(() => {});
      } while (again);
    } finally {
      running = false;
    }
  }

  function set(enabled) {
    const s = load();
    if (enabled && !s?.enabled) save({ enabled: true, instance: s?.forget || crypto.randomUUID() }, { retry: true });
    if (!enabled) {
      const forget = s?.instance || s?.forget;
      save({ enabled: false, ...(forget && { forget, forgetUntil: s.forgetUntil || Date.now() + 30 * DAY }) }, { retry: true });
    }
    sync();
    return status();
  }

  function start() {
    setTimeout(sync, 60_000).unref();
    setInterval(sync, 3600_000).unref();
  }

  return { status, set, sync, start };
}

/** Le comptage de Hodag, partagé par l'application et le compagnon. Ni en développement, ni en mode essai. */
export const hodagTelemetry = ({ root, version, live }) => createTelemetry({
  app: 'hodag', version, file: path.join(root, 'participation.json'), url: process.env.HODAG_PING_URL ?? (live ? 'https://ping.zrx.one/' : ''),
});
