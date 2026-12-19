import { useCallback, useEffect, useState } from 'react';
import { BellOff, Check, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { todayISO } from '../lib/dates';
import { getReminderConfig } from '../lib/reminders';
import { baseKey, dismissMissed, localContext, missedAlerts } from '../lib/missedAlerts';
import { currentSubscription, sentKeys, supabaseReady } from '../lib/push';
import { Button, IconButton, ShowMore } from './ui';

/**
 * Rappel de secours : à l'ouverture (et au retour sur l'application), signale les tâches et
 * habitudes à heure fixe d'hier et d'aujourd'hui dont l'alerte n'a pas été délivrée sur cet appareil.
 */
export default function MissedAlertsBanner() {
  const { state, actions } = useStore();
  const { openModal } = useUI();
  const [server, setServer] = useState(null); // null : pas encore lu ; Set des clés envoyées
  const [tick, setTick] = useState(0);

  // Alertes envoyées par le serveur à cet appareil (si les alertes application fermée sont actives).
  const load = useCallback(async () => {
    try {
      if (!supabaseReady() || !(await currentSubscription().catch(() => null))) return setServer(new Set());
      setServer(new Set((await sentKeys()).map(baseKey)));
    } catch {
      setServer(null); // hors ligne : on ne signale rien plutôt que de fausses alertes manquées
    }
  }, []);

  useEffect(() => {
    load();
    const again = () => {
      setTick((n) => n + 1);
      if (document.visibilityState === 'visible') load();
    };
    const soft = () => setTick((n) => n + 1);
    const i = setInterval(soft, 60000);
    document.addEventListener('visibilitychange', again);
    window.addEventListener('stepstime-alert-delivered', soft);
    window.addEventListener('stepstime-reminders-changed', again);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('stepstime-alert-delivered', soft);
      window.removeEventListener('stepstime-reminders-changed', again);
    };
  }, [load]);

  const cfg = getReminderConfig();
  if (!cfg.enabled || !server) return null;
  const ctx = localContext(cfg);
  for (const k of server) ctx.delivered.add(k);
  const list = missedAlerts(state, ctx);
  void tick;
  if (!list.length) return null;

  const dismiss = (ids) => {
    dismissMissed(ids);
    setTick((n) => n + 1);
  };
  const done = (m) => {
    if (m.kind === 'task') actions.setTaskStatus(m.refId, 'done');
    else actions.toggleHabit(m.refId, m.date, m.minutes);
    dismiss([m.id]);
  };
  const today = todayISO();
  const n = list.length;

  return (
    <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
      <div className="flex flex-wrap items-center gap-3">
        <BellOff className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-56">
          <span className="font-semibold">
            {n} alerte{n > 1 ? 's' : ''} manquée{n > 1 ? 's' : ''}
          </span>{' '}
          : aucune notification n'est arrivée sur cet appareil pour {n > 1 ? 'ces éléments' : 'cet élément'}.
        </span>
        <Button size="sm" variant="ghost" onClick={() => openModal('settings', { section: 'reminders' })} title="Paramètres → Rappels → Diagnostic">
          Pourquoi ?
        </Button>
        <IconButton title="Tout ignorer" onClick={() => dismiss(list.map((m) => m.id))}>
          <X />
        </IconButton>
      </div>
      <ShowMore
        className="mt-2 space-y-1.5"
        items={list}
        limit={3}
        render={(m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-md bg-white/60 px-2.5 py-1.5 dark:bg-zinc-900/40">
            <span className="min-w-0 flex-1 basis-48">
              <span className="font-medium tabular-nums">
                {m.date === today ? '' : 'Hier '}
                {m.time}
              </span>{' '}
              · {m.title}
              <span className="text-xs opacity-70"> ({m.kind === 'habit' ? 'événement' : 'tâche'})</span>
            </span>
            <Button size="sm" onClick={() => done(m)}>
              <Check className="h-3.5 w-3.5" /> Fait
            </Button>
            <Button size="sm" variant="ghost" onClick={() => dismiss([m.id])}>
              Ignorer
            </Button>
          </div>
        )}
      />
    </div>
  );
}
