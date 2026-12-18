import { useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, Flag, Info, Target } from 'lucide-react';
import { useStore } from '../store/store';
import { proposeDates, proposalReason } from '../lib/newDates';
import { announceReschedule } from '../lib/rescheduleEvents';
import { diffDays, fmtDate, todayISO } from '../lib/dates';
import { goalColor } from '../lib/chartColors';
import { Button, EmptyState, Modal, cx, inputCls } from './ui';

const fmt = (d) => fmtDate(d, { day: 'numeric', month: 'short', year: '2-digit' });

/**
 * Nouvelles dates proposées pour les étapes et objectifs en retard.
 * focus : clé « milestone:<id> » ou « goal:<id> » à présélectionner seule (sinon tout est coché).
 */
export default function NewDateModal({ focus, onClose }) {
  const { state, idx, actions } = useStore();
  const T = todayISO();
  // Calcul unique à l'ouverture : la simulation du plan est coûteuse et les dates ne doivent pas bouger pendant la saisie.
  const { items } = useMemo(() => proposeDates(state, idx, T), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [rows, setRows] = useState(() =>
    Object.fromEntries(items.map((p) => [p.key, { on: p.feasible && (!focus || p.key === focus || (p.kind === 'goal' && focusNeedsGoal(items, focus, p))), date: p.proposed || '' }]))
  );
  const chosen = items.filter((p) => rows[p.key].on && rows[p.key].date);
  const [reason, setReason] = useState('');
  const meta = { source: 'proposal', reason };

  const apply = () => {
    const undo = { milestones: {}, goals: {} };
    for (const p of chosen) {
      const date = rows[p.key].date;
      if (p.kind === 'milestone') {
        undo.milestones[p.id] = p.current;
        actions.updateMilestone(p.id, { targetDate: date }, meta);
      } else {
        undo.goals[p.id] = p.current;
        actions.updateGoal(p.id, { deadline: date }, meta);
      }
    }
    announceReschedule({ kind: 'dates', count: chosen.length, undo, auto: false });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouvelles dates proposées"
      width="max-w-3xl"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={apply} disabled={!chosen.length}>
            <CalendarClock className="h-4 w-4" /> Appliquer {chosen.length ? `(${chosen.length})` : ''}
          </Button>
        </>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Toutes vos dates sont tenables" text="Selon votre temps disponible, chaque étape et chaque objectif peut être terminé avant sa date cible." />
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {items.map((p) => {
              const row = rows[p.key];
              const late = diffDays(p.current, T);
              const shift = row.date ? diffDays(p.current, row.date) : null;
              const tooEarly = row.date && row.date < T;
              return (
                <li key={p.key} className={cx('flex flex-wrap items-start gap-3 p-3 sm:flex-nowrap', !row.on && 'opacity-70')}>
                  <input
                    type="checkbox"
                    className="mt-1 accent-indigo-600"
                    checked={row.on}
                    disabled={!p.feasible}
                    onChange={(e) => setRows((r) => ({ ...r, [p.key]: { ...r[p.key], on: e.target.checked } }))}
                    aria-label={`Appliquer la nouvelle date pour ${p.title}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {p.kind === 'milestone' ? <Flag className="h-3.5 w-3.5 shrink-0 text-zinc-400" /> : <Target className="h-3.5 w-3.5 shrink-0 text-zinc-400" />}
                      <span className="truncate text-sm font-medium">{p.title}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: goalColor(state.goals, p.goalId, state.theme) }} />
                      {p.kind === 'milestone' ? `Étape · ${p.goalTitle}` : 'Échéance de l’objectif'}
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">{proposalReason(p, fmt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className={cx('tabular-nums', late > 0 ? 'text-red-600 dark:text-red-400' : 'text-zinc-500')} title={late > 0 ? `Dépassée de ${late} j` : 'Date actuelle'}>
                        {fmt(p.current)}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                      {p.feasible ? (
                        <input
                          type="date"
                          className={cx(inputCls, '!w-36 !py-1')}
                          value={row.date}
                          min={T}
                          onChange={(e) => setRows((r) => ({ ...r, [p.key]: { ...r[p.key], date: e.target.value, on: true } }))}
                          aria-label={`Nouvelle date pour ${p.title}`}
                        />
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">à revoir</span>
                      )}
                    </div>
                    {shift != null && p.feasible && (
                      <span className={tooEarly ? 'text-red-600 dark:text-red-400' : 'text-zinc-500'}>
                        {tooEarly ? 'date déjà passée' : `${shift > 0 ? '+' : ''}${shift} j${row.date !== p.proposed ? ' · modifiée' : ''}`}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Raison du report (facultatif, gardée dans l'historique)</span>
            <input className={inputCls} value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : semaine chargée au travail, tâches sous-estimées…" />
          </label>
          <p className="flex gap-1.5 text-xs text-zinc-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Calcul : le plan répartit le travail restant sur vos créneaux libres (activités obligatoires, prières, temps protégés et événements déduits), avec{' '}
            {state.settings.allocationPct ?? 60} % de ce temps pour vos objectifs, en tenant compte des autres objectifs et des tâches déjà programmées. Après
            application, relancez le plan pour reprogrammer les tâches.
          </p>
        </div>
      )}
    </Modal>
  );
}

/** Quand on part d'une étape dont la nouvelle date dépasse l'échéance de son objectif, l'objectif est coché aussi. */
function focusNeedsGoal(items, focus, goalItem) {
  const f = items.find((p) => p.key === focus);
  return Boolean(f && f.kind === 'milestone' && f.goalId === goalItem.id && f.proposed && f.proposed > goalItem.current);
}
