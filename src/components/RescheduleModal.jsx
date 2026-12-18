import { useMemo } from 'react';
import { useGoalColor } from '../lib/useGoalColor';
import { AlertTriangle, ArrowRight, CalendarClock, Scissors, ShieldCheck } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES } from '../lib/constants';
import { fmtDate, fmtMinutes, todayISO } from '../lib/dates';
import { effectiveProtections } from '../lib/capacity';
import { movesToPatches, onProtected, protectedConflicts, reschedule, SEARCH_DAYS } from '../lib/reschedule';
import { announceReschedule } from '../lib/rescheduleEvents';
import { Button, Modal, cx } from './ui';

export const MODES = [
  { value: 'ask', label: 'Me proposer', text: 'Un bandeau signale les tâches en retard ou sur un temps protégé ; vous validez.' },
  { value: 'auto', label: 'Automatique', text: "Déplacées dès l'ouverture ou dès l'ajout d'une protection (annulable)." },
  { value: 'off', label: 'Désactivée', text: 'Aucune proposition.' },
];

const dayLabel = (iso) => {
  const T = todayISO();
  if (iso === T) return "Aujourd'hui";
  return fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Aperçu et application de la replanification des tâches en retard. */
export default function RescheduleModal({ kind = 'late', onClose }) {
  const goalColorOf = useGoalColor();
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const prot = kind === 'protected';
  const conflicts = useMemo(() => (prot ? protectedConflicts(state) : null), [prot, state]);
  const plan = useMemo(() => (prot ? reschedule(state, idx, new Date(), { tasks: conflicts }) : reschedule(state, idx)), [prot, conflicts, state, idx]);
  const mode = state.settings.reschedule || 'ask';

  const apply = () => {
    const { apply: patches, undo } = movesToPatches(plan.moves);
    actions.bulkUpdateTasks(patches);
    announceReschedule({ count: plan.moves.length, undo, auto: false, kind });
    onClose();
  };
  const keepAll = () => {
    actions.bulkUpdateTasks(Object.fromEntries(conflicts.map((t) => [t.id, { keepProtected: true }])));
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={prot ? 'Libérer les temps protégés' : 'Replanifier les tâches en retard'}
      width="max-w-xl"
      footer={
        <>
          <Button onClick={onClose}>Fermer</Button>
          {prot && conflicts.length > 0 && (
            <Button onClick={keepAll} title="Ne plus signaler ces tâches">
              <ShieldCheck className="h-4 w-4" /> Les garder là
            </Button>
          )}
          <Button variant="primary" onClick={apply} disabled={!plan.moves.length}>
            <CalendarClock className="h-4 w-4" /> {prot ? 'Déplacer' : 'Replanifier'} {plan.moves.length || ''} tâche{plan.moves.length > 1 ? 's' : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {!plan.moves.length && !plan.unplaced.length && (
          <p className="text-zinc-500">{prot ? 'Aucune tâche sur un temps protégé. 👌' : 'Aucune tâche en retard. 👌'}</p>
        )}

        {plan.moves.length > 0 && (
          <div>
            <p className="mb-2 text-xs text-zinc-500">
              {prot ? "Chaque tâche est déplacée vers le premier créneau libre à partir de son jour d'origine, " : 'Chaque tâche est placée entière dans le premier créneau libre, '}
              en respectant vos activités obligatoires, les prières, les tâches déjà prévues et la part
              de temps allouée aux objectifs ({state.settings.allocationPct} %).
            </p>
            <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {plan.moves.map((m) => {
                const goal = idx.goalById[m.task.goalId];
                return (
                  <li key={m.task.id} className="flex items-start gap-2.5 px-3 py-2">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: goalColorOf(goal) }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{m.task.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-zinc-500">
                        <span className={cx('line-through', prot ? 'text-indigo-600 decoration-indigo-300 dark:text-indigo-400' : 'text-red-600 decoration-red-300 dark:text-red-400')}>
                          {fmtDate(m.from.date)}
                          {m.from.startTime && ` ${m.from.startTime}`}
                        </span>
                        {prot && <span className="text-indigo-600 dark:text-indigo-400">({onProtected(effectiveProtections(state), m.task)?.title})</span>}
                        <ArrowRight className="h-3 w-3" />
                        <span className="font-medium text-zinc-700 dark:text-zinc-200">
                          {dayLabel(m.to.date)} {m.to.startTime}
                        </span>
                        <span>· {fmtMinutes(m.minutes)}</span>
                        {(m.task.reschedules || 0) >= 2 && <span className="text-amber-600 dark:text-amber-400">· déjà replanifiée {m.task.reschedules} fois</span>}
                      </div>
                      {m.lateForMilestone && (
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3" /> Après la date cible de l'étape ({fmtDate(idx.milestoneById[m.task.milestoneId].targetDate)})
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {plan.unplaced.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="mb-1 flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" /> {plan.unplaced.length} tâche{plan.unplaced.length > 1 ? 's' : ''} sans créneau assez long dans les {SEARCH_DAYS} prochains jours
            </p>
            <p className="text-amber-800/80 dark:text-amber-300/80">
              {plan.unplaced.map((t) => `${t.title} (${fmtMinutes(t.estimatedMinutes)})`).join(' · ')}.
            </p>
            <Button size="sm" className="mt-2" onClick={() => openModal('split', { taskIds: plan.unplaced.map((t) => t.id) })}>
              <Scissors className="h-3.5 w-3.5" /> Découper ces tâches en sessions
            </Button>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">Replanification</p>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => actions.updateSettings({ reschedule: m.value })}
                className={cx(
                  'rounded-lg border p-2 text-left transition',
                  mode === m.value
                    ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/10'
                    : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                )}
              >
                <div className="text-xs font-semibold">{m.label}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-zinc-500">{m.text}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
