import { useEffect, useMemo, useState } from 'react';
import { useGoalColor } from '../lib/useGoalColor';
import {
  AlertTriangle, BarChart3, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Flame, Gauge, Inbox,
  Info, Lightbulb, Save, Table2, Target, Timer,
  Repeat, Flag, CornerDownRight,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, HEALTH } from '../lib/constants';
import { insights, reviewId, weekReview } from '../lib/review';
import { weekHabits } from '../lib/habits';
import { addDays, fmtDate, fmtHours, fmtMinutes, startOfWeek, todayISO } from '../lib/dates';
import { chartTheme } from '../lib/chartColors';
import { weekdayOf } from '../lib/capacity';
import { Badge, Button, Card, EmptyState, IconButton, ProgressBar, SectionTitle, cx, inputCls } from '../components/ui';
import TaskRow from '../components/TaskRow';
import { GoalChip, PriorityCheck } from '../components/Priorities';
import { MAX_PRIORITIES, prioritiesOf } from '../lib/priorities';
import { monthLabel, monthOf } from '../lib/stats';

function Kpi({ icon: Icon, label, value, sub, children }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-xs text-zinc-500">{sub}</div>}
      {children}
    </Card>
  );
}

function DayTooltip({ active, payload, label, ct }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border px-3 py-2 text-xs shadow-lg" style={{ background: ct.tooltipBg, borderColor: ct.tooltipBorder, color: ct.text }}>
      <div className="mb-1 font-semibold capitalize">{fmtDate(label, { weekday: 'long', day: 'numeric', month: 'short' })}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span className="flex-1">{p.name}</span>
          <span className="font-medium tabular-nums">{fmtMinutes(p.value * 60)}</span>
        </div>
      ))}
    </div>
  );
}

