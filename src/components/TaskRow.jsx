import {
  CalendarDays, CalendarPlus, CalendarSync, CheckCircle2, Scissors, Circle, Clock, Hourglass, Pencil, Play, Repeat, SkipForward, Square, Timer, Trash2,
} from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, RECURRENCE, TASK_STATUS } from '../lib/constants';
import { fmtDate, fmtMinutes, slotLabel, todayISO } from '../lib/dates';
import { googleCalendarUrl } from '../lib/ics';
import { Badge, IconButton, cx } from './ui';
import { touchDragProps } from '../lib/touchDrag';

export default function TaskRow({ task, showGoal = false, draggable = false }) {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const goal = idx.goalById[task.goalId];
  const milestone = task.milestoneId ? idx.milestoneById[task.milestoneId] : null;
  const habit = task.habitId ? (state.habits || []).find((h) => h.id === task.habitId) : null;
  const actual = idx.actualByTask[task.id] || 0;
  const running = state.activeTimer?.taskId === task.id;
  const done = task.status === 'done';
  const st = TASK_STATUS[task.status];
  const overdue = !done && task.date && task.date < todayISO();
  const over = task.estimatedMinutes > 0 && actual > task.estimatedMinutes;

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/task-id', task.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      {...(draggable ? touchDragProps(task.id, task.title) : {})}
      className={cx(
        'group flex items-start gap-3 rounded-lg border bg-white px-3 py-2.5 transition-colors dark:bg-zinc-900',
        running
          ? 'border-indigo-300 ring-2 ring-indigo-500/20 dark:border-indigo-500/50'
          : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
        draggable && 'cursor-grab select-none active:cursor-grabbing [-webkit-touch-callout:none]'
      )}
    >
      <button
        type="button"
        title={done ? 'Rouvrir la tâche' : 'Marquer comme terminée'}
        onClick={() => actions.setTaskStatus(task.id, done ? 'planned' : 'done')}
        className="mt-0.5 shrink-0 text-zinc-400 transition hover:text-emerald-500"
      >
        {done ? <CheckCircle2 className="h-[18px] w-[18px] text-emerald-500" /> : <Circle className="h-[18px] w-[18px]" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className={cx('text-sm font-medium', done && 'text-zinc-400 line-through dark:text-zinc-500')}>{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <Badge className={st.badge} dot={st.dot}>
            {st.label}
          </Badge>
          {task.date ? (
            <span className={cx('inline-flex items-center gap-1', overdue && 'font-medium text-red-600 dark:text-red-400')}>
              <CalendarDays className="h-3.5 w-3.5" />
              {fmtDate(task.date, { weekday: 'short', day: 'numeric', month: 'short' })}
              {task.startTime && <span className="tabular-nums">· {slotLabel(task.startTime, task.estimatedMinutes)}</span>}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 italic">
              <CalendarDays className="h-3.5 w-3.5" />
              Non programmée
            </span>
          )}
          <span className={cx('inline-flex items-center gap-1 tabular-nums', over && 'text-amber-600 dark:text-amber-400')}>
            <Clock className="h-3.5 w-3.5" />
            {fmtMinutes(actual)} / {fmtMinutes(task.estimatedMinutes)}
          </span>
          {task.recurrence !== 'none' && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="h-3.5 w-3.5" />
              {RECURRENCE[task.recurrence].label}
              {task.until && ` jusqu'au ${fmtDate(task.until)}`}
            </span>
          )}
          {habit && (
            <span className="inline-flex min-w-0 items-center gap-1 text-emerald-700 dark:text-emerald-400" title="Habitude">
              <Repeat className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{habit.title}</span>
            </span>
          )}
          {showGoal && goal && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORIES[goal.category]?.color }} />
              <span className="truncate">
                {goal.title}
                {milestone && <span className="text-zinc-400"> › {milestone.title}</span>}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
        {!done &&
          (running ? (
            <IconButton title="Arrêter et enregistrer" active onClick={() => actions.stopTimer(true)}>
              <Square />
            </IconButton>
          ) : (
            <>
              <IconButton title="Lancer le chronomètre" onClick={() => actions.startTimer(task.id, 'stopwatch')}>
                <Play />
              </IconButton>
              <IconButton title="Session Pomodoro" onClick={() => actions.startTimer(task.id, 'pomodoro')}>
                <Timer />
              </IconButton>
            </>
          ))}
        <span className="flex items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <IconButton title="Saisir du temps passé" onClick={() => openModal('time', { taskId: task.id })}>
            <Hourglass />
          </IconButton>
          {!done && (
            <IconButton title="Planifier" onClick={() => openModal('schedule', { taskId: task.id })}>
              <CalendarPlus />
            </IconButton>
          )}
          {!done && task.date && (
            <IconButton title="Ajouter à Google Agenda" onClick={() => window.open(googleCalendarUrl(task, idx), '_blank', 'noopener')}>
              <CalendarSync />
            </IconButton>
          )}
          {!done && task.date && (
            <IconButton title="Reporter au jour suivant" onClick={() => actions.postponeTask(task.id)}>
              <SkipForward />
            </IconButton>
          )}
          {!done && (task.estimatedMinutes || 0) - (idx.actualByTask[task.id] || 0) >= 30 && (!task.recurrence || task.recurrence === 'none') && (
            <IconButton title="Découper en sessions" onClick={() => openModal('split', { taskIds: [task.id] })}>
              <Scissors />
            </IconButton>
          )}
          <IconButton title="Modifier" onClick={() => openModal('task', { task })}>
            <Pencil />
          </IconButton>
          <IconButton
            title="Supprimer"
            className="hover:!text-red-600"
            onClick={() => window.confirm(`Supprimer la tâche « ${task.title} » ?`) && actions.deleteTask(task.id)}
          >
            <Trash2 />
          </IconButton>
        </span>
      </div>
    </div>
  );
}
