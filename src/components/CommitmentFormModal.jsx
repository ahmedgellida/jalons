import { useState } from 'react';
import { useStore } from '../store/store';
import { COMMITMENT_TYPES, WEEKDAYS } from '../lib/constants';
import { commitmentWeeklyMinutes } from '../lib/capacity';
import { fmtMinutes, timeToMin } from '../lib/dates';
import { Button, Field, Modal, cx, inputCls } from './ui';

const PRESETS = [
  ['Lun–Ven', [0, 1, 2, 3, 4]],
  ['Week-end', [5, 6]],
  ['Tous les jours', [0, 1, 2, 3, 4, 5, 6]],
];

export default function CommitmentFormModal({ commitment, defaults = {}, onClose }) {
  const { actions } = useStore();
  const editing = Boolean(commitment);
  const [form, setForm] = useState(
    commitment || { title: '', type: 'work', days: [0, 1, 2, 3, 4], start: '09:00', end: '17:00', ...defaults }
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleDay = (d) =>
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() }));
  const overnight = form.start && form.end && timeToMin(form.end) <= timeToMin(form.start);

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le libellé est obligatoire.');
    if (!form.days.length) return setError('Sélectionnez au moins un jour.');
    if (form.start === form.end) return setError("L'heure de fin doit différer de l'heure de début.");
    const data = { title: form.title.trim(), type: form.type, days: form.days, start: form.start, end: form.end, fill: form.type !== 'sleep' && form.fill !== false };
    if (editing) actions.updateCommitment(commitment.id, data);
    else actions.addCommitment(data);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Modifier l'activité obligatoire" : 'Nouvelle activité obligatoire'}
      width="max-w-md"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="commitment-form">
            {editing ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </>
      }
    >
      <form id="commitment-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Libellé" className="col-span-2">
            <input autoFocus className={inputCls} value={form.title} onChange={set('title')} placeholder="Ex. : Travail, Sommeil, Trajet…" />
          </Field>
          <Field label="Type" className="col-span-2">
            <select className={inputCls} value={form.type} onChange={set('type')}>
              {Object.entries(COMMITMENT_TYPES).filter(([, v]) => !v.internal).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Début">
            <input type="time" required className={inputCls} value={form.start} onChange={set('start')} />
          </Field>
          <Field label="Fin" hint={overnight ? 'Se termine le lendemain' : undefined}>
            <input type="time" required className={inputCls} value={form.end} onChange={set('end')} />
          </Field>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">Jours</div>
          <div className="flex gap-1">
            {WEEKDAYS.map((d, i) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(i)}
                className={cx(
                  'h-8 flex-1 rounded-md text-xs font-medium ring-1 ring-inset transition',
                  form.days.includes(i)
                    ? 'bg-indigo-600 text-white ring-indigo-600'
                    : 'text-zinc-600 ring-zinc-200 hover:bg-zinc-50 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800'
                )}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRESETS.map(([l, days]) => (
              <Button key={l} size="sm" variant="ghost" onClick={() => setForm((f) => ({ ...f, days }))}>
                {l}
              </Button>
            ))}
          </div>
        </div>
        {form.days.length > 0 && form.start !== form.end && (
          <p className="rounded-md bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-800/60">
            Soit <span className="font-semibold">{fmtMinutes(commitmentWeeklyMinutes(form))}</span> par semaine.
          </p>
        )}
        {form.type !== 'sleep' ? (
          <label className="flex cursor-pointer items-start gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
            <input type="checkbox" className="mt-0.5 accent-indigo-600" checked={form.fill !== false} onChange={(e) => setForm((f) => ({ ...f, fill: e.target.checked }))} />
            <span>
              <span className="font-medium">Remplissage par des tâches élémentaires</span>
              <span className="block text-xs text-zinc-500">« Remplir » peut placer pendant cette activité des sessions courtes de vos tâches à programmer (découpées selon la session max).</span>
            </span>
          </label>
        ) : (
          <p className="text-xs text-zinc-500">Le sommeil n'est jamais rempli par des tâches.</p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
