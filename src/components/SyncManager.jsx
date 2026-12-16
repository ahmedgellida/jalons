import { useCallback, useEffect, useRef } from 'react';
import { migrate, useStore } from '../store/store';
import {
  decryptSnapshot, encryptSnapshot, fingerprint, getConfig, mergeSnapshots, pullGist, pushGist, setStatus, snapshot, subscribeStatus,
} from '../lib/sync';

/** Lit et déchiffre l'instantané distant (null si le gist est vide). */
export async function fetchRemote(cfg) {
  const text = await pullGist(cfg.token, cfg.gistId);
  if (!text) return null;
  const { snap, salt } = await decryptSnapshot(text, cfg.passphrase);
  const migrated = migrate({ ...snap, version: snap.version }) || snap;
  return { snap: { ...snap, ...pickSynced(migrated), tombstones: snap.tombstones || {}, settingsUpdatedAt: snap.settingsUpdatedAt || 0 }, salt };
}

function pickSynced(s) {
  const { goals, milestones, tasks, timeEntries, commitments, reviews, settings, commitmentsVersion, version } = s;
  const { backup, ...rest } = settings || {};
  return { goals, milestones, tasks, timeEntries, commitments, reviews: reviews || [], settings: rest, commitmentsVersion, version };
}

/**
 * Synchronisation automatique : au lancement, au retour sur l'application, 15 s après une
 * modification locale et toutes les 5 minutes. Ne rend rien.
 */
export default function SyncManager() {
  const { state, actions } = useStore();
  const stateRef = useRef(state);
  stateRef.current = state;
  const running = useRef(false);
  const lastSynced = useRef(null);
  const timer = useRef(null);

  const run = useCallback(async () => {
    const cfg = getConfig();
    if (!cfg?.gistId || running.current || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    running.current = true;
    setStatus({ state: 'syncing', error: null });
    try {
      const remote = await fetchRemote(cfg);
      const local = snapshot(stateRef.current);
      const merged = remote ? mergeSnapshots(local, remote.snap) : local;
      if (remote) actions.applySync(remote.snap);
      if (!remote || fingerprint(merged) !== fingerprint(remote.snap)) {
        await pushGist(cfg.token, cfg.gistId, await encryptSnapshot(merged, cfg.passphrase, remote?.salt));
      }
      lastSynced.current = fingerprint(merged);
      setStatus({ state: 'idle', lastSyncAt: new Date().toISOString(), error: null });
    } catch (e) {
      setStatus({ state: 'error', error: e.message });
    } finally {
      running.current = false;
    }
  }, [actions]);

  // Déclencheurs : lancement, retour au premier plan, reconnexion, intervalle, (re)configuration.
  useEffect(() => {
    run();
    const onVisible = () => document.visibilityState === 'visible' && run();
    window.addEventListener('focus', run);
    window.addEventListener('jalons-sync', run);
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', onVisible);
    const i = setInterval(run, 5 * 60000);
    let wasConfigured = Boolean(getConfig()?.gistId);
    const unsub = subscribeStatus((st) => {
      const configured = Boolean(getConfig()?.gistId);
      if (configured && !wasConfigured && st.state === 'idle') run();
      wasConfigured = configured;
    });
    return () => {
      window.removeEventListener('focus', run);
      window.removeEventListener('jalons-sync', run);
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(i);
      unsub();
    };
  }, [run]);

  // Modification locale → synchronisation différée de 15 s.
  useEffect(() => {
    if (!getConfig()?.gistId) return;
    if (fingerprint(snapshot(state)) === lastSynced.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(run, 15000);
  }, [state, run]);

  return null;
}
