import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Undo2, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { movesToPatches, overdueTasks, reschedule } from '../lib/reschedule';
import { announceReschedule, onReschedule } from '../lib/rescheduleEvents';
import { Button, IconButton } from './ui';

/**
 * Tâches en retard : propose la replanification (mode « ask ») ou la fait
 * automatiquement à l'ouverture et toutes les 5 min (mode « auto »), avec annulation.
 */
export default function RescheduleBanner() {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const mode = state.settings.reschedule || 'ask';
  const [tick, setTick] = useState(0);
  const [done, setDone] = useState(null); // { count, undo, auto }
  const [dismissed, setDismissed] = useState(false);
  const [paused, setPaused] = useState(false); // après « Annuler », plus d'automatique jusqu'au prochain lancement
  const ref = useRef({ state, idx });
  ref.current = { state, idx };

  // Les tâches du jour deviennent « manquées » au fil des heures.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => onReschedule(setDone), []);

  const overdue = useMemo(() => overdueTasks(state, idx), [state, idx, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mode automatique : seulement sur l'appareil utilisé (page visible), pour éviter deux replanifications concurrentes.
  useEffect(() => {
    if (mode !== 'auto' || paused || !overdue.length || document.visibilityState !== 'visible') return;
    const { moves } = reschedule(ref.current.state, ref.current.idx);
    if (!moves.length) return;
    const { apply, undo } = movesToPatches(moves);
    actions.bulkUpdateTasks(apply);
    announceReschedule({ count: moves.length, undo, auto: true });
  }, [mode, paused, overdue.length, tick, actions]);

  if (done) {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <CalendarClock className="h-4 w-4 shrink-0" />
        <span className="flex-1">
          {done.count} tâche{done.count > 1 ? 's' : ''} en retard replanifiée{done.count > 1 ? 's' : ''}
          {done.auto ? ' automatiquement' : ''} sur vos prochains créneaux libres.
        </span>
        <Button
          size="sm"
          onClick={() => {
            actions.bulkUpdateTasks(done.undo);
            setPaused(true);
            setDone(null);
          }}
        >
          <Undo2 className="h-3.5 w-3.5" /> Annuler
        </Button>
        <IconButton title="Fermer" onClick={() => setDone(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  if (mode === 'off' || !overdue.length || dismissed) return null;
  // En mode auto, il ne reste ici que des tâches sans créneau : on le signale aussi.
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
      <CalendarClock className="h-4 w-4 shrink-0" />
      <span className="flex-1">
        {overdue.length} tâche{overdue.length > 1 ? 's' : ''} en retard
        {mode === 'auto' && !paused ? ' sans créneau assez long pour être replanifiée' + (overdue.length > 1 ? 's' : '') + ' automatiquement.' : '.'}
      </span>
      <Button size="sm" variant="primary" onClick={() => openModal('reschedule')}>
        {mode === 'auto' && !paused ? 'Voir' : 'Replanifier…'}
      </Button>
      <IconButton title="Plus tard" onClick={() => setDismissed(true)}>
        <X className="h-4 w-4" />
      </IconButton>
    </div>
  );
}
