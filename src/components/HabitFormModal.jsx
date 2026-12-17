import { useState } from 'react';
import { useStore } from '../store/store';
import { WEEKDAYS } from '../lib/constants';
import { fmtDate, fmtMinutes, minToTime, timeToMin, todayISO } from '../lib/dates';
import { leavePeriods, spanMinutes } from '../lib/habits';
import { allHolidayPeriods, holidaysOf } from '../lib/holidays';
import PauseEditor, { cleanPauses, pausesError } from './PauseEditor';
import { Button, Field, Modal, cx, inputCls } from './ui';

export const HABIT_PRESETS = [
  { title: 'Lecture', frequency: 'daily', minutes: 20, time: '22:00', endTime: '22:20' },
  { title: 'Sport', frequency: 'weekly', timesPerWeek: 3, minutes: 45 },
  { title: 'Révision', frequency: 'days', days: [0, 1, 2, 3, 4], minutes: 30, time: '20:30', endTime: '21:00' },
  { title: 'Marche', frequency: 'daily', minutes: 30 },
];

/** Ajout / modification d'une habitude récurrente. */
export default function HabitFormModal({ habit, defaults = {}, onClose }) {
  const { state, actions } = useStore();
  const editing = Boolean(habit);
  const [f, setF] = useState(() => {
    const x = { title: '', goalId: '', frequency: 'daily', days: [0, 1, 2, 3, 4], timesPerWeek: 3, minutes: 20, time: '', endTime: '', pauses: [], ...defaults, ...habit, _shared: undefined };
    // Anciennes habitudes : heure de début + durée → heure de fin déduite.
    if (x.time && !x.endTime && x.minutes) x.endTime = minToTime(timeToMin(x.time) + Number(x.minutes));
    return { ...x, pauses: (x.pauses || []).map((p) => ({ ...p })) };
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const auto = f.frequency !== 'weekly' ? spanMinutes(f.time, f.endTime) : null; // durée calculée depuis début → fin
  const sharedCount = state.settings?.habitPauses?.length || 0;
  const T = todayISO();
  const cfg = holidaysOf(state.settings);
  const useShared = f.useSharedPauses !== false;
  const periods = allHolidayPeriods(state.settings).filter((p) => p.to >= T);
  const holidays = periods.filter((p) => p.kind !== 'school');
  const school = periods.filter((p) => p.kind === 'school');
  const leaves = leavePeriods(state.protections).filter((p) => p.yearly || p.to >= T);
  // Case cochée : choix propre à l'habitude, sinon le réglage général (page Habitudes → périodes communes).
  const holOn = f.pauseHolidays ?? (useShared && cfg.enabled && cfg.habits !== false);
  const schoolOn = f.pauseSchool ?? (useShared && cfg.school && Boolean(cfg.schoolHabits));
  const short = (p) => `${fmtDate(p.from, { day: 'numeric', month: 'short' })}${p.to !== p.from ? `–${fmtDate(p.to, { day: 'numeric', month: 'short' })}` : ''} ${p.label}`;
  const next = (l) => (l.length ? `Prochains : ${l.slice(0, 3).map(short).join(' · ')}${l.length > 3 ? '…' : ''}` : 'Aucun à venir.');
  const addFrom = (v) => {
    const [g, i] = v.split(':');
    const src = { h: holidays, s: school, c: leaves }[g]?.[Number(i)];
    if (src) setF((x) => ({ ...x, pauses: [...x.pauses, { from: src.from, to: src.to, label: src.label, yearly: Boolean(src.yearly) }] }));
  };
  const toggleDay = (d) => setF((x) => ({ ...x, days: x.days?.includes(d) ? x.days.filter((y) => y !== d) : [...(x.days || []), d].sort() }));

  const submit = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setError('Le libellé est obligatoire.');
    if (f.frequency === 'days' && !f.days?.length) return setError('Sélectionnez au moins un jour.');
    const timed = f.frequency !== 'weekly';
    if (timed && f.endTime && !f.time) return setError("Indiquez l'heure de début.");
    if (timed && f.time && f.endTime && !auto) return setError("L'heure de fin doit être différente de l'heure de début.");
    const bad = pausesError(f.pauses);
    if (bad) return setError(bad);
    const data = {
      title: f.title.trim(),
      goalId: f.goalId || null,
      frequency: f.frequency,
      days: f.frequency === 'days' ? f.days : [],
      timesPerWeek: f.frequency === 'weekly' ? Math.min(7, Math.max(1, Number(f.timesPerWeek) || 1)) : null,
      minutes: auto ?? Math.max(0, Number(f.minutes) || 0),
      time: timed && f.time ? f.time : null,
      endTime: timed && f.time && f.endTime ? f.endTime : null,
      pauses: cleanPauses(f.pauses),
      useSharedPauses: f.useSharedPauses !== false,
      ...(f.pauseHolidays !== undefined && { pauseHolidays: f.pauseHolidays }),
      ...(f.pauseSchool !== undefined && { pauseSchool: f.pauseSchool }),
      pauseLeaves: Boolean(f.pauseLeaves),
      countsForGoal: f.countsForGoal !== false,
    };
    if (editing) actions.updateHabit(habit.id, data);
    else actions.addHabit(data);
    onClose();
  };

  const seg = (active) =>
    cx(
      'flex-1 rounded px-2 py-1.5 text-xs font-medium transition sm:text-sm',
      active ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
    );
  const goals = state.goals.filter((g) => g.status !== 'done' || g.id === f.goalId);

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Modifier l'habitude" : 'Nouvelle habitude'}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="habit-form">
            {editing ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={submit} className="space-y-4">
        <Field label="Habitude">
          <input className={inputCls} value={f.title} onChange={set('title')} placeholder="Ex. : Lire 20 pages, Sport, Révision du vocabulaire…" autoFocus />
        </Field>

        <Field label="Fréquence">
          <div className="inline-flex w-full rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {[
              ['daily', 'Tous les jours'],
              ['days', 'Certains jours'],
              ['weekly', 'X fois / semaine'],
            ].map(([v, l]) => (
              <button key={v} type="button" className={seg(f.frequency === v)} onClick={() => setF((x) => ({ ...x, frequency: v }))}>
                {l}
              </button>
            ))}
          </div>
        </Field>

        {f.frequency === 'days' && (
          <div className="flex gap-1">
            {WEEKDAYS.map((d, i) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(i)}
                className={cx(
                  'h-8 flex-1 rounded-md text-xs font-medium transition',
                  f.days?.includes(i) ? 'bg-indigo-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                )}
              >
                {d}
              </button>
            ))}
          </div>
        )}
        {f.frequency === 'weekly' && (
          <Field label="Nombre de fois par semaine" hint="N'importe quels jours : la série compte les semaines où l'objectif est atteint.">
            <input type="number" min="1" max="7" className={inputCls} value={f.timesPerWeek} onChange={set('timesPerWeek')} />
          </Field>
        )}

        <div className="grid grid-cols-3 gap-3">
          <Field label="Début">
            <input type="time" className={inputCls} value={f.time || ''} onChange={set('time')} disabled={f.frequency === 'weekly'} />
          </Field>
          <Field label="Fin">
            <input type="time" className={inputCls} value={f.endTime || ''} onChange={set('endTime')} disabled={f.frequency === 'weekly'} />
          </Field>
          <Field label="Durée (min)">
            <input
              type="number"
              min="0"
              step="5"
              className={cx(inputCls, auto != null && 'bg-zinc-50 text-zinc-500 dark:bg-zinc-800/60')}
              value={auto ?? f.minutes}
              onChange={set('minutes')}
              readOnly={auto != null}
              title={auto != null ? 'Calculée à partir des heures de début et de fin' : undefined}
            />
          </Field>
        </div>
        <p className="-mt-2 text-xs text-zinc-500">
          {f.frequency === 'weekly'
            ? 'Pas d’horaire fixe pour « X fois / semaine » : indiquez seulement la durée.'
            : auto != null
              ? `Durée calculée automatiquement : ${fmtMinutes(auto)}. Ce créneau est réservé dans le plan, avec un rappel.`
              : 'Horaires facultatifs : renseignez le début et la fin, la durée se calcule toute seule.'}
        </p>

        <div>
          <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Périodes sans cette habitude (facultatif)</span>
          <span className="mb-2 block text-[11px] text-zinc-400">Vacances, voyage, ramadan… : l'habitude n'est ni proposée ni comptée, et la série n'est pas cassée.</span>
          <PauseEditor pauses={f.pauses} onChange={(pauses) => setF((x) => ({ ...x, pauses }))} />
          {holidays.length + school.length + leaves.length > 0 && (
            <select className={cx(inputCls, 'mt-2 text-sm')} value="" onChange={(e) => addFrom(e.target.value)} aria-label="Ajouter une période à partir d'un jour férié, de vacances ou d'un congé">
              <option value="">+ Période à partir d’un férié, de vacances ou d’un congé…</option>
              {holidays.length > 0 && (
                <optgroup label="Jours fériés">
                  {holidays.map((p, i) => <option key={p.id} value={`h:${i}`}>{short(p)}</option>)}
                </optgroup>
              )}
              {school.length > 0 && (
                <optgroup label="Vacances scolaires">
                  {school.map((p, i) => <option key={p.id} value={`s:${i}`}>{short(p)}</option>)}
                </optgroup>
              )}
              {leaves.length > 0 && (
                <optgroup label="Mes congés (Temps disponible)">
                  {leaves.map((p, i) => <option key={i} value={`c:${i}`}>{short(p)}{p.yearly ? ' (chaque année)' : ''}</option>)}
                </optgroup>
              )}
            </select>
          )}

          <span className="mb-1 mt-4 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Pas d’habitude non plus pendant :</span>
          <div className="space-y-2 rounded-md border border-zinc-200 p-2.5 dark:border-zinc-800">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={holOn} onChange={(e) => setF((x) => ({ ...x, pauseHolidays: e.target.checked }))} />
              <span className="min-w-0">
                Les jours fériés{cfg.bridges ? ' et les ponts' : ''}
                <span className="block truncate text-xs text-zinc-500">{next(holidays)}</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={schoolOn} onChange={(e) => setF((x) => ({ ...x, pauseSchool: e.target.checked }))} />
              <span className="min-w-0">
                Les vacances scolaires ({cfg.schoolSystem === 'aefe' ? 'mission française' : 'enseignement public'})
                <span className="block truncate text-xs text-zinc-500">{next(school)}</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={Boolean(f.pauseLeaves)} onChange={(e) => setF((x) => ({ ...x, pauseLeaves: e.target.checked }))} />
              <span className="min-w-0">
                Mes congés
                <span className="block truncate text-xs text-zinc-500">
                  {leaves.length ? next(leaves) : 'Aucun congé saisi : ajoutez-les dans « Temps disponible » → temps protégés (dates, journée entière).'}
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={useShared} onChange={(e) => setF((x) => ({ ...x, useSharedPauses: e.target.checked }))} />
              <span className="min-w-0">
                Les périodes communes à toutes les habitudes
                <span className="block text-xs text-zinc-500">
                  {sharedCount ? `${sharedCount === 1 ? '1 période' : `${sharedCount} périodes`} (page Habitudes → « Périodes communes »).` : 'Aucune pour l’instant (page Habitudes → « Périodes communes »).'}
                </span>
              </span>
            </label>
          </div>
        </div>

        <Field label="Objectif lié (facultatif)">
          <select className={inputCls} value={f.goalId || ''} onChange={set('goalId')}>
            <option value="">Aucun</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </Field>
        {f.goalId && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5" checked={f.countsForGoal !== false} onChange={(e) => setF((x) => ({ ...x, countsForGoal: e.target.checked }))} />
            <span>
              Compter ce temps dans l'objectif
              <span className="block text-xs text-zinc-500">Chaque jour coché ajoute sa durée au temps investi de l'objectif (statistiques, revue, tableau de bord).</span>
            </span>
          </label>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
