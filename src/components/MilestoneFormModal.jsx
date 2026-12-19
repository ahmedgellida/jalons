import { useState } from 'react';
import { useStore } from '../store/store';
import { MILESTONE_STATUS } from '../lib/constants';
import { Button, Field, Modal, inputCls } from './ui';

export default function MilestoneFormModal({ milestone, goalId, onClose }) {
  const { idx, actions } = useStore();
  const editing = Boolean(milestone);
  const goal = idx.goalById[milestone?.goalId || goalId];
  const [form, setForm] = useState(
    milestone || { title: '', description: '', targetDate: goal?.deadline || '', status: 'todo' }
  );
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const dateChanged = editing && milestone.targetDate && form.targetDate && form.targetDate !== milestone.targetDate;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    const data = { title: form.title.trim(), description: form.description, targetDate: form.targetDate, status: form.status };
    if (editing) actions.updateMilestone(milestone.id, data, { source: 'manual', reason });
    else actions.addMilestone({ ...data, goalId });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Modifier l'étape" : 'Nouvelle étape'}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="milestone-form" className="max-sm:flex-1 max-sm:justify-center">
            {editing ? 'Enregistrer' : "Ajouter l'étape"}
          </Button>
        </>
      }
    >
      <form id="milestone-form" onSubmit={submit} className="space-y-4">
        {goal && <p className="text-xs text-zinc-500">Objectif : <span className="font-medium text-zinc-700 dark:text-zinc-300">{goal.title}</span></p>}
        <Field label="Titre de l'étape">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} placeholder="Ex. : Réviser les modules 1 à 3" />
        </Field>
        <Field label="Description">
          <textarea rows={2} className={inputCls} value={form.description} onChange={set('description')} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Date cible intermédiaire">
            <input type="date" className={inputCls} value={form.targetDate} onChange={set('targetDate')} />
          </Field>
          <Field label="Statut">
            <select className={inputCls} value={form.status} onChange={set('status')}>
              {Object.entries(MILESTONE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
        </div>
        {dateChanged && (
          <Field label={form.targetDate > milestone.targetDate ? 'Raison du report (facultatif)' : 'Raison du changement (facultatif)'} hint="Gardée dans l'historique des reports de l'objectif.">
            <input className={inputCls} value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : imprévu professionnel, estimation trop optimiste…" />
          </Field>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
