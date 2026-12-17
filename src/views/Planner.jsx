import { useState } from 'react';
import { AlertTriangle, CalendarClock, Flag, ShieldCheck, CalendarPlus, CalendarSync, ChevronLeft, ChevronRight, Inbox, Play, Plus, Repeat } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { byTime } from '../lib/calc';
import { CATEGORIES, TASK_STATUS } from '../lib/constants';
import { effectiveProtections, protectedIntervals } from '../lib/capacity';
import { addDays, fmtDate, fmtMinutes, minToTime, slotLabel, startOfWeek, timeToMin, todayISO, weekDays } from '../lib/dates';
import { Button, Card, EmptyState, IconButton, cx } from '../components/ui';
import TaskRow from '../components/TaskRow';
import { goalColor } from '../lib/chartColors';

/** Carte compacte utilisée dans la vue semaine. */
function WeekCard({ task }) {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const goal = idx.goalById[task.goalId];
  const done = task.status === 'done';
  const running = state.activeTimer?.taskId === task.id;
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/task-id', task.id)}
      onClick={() => openModal('task', { task })}
      className={cx(
        'group cursor-pointer rounded-md border-l-[3px] bg-white px-2 py-1.5 text-xs shadow-sm ring-1 ring-zinc-200 transition hover:ring-zinc-300 dark:bg-zinc-900 dark:ring-zinc-800 dark:hover:ring-zinc-700',
        running && 'ring-2 ring-indigo-500/40'
      )}
      style={{ borderLeftColor: CATEGORIES[goal?.category]?.color }}
    >
      <div className="flex items-start gap-1">
        <span className={cx('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', TASK_STATUS[task.status].dot)} title={TASK_STATUS[task.status].label} />
        <span className={cx('flex-1 font-medium leading-snug', done && 'text-zinc-400 line-through')}>{task.title}</span>
        {!done && !running && (
          <button
            type="button"
            title="Lancer le chronomètre"
            className="hidden text-zinc-400 hover:text-indigo-600 group-hover:block"
            onClick={(e) => {
              e.stopPropagation();
              actions.startTimer(task.id, 'stopwatch');
            }}
          >
            <Play className="h-3 w-3" />
          </button>
        )}
      </div>
      <div className="mt-0.5 flex items-center gap-1.5 pl-2.5 text-[11px] text-zinc-500">
        <span className="tabular-nums">{task.startTime ? slotLabel(task.startTime, task.estimatedMinutes) : fmtMinutes(task.estimatedMinutes)}</span>
        {task.recurrence !== 'none' && <Repeat className="h-3 w-3" />}
      </div>
    </div>
  );
}

function DropZone({ date, children, className }) {
  const { actions } = useStore();
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData('text/task-id');
        if (id) actions.scheduleTask(id, { date });
      }}
      className={cx(className, over && 'bg-indigo-50 ring-2 ring-inset ring-indigo-400 dark:bg-indigo-500/10')}
    >
      {children}
    </div>
  );
}

/** Temps protégés d'un jour (le plan n'y place rien). */
function ProtectedChips({ date, compact = false }) {
  const { state } = useStore();
  const prot = protectedIntervals(effectiveProtections(state), date);
  if (!prot.length) return null;
  return (
    <div className={cx('flex flex-wrap gap-1', compact && 'mb-1.5 px-1')}>
      {prot.map(([a, b, p]) => (
        <span
          key={`${p.id}-${a}`}
          title={`Temps protégé : ${p.title}`}
          className="inline-flex max-w-full items-center gap-1 truncate rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
        >
          <ShieldCheck className="h-3 w-3 shrink-0" />
          <span className="truncate">{compact ? (b - a >= 1440 ? p.title : `${minToTime(a)}–${minToTime(b % 1440)}`) : `${p.title} · ${b - a >= 1440 ? 'journée entière' : `${minToTime(a)}–${minToTime(b % 1440)}`}`}</span>
        </span>
      ))}
    </div>
  );
}