const TONES = {
  good: { icon: CheckCircle2, cls: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200' },
  warning: { icon: AlertTriangle, cls: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200' },
  info: { icon: Info, cls: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200' },
};

const FIELDS = [
  ['wins', 'Ce qui a bien marché', 'Réussites, tâches terminées, bonnes habitudes…'],
  ['blockers', 'Difficultés et obstacles', 'Ce qui a freiné : imprévus, fatigue, estimations…'],
  ['nextFocus', 'Priorités de la semaine prochaine', '3 priorités maximum'],
];

export default function WeeklyReview() {
  const goalColorOf = useGoalColor();
  const { state, idx, actions } = useStore();
  const { navigate, openModal } = useUI();
  const T = todayISO();
  // Lundi / mardi : revue de la semaine écoulée si elle n'a pas encore été faite.
  const [week, setWeek] = useState(() => {
    const cur = startOfWeek(T);
    const last = addDays(cur, -7);
    return weekdayOf(T) <= 1 && !state.reviews.some((x) => x.weekStart === last) ? last : cur;
  });
  const [showTable, setShowTable] = useState(false);
  const ct = chartTheme(state.theme);

  const r = useMemo(() => weekReview(state, idx, week, T), [state, idx, week, T]);
  const tips = insights(r, state, idx);
  const habitWeek = useMemo(() => weekHabits(state, week, T), [state, week, T]);
  const habitLinkedMin = r.byGoal.reduce((sum, g) => sum + (g.habitMin || 0), 0);
  const id = reviewId(week);
  const saved = state.reviews.find((x) => x.id === id);
  const previous = [...state.reviews].filter((x) => x.weekStart < week).sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];

  const [form, setForm] = useState({ wins: '', blockers: '', nextFocus: '', rating: 0 });
  const [savedMsg, setSavedMsg] = useState('');
  useEffect(() => {
    setForm({ wins: saved?.wins || '', blockers: saved?.blockers || '', nextFocus: saved?.nextFocus || '', rating: saved?.rating || 0 });
    setSavedMsg('');
    // Recharge le formulaire seulement au changement de semaine ou à l'arrivée d'une revue synchronisée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week, saved?.updatedAt]);

  // Priorités des mois couverts par la semaine (deux mois quand elle est à cheval).
  const weekMonths = [...new Set([monthOf(week), monthOf(addDays(week, 6))])];
  const prioMonths = weekMonths.map((ym) => ({ ym, list: prioritiesOf(state, ym) }));
  const allPrios = prioMonths.flatMap((m) => m.list);
  const weekGoalMin = (gid) => r.byGoal.find((g) => g.goal.id === gid)?.actualMin || 0;
  const toFocus = (text) =>
    setForm((f) => ({ ...f, nextFocus: f.nextFocus.includes(text) ? f.nextFocus : f.nextFocus.trim() ? `${f.nextFocus.trim()}\n${text}` : text }));

  const save = () => {
    actions.saveReview({
      id,
      weekStart: week,
      ...form,
      savedAt: new Date().toISOString(),
      // Photo de la progression, pour mesurer l'avancée lors de la revue suivante.
      progress: Object.fromEntries(state.goals.map((g) => [g.id, idx.goalStats[g.id].progress])),
      stats: { completion: r.completion, actualMin: r.actualMin, plannedMin: r.plannedMin, done: r.done.length, planned: r.tasks.length, priorities: { done: allPrios.filter((p) => p.done).length, total: allPrios.length } },
    });
    setSavedMsg('Revue enregistrée.');
  };

  // Progression : depuis la photo de la revue précédente jusqu'à celle de cette semaine (ou l'état actuel).
  const progressEnd = (gid) => saved?.progress?.[gid] ?? idx.goalStats[gid]?.progress ?? 0;
  const progressStart = (gid) => previous?.progress?.[gid];

  const nextMonday = addDays(week, 7);
  const unfinishedIds = r.unfinished.map((t) => t.id);
  const shiftUnfinished = () =>
    actions.bulkUpdateTasks(
      Object.fromEntries(r.unfinished.map((t) => [t.id, { date: addDays(t.date, 7) < T ? T : addDays(t.date, 7) }]))
    );
  const unscheduleUnfinished = () => actions.bulkUpdateTasks(Object.fromEntries(unfinishedIds.map((tid) => [tid, { date: null, startTime: null }])));

  const chartData = r.byDay.map((d) => ({ date: d.date, prevu: +(d.planned / 60).toFixed(2), reel: +(d.actual / 60).toFixed(2) }));
  const isCurrent = week === startOfWeek(T);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Revue hebdomadaire</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Semaine du {fmtDate(r.from, { day: 'numeric', month: 'long' })} au {fmtDate(r.to, { day: 'numeric', month: 'long', year: 'numeric' })}
            {isCurrent && ' · en cours'}
            {saved && ' · revue enregistrée'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <IconButton title="Semaine précédente" onClick={() => setWeek((w) => addDays(w, -7))}>
            <ChevronLeft />
          </IconButton>
          <Button size="sm" variant="ghost" onClick={() => setWeek(startOfWeek(T))}>Cette semaine</Button>
          <IconButton title="Semaine suivante" disabled={isCurrent} className="disabled:opacity-30" onClick={() => setWeek((w) => addDays(w, 7))}>
            <ChevronRight />
          </IconButton>
        </div>
      </div>

      {/* Indicateurs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Target} label="Taux de réalisation" value={r.completion == null ? '—' : `${r.completion} %`} sub={`${r.done.length}/${r.tasks.length} tâches échues${r.upcoming.length ? ` · ${r.upcoming.length} à venir` : ''}`}>
          {r.completion != null && (
            <ProgressBar className="mt-3" size="sm" value={r.completion} barClass={r.completion >= 80 ? 'bg-emerald-500' : r.completion >= 60 ? 'bg-amber-500' : 'bg-red-500'} />
          )}
        </Kpi>
        <Kpi icon={Clock} label="Temps investi" value={fmtHours(r.actualMin)} sub={`prévu ${fmtHours(r.plannedMin)} · capacité ${fmtHours(r.capacity)}${r.ongoing ? ` (${r.elapsedDays} j écoulés)` : ''}${habitLinkedMin ? ` · + ${fmtHours(habitLinkedMin)} d'événements liés` : ''}`}>
          <ProgressBar className="mt-3" size="sm" value={r.capacity ? (r.actualMin / r.capacity) * 100 : 0} barClass="bg-blue-500" />
        </Kpi>
        <Kpi
          icon={Gauge}
          label="Précision des estimations"
          value={r.accuracy == null ? '—' : `${r.accuracy >= 1 ? '+' : '−'}${Math.abs(Math.round((r.accuracy - 1) * 100))} %`}
          sub={r.accuracy == null ? 'Aucune tâche terminée chronométrée' : r.accuracy >= 1 ? 'de temps en plus que l’estimation' : 'de temps en moins que l’estimation'}
        />
        <Kpi icon={Flame} label="Jours actifs" value={`${r.activeDays}/7`} sub="jours avec du temps enregistré" />
        <Kpi icon={Timer} label="Pomodoros" value={r.pomodoros} sub={`soit ${fmtHours(r.pomodoros * state.settings.focusMin)} de focus`} />
      </div>

      {/* Recommandations */}
      {tips.length > 0 && (
        <section>
          <SectionTitle icon={Lightbulb}>Recommandations</SectionTitle>
          <div className="grid gap-2 md:grid-cols-2">
            {tips.map((t, i) => {
              const { icon: Icon, cls } = TONES[t.tone];
              return (
                <div key={i} className={cx('flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm', cls)}>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="flex-1">{t.text}</span>
                  {t.action && (
                    <Button size="sm" variant="ghost" className="-my-1" onClick={() => (t.action === 'estimate' ? openModal('estimate') : navigate(t.action))}>
                      {t.action === 'plan' ? 'Plan' : t.action === 'estimate' ? 'Ajuster' : 'Capacité'}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Prévu vs réel par jour */}
        <Card className="p-4 xl:col-span-3">
          <SectionTitle
            icon={BarChart3}
            action={
              <IconButton title={showTable ? 'Afficher le graphique' : 'Afficher le tableau'} onClick={() => setShowTable((v) => !v)}>
                {showTable ? <BarChart3 /> : <Table2 />}
              </IconButton>
            }
          >
            Prévu et réalisé par jour
          </SectionTitle>
          {showTable ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500">
                  <th className="pb-2 font-medium">Jour</th>
                  <th className="pb-2 text-right font-medium">Prévu</th>
                  <th className="pb-2 text-right font-medium">Réel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {r.byDay.map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 capitalize">{fmtDate(d.date, { weekday: 'long', day: 'numeric' })}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtMinutes(d.planned)}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtMinutes(d.actual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ left: -18, right: 4, top: 4, bottom: 0 }} barGap={2} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke={ct.grid} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => fmtDate(d, { weekday: 'short' }).replace('.', '')}
                    tick={{ fill: ct.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fill: ct.axis, fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip cursor={{ fill: ct.cursor }} content={<DayTooltip ct={ct} />} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11, color: ct.text }} formatter={(v) => <span style={{ color: ct.text }}>{v}</span>} />
                  <Bar dataKey="prevu" name="Prévu" fill={ct.estimate} radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="reel" name="Réel" fill={ct.actual} radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Par objectif */}
        <Card className="p-4 xl:col-span-2">
          <SectionTitle icon={Target}>Par objectif</SectionTitle>
          {r.byGoal.length ? (
            <ul className="space-y-4">
              {r.byGoal.map((g) => {
                const start = progressStart(g.goal.id);
                const end = progressEnd(g.goal.id);
                const st = idx.goalStats[g.goal.id];
                return (
                  <li key={g.goal.id}>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: goalColorOf(g.goal) }} />
                      <button type="button" onClick={() => navigate('goal', g.goal.id)} className="min-w-0 flex-1 truncate text-left text-sm font-medium hover:text-indigo-600">
                        {g.goal.title}
                      </button>
                      {st && <Badge className={HEALTH[st.health].badge}>{HEALTH[st.health].label}</Badge>}
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-2 pl-4 text-xs text-zinc-500">
                      <span>
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{g.done}/{g.planned}</span> tâches
                      </span>
                      <span className="tabular-nums">
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{fmtMinutes(g.actualMin)}</span> / {fmtMinutes(g.plannedMin)}
                        {g.habitMin > 0 && <span className="text-zinc-400"> (dont {fmtMinutes(g.habitMin)} d'événements)</span>}
                      </span>
                      <span className="tabular-nums">
                        {start != null ? (
                          <>
                            {start} % → <span className="font-medium text-zinc-800 dark:text-zinc-200">{end} %</span>
                            {end > start && <span className="text-emerald-600 dark:text-emerald-400"> (+{end - start})</span>}
                          </>
                        ) : (
                          <>progression <span className="font-medium text-zinc-800 dark:text-zinc-200">{end} %</span></>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Aucune tâche prévue ni temps enregistré cette semaine.</p>
          )}
          <p className="mt-4 text-[11px] text-zinc-400">
            La progression est comparée à la photo prise lors de la revue précédente{previous ? ` (semaine du ${fmtDate(previous.weekStart)})` : ' (aucune pour l’instant)'}.
          </p>
        </Card>
      </div>

      {/* Événements de la semaine */}
      {habitWeek.length > 0 && (
        <section>
          <SectionTitle icon={Repeat}>Événements</SectionTitle>
          <Card className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {habitWeek.map((h) => (
              <div key={h.habit.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                <span className="min-w-0 basis-full truncate font-medium sm:basis-0 sm:flex-1">{h.habit.title}</span>
                <span className="w-24 shrink-0 text-left sm:text-right text-xs tabular-nums text-zinc-500">
                  {h.hit} / {h.target || '—'}
                  {h.minutes ? ` · ${fmtMinutes(h.minutes)}` : ''}
                </span>
                <div className="min-w-16 flex-1 sm:w-28 sm:flex-none">
                  <ProgressBar
                    value={h.rate ?? 0}
                    size="sm"
                    barClass={h.rate == null ? 'bg-zinc-300' : h.rate >= 80 ? 'bg-emerald-500' : h.rate >= 50 ? 'bg-amber-500' : 'bg-red-500'}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums">{h.rate == null ? '—' : `${h.rate} %`}</span>
              </div>
            ))}
          </Card>
        </section>
      )}

      {/* Tâches non terminées */}
      <section>
        <SectionTitle
          icon={Inbox}
          action={
            r.unfinished.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={shiftUnfinished}>
                  <CalendarClock className="h-3.5 w-3.5" /> Décaler d'une semaine
                </Button>
                <Button size="sm" onClick={unscheduleUnfinished}>
                  <Inbox className="h-3.5 w-3.5" /> Remettre « à programmer »
                </Button>
              </div>
            )
          }
        >
          Tâches non terminées ({r.unfinished.length})
        </SectionTitle>
        {r.unfinished.length ? (
          <div className="space-y-2">
            {r.unfinished.map((t) => (
              <TaskRow key={t.id} task={t} showGoal />
            ))}
            <p className="text-xs text-zinc-500">
              « Remettre à programmer » retire la date : le <button type="button" className="underline" onClick={() => navigate('plan')}>plan</button> les replacera
              dans vos créneaux libres. « Décaler » les déplace au même jour de la semaine du {fmtDate(nextMonday)}.
            </p>
          </div>
        ) : (
          <EmptyState icon={CheckCircle2} title={r.tasks.length ? 'Toutes les tâches prévues sont terminées' : 'Aucune tâche prévue cette semaine'} />
        )}
      </section>

      {/* Écarts d'estimation */}
      {r.overruns.length > 0 && (
        <section>
          <SectionTitle icon={Gauge}>Plus gros dépassements d'estimation</SectionTitle>
          <Card className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {r.overruns.map(({ task, estimated, actual }) => (
              <div key={task.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{task.title}</span>
                <span className="tabular-nums text-zinc-500">
                  {fmtMinutes(actual)} / {fmtMinutes(estimated)} estimé
                </span>
                <Badge className="bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30">
                  +{Math.round((actual / estimated - 1) * 100)} %
                </Badge>
              </div>
            ))}
          </Card>
        </section>
      )}

      {/* Priorités du mois */}
      <section>
        <SectionTitle
          icon={Flag}
          action={
            allPrios.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => openModal('priorities', { ym: weekMonths[weekMonths.length - 1] })}>
                Modifier
              </Button>
            )
          }
        >
          Priorités du mois
          {allPrios.length > 0 && (
            <span className="font-normal text-zinc-500">
              · {allPrios.filter((p) => p.done).length}/{allPrios.length} tenue{allPrios.filter((p) => p.done).length > 1 ? 's' : ''}
            </span>
          )}
        </SectionTitle>
        <Card className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {prioMonths
            .filter((m) => m.list.length || weekMonths.length === 1 || m.ym === weekMonths[weekMonths.length - 1])
            .map(({ ym, list }) => (
              <div key={ym} className="p-4">
                {weekMonths.length > 1 && <p className="mb-2 text-xs font-semibold capitalize text-zinc-500">{monthLabel(ym)}</p>}
                {list.length ? (
                  <ul className="space-y-3">
                    {list.map((p) => {
                      const min = p.goalId ? weekGoalMin(p.goalId) : null;
                      return (
                        <li key={p.id} className="flex items-start gap-3">
                          <PriorityCheck p={p} />
                          <div className="min-w-0 flex-1">
                            <p className={cx('text-sm', p.done && 'text-zinc-400 line-through')}>{p.text}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              {p.goalId && <GoalChip goalId={p.goalId} />}
                              {p.goalId && !p.done && (
                                <span className={min ? 'text-zinc-500' : 'text-amber-600 dark:text-amber-400'}>
                                  {min ? `${fmtMinutes(min)} cette semaine` : 'aucun temps cette semaine'}
                                </span>
                              )}
                            </div>
                          </div>
                          {!p.done && (
                            <Button size="sm" variant="ghost" onClick={() => toFocus(p.text)} title="Reprendre dans « Priorité de la semaine prochaine »">
                              <CornerDownRight className="h-3.5 w-3.5" /> Focus
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500">
                    <span className="flex-1">
                      Aucune priorité pour {monthLabel(ym)}. Fixez-en 1 à {MAX_PRIORITIES} pour savoir sur quoi concentrer vos semaines.
                    </span>
                    <Button size="sm" variant="primary" onClick={() => openModal('priorities', { ym })}>
                      <Flag className="h-3.5 w-3.5" /> Définir
                    </Button>
                  </div>
                )}
              </div>
            ))}
        </Card>
      </section>

      {/* Bilan personnel */}
      <section>
        <SectionTitle icon={ClipboardCheck}>Mon bilan de la semaine</SectionTitle>
        <Card className="space-y-4 p-4">
          <div className="grid gap-4 md:grid-cols-3">
            {FIELDS.map(([k, label, ph]) => (
              <label key={k} className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
                <textarea rows={4} className={inputCls} placeholder={ph} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Satisfaction</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  title={`${n}/5`}
                  onClick={() => setForm((f) => ({ ...f, rating: n }))}
                  className={cx(
                    'h-8 w-8 rounded-md text-sm font-semibold ring-1 ring-inset transition',
                    form.rating >= n ? 'bg-indigo-600 text-white ring-indigo-600' : 'text-zinc-500 ring-zinc-200 hover:bg-zinc-50 dark:ring-zinc-700 dark:hover:bg-zinc-800'
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-3">
              {savedMsg && <span className="text-xs text-emerald-600 dark:text-emerald-400">{savedMsg}</span>}
              <Button variant="primary" onClick={save}>
                <Save className="h-4 w-4" /> {saved ? 'Mettre à jour la revue' : 'Enregistrer la revue'}
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-zinc-400">L'enregistrement prend une photo de la progression de chaque objectif, comparée lors de la revue suivante.</p>
        </Card>
      </section>

      {/* Historique */}
      {state.reviews.length > 0 && (
        <section>
          <SectionTitle icon={CalendarClock}>Revues précédentes</SectionTitle>
          <Card className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {[...state.reviews]
              .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
              .map((rv) => (
                <button
                  key={rv.id}
                  type="button"
                  onClick={() => setWeek(rv.weekStart)}
                  className={cx('flex w-full items-center gap-4 px-4 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/50', rv.weekStart === week && 'bg-indigo-50/60 dark:bg-indigo-500/10')}
                >
                  <span className="w-32 shrink-0 font-medium">Sem. du {fmtDate(rv.weekStart)}</span>
                  <span className="w-20 shrink-0 tabular-nums text-zinc-500">{rv.stats?.completion != null ? `${rv.stats.completion} %` : '—'}</span>
                  <span className="w-20 shrink-0 tabular-nums text-zinc-500">{fmtHours(rv.stats?.actualMin || 0)}</span>
                  <span className="w-16 shrink-0 text-zinc-500">{rv.rating ? `${rv.rating}/5` : ''}</span>
                  <span className="min-w-0 flex-1 truncate text-zinc-500">{rv.nextFocus || rv.wins}</span>
                </button>
              ))}
          </Card>
        </section>
      )}
    </div>
  );
}
