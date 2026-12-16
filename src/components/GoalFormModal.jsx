import { useState } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, PRIORITIES } from '../lib/constants';
import { addDays, todayISO } from '../lib/dates';
import { Button, DurationInput, Field, IconButton, Modal, cx, inputCls } from './ui';

export default function GoalFormModal({ goal, onClose }) {
  const { actions } = useStore();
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
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const dateChanged = editing && goal.deadline && form.deadline && form.deadline !== goal.deadline;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    if (form.deadline < form.startDate) return setError("L'échéance doit être postérieure à la date de début.");
    const data = { ...form, title: form.title.trim(), manualEstimateMinutes: Number(form.manualEstimateMinutes) || 0 };
    if (editing) {
      actions.updateGoal(goal.id, data, { source: 'manual', reason });
      onClose();
    } else {
      const id = actions.addGoal(data, steps.map((s) => s.trim()).filter(Boolean));
      onClose();
      navigate('goal', id);
    }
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
            <div className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">Découper en étapes (jalons)</div>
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
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
