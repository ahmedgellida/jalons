import { Check, Flame } from 'lucide-react';
import { useStore } from '../store/store';
import { doneDates, frequencyLabel, habitStats, timeLabel } from '../lib/habits';
import { fmtMinutes, todayISO } from '../lib/dates';
import { cx } from './ui';

/** Bouton rond pour cocher une habitude un jour donné. */
export function CheckButton({ habit, date, done, size = 'md', disabled = false, title }) {
  const { actions } = useStore();
  return (
    <button
      type="button"
      onClick={() => actions.toggleHabit(habit.id, date, habit.minutes)}
      aria-pressed={done}
      disabled={disabled}
      title={title || (done ? 'Fait — cliquer pour décocher' : 'Marquer comme fait')}
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full border-2 transition disabled:cursor-not-allowed disabled:opacity-40',
        size === 'md' ? 'h-8 w-8' : 'h-6 w-6',
        done
          ? 'border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600'
          : 'border-zinc-300 text-transparent hover:border-emerald-400 hover:text-emerald-400 dark:border-zinc-600'
      )}
    >
      <Check className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={3} />
    </button>
  );
}

/** Ligne compacte (tableau de bord) : case, titre, série. */
export default function HabitCheck({ habit }) {
  const { state, idx } = useStore();
  const T = todayISO();
  const done = doneDates(state.habitLogs)[habit.id];
  const st = habitStats(habit, done, T);
  const goal = habit.goalId ? idx.goalById[habit.goalId] : null;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
      <CheckButton habit={habit} date={T} done={st.doneToday} size="sm" />
      <div className="min-w-0 flex-1">
        <div className={cx('truncate text-sm font-medium', st.doneToday && 'text-zinc-400 line-through')}>{habit.title}</div>
        <div className="truncate text-[11px] text-zinc-500">
          {[timeLabel(habit), habit.minutes ? fmtMinutes(habit.minutes) : null, habit.frequency === 'weekly' ? `${st.thisWeek}/${st.target} cette semaine` : frequencyLabel(habit), goal?.title]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      {st.current > 0 && (
        <span className="flex items-center gap-0.5 text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400" title={`Série en cours : ${st.current} ${st.unit}${st.current > 1 ? 's' : ''}`}>
          <Flame className="h-3.5 w-3.5" />
          {st.current}
        </span>
      )}
    </div>
  );
}
