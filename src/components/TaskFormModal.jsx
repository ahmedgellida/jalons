import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../store/store';
import { RECURRENCE, TASK_STATUS } from '../lib/constants';
import { addDays, fmtDate, fmtMinutes, slotLabel, todayISO } from '../lib/dates';
import { atDate, frequencyLabel, isScheduled, timeLabel } from '../lib/habits';
import { Button, DurationInput, Field, Modal, inputCls } from './ui';

export default function TaskFormModal({ task, defaults = {}, onClose }) {
  const { state, idx, actions } = useStore();
  const editing = Boolean(task);
  const [form, setForm] = useState(
    task || {
      title: '', notes: '', goalId: defaults.goalId || '', milestoneId: defaults.milestoneId || null, habitId: defaults.habitId || '',
      date: defaults.date || null, startTime: defaults.startTime || null, estimatedMinutes: defaults.estimatedMinutes || 60, status: 'planned', recurrence: 'none', until: null,
    }
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const milestones = idx.milestonesByGoal[form.goalId] || [];
  const goal = form.goalId ? idx.goalById[form.goalId] : null;
  const goals = state.goals.filter((g) => idx.goalStats[g.id]?.health !== 'done' || g.id === form.goalId);
  const habits = (state.habits || []).filter((h) => !h.archived || h.id === form.habitId);
  const habit0 = form.habitId ? habits.find((h) => h.id === form.habitId) : null;
  // Horaire du jour choisi (les horaires peuvent varier selon le jour de la semaine).
  const habit = habit0 ? atDate(habit0, form.date || todayISO()) : null;
  const inSlot = habit?.time && form.startTime === habit.time;
  // Créneau de l'habitude : prochain jour prévu à partir de la date choisie (ou d'aujourd'hui).
  const putInSlot = () => {
    let d = form.date || todayISO();
    for (let i = 0; i < 14 && !isScheduled(habit0, d); i++) d = addDays(d, 1);
    const h = atDate(habit0, d);
    setForm((f) => ({ ...f, date: d, startTime: h.time, estimatedMinutes: h.minutes ? Math.min(Number(f.estimatedMinutes) || h.minutes, h.minutes) : f.estimatedMinutes }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    if (form.recurrence !== 'none' && !form.date) return setError('Une tâche récurrente doit avoir une date de départ.');
    if (form.recurrence !== 'none' && form.until && form.until < form.date) return setError('La fin de la récurrence précède la date de départ.');
    const data = {
      title: form.title.trim(), notes: form.notes, goalId: form.goalId || null, milestoneId: (form.goalId && form.milestoneId) || null, habitId: form.habitId || null,
      until: form.recurrence !== 'none' ? form.until || null : null,
      date: form.date || null, startTime: form.date && form.startTime ? form.startTime : null,
      estimatedMinutes: Number(form.estimatedMinutes) || 0, recurrence: form.recurrence,
    };
    if (editing) {
      actions.updateTask(task.id, data);
      if (form.status !== task.status) actions.setTaskStatus(task.id, form.status);
    } else {
      const id = actions.addTask({ ...data, status: form.status === 'done' ? 'planned' : form.status });
      if (form.status === 'done') actions.setTaskStatus(id, 'done');
    }
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Modifier la tâche' : 'Nouvelle tâche'}
      footer={
        <>
          {editing && (
            <Button
              variant="ghost"
              className="mr-auto !text-red-600 hover:!bg-red-50 dark:!text-red-400 dark:hover:!bg-red-500/10"
              onClick={() => {
                const spent = idx.actualByTask?.[task.id] || 0;
                if (!window.confirm(`Supprimer la tâche « ${task.title} » ?${spent ? `\nLe temps déjà saisi (${fmtMinutes(spent)}) sera aussi supprimé.` : ''}`)) return;
                actions.deleteTask(task.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Supprimer
            </Button>
          )}
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="task-form">
            {editing ? 'Enregistrer' : 'Ajouter la tâche'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <Field label="Titre">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} placeholder="Ex. : Lire le chapitre 4" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Objectif (facultatif)">
            <select
              className={inputCls}
              value={form.goalId || ''}
              onChange={(e) => setForm((f) => ({ ...f, goalId: e.target.value, milestoneId: null }))}
            >
              <option value="">Aucun (tâche libre)</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </Field>
          <Field label="Étape">
            <select className={inputCls} value={form.milestoneId || ''} onChange={(e) => set('milestoneId')(e.target.value || null)} disabled={!form.goalId}>
              <option value="">{form.goalId ? "— Directement sur l'objectif —" : '— Choisir un objectif —'}</option>
              {milestones.map((m, i) => (
                <option key={m.id} value={m.id}>{i + 1}. {m.title}</option>
              ))}
            </select>
          </Field>
          {habits.length > 0 && (
            <div className="col-span-2">
              <Field label="Événement (facultatif)" hint="Une tâche à faire pendant le temps de cet événement (ex. : le travail, la révision).">
                <select
                  className={inputCls}
                  value={form.habitId || ''}
                  onChange={(e) => {
                    const h = habits.find((x) => x.id === e.target.value);
                    setForm((f) => ({ ...f, habitId: e.target.value, ...(h?.goalId && !f.goalId ? { goalId: h.goalId, milestoneId: null } : {}) }));
                  }}
                >
                  <option value="">Aucun</option>
                  {habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.title} — {[frequencyLabel(h), timeLabel(h)].filter(Boolean).join(', ')}
                    </option>
                  ))}
                </select>
              </Field>
              {habit?.time && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {inSlot ? (
                    <span className="text-emerald-700 dark:text-emerald-400">✓ Dans le créneau de l’événement ({timeLabel(habit)}).</span>
                  ) : (
                    <Button size="sm" type="button" onClick={putInSlot}>
                      Placer dans le créneau de l’événement ({timeLabel(habit)}{habit.minutes ? `, ${fmtMinutes(habit.minutes)}` : ''})
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
          <Field label="Date planifiée" hint="Laisser vide pour « à programmer »">
            <input type="date" className={inputCls} value={form.date || ''} onChange={(e) => set('date')(e.target.value || null)} />
          </Field>
          <Field label="Heure de début" hint={form.startTime ? `Créneau : ${slotLabel(form.startTime, form.estimatedMinutes)}` : undefined}>
            <input
              type="time"
              className={inputCls}
              disabled={!form.date}
              value={form.startTime || ''}
              onChange={(e) => set('startTime')(e.target.value || null)}
            />
          </Field>
          <Field label="Durée estimée">
            <DurationInput value={form.estimatedMinutes} onChange={set('estimatedMinutes')} />
          </Field>
          <Field label="Statut">
            <select className={inputCls} value={form.status} onChange={set('status')}>
              {Object.entries(TASK_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Récurrence" hint={form.recurrence !== 'none' ? 'La prochaine occurrence est créée quand la tâche est terminée.' : undefined}>
            <select
              className={inputCls}
              value={form.recurrence}
              onChange={(e) => {
                const v = e.target.value;
                setForm((f) => ({ ...f, recurrence: v, until: v !== 'none' && !f.until && goal?.deadline ? goal.deadline : f.until }));
              }}
            >
              {Object.entries(RECURRENCE).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          {form.recurrence !== 'none' && (
            <Field
              label="Jusqu'au (facultatif)"
              hint={goal?.deadline ? (form.until === goal.deadline ? "Échéance de l'objectif." : `Échéance de l'objectif : ${fmtDate(goal.deadline)}.`) : 'Vide : sans fin.'}
            >
              <input type="date" className={inputCls} value={form.until || ''} min={form.date || undefined} onChange={(e) => set('until')(e.target.value || null)} />
            </Field>
          )}
        </div>
        <Field label="Notes">
          <textarea rows={2} className={inputCls} value={form.notes} onChange={set('notes')} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
