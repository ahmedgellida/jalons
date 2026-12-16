import { useState } from 'react';
import { useStore } from '../store/store';
import { WEEKDAYS } from '../lib/constants';
import { addDays, todayISO } from '../lib/dates';
import { Button, Field, Modal, cx, inputCls } from './ui';

export const PROTECTION_PRESETS = [
  { title: 'Dimanche en famille', kind: 'weekly', days: [6], allDay: true },
  { title: 'Soirées libres', kind: 'weekly', days: [0, 1, 2, 3, 4, 5, 6], allDay: false, start: '21:00', end: '23:00' },
  { title: 'Vendredi après-midi', kind: 'weekly', days: [4], allDay: false, start: '12:00', end: '18:00' },
  { title: 'Congés', kind: 'dates', allDay: true },
];

/** Ajout / modification d'un jour ou d'une plage protégée. */
export default function ProtectionFormModal({ protection, defaults = {}, onClose }) {
  const { actions } = useStore();
  const editing = Boolean(protection);
  const T = todayISO();
  const [f, setF] = useState(
    protection || { title: '', kind: 'weekly', days: [6], allDay: true, start: '12:00', end: '18:00', from: T, to: addDays(T, 6), ...defaults }
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggleDay = (d) => setF((x) => ({ ...x, days: x.days?.includes(d) ? x.days.filter((y) => y !== d) : [...(x.days || []), d].sort() }));

  const submit = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setError('Le libellé est obligatoire.');
    if (f.kind === 'weekly' && !f.days?.length) return setError('Sélectionnez au moins un jour.');
    if (f.kind === 'dates' && (!f.from || (f.to && f.to < f.from))) return setError('Vérifiez les dates (la fin doit suivre le début).');
    if (!f.allDay && f.start === f.end) return setError("L'heure de fin doit différer de l'heure de début.");
    const data = {
      title: f.title.trim(),
      kind: f.kind,
      allDay: f.allDay,
      ...(f.kind === 'weekly' ? { days: f.days } : { from: f.from, to: f.to || f.from }),
      ...(f.allDay ? {} : { start: f.start, end: f.end }),
    };
    if (editing) actions.updateProtection(protection.id, { ...data, days: data.days, from: data.from, to: data.to, start: data.start, end: data.end });
    else actions.addProtection(data);
    onClose();
  };

  const seg = (active) =>
    cx(
      'flex-1 rounded px-3 py-1.5 text-sm font-medium transition',
      active ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
    );

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Modifier le temps protégé' : 'Protéger un jour ou une plage'}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="protection-form">
            {editing ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </>
      }
    >
      <form id="protection-form" onSubmit={submit} className="space-y-4">
        <p className="text-xs text-zinc-500">
          Le plan et la replanification ne placeront jamais de tâche sur ce temps. Ce n'est pas une activité obligatoire : il reste du temps libre, simplement réservé.
        </p>
        <Field label="Libellé">
          <input className={inputCls} value={f.title} onChange={set('title')} placeholder="Ex. : Dimanche en famille, Congés d'été…" autoFocus />
        </Field>

        <div className="inline-flex w-full rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          <button type="button" className={seg(f.kind === 'weekly')} onClick={() => setF((x) => ({ ...x, kind: 'weekly' }))}>
            Chaque semaine
          </button>
          <button type="button" className={seg(f.kind === 'dates')} onClick={() => setF((x) => ({ ...x, kind: 'dates' }))}>
            Dates précises
          </button>
        </div>

        {f.kind === 'weekly' ? (
          <Field label="Jours">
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
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Du">
              <input type="date" className={inputCls} value={f.from} onChange={set('from')} />
            </Field>
            <Field label="Au (inclus)">
              <input type="date" className={inputCls} value={f.to} min={f.from} onChange={set('to')} />
            </Field>
          </div>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.allDay} onChange={(e) => setF((x) => ({ ...x, allDay: e.target.checked }))} />
          Journée entière
        </label>
        {!f.allDay && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="De">
              <input type="time" className={inputCls} value={f.start} onChange={set('start')} />
            </Field>
            <Field label="À" hint={f.end && f.start && f.end <= f.start ? 'Se termine le lendemain.' : undefined}>
              <input type="time" className={inputCls} value={f.end} onChange={set('end')} />
            </Field>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
