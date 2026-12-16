import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, ShieldCheck, Undo2, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { movesToPatches, overdueTasks, protectedConflicts, reschedule } from '../lib/reschedule';
import { announceReschedule, onReschedule } from '../lib/rescheduleEvents';
import { Button, IconButton } from './ui';

const signature = (protections = []) =>
  JSON.stringify(protections.map(({ id, kind, days, from, to, allDay, start, end }) => [id, kind, days, from, to, allDay, start, end]));

/**
 * Tâches en retard et tâches posées sur un temps protégé.
 * Mode « ask » : bandeau + aperçu. Mode « auto » : les retards sont replanifiés dès l'ouverture,
 * et un temps protégé ajouté ou modifié est libéré aussitôt ; chaque fois avec « Annuler ».
 */
export default function RescheduleBanner() {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const mode = state.settings.reschedule || 'ask';
  const [tick, setTick] = useState(0);
  const [done, setDone] = useState(null); // { count, undo, auto, kind }
  const [dismissed, setDismissed] = useState({});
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
  const conflicts = useMemo(() => protectedConflicts(state), [state, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAuto = (kind) => {
    const { state: s, idx: i } = ref.current;
    const { moves } = kind === 'protected' ? reschedule(s, i, new Date(), { tasks: protectedConflicts(s) }) : reschedule(s, i);
    if (!moves.length) return;
    const { apply, undo } = movesToPatches(moves);
    actions.bulkUpdateTasks(apply);
    announceReschedule({ count: moves.length, undo, auto: true, kind });
  };

  // Retards : seulement sur l'appareil utilisé (page visible), pour éviter deux replanifications concurrentes.
  useEffect(() => {
    if (mode !== 'auto' || paused || !overdue.length || document.visibilityState !== 'visible') return;
    runAuto('late');
  }, [mode, paused, overdue.length, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Temps protégés : quand une protection est ajoutée ou modifiée (ici ou sur un autre appareil).
  const sig = signature(state.protections);
  const prevSig = useRef(sig);
  useEffect(() => {
    if (prevSig.current === sig) return;
    prevSig.current = sig;
    setDismissed((d) => ({ ...d, protected: false }));
    if (mode === 'auto' && !paused && document.visibilityState === 'visible' && protectedConflicts(ref.current.state).length) runAuto('protected');
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    const prot = done.kind === 'protected';
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        {prot ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <CalendarClock className="h-4 w-4 shrink-0" />}
        <span className="flex-1">
          {done.count} tâche{done.count > 1 ? 's' : ''} {prot ? 'retirée' : 'en retard replanifiée'}
          {done.count > 1 ? 's' : ''}
          {prot ? ' du temps protégé' : ''}
          {done.auto ? ' automatiquement' : ''} vers vos prochains créneaux libres.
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

  if (mode === 'off') return null;
  const autoActive = mode === 'auto' && !paused;
  const s = (n) => (n > 1 ? 's' : '');
  return (
    <>
      {conflicts.length > 0 && !dismissed.protected && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            {conflicts.length} tâche{s(conflicts.length)} programmée{s(conflicts.length)} sur un temps protégé
            {autoActive ? ` sans autre créneau assez long.` : '.'}
          </span>
          <Button size="sm" variant="primary" onClick={() => openModal('reschedule', { kind: 'protected' })}>
            Libérer…
          </Button>
          <IconButton title="Plus tard" onClick={() => setDismissed((d) => ({ ...d, protected: true }))}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
      {overdue.length > 0 && !dismissed.late && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <CalendarClock className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            {overdue.length} tâche{s(overdue.length)} en retard
            {autoActive ? ` sans créneau assez long pour être replanifiée${s(overdue.length)} automatiquement.` : '.'}
          </span>
          <Button size="sm" variant="primary" onClick={() => openModal('reschedule')}>
            {autoActive ? 'Voir' : 'Replanifier…'}
          </Button>
          <IconButton title="Plus tard" onClick={() => setDismissed((d) => ({ ...d, late: true }))}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
    </>
  );
}