const inProtected = (prot, t) => {
  if (!t.startTime) return false;
  const s = timeToMin(t.startTime);
  const e = s + (t.estimatedMinutes || 0);
  return prot.some(([a, b]) => s < b && a < e);
};

function DayView({ date }) {
  const { state } = useStore();
  const { openModal } = useUI();
  const tasks = state.tasks.filter((t) => t.date === date).sort(byTime);
  const timed = tasks.filter((t) => t.startTime);
  const untimed = tasks.filter((t) => !t.startTime);
  const planned = tasks.reduce((s, t) => s + t.estimatedMinutes, 0);
  const prot = protectedIntervals(effectiveProtections(state), date);

  return (
    <DropZone date={date} className="space-y-4 rounded-xl transition">
      <ProtectedChips date={date} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
        <span>{tasks.length} tâche(s)</span>
        <span>Charge planifiée : <span className="font-medium text-zinc-700 dark:text-zinc-300">{fmtMinutes(planned)}</span></span>
        <span>Terminées : {tasks.filter((t) => t.status === 'done').length}</span>
      </div>

      {timed.length > 0 && (
        <ol className="relative space-y-2 border-l border-zinc-200 pl-4 dark:border-zinc-800">
          {timed.map((t) => (
            <li key={t.id} className="relative flex gap-3">
              <span className={cx('absolute -left-[21px] top-3.5 h-2.5 w-2.5 rounded-full ring-4 ring-zinc-50 dark:ring-zinc-950', TASK_STATUS[t.status].dot)} />
              <div className="w-12 shrink-0 pt-2.5 text-right text-xs tabular-nums">
                <div className="font-semibold">{t.startTime}</div>
                <div className="text-zinc-400">{minToTime(timeToMin(t.startTime) + t.estimatedMinutes)}</div>
              </div>
              <div className="min-w-0 flex-1">
                <TaskRow task={t} showGoal draggable />
                {inProtected(prot, t) && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
                    <ShieldCheck className="h-3 w-3" /> Programmée sur un temps protégé
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {untimed.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Sans horaire</h3>
          <div className="space-y-2">
            {untimed.map((t) => (
              <TaskRow key={t.id} task={t} showGoal draggable />
            ))}
          </div>
        </div>
      )}

      {!tasks.length && (
        <EmptyState
          icon={CalendarPlus}
          title="Journée libre"
          text="Glissez ici une tâche « à programmer » ou créez-en une."
          action={
            <Button variant="primary" size="sm" onClick={() => openModal('task', { defaults: { date, startTime: '09:00' } })}>
              <Plus className="h-3.5 w-3.5" /> Nouvelle tâche
            </Button>
          }
        />
      )}
    </DropZone>
  );
}

function WeekView({ days, onPickDay }) {
  const { state } = useStore();
  const { openModal } = useUI();
  const T = todayISO();
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[840px] grid-cols-7 gap-2">
        {days.map((d) => {
          const tasks = state.tasks.filter((t) => t.date === d).sort(byTime);
          const load = tasks.reduce((s, t) => s + t.estimatedMinutes, 0);
          const isToday = d === T;
          return (
            <DropZone
              key={d}
              date={d}
              className={cx(
                'flex min-h-80 flex-col rounded-xl border p-2 transition',
                isToday ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-500/40 dark:bg-indigo-500/5' : 'border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/40'
              )}
            >
              <button type="button" onClick={() => onPickDay(d)} className="mb-2 flex items-baseline justify-between px-1 text-left">
                <span className="text-xs font-medium capitalize text-zinc-500">{fmtDate(d, { weekday: 'short' })}</span>
                <span className={cx('text-lg font-semibold tabular-nums', isToday && 'text-indigo-600 dark:text-indigo-400')}>{fmtDate(d, { day: 'numeric' })}</span>
              </button>
              <ProtectedChips date={d} compact />
              <div className="flex-1 space-y-1.5">
                {tasks.map((t) => (
                  <WeekCard key={t.id} task={t} />
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-zinc-400">
                <span className="tabular-nums">{load ? fmtMinutes(load) : '—'}</span>
                <IconButton
                  title="Ajouter une tâche ce jour"
                  className="!h-6 !w-6"
                  onClick={() => openModal('task', { defaults: { date: d, startTime: '09:00' } })}
                >
                  <Plus />
                </IconButton>
              </div>
            </DropZone>
          );
        })}
      </div>
    </div>
  );
}

/** Premier jour du mois de `iso`, décalé de n mois. */
const monthStart = (iso, n = 0) => {
  const [y, m] = iso.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};
/** Jours affichés pour le mois de `iso` : semaines complètes, du lundi au dimanche. */
export function monthGrid(iso) {
  const first = monthStart(iso);
  const last = addDays(monthStart(iso, 1), -1);
  const out = [];
  for (let d = startOfWeek(first); d <= last || out.length % 7; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Vue mois : charge de chaque jour, tâches (titres sur grand écran, points sur téléphone), échéances, jours protégés. */
function MonthView({ anchor, onPickDay }) {
  const { state, idx } = useStore();
  const T = todayISO();
  const days = monthGrid(anchor);
  const ym = anchor.slice(0, 7);
  const prot = effectiveProtections(state);
  const byDate = {};
  for (const t of state.tasks) if (t.date && t.date >= days[0] && t.date <= days[days.length - 1]) (byDate[t.date] ||= []).push(t);
  const due = {};
  for (const m of state.milestones) {
    if (m.status !== 'done' && m.targetDate) (due[m.targetDate] ||= []).push({ title: m.title, goal: idx.goalById[m.goalId]?.title, kind: 'Étape' });
  }
  for (const g of state.goals) if (g.status !== 'done' && g.deadline) (due[g.deadline] ||= []).push({ title: g.title, kind: 'Objectif' });
  const monthTasks = Object.entries(byDate).filter(([d]) => d.startsWith(ym)).flatMap(([, l]) => l);
  const monthLoad = monthTasks.filter((t) => t.status !== 'done').reduce((s2, t) => s2 + (t.estimatedMinutes || 0), 0);
  return (
    <div>
      <p className="mb-2 text-xs text-zinc-500">
        {monthTasks.length} tâche{monthTasks.length > 1 ? 's' : ''} ce mois-ci · {fmtMinutes(monthLoad) || '0 min'} restantes · touchez un jour pour l’ouvrir, glissez une tâche pour la déplacer.
      </p>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 text-xs dark:border-zinc-800 dark:bg-zinc-800">
        {['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((d) => (
          <div key={d} className="bg-zinc-50 py-1.5 text-center text-[11px] font-medium uppercase text-zinc-500 dark:bg-zinc-900">
            {d}
          </div>
        ))}
        {days.map((d) => {
          const tasks = (byDate[d] || []).sort(byTime);
          const open = tasks.filter((t) => t.status !== 'done');
          const load = open.reduce((s2, t) => s2 + (t.estimatedMinutes || 0), 0);
          const other = !d.startsWith(ym);
          const p = protectedIntervals(prot, d).find(([a, b]) => b - a >= 1440);
          const dl = due[d] || [];
          return (
            <DropZone key={d} date={d} className={cx('min-h-20 bg-white p-1 sm:min-h-28 dark:bg-zinc-950', other && 'bg-zinc-50/70 dark:bg-zinc-900/60')}>
              <button type="button" onClick={() => onPickDay(d)} className="block w-full text-left" title={`Ouvrir le ${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}`}>
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cx(
                      'flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums',
                      d === T ? 'bg-indigo-600 text-white' : other ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-700 dark:text-zinc-200'
                    )}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {load > 0 && <span className="hidden text-[10px] tabular-nums text-zinc-400 sm:inline">{fmtMinutes(load)}</span>}
                </div>
                {p && (
                  <div className="mt-0.5 truncate rounded bg-indigo-50 px-1 text-[10px] text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300" title={`Temps protégé : ${p[2].title}`}>
                    {p[2].title}
                  </div>
                )}
                {dl.length > 0 && (
                  <div className="mt-0.5 flex items-center gap-0.5 truncate text-[10px] font-medium text-amber-600 dark:text-amber-400" title={dl.map((x) => `${x.kind} : ${x.title}${x.goal ? ` (${x.goal})` : ''}`).join('\n')}>
                    <Flag className="h-3 w-3 shrink-0" />
                    <span className="truncate">{dl.length > 1 ? `${dl.length} échéances` : dl[0].title}</span>
                  </div>
                )}
                {/* Téléphone : points colorés ; grand écran : titres */}
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                  {tasks.slice(0, 6).map((t) => (
                    <span key={t.id} className={cx('h-1.5 w-1.5 rounded-full', t.status === 'done' && 'opacity-30')} style={{ background: t.goalId ? goalColor(state.goals, t.goalId, state.theme) : '#a1a1aa' }} />
                  ))}
                  {tasks.length > 6 && <span className="text-[9px] leading-none text-zinc-400">+{tasks.length - 6}</span>}
                </div>
              </button>
              <div className="mt-1 hidden space-y-0.5 sm:block">
                {tasks.slice(0, 3).map((t) => (
                  <MonthChip key={t.id} task={t} />
                ))}
                {tasks.length > 3 && (
                  <button type="button" onClick={() => onPickDay(d)} className="px-1 text-[10px] font-medium text-zinc-500 hover:text-indigo-600">
                    + {tasks.length - 3} autre{tasks.length - 3 > 1 ? 's' : ''}
                  </button>
                )}
              </div>
            </DropZone>
          );
        })}
      </div>
    </div>
  );
}

/** Tâche dans une case du mois : déplaçable, ouvre la fiche. */
function MonthChip({ task }) {
  const { state, idx } = useStore();
  const { openModal } = useUI();
  const goal = idx.goalById[task.goalId];
  const done = task.status === 'done';
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/task-id', task.id)}
      onClick={() => openModal('task', { task })}
      title={`${task.title}${task.startTime ? ` · ${task.startTime}` : ''} · ${fmtMinutes(task.estimatedMinutes)}${goal ? ` · ${goal.title}` : ''}`}
      className={cx('flex cursor-pointer items-center gap-1 truncate rounded px-1 py-0.5 text-[11px] hover:bg-zinc-100 dark:hover:bg-zinc-800', done && 'text-zinc-400 line-through')}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: goal ? goalColor(state.goals, goal.id, state.theme) : '#a1a1aa' }} />
      {task.startTime && <span className="shrink-0 tabular-nums text-zinc-400">{task.startTime}</span>}
      <span className="truncate">{task.title}</span>
    </div>
  );
}

/** Panneau latéral : tâches à programmer et tâches en retard. */
function Backlog({ anchor }) {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const T = todayISO();
  const unscheduled = state.tasks.filter((t) => !t.date && t.status !== 'done');
  const overdue = state.tasks.filter((t) => t.date && t.date < T && t.status !== 'done').sort((a, b) => a.date.localeCompare(b.date));

  const Item = ({ t }) => {
    const goal = idx.goalById[t.goalId];
    return (
      <div
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/task-id', t.id)}
        className="cursor-grab rounded-lg border border-zinc-200 bg-white p-2.5 active:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start gap-2">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORIES[goal?.category]?.color }} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium leading-snug">{t.title}</div>
            <div className="mt-0.5 truncate text-[11px] text-zinc-500">
              {goal?.title} · {fmtMinutes(t.estimatedMinutes)}
              {t.date && <span className="text-red-600 dark:text-red-400"> · prévu le {fmtDate(t.date)}</span>}
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1 pl-4">
          <Button size="sm" variant="ghost" onClick={() => actions.scheduleTask(t.id, { date: T })}>Aujourd'hui</Button>
          <Button size="sm" variant="ghost" onClick={() => actions.scheduleTask(t.id, { date: addDays(T, 1) })}>Demain</Button>
          <Button size="sm" variant="ghost" onClick={() => openModal('schedule', { taskId: t.id, date: anchor })}>
            <CalendarPlus className="h-3.5 w-3.5" /> Créneau…
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <Card className="p-3">
        <h3 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
          <Inbox className="h-4 w-4 text-zinc-400" /> À programmer
          <span className="ml-auto rounded-full bg-zinc-100 px-2 text-xs tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{unscheduled.length}</span>
        </h3>
        <p className="mb-3 px-1 text-[11px] text-zinc-500">Glissez une tâche sur un jour, ou planifiez-la en un clic.</p>
        <div className="max-h-[60vh] space-y-2 overflow-y-auto">
          {unscheduled.map((t) => (
            <Item key={t.id} t={t} />
          ))}
          {!unscheduled.length && <p className="px-1 py-4 text-center text-xs text-zinc-400">Tout est planifié 👌</p>}
        </div>
      </Card>
      {overdue.length > 0 && (
        <Card className="border-red-200 p-3 dark:border-red-500/30">
          <h3 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold text-red-600 dark:text-red-400">
            <AlertTriangle className="h-4 w-4" /> En retard
            <span className="ml-auto text-xs tabular-nums">{overdue.length}</span>
          </h3>
          <Button size="sm" variant="primary" className="mb-3 w-full justify-center" onClick={() => openModal('reschedule')}>
            <CalendarClock className="h-3.5 w-3.5" /> Replanifier automatiquement
          </Button>
          <div className="space-y-2">
            {overdue.map((t) => (
              <Item key={t.id} t={t} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function Planner() {
  const { state } = useStore();
  const { openModal } = useUI();
  const [mode, setModeState] = useState(() => localStorage.getItem('stepstime-planner-mode') || 'week');
  const setMode = (m) => {
    localStorage.setItem('stepstime-planner-mode', m);
    setModeState(m);
  };
  const [anchor, setAnchor] = useState(todayISO());
  const days = weekDays(anchor);
  const move = (n) => setAnchor((a) => (mode === 'month' ? monthStart(a, n) : addDays(a, n * (mode === 'day' ? 1 : 7))));

  const title =
    mode === 'day'
      ? fmtDate(anchor, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : mode === 'month'
        ? fmtDate(anchor, { month: 'long', year: 'numeric' })
        : `${fmtDate(days[0], { day: 'numeric', month: 'short' })} – ${fmtDate(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Planificateur</h1>
          <p className="mt-1 text-sm capitalize text-zinc-500">{title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => openModal('calendar')} title="Exporter vers Google Agenda">
            <CalendarSync className="h-3.5 w-3.5" /> Google Agenda
          </Button>
          <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {[
              ['day', 'Jour'],
              ['week', 'Semaine'],
              ['month', 'Mois'],
            ].map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => setMode(v)}
                className={cx(
                  'rounded px-3 py-1 text-sm font-medium transition',
                  mode === v ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="flex items-center">
            <IconButton title="Précédent" onClick={() => move(-1)}>
              <ChevronLeft />
            </IconButton>
            <Button size="sm" variant="ghost" onClick={() => setAnchor(todayISO())}>Aujourd'hui</Button>
            <IconButton title="Suivant" onClick={() => move(1)}>
              <ChevronRight />
            </IconButton>
          </div>
          <Button
            variant="primary"
            onClick={() => openModal('task', { defaults: { date: anchor, startTime: '09:00' } })}
          >
            <Plus className="h-4 w-4" /> Tâche
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {mode === 'day' ? (
            <DayView date={anchor} />
          ) : mode === 'month' ? (
            <MonthView
              anchor={anchor}
              onPickDay={(d) => {
                setAnchor(d);
                setMode('day');
              }}
            />
          ) : (
            <WeekView
              days={days}
              onPickDay={(d) => {
                setAnchor(d);
                setMode('day');
              }}
            />
          )}
        </div>
        <Backlog anchor={anchor} />
      </div>
    </div>
  );
}
