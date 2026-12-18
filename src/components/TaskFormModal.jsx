import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../store/store';
import { RECURRENCE, TASK_STATUS } from '../lib/constants';
import { fmtDate, fmtMinutes, minToTime, slotLabel, timeToMin } from '../lib/dates';
import { frequencyLabel, timeLabel } from '../lib/habits';
import { ANCHORS, anchorError, anchorOf, anchorPeriod, nextAnchorSlot, overloadWarning, windowLabel } from '../lib/taskAnchor';
import { Button, DurationInput, Field, Modal, cx, inputCls } from './ui';

export default function TaskFormModal({ task, defaults = {}, onClose }) {
  const { state, idx, actions } = useStore();
  const editing = Boolean(task);
  const [form, setForm] = useState(
    task ? { ...task, anchor: anchorOf(task), commitmentId: task.commitmentId || '' } : {
      title: '', notes: '', goalId: defaults.goalId || '', milestoneId: defaults.milestoneId || null, habitId: defaults.habitId || '',
      anchor: defaults.anchor ?? (defaults.habitId ? 'habit' : ''), commitmentId: defaults.commitmentId || '',
      date: defaults.date || null, startTime: defaults.startTime || null, estimatedMinutes: defaults.estimatedMinutes || 60, status: 'planned', recurrence: 'none', until: null,
    }
  );
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const milestones = idx.milestonesByGoal[form.goalId] || [];
  const goal = form.goalId ? idx.goalById[form.goalId] : null;
  const goals = state.goals.filter((g) => idx.goalStats[g.id]?.health !== 'done' || g.id === form.goalId);
  const habits = (state.habits || []).filter((h) => !h.archived || h.id === form.habitId);
  const commitments = state.commitments || [];
  const anchorKinds = Object.keys(ANCHORS).filter((k) => !k || (k === 'habit' ? habits.length : k === 'commitment' ? commitments.length : true));
  const period = anchorPeriod(state, form);
  const win = period?.window || null;
  const anchorMsg = anchorError(state, form);
  const overMsg = anchorMsg ? '' : overloadWarning(state, form, task?.id);
  // Place la tâche au début du créneau du prochain jour où l'élément a lieu (durée réduite si besoin).
  const slot = form.anchor && form.anchor !== 'goal' ? nextAnchorSlot(state, form) : null;
  const putInSlot = () => {
    if (!slot?.window) return;
    const len = slot.window.b - slot.window.a;
    setForm((f) => ({ ...f, date: slot.date, startTime: minToTime(slot.window.a), estimatedMinutes: Math.min(Number(f.estimatedMinutes) || len, len) }));
  };
  const endTime = form.startTime ? minToTime((timeToMin(form.startTime) + (Number(form.estimatedMinutes) || 0)) % 1440) : '';
  const setEnd = (v) => {
    if (!v || !form.startTime) return;
    let d = timeToMin(v) - timeToMin(form.startTime);
    if (d <= 0) d += 1440;
    setForm((f) => ({ ...f, estimatedMinutes: d }));
  };
  // Bornes des champs heure (créneau du même jour uniquement).
  const tMin = win && win.b <= 1440 ? minToTime(win.a) : undefined;
  const tMax = win && win.b <= 1440 ? minToTime(win.b % 1440 || 1439) : undefined;

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    if (form.recurrence !== 'none' && !form.date) return setError('Une tâche récurrente doit avoir une date de départ.');
    if (form.recurrence !== 'none' && form.until && form.until < form.date) return setError('La fin de la récurrence précède la date de départ.');
    if (anchorMsg) return setError(anchorMsg);
    const data = {
      title: form.title.trim(), notes: form.notes, goalId: form.goalId || null, milestoneId: (form.goalId && form.milestoneId) || null, 
      anchor: form.anchor || null, habitId: (form.anchor === 'habit' && form.habitId) || null, commitmentId: (form.anchor === 'commitment' && form.commitmentId) || null,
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
          <div className="col-span-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">À faire pendant (facultatif)</p>
            <div role="radiogroup" aria-label="À faire pendant" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {anchorKinds.map((k) => (
                <button
                  key={k || 'none'}
                  type="button"
                  role="radio"
                  aria-checked={form.anchor === k}
                  onClick={() => setForm((f) => ({ ...f, anchor: k }))}
                  className={cx('rounded-md px-2 py-1.5 text-xs font-medium transition', form.anchor === k ? 'bg-indigo-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700')}
                >
                  {ANCHORS[k]}
                </button>
              ))}
            </div>
            {form.anchor === 'habit' && (
              <select
                aria-label="Événement"
                className={cx(inputCls, 'mt-2')}
                value={form.habitId || ''}
                onChange={(e) => {
                  const h = habits.find((x) => x.id === e.target.value);
                  setForm((f) => ({ ...f, habitId: e.target.value, ...(h?.goalId && !f.goalId ? { goalId: h.goalId, milestoneId: null } : {}) }));
                }}
              >
                <option value="">— Choisir un événement —</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.title} — {[frequencyLabel(h), timeLabel(h)].filter(Boolean).join(', ')}
                  </option>
                ))}
              </select>
            )}
            {form.anchor === 'commitment' && (
              <select aria-label="Activité obligatoire" className={cx(inputCls, 'mt-2')} value={form.commitmentId || ''} onChange={set('commitmentId')}>
                <option value="">— Choisir une activité obligatoire —</option>
                {commitments.map((c) => (
                  <option key={c.id} value={c.id}>{c.title} — {c.start}–{c.end}</option>
                ))}
              </select>
            )}
            {form.anchor === 'goal' && (
              <p className="mt-2 text-xs text-zinc-500">
                {goal && period
                  ? <>La date doit être dans la période de {period.label}{period.dateMin || period.dateMax ? <> : {period.dateMin ? `du ${fmtDate(period.dateMin)} ` : ''}{period.dateMax ? `au ${fmtDate(period.dateMax)}` : '(sans échéance)'}</> : ''}.</>
                  : "Choisissez l'objectif dans le champ « Objectif » ci-dessus (et éventuellement l'étape, dont l'échéance limite aussi la date)."}
              </p>
            )}
            {form.anchor && form.anchor !== 'goal' && period && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {win && <span className="text-zinc-500">Créneau le {fmtDate(form.date)} : <span className="font-medium tabular-nums text-zinc-700 dark:text-zinc-200">{windowLabel(win)}</span></span>}
                {slot?.window && (form.date !== slot.date || form.startTime !== minToTime(slot.window.a)) && (
                  <Button size="sm" type="button" onClick={putInSlot}>
                    Placer au début du créneau ({fmtDate(slot.date)}, {windowLabel(slot.window)})
                  </Button>
                )}
              </div>
            )}
            {form.anchor && (anchorMsg ? (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">⚠ {anchorMsg}</p>
            ) : period && (form.date || form.anchor === 'goal') ? (
              <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">✓ La tâche est bien pendant {period.label}.</p>
            ) : null)}
            {overMsg && <p className="mt-1 text-xs text-red-600 dark:text-red-400">⚠ {overMsg}</p>}
          </div>
          <Field label="Date planifiée" hint="Laisser vide pour « à programmer »">
            <input
              type="date"
              className={inputCls}
              value={form.date || ''}
              min={(form.anchor === 'goal' && period?.dateMin) || undefined}
              max={(form.anchor === 'goal' && period?.dateMax) || undefined}
              onChange={(e) => set('date')(e.target.value || null)}
            />
          </Field>
          <Field label="Heure de début" hint={form.startTime ? `Créneau : ${slotLabel(form.startTime, form.estimatedMinutes)}` : undefined}>
            <input
              type="time"
              className={inputCls}
              disabled={!form.date}
              value={form.startTime || ''}
              min={tMin}
              max={tMax}
              onChange={(e) => set('startTime')(e.target.value || null)}
            />
          </Field>
          <Field label="Heure de fin">
            <input type="time" aria-label="Heure de fin" className={inputCls} disabled={!form.startTime} value={endTime} min={tMin} max={tMax} onChange={(e) => setEnd(e.target.value)} />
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
