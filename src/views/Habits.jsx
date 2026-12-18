import { useMemo, useState } from 'react';
import { useGoalColor } from '../lib/useGoalColor';
import { Archive, ArchiveRestore, CalendarOff, Check, Flame, ListTodo, Pencil, Plus, Repeat, Trash2, Trophy } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, WEEKDAYS } from '../lib/constants';
import { activePause, doneDates, effectiveHabits, frequencyLabel, habitStats, inPause, isScheduled, pauseEnd, pauseLabel, timeLabel } from '../lib/habits';
import { addDays, fmtDate, fmtMinutes, startOfWeek, todayISO } from '../lib/dates';
import { CheckButton } from '../components/HabitCheck';
import { HABIT_PRESETS } from '../components/HabitFormModal';
import PauseEditor, { cleanPauses, pausesError } from '../components/PauseEditor';
import { HOLIDAY_LABELS, SCHOOL_CALENDARS, confirmHoliday, holidayList, schoolCalendarOf, holidayPauses, holidaysOf, religiousSupported } from '../lib/holidays';
import { Button, Card, EmptyState, IconButton, Modal, SectionTitle, cx, inputCls } from '../components/ui';

const WEEKS = 12;

/** Calendrier des 12 dernières semaines (colonnes = semaines, lignes = jours). Un clic coche / décoche un jour passé. */
function HabitCalendar({ habit, done }) {
  const { actions } = useStore();
  const T = todayISO();
  const first = addDays(startOfWeek(T), -7 * (WEEKS - 1));
  const weeks = Array.from({ length: WEEKS }, (_, w) => addDays(first, 7 * w));
  return (
    <div className="flex gap-2">
      <div className="flex flex-col gap-[3px] pt-[1px] text-[9px] leading-[12px] text-zinc-400">
        {WEEKDAYS.map((d, i) => (
          <span key={d} className={cx('h-3', i % 2 && 'invisible')}>
            {d.slice(0, 1)}
          </span>
        ))}
      </div>
      <div className="flex gap-[3px] overflow-x-auto">
        {weeks.map((ws) => (
          <div key={ws} className="flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(ws, i);
              const future = d > T;
              const before = d < (habit.startDate || '0000');
              const isDone = done?.has(d);
              const expected = isScheduled(habit, d) && habit.frequency !== 'weekly';
              const state = future || before ? 'none' : isDone ? 'done' : expected && d !== T ? 'missed' : 'free';
              return (
                <button
                  key={d}
                  type="button"
                  disabled={future || before}
                  onClick={() => actions.toggleHabit(habit.id, d, habit.minutes)}
                  title={`${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })} : ${isDone ? 'fait' : future ? 'à venir' : before ? 'avant la création' : state === 'missed' ? 'manqué' : 'non fait'}`}
                  className={cx(
                    'h-3 w-3 rounded-[3px] transition',
                    state === 'done' && 'bg-emerald-500 hover:bg-emerald-600',
                    state === 'missed' && 'bg-zinc-300 hover:bg-emerald-300 dark:bg-zinc-600',
                    state === 'free' && 'bg-zinc-100 hover:bg-emerald-200 dark:bg-zinc-800',
                    state === 'none' && 'bg-transparent ring-1 ring-inset ring-zinc-100 dark:ring-zinc-800',
                    d === T && 'ring-2 ring-indigo-400'
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Tâches rattachées à l'habitude (ex. : tâches à faire pendant le temps « Travail »). */
function HabitTasks({ habit }) {
  const { state, actions } = useStore();
  const { openModal } = useUI();
  const T = todayISO();
  const [showDone, setShowDone] = useState(false);
  const all = state.tasks.filter((t) => t.habitId === habit.id);
  const open = all.filter((t) => t.status !== 'done').sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.startTime || '').localeCompare(b.startTime || ''));
  const doneList = all.filter((t) => t.status === 'done');
  const add = () => {
    let d = T;
    for (let i = 0; i < 14 && !isScheduled(habit, d); i++) d = addDays(d, 1);
    openModal('task', { defaults: { habitId: habit.id, goalId: habit.goalId || '', date: d, startTime: habit.time || null, ...(habit.minutes ? { estimatedMinutes: habit.minutes } : {}) } });
  };
  const list = showDone ? [...open, ...doneList] : open;
  return (
    <div className="mt-4">
      <div className="mb-1.5 flex items-center gap-2">
        <ListTodo className="h-3.5 w-3.5 text-zinc-400" />
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Tâches</span>
        <span className="text-[11px] text-zinc-400">
          {open.length} à faire{doneList.length ? ` · ${doneList.length} terminée${doneList.length > 1 ? 's' : ''}` : ''}
        </span>
        {doneList.length > 0 && (
          <button type="button" className="text-[11px] text-zinc-500 underline-offset-2 hover:underline" onClick={() => setShowDone((v) => !v)}>
            {showDone ? 'masquer les terminées' : 'voir les terminées'}
          </button>
        )}
        <button type="button" onClick={add} className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10">
          <Plus className="h-3.5 w-3.5" /> Tâche
        </button>
      </div>
      {list.length > 0 && (
        <ul className="max-h-56 space-y-1 overflow-y-auto">
          {list.map((t) => {
            const isDone = t.status === 'done';
            const late = !isDone && t.date && t.date < T;
            return (
              <li key={t.id} className="flex items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 text-sm dark:border-zinc-800">
                <button
                  type="button"
                  title={isDone ? 'Rouvrir' : 'Marquer comme terminée'}
                  onClick={() => actions.setTaskStatus(t.id, isDone ? 'planned' : 'done')}
                  className={cx('flex h-4 w-4 shrink-0 items-center justify-center rounded-full border', isDone ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-zinc-300 hover:border-emerald-400 dark:border-zinc-600')}
                >
                  {isDone && <Check className="h-3 w-3" strokeWidth={3} />}
                </button>
                <button type="button" onClick={() => openModal('task', { task: t })} className={cx('min-w-0 flex-1 truncate text-left', isDone && 'text-zinc-400 line-through')}>
                  {t.title}
                </button>
                <span className={cx('shrink-0 text-[11px] tabular-nums', late ? 'text-red-600 dark:text-red-400' : 'text-zinc-400')}>
                  {t.date ? `${fmtDate(t.date, { day: 'numeric', month: 'short' })}${t.startTime ? ` ${t.startTime}` : ''}` : 'à programmer'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {!all.length && <p className="text-[11px] text-zinc-400">Aucune tâche : ajoutez celles à faire pendant ce temps (ex. : dossiers, révisions).</p>}
    </div>
  );
}

function HabitCard({ habit, done }) {
  const goalColorOf = useGoalColor();
  const { idx, actions } = useStore();
  const { openModal } = useUI();
  const T = todayISO();
  const st = habitStats(habit, done, T);
  const goal = habit.goalId ? idx.goalById[habit.goalId] : null;
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const canToday = isScheduled(habit, T);
  return (
    <Card className={cx('p-4', habit.archived && 'opacity-60')}>
      <div className="flex items-start gap-3">
        {!habit.archived && canToday && <CheckButton habit={habit} date={T} done={st.doneToday} />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {goal && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: goalColorOf(goal) }} />}
            <h3 className="truncate font-semibold">{habit.title}</h3>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {[frequencyLabel(habit), timeLabel(habit), habit.minutes ? fmtMinutes(habit.minutes) : null, goal?.title].filter(Boolean).join(' · ')}
          </p>
          {!habit.archived && activePause(habit, T) && (
            <p className="mt-1 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              En pause{activePause(habit, T).label ? ` (${activePause(habit, T).label})` : ''} jusqu'au {fmtDate(pauseEnd(habit, T), { day: 'numeric', month: 'long' })}
            </p>
          )}
          {habit.pauses?.length > 0 && !activePause(habit, T) && (
            <p className="mt-0.5 text-[11px] text-zinc-400">{habit.pauses.length === 1 ? '1 période sans habitude' : `${habit.pauses.length} périodes sans habitude`}</p>
          )}
        </div>
        <div className="flex shrink-0">
          <IconButton title="Modifier" onClick={() => openModal('habit', { habit })}>
            <Pencil />
          </IconButton>
          <IconButton title={habit.archived ? 'Réactiver' : 'Archiver (mettre en pause)'} onClick={() => actions.updateHabit(habit.id, { archived: !habit.archived })}>
            {habit.archived ? <ArchiveRestore /> : <Archive />}
          </IconButton>
          <IconButton
            title="Supprimer"
            className="hover:!text-red-600"
            onClick={() => window.confirm(`Supprimer « ${habit.title} » et tout son historique ?`) && actions.deleteHabit(habit.id)}
          >
            <Trash2 />
          </IconButton>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-amber-50 px-2 py-2 dark:bg-amber-500/10">
          <div className="flex items-center justify-center gap-1 text-lg font-semibold tabular-nums text-amber-700 dark:text-amber-300">
            <Flame className="h-4 w-4" />
            {st.current}
          </div>
          <div className="text-[10px] text-zinc-500">Série ({st.unit}s)</div>
        </div>
        <div className="rounded-lg bg-zinc-50 px-2 py-2 dark:bg-zinc-800/60">
          <div className="flex items-center justify-center gap-1 text-lg font-semibold tabular-nums">
            <Trophy className="h-4 w-4 text-zinc-400" />
            {st.best}
          </div>
          <div className="text-[10px] text-zinc-500">Record</div>
        </div>
        <div className="rounded-lg bg-zinc-50 px-2 py-2 dark:bg-zinc-800/60">
          <div className="text-lg font-semibold tabular-nums">{st.rate == null ? '—' : `${st.rate} %`}</div>
          <div className="text-[10px] text-zinc-500">{habit.frequency === 'weekly' ? 'Réussite 4 sem.' : 'Réussite 30 j'}</div>
        </div>
      </div>
      {habit.frequency === 'weekly' && (
        <p className="mt-2 text-xs text-zinc-500">
          Cette semaine : <span className="font-medium text-zinc-700 dark:text-zinc-200">{st.thisWeek} / {st.target}</span>
          {st.thisWeek >= st.target ? ' ✓' : ''}
        </p>
      )}

      {!habit.archived && <HabitTasks habit={habit} />}

      <div className="mt-4">
        <HabitCalendar habit={habit} done={done} />
        <p className="mt-1.5 text-[10px] text-zinc-400">
          {done?.size || 0} fois au total · cliquez une case pour corriger un jour passé
        </p>
      </div>
    </Card>
  );
}

/** Jours fériés du Maroc, ponts et vacances scolaires : activation, effets, exclusions, décalages, rappel de la veille. */
function HolidaysEditor({ value, onChange, settings }) {
  const T = todayISO();
  const off = new Set(value.off || []);
  const list = holidayList({ ...settings, holidays: value }, T, true).filter((h) => h.to >= T && h.from <= addDays(T, 365));
  const set = (patch) => onChange({ ...value, ...patch });
  const toggle = (key) => set({ off: off.has(key) ? [...off].filter((k) => k !== key) : [...off, key] });
  const shift = (id, d) => {
    const n = Math.max(-2, Math.min(2, (value.shift?.[id] || 0) + d));
    const next = { ...(value.shift || {}) };
    if (n) next[id] = n;
    else delete next[id];
    set({ shift: next });
  };
  const day = (iso) => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const [editing, setEditing] = useState(null);
  const confirmed = new Set(value.confirmed || []);
  const confirm = (id) => onChange(confirmHoliday({ ...settings, holidays: value }, id, !confirmed.has(id)));
  const editDates = (h, patch) => {
    const next = { ...(value.schoolEdits || {}) };
    if (!patch) delete next[h.id];
    else {
      const e = { from: h.from, to: h.to, ...patch };
      if (e.from && e.to && e.to >= e.from) next[h.id] = e;
    }
    set({ schoolEdits: next });
  };
  const mini = 'rounded border border-zinc-200 px-1.5 text-xs dark:border-zinc-700';
  const cal = schoolCalendarOf(value);
  const chk = (k, label, def = true) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={def ? value[k] !== false : Boolean(value[k])} onChange={(e) => set({ [k]: e.target.checked })} />
      {label}
    </label>
  );
  const KIND = {
    bridge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    school: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  };
  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={Boolean(value.enabled)} onChange={(e) => set({ enabled: e.target.checked })} />
          Jours fériés du Maroc
        </label>
        <p className="mt-0.5 text-xs text-zinc-500">Fêtes nationales et religieuses, ajoutées automatiquement chaque année.</p>
        {value.enabled && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 pl-6">
            {chk('habits', 'Habitudes en pause')}
            {chk('tasks', 'Bloquer aussi les tâches')}
            {chk('bridges', 'Ponts (vendredi après un jeudi férié, lundi avant un mardi férié)', false)}
          </div>
        )}
      </div>
      <div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={Boolean(value.school)} onChange={(e) => set({ school: e.target.checked })} />
          Vacances scolaires ({cal.year})
        </label>
        {value.school && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-6">
            <select className={inputCls} style={{ width: 'auto' }} value={value.schoolSystem || 'public'} onChange={(e) => set({ schoolSystem: e.target.value })}>
              {Object.entries(SCHOOL_CALENDARS).map(([k, c]) => (
                <option key={k} value={k}>
                  {c.label}
                </option>
              ))}
            </select>
            {chk('schoolHabits', 'Habitudes en pause', false)}
            {chk('schoolTasks', 'Bloquer aussi les tâches')}
          </div>
        )}
      </div>
      {(value.enabled || value.school) && (
        <>
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" checked={value.eve !== false} onChange={(e) => set({ eve: e.target.checked })} />
            Rappel la veille à
            <input type="time" className={inputCls} style={{ width: '7rem' }} value={value.eveTime || '19:00'} disabled={value.eve === false} onChange={(e) => set({ eveTime: e.target.value || '19:00' })} />
            <span className="text-xs text-zinc-500">(si les rappels sont activés)</span>
          </label>
          <p className="text-xs text-zinc-500">Les 12 prochains mois (décochez pour ignorer) :</p>
          <ul className="max-h-72 divide-y divide-zinc-100 overflow-y-auto rounded border border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
            {list.map((h) => (
              <li key={h.id} className={cx('px-2 py-1.5', off.has(h.key) && 'opacity-50')}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={!off.has(h.key)} onChange={() => toggle(h.key)} aria-label={`Inclure ${h.label}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block">
                      {h.label}
                      {KIND[h.kind] && <span className={cx('ml-1.5 rounded px-1 text-[10px]', KIND[h.kind])}>{h.kind === 'bridge' ? 'pont' : 'vacances'}</span>}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {day(h.from)}
                      {h.to !== h.from && ` → ${fmtDate(h.to, { weekday: 'short', day: 'numeric', month: 'short' })}`}
                      {h.religious && (h.confirmed ? ' · date confirmée' : h.shift ? ` · décalée de ${h.shift > 0 ? '+' : ''}${h.shift} j, à confirmer` : ' · date estimée')}
                      {h.key === 'fitr' && !h.confirmed && settings?.ramadan?.shift?.[`ramadan-${h.id.slice(5)}`] ? (
                        <span className="block text-[11px] text-zinc-400">Suit le début du Ramadan (réglé page Temps disponible)</span>
                      ) : null}
                      {h.kind === 'school' &&
                        (h.edited
                          ? ' · dates modifiées'
                          : `${h.shift ? ` · décalés de ${h.shift > 0 ? '+' : ''}${h.shift} j avec l’Aïd` : ''}${h.tentative ? ' · à confirmer' : h.linked ? ' · confirmés' : ''}`)}
                      {h.linked && !h.edited && <span className="block text-[11px] text-zinc-400">Suivent l’{HOLIDAY_LABELS[h.linked.split('-')[0]]} des jours fériés (décalage et confirmation)</span>}
                    </span>
                  </span>
                  {!off.has(h.key) && (
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {h.religious && !h.confirmed && (
                        <>
                          <button type="button" className={mini} onClick={() => shift(h.id, -1)} title="Un jour plus tôt">
                            −1 j
                          </button>
                          <button type="button" className={mini} onClick={() => shift(h.id, 1)} title="Un jour plus tard">
                            +1 j
                          </button>
                        </>
                      )}
                      {h.linked && !h.edited && (
                        <>
                          {!confirmed.has(h.linked) && (
                            <>
                              <button type="button" className={mini} onClick={() => shift(h.linked, -1)} title="Avancer l’Aïd et ses congés d’un jour">
                                −1 j
                              </button>
                              <button type="button" className={mini} onClick={() => shift(h.linked, 1)} title="Retarder l’Aïd et ses congés d’un jour">
                                +1 j
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className={cx(mini, confirmed.has(h.linked) && 'border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300')}
                            onClick={() => confirm(h.linked)}
                            title="Confirme la date de l’Aïd et de ses congés"
                          >
                            {confirmed.has(h.linked) ? '✓ Confirmée' : 'Date confirmée'}
                          </button>
                        </>
                      )}
                      {h.kind === 'school' && (
                        <button type="button" className={mini} onClick={() => setEditing(editing === h.id ? null : h.id)} title="Modifier les dates">
                          Dates
                        </button>
                      )}
                      {(h.religious || (!h.linked && (h.tentative || (h.kind === 'school' && confirmed.has(h.id))))) && (
                        <button
                          type="button"
                          className={cx(mini, confirmed.has(h.id) && 'border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300')}
                          onClick={() => confirm(h.id)}
                          title={confirmed.has(h.id) ? 'Revenir à une date estimée' : 'La date annoncée officiellement est celle-ci'}
                        >
                          {confirmed.has(h.id) ? '✓ Confirmée' : 'Date confirmée'}
                        </button>
                      )}
                    </span>
                  )}
                </div>
                {editing === h.id && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-6 text-xs">
                    du
                    <input type="date" className={inputCls} style={{ width: '9.5rem' }} value={h.from} onChange={(e) => editDates(h, { from: e.target.value })} />
                    au
                    <input type="date" className={inputCls} style={{ width: '9.5rem' }} value={h.to} onChange={(e) => editDates(h, { to: e.target.value })} />
                    {h.edited && (
                      <button type="button" className={mini} onClick={() => editDates(h, null)}>
                        Rétablir
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-zinc-500">
            {religiousSupported()
              ? 'Fêtes religieuses : dates calculées sur le calendrier hégirien, à ± 1 jour près ; ajustez-les dès l’annonce officielle (observation du croissant).'
              : 'Ce navigateur ne sait pas calculer le calendrier hégirien : seules les fêtes nationales sont ajoutées.'}
            {value.school &&
              (value.schoolSystem === 'aefe'
                ? ' Mission française : calendrier de l’enseignement français au Maroc (1er juin 2026) ; « Dates » pour l’adapter à votre établissement.'
                : ' Enseignement public : décision du ministère du 3 juillet 2026 ; congés de l’Aïd prévisionnels, à confirmer.')}
          </p>
        </>
      )}
    </div>
  );
}

/** Périodes communes à toutes les habitudes (vacances, voyage…), enregistrées dans les paramètres (synchronisés). */
function SharedPausesModal({ onClose }) {
  const { state, actions } = useStore();
  const [pauses, setPauses] = useState(() => (state.settings.habitPauses || []).map((p) => ({ ...p })));
  const [error, setError] = useState('');
  const [hol, setHol] = useState(() => holidaysOf(state.settings));
  const optedOut = (state.habits || []).filter((h) => !h.archived && h.useSharedPauses === false);
  const save = () => {
    const bad = pausesError(pauses);
    if (bad) return setError(bad);
    actions.updateSettings({ habitPauses: cleanPauses(pauses).sort((a, b) => a.from.localeCompare(b.from)), holidays: hol });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Périodes communes (habitudes et tâches)"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-zinc-500">
          Vacances, voyage, jours fériés… : pendant ces périodes, aucune habitude n'est proposée ni rappelée et les séries ne sont pas cassées. Si « tâches aussi » est coché, ces journées deviennent du temps protégé : le plan n'y place aucune tâche et celles déjà prévues vous sont proposées ailleurs.
        </p>
        <PauseEditor pauses={pauses} onChange={setPauses} placeholder="Ex. : Voyage, Congé annuel" taskOption />
        <HolidaysEditor value={hol} onChange={setHol} settings={state.settings} />
        {optedOut.length > 0 && (
          <p className="text-xs text-zinc-500">Non concernées (réglage dans leur fiche) : {optedOut.map((h) => h.title).join(', ')}.</p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

export default function Habits() {
  const { state } = useStore();
  const { openModal } = useUI();
  const [showArchived, setShowArchived] = useState(false);
  const [sharedOpen, setSharedOpen] = useState(false);
  const own = state.settings.habitPauses || [];
  const T0 = todayISO();
  const holidays = holidayPauses(state.settings, 'habits', T0);
  const shared = holidays.length ? [...own, ...holidays] : own;
  const sharedNow = shared.find((p) => inPause(p, T0));
  const sharedNext = own.filter((p) => !p.yearly && p.from > T0).sort((a, b) => a.from.localeCompare(b.from))[0];
  const nextHoliday = holidays.find((p) => p.from > T0 && p.kind !== 'school');
  const done = useMemo(() => doneDates(state.habitLogs), [state.habitLogs]);
  const habits = effectiveHabits(state);
  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight">Habitudes</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Les petites actions répétées qui font avancer vos objectifs. Une habitude avec une heure réserve son créneau : le plan n'y place pas de tâche.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setSharedOpen(true)} title="Périodes sans habitudes, pour toutes les habitudes">
            <CalendarOff className="h-4 w-4" /> Périodes communes{own.length ? ` (${own.length})` : ''}
          </Button>
          <Button variant="primary" onClick={() => openModal('habit')}>
            <Plus className="h-4 w-4" /> Nouvelle habitude
          </Button>
        </div>
      </div>

      {sharedNow ? (
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
          <CalendarOff className="h-4 w-4 shrink-0" />
          <span>
            Habitudes en pause{sharedNow.label ? ` (${sharedNow.label})` : ''} jusqu'au {fmtDate(pauseEnd({ pauses: [], _shared: shared }, T0), { day: 'numeric', month: 'long' })} : rien à cocher, les séries sont préservées
            {(sharedNow.holiday ? sharedNow.tasks : sharedNow.tasks !== false) ? ', et aucune tâche n’est planifiée.' : '.'}
          </span>
        </div>
      ) : (
        (sharedNext || nextHoliday) && (
          <p className="text-xs text-zinc-500">
            {sharedNext && `Prochaine période commune : ${pauseLabel(sharedNext)}. `}
            {nextHoliday && `Prochain ${nextHoliday.kind === 'bridge' ? 'pont' : 'jour férié'} : ${nextHoliday.label}, ${fmtDate(nextHoliday.from, { weekday: 'long', day: 'numeric', month: 'long' })}.`}
          </p>
        )
      )}
      {sharedOpen && <SharedPausesModal onClose={() => setSharedOpen(false)} />}

      {active.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {active.map((h) => (
            <HabitCard key={h.id} habit={h} done={done[h.id]} />
          ))}
        </div>
      ) : (
        <EmptyState icon={Repeat} title="Aucune habitude" text="Commencez petit : une habitude de 10 à 20 minutes tenue chaque jour vaut mieux qu'un grand effort ponctuel." />
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-zinc-500">Exemples :</span>
        {HABIT_PRESETS.map((q) => (
          <Button key={q.title} size="sm" variant="ghost" onClick={() => openModal('habit', { defaults: q })}>
            <Plus className="h-3 w-3" /> {q.title}
          </Button>
        ))}
      </div>

      {archived.length > 0 && (
        <section>
          <SectionTitle
            icon={Archive}
            action={
              <Button size="sm" variant="ghost" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? 'Masquer' : 'Afficher'}
              </Button>
            }
          >
            Archivées ({archived.length})
          </SectionTitle>
          {showArchived && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {archived.map((h) => (
                <HabitCard key={h.id} habit={h} done={done[h.id]} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
