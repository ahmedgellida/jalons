import { useState } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, PRIORITIES } from '../lib/constants';
import { addDays, fmtDate, todayISO } from '../lib/dates';
import { Button, DurationInput, Field, IconButton, Modal, cx, inputCls } from './ui';

const KINDS = [
  ['once', 'Ponctuelle'],
  ['daily', 'Chaque jour'],
  ['weekly', 'Chaque semaine'],
];

/** Tâches à créer avec l'objectif : ponctuelles (datées ou à programmer) ou récurrentes jusqu'à l'échéance. */
function GoalTasksEditor({ rows, setRows, startDate, deadline }) {
  const set = (i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const first = startDate > todayISO() ? startDate : todayISO();
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <input className={cx(inputCls, 'flex-1')} value={r.title} placeholder={`Tâche ${i + 1}`} onChange={(e) => set(i, { title: e.target.value })} />
            <IconButton title="Retirer" onClick={() => setRows((a) => a.filter((_, j) => j !== i))}>
              <X />
            </IconButton>
          </div>
          <div className="inline-flex w-full rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {KINDS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => set(i, { kind: v, date: v === 'once' ? r.date : r.date || first })}
                className={cx(
                  'flex-1 rounded px-2 py-1 text-xs font-medium transition',
                  r.kind === v ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="text-xs text-zinc-500">
              {r.kind === 'once' ? 'Date (facultatif)' : 'À partir du'}
              <input type="date" className={inputCls} value={r.date || ''} min={startDate} max={deadline} onChange={(e) => set(i, { date: e.target.value })} />
            </label>
            <label className="text-xs text-zinc-500">
              Heure (facultatif)
              <input type="time" className={inputCls} value={r.startTime || ''} disabled={!r.date} onChange={(e) => set(i, { startTime: e.target.value })} />
            </label>
            <div className="col-span-2 text-xs text-zinc-500 sm:col-span-1">
              Durée
              <DurationInput value={r.minutes} onChange={(v) => set(i, { minutes: v })} />
            </div>
          </div>
          <p className="text-[11px] text-zinc-400">
            {r.kind === 'once'
              ? r.date
                ? `Le ${fmtDate(r.date, { weekday: 'long', day: 'numeric', month: 'long' })}.`
                : 'Sans date : à programmer (le plan la placera).'
              : `${r.kind === 'daily' ? 'Tous les jours' : 'Chaque semaine'} du ${fmtDate(r.date || first)} au ${fmtDate(deadline)} (échéance de l'objectif).`}
          </p>
        </div>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setRows((a) => [...a, { title: '', kind: 'once', date: '', startTime: '', minutes: 60 }])}>
        <Plus className="h-3.5 w-3.5" /> Ajouter une tâche
      </Button>
    </div>
  );
}

export default function GoalFormModal({ goal, onClose }) {
  const { state, actions } = useStore();
  const { navigate } = useUI();
  const editing = Boolean(goal);
  const [form, setForm] = useState(
    goal || {
      title: '', description: '', category: 'work', priority: 'medium',
      startDate: todayISO(), deadline: addDays(todayISO(), 30),
      estimateMode: 'auto', manualEstimateMinutes: 600, autoValidate: true,
    }
  );
  const [steps, setSteps] = useState(['', '']);
  const [taskRows, setTaskRows] = useState([]);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const dateChanged = editing && goal.deadline && form.deadline && form.deadline !== goal.deadline;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    if (form.deadline < form.startDate) return setError("L'échéance doit être postérieure à la date de début.");
    const rows = taskRows.filter((r) => r.title.trim());
    for (const r of rows) {
      if (r.kind !== 'once' && !r.date) return setError(`« ${r.title.trim()} » : indiquez la date de départ de la récurrence.`);
      if (r.date && (r.date < form.startDate || r.date > form.deadline)) return setError(`« ${r.title.trim()} » : la date doit être comprise dans la période de l'objectif.`);
    }
    const data = { ...form, title: form.title.trim(), manualEstimateMinutes: Number(form.manualEstimateMinutes) || 0 };
    let id = goal?.id;
    if (editing) {
      actions.updateGoal(goal.id, data, { source: 'manual', reason });
      // Récurrences calées sur l'ancienne échéance : suivent la nouvelle.
      if (form.deadline !== goal.deadline)
        for (const t of state.tasks)
          if (t.goalId === goal.id && t.status !== 'done' && t.recurrence !== 'none' && t.until === goal.deadline) actions.updateTask(t.id, { until: form.deadline });
    } else {
      id = actions.addGoal(data, steps.map((s) => s.trim()).filter(Boolean));
    }
    for (const r of rows)
      actions.addTask({
        goalId: id,
        title: r.title.trim(),
        date: r.date || null,
        startTime: r.date && r.startTime ? r.startTime : null,
        estimatedMinutes: Number(r.minutes) || 0,
        recurrence: r.kind === 'once' ? 'none' : r.kind,
        until: r.kind === 'once' ? null : form.deadline,
      });
    onClose();
    if (!editing) navigate('goal', id);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Modifier l'objectif" : 'Nouvel objectif'}
      width="max-w-xl"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="goal-form">
            {editing ? 'Enregistrer' : "Créer l'objectif"}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-4">
        <Field label="Titre">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} placeholder="Ex. : Obtenir la certification AWS" />
        </Field>
        <Field label="Description">
          <textarea rows={2} className={inputCls} value={form.description} onChange={set('description')} placeholder="Pourquoi cet objectif compte-t-il ?" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Catégorie">
            <select className={inputCls} value={form.category} onChange={set('category')}>
              {Object.entries(CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Priorité">
            <select className={inputCls} value={form.priority} onChange={set('priority')}>
              {Object.entries(PRIORITIES).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Date de début">
            <input type="date" className={inputCls} value={form.startDate} onChange={set('startDate')} required />
          </Field>
          <Field label="Échéance cible">
            <input type="date" className={inputCls} value={form.deadline} onChange={set('deadline')} required />
          </Field>
        </div>
        {dateChanged && (
          <Field label={form.deadline > goal.deadline ? 'Raison du report (facultatif)' : 'Raison du changement (facultatif)'} hint="Gardée dans l'historique des reports de l'objectif.">
            <input className={inputCls} value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : imprévu professionnel, estimation trop optimiste…" />
          </Field>
        )}

        <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">Temps estimé total</div>
          <div className="flex flex-wrap items-center gap-4">
            {[
              ['auto', 'Calculé (somme des tâches)'],
              ['manual', 'Défini manuellement'],
            ].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input type="radio" name="estimateMode" checked={form.estimateMode === v} onChange={() => set('estimateMode')(v)} className="accent-indigo-600" />
                {l}
              </label>
            ))}
          </div>
          {form.estimateMode === 'manual' && (
            <div className="mt-3">
              <DurationInput value={form.manualEstimateMinutes} onChange={set('manualEstimateMinutes')} />
            </div>
          )}
        </div>

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 accent-indigo-600" checked={form.autoValidate} onChange={set('autoValidate')} />
          <span>
            Valider automatiquement une étape lorsque toutes ses tâches sont terminées
            <span className="block text-xs text-zinc-500">Sinon, les étapes se valident manuellement.</span>
          </span>
        </label>

        {!editing && (
          <div>
            <div className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">Découper en étapes</div>
            <div className="space-y-2">
              {steps.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-zinc-300" />
                  <span className="w-5 text-center text-xs font-semibold text-zinc-400">{i + 1}</span>
                  <input
                    className={cx(inputCls, 'flex-1')}
                    value={s}
                    placeholder={`Étape ${i + 1}`}
                    onChange={(e) => setSteps((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <IconButton title="Retirer" onClick={() => setSteps((arr) => arr.filter((_, j) => j !== i))}>
                    <X />
                  </IconButton>
                </div>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setSteps((a) => [...a, ''])}>
              <Plus className="h-3.5 w-3.5" /> Ajouter une étape
            </Button>
          </div>
        )}
        <div>
          <div className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">{editing ? 'Ajouter des tâches' : 'Tâches (facultatif)'}</div>
          <p className="mb-2 text-[11px] text-zinc-400">
            Ponctuelles, ou récurrentes chaque jour / chaque semaine pendant la période de l'objectif (jusqu'à son échéance).
          </p>
          <GoalTasksEditor rows={taskRows} setRows={setTaskRows} startDate={form.startDate} deadline={form.deadline} />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
