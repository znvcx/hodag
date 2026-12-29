// Client WebSocket GlazeWM : suit le bureau actif sur chaque écran, et répartit les fenêtres sur deux lignes si on le demande.
import { wait } from '../engine/files.js';
import { Arranger } from '../shared/arrange.js';

const URL = 'ws://127.0.0.1:6123';
const EVENTS = 'workspace_activated window_managed window_unmanaged focus_changed focused_container_moved';

export const reachable = (url = URL) => new Promise((ok) => {
  const s = new WebSocket(url);
  s.onopen = () => { s.close(); ok(true); };
  s.onerror = () => ok(false);
});

/**
 * Écoute GlazeWM et appelle `onMonitors(monitors)` à chaque changement.
 * Si GlazeWM se ferme alors que la mosaïque est active, appelle `onClosed()`.
 * `isGrid()` dit si les fenêtres vont sur deux lignes ; `refresh()` le relit.
 */
export function followWorkspaces({ onMonitors, isTiling, isGrid = () => false, onClosed, url = URL }) {
  let joined = false;
  let stopped = false;
  let socket = null;
  let waiting = []; // GlazeWM répond dans l'ordre des demandes
  let busy = false;
  let again = false;

  const ask = (text) => new Promise((ok) => {
    if (socket?.readyState !== WebSocket.OPEN) { ok({ success: false }); return; }
    waiting.push(ok);
    socket.send(text);
  });
  const arranger = new Arranger(ask);

  const refresh = async () => {
    again = true;
    if (busy) return;
    busy = true;
    try {
      while (again && !stopped) {
        again = false;
        arranger.setGrid(isGrid());
        await arranger.run();
        const { data } = await ask('query monitors');
        if (Array.isArray(data?.monitors)) onMonitors(data.monitors);
      }
    } finally { busy = false; }
  };

  const connect = () => {
    if (stopped) return;
    const ws = new WebSocket(url);
    ws.onopen = () => {
      joined = true;
      socket = ws;
      ask(`sub -e ${EVENTS}`);
      refresh();
    };
    ws.onmessage = ({ data }) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.messageType === 'event_subscription') refresh();
      else if (m.messageType === 'client_response') waiting.shift()?.(m);
    };
    ws.onerror = () => {};
    ws.onclose = async () => {
      waiting.forEach((ok) => ok({ success: false }));
      waiting = [];
      if (stopped) return;
      await wait(2500);
      if (stopped) return;
      // « Tout arrêter » au clavier ferme GlazeWM : le fond redevient fixe avec lui.
      if (joined && isTiling() && !(await reachable(url))) {
        stopped = true;
        onClosed();
        return;
      }
      connect();
    };
  };

  connect();
  return { refresh, stop: () => { stopped = true; socket?.close(); } };
}
