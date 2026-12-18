import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../store/store';
import { fmtDate, fmtMinutes, todayISO } from '../lib/dates';
import { Button, DurationInput, Field, IconButton, Modal, ProgressBar, inputCls } from './ui';

const SOURCE = { manual: 'Saisie manuelle', stopwatch: 'Chronomètre', pomodoro: 'Pomodoro' };

/** Saisie manuelle du temps passé + historique des enregistrements de la tâche. */
export default function TimeEntryModal({ taskId, onClose }) {
  const { state, idx, actions } = useStore();
  const task = idx.taskById[taskId];
  const [minutes, setMinutes] = useState(30);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  if (!task) return null;

  const entries = state.timeEntries.filter((e) => e.taskId === taskId).sort((a, b) => b.date.localeCompare(a.date));
  const actual = idx.actualByTask[taskId] || 0;

  const submit = (e) => {
    e.preventDefault();
    if (minutes <= 0) return;
    actions.addTimeEntry({ taskId, minutes, date, note, source: 'manual' });
    setMinutes(30);
    setNote('');
  };

  return (
    <Modal open onClose={onClose} title="Temps passé" width="max-w-md" footer={<Button onClick={onClose}>Fermer</Button>}>
      <p className="text-sm font-medium">{task.title}</p>
      <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
        <span>Total enregistré</span>
        <span className="tabular-nums">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{fmtMinutes(actual)}</span> / {fmtMinutes(task.estimatedMinutes)} estimé
        </span>
      </div>
      <ProgressBar
        className="mt-1.5"
        value={task.estimatedMinutes ? (actual / task.estimatedMinutes) * 100 : 0}
        barClass={actual > task.estimatedMinutes ? 'bg-amber-500' : 'bg-blue-500'}
      />

      <form onSubmit={submit} className="mt-5 space-y-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Durée">
            <DurationInput value={minutes} onChange={setMinutes} />
          </Field>
          <Field label="Date">
            <input type="date" required className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Note (optionnel)">
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ce qui a été fait…" />
        </Field>
        <Button type="submit" variant="primary" size="sm" disabled={minutes <= 0}>
          Ajouter {fmtMinutes(minutes)}
        </Button>
      </form>

      <div className="mt-5">
        <div className="mb-2 text-xs font-medium text-zinc-500">Historique ({entries.length})</div>
        {entries.length === 0 ? (
          <p className="text-xs text-zinc-400">Aucun temps enregistré pour l’instant.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-20 shrink-0 text-xs text-zinc-500">{fmtDate(e.date, { day: 'numeric', month: 'short' })}</span>
                <span className="w-16 shrink-0 font-medium tabular-nums">{fmtMinutes(e.minutes)}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-zinc-500">{e.note || SOURCE[e.source] || ''}</span>
                <IconButton title="Supprimer cet enregistrement" onClick={() => actions.deleteTimeEntry(e.id)}>
                  <Trash2 />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
