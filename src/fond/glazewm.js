// Client WebSocket GlazeWM pour suivre le bureau actif sur chaque écran.
import { wait } from '../engine/files.js';

const URL = 'ws://127.0.0.1:6123';

export const reachable = (url = URL) => new Promise((ok) => {
  const s = new WebSocket(url);
  s.onopen = () => { s.close(); ok(true); };
  s.onerror = () => ok(false);
});

/**
 * Écoute `workspace_activated` sur GlazeWM et appelle `onMonitors(monitors)` à chaque changement.
 * Si GlazeWM se ferme alors que la mosaïque est active, appelle `onClosed()`.
 */
export function followWorkspaces({ onMonitors, isTiling, onClosed, url = URL }) {
  let joined = false;
  let stopped = false;

  const connect = () => {
    if (stopped) return;
    const ws = new WebSocket(url);
    ws.onopen = () => {
      joined = true;
      ws.send('sub -e workspace_activated');
      ws.send('query monitors');
    };
    ws.onmessage = ({ data }) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.messageType === 'event_subscription') { ws.send('query monitors'); return; }
      const monitors = m.data?.monitors;
      if (Array.isArray(monitors)) onMonitors(monitors);
    };
    ws.onerror = () => {};
    ws.onclose = async () => {
      if (stopped) return;
      await wait(2500);
      if (stopped) return;
      // « Tout arrêter » au clavier ferme GlazeWM : le fond redevient fixe avec lui.
      if (joined && isTiling() && !(await reachable(url))) {
        onClosed();
        return;
      }
      connect();
    };
  };

  connect();
  return () => { stopped = true; };
}
