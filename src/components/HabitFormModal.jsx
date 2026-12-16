import { useState } from 'react';
import { useStore } from '../store/store';
import { WEEKDAYS } from '../lib/constants';
import { Button, Field, Modal, cx, inputCls } from './ui';

export const HABIT_PRESETS = [
  { title: 'Lecture', frequency: 'daily', minutes: 20, time: '22:00' },
  { title: 'Sport', frequency: 'weekly', timesPerWeek: 3, minutes: 45 },
  { title: 'Révision', frequency: 'days', days: [0, 1, 2, 3, 4], minutes: 30, time: '20:30' },
  { title: 'Marche', frequency: 'daily', minutes: 30 },
];

/** Ajout / modification d'une habitude récurrente. */
export default function HabitFormModal({ habit, defaults = {}, onClose }) {
  const { state, actions } = useStore();
  const editing = Boolean(habit);
  const [f, setF] = useState({
    title: '', goalId: '', frequency: 'daily', days: [0, 1, 2, 3, 4], timesPerWeek: 3, minutes: 20, time: '', ...defaults, ...habit,
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggleDay = (d) => setF((x) => ({ ...x, days: x.days?.includes(d) ? x.days.filter((y) => y !== d) : [...(x.days || []), d].sort() }));

  const submit = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setError('Le libellé est obligatoire.');
    if (f.frequency === 'days' && !f.days?.length) return setError('Sélectionnez au moins un jour.');
    const data = {
      title: f.title.trim(),
      goalId: f.goalId || null,
      frequency: f.frequency,
      days: f.frequency === 'days' ? f.days : [],
      timesPerWeek: f.frequency === 'weekly' ? Math.min(7, Math.max(1, Number(f.timesPerWeek) || 1)) : null,
      minutes: Math.max(0, Number(f.minutes) || 0),
      time: f.frequency !== 'weekly' && f.time ? f.time : null,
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

        <div className="grid grid-cols-2 gap-3">
          <Field label="Durée (min)">
            <input type="number" min="0" step="5" className={inputCls} value={f.minutes} onChange={set('minutes')} />
          </Field>
          <Field
            label="Heure (facultatif)"
            hint={f.frequency === 'weekly' ? 'Pas d’heure fixe pour « X fois / semaine ».' : 'Réserve ce créneau dans le plan et active un rappel.'}
          >
            <input type="time" className={inputCls} value={f.time || ''} onChange={set('time')} disabled={f.frequency === 'weekly'} />
          </Field>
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
