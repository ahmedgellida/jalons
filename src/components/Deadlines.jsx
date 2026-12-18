import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, Flag, Target, Wand2 } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { deadlineReminderOf, upcomingDeadlines, whenLabel } from '../lib/deadlines';
import { postponeCount } from '../lib/dateChanges';
import { fmtDate, fmtMinutes, todayISO } from '../lib/dates';
import { goalColor } from '../lib/chartColors';
import { Button, Card, ProgressBar, SectionTitle, cx } from './ui';

const TONE = {
  overdue: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30',
  today: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  soon: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30',
};
const SHOWN = 5;

/** Carte du tableau de bord : étapes et objectifs dont l'échéance approche ou est dépassée. */
export default function DeadlineCard() {
  const { state, idx } = useStore();
  const { navigate, openModal } = useUI();
  const [all, setAll] = useState(false);
  const dr = deadlineReminderOf(state.settings);
  const list = useMemo(() => (dr.enabled ? upcomingDeadlines(state, idx, todayISO(), dr.days) : []), [state, idx, dr.enabled, dr.days]);
  if (!list.length) return null;
  const late = list.filter((d) => d.stage === 'overdue').length;

  return (
    <Card className="p-4">
      <SectionTitle
        icon={CalendarClock}
        action={
          <div className="flex gap-1">
            {(late > 0 || list.some((d) => d.unplanned > 0)) && (
              <Button size="sm" variant="ghost" onClick={() => openModal('newDates')} title="Calculer des dates réalistes selon votre temps disponible">
                <Wand2 className="h-3.5 w-3.5" /> Proposer des dates
              </Button>
            )}
            {list.length > SHOWN && (
              <Button size="sm" variant="ghost" onClick={() => setAll((x) => !x)}>
                {all ? 'Réduire' : `Tout voir (${list.length})`}
              </Button>
            )}
          </div>
        }
      >
        Échéances
        <span className="font-normal text-zinc-500">
          · {late ? `${late} en retard, ` : ''}
          {list.length - late} dans les {dr.days} prochain{dr.days > 1 ? 's' : ''} jour{dr.days > 1 ? 's' : ''}
        </span>
      </SectionTitle>
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {(all ? list : list.slice(0, SHOWN)).map((d) => (
          <li key={d.key} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0 sm:flex-nowrap">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              {d.kind === 'milestone' ? <Flag className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium">{d.title}</span>
                <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset', TONE[d.stage])}>
                  {whenLabel(d)} · {fmtDate(d.date)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: goalColor(state.goals, d.goalId, state.theme) }} />
                  {d.kind === 'milestone' ? `Étape · ${d.goalTitle}` : 'Objectif'}
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <ProgressBar className="w-16 shrink-0" size="sm" value={d.progress} />
                  {d.progress} %
                </span>
                {d.remainingTasks > 0 && (
                  <span>
                    {d.remainingTasks} tâche{d.remainingTasks > 1 ? 's' : ''} restante{d.remainingTasks > 1 ? 's' : ''}
                    {d.remainingMin ? ` · ~${fmtMinutes(d.remainingMin)}` : ''}
                  </span>
                )}
                {postponeCount(state, d.id) > 0 && <span className="text-amber-600 dark:text-amber-400">déjà reportée {postponeCount(state, d.id)}×</span>}
                {d.unplanned > 0 && d.stage !== 'overdue' && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3 w-3" />
                    {d.unplanned} non planifiée{d.unplanned > 1 ? 's' : ''} avant l'échéance
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" title="Proposer une date réaliste selon votre temps disponible" onClick={() => openModal('newDates', { focus: `${d.kind}:${d.id}` })}>
                Nouvelle date
              </Button>
              <Button size="sm" onClick={() => navigate('goal', d.goalId)}>
                Voir
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
