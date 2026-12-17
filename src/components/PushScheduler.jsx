import { useEffect, useRef } from 'react';
import { useStore } from '../store/store';
import { refreshDevice, supabaseReady, syncPushSchedule } from '../lib/push';
import { subscribeStatus } from '../lib/sync';

/**
 * Tient à jour le programme des rappels serveur (application fermée) : à l'ouverture, 20 s après
 * une modification, toutes les 30 min et quand les réglages de rappel changent. Ne rend rien.
 */
export default function PushScheduler() {
  const { state, idx } = useStore();
  const ref = useRef({ state, idx });
  ref.current = { state, idx };
  const timer = useRef(null);
  const running = useRef(false);

  const run = async () => {
    if (running.current || !supabaseReady() || navigator.onLine === false) return;
    running.current = true;
    try {
      await syncPushSchedule(ref.current.state, ref.current.idx);
    } catch {
      /* nouvel essai au prochain déclencheur */
    } finally {
      running.current = false;
    }
  };

  useEffect(() => {
    refreshDevice()
      .catch(() => {})
      .finally(run);
    const onCfg = () => refreshDevice().catch(() => {}).finally(run);
    window.addEventListener('stepstime-reminders-changed', onCfg);
    window.addEventListener('stepstime-push', run);
    const i = setInterval(run, 30 * 60000);
    let was = supabaseReady();
    const unsub = subscribeStatus(() => {
      const now = supabaseReady();
      if (now && !was) run();
      was = now;
    });
    return () => {
      window.removeEventListener('stepstime-reminders-changed', onCfg);
      window.removeEventListener('stepstime-push', run);
      clearInterval(i);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!supabaseReady()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(run, 20000);
    return () => clearTimeout(timer.current);
  }, [state]);

  return null;
}
