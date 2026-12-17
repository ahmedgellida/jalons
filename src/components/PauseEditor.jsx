import { Plus, X } from 'lucide-react';
import { todayISO } from '../lib/dates';
import { Button, cx, inputCls } from './ui';

/** Contrôle d'une liste de périodes : message d'erreur ou ''. */
export function pausesError(pauses = []) {
  for (const p of pauses) {
    if (!p.from || !p.to) return 'Chaque période doit avoir une date de début et de fin.';
    if (!p.yearly && p.to < p.from) return 'Période : la date de fin précède la date de début.';
  }
  return '';
}

export const cleanPauses = (pauses = []) =>
  pauses.map((p) => ({ from: p.from, to: p.to, label: (p.label || '').trim(), yearly: Boolean(p.yearly), ...(p.tasks !== undefined && { tasks: p.tasks !== false }) }));

/** Éditeur de périodes sans habitude (nom, du / au, répétition annuelle). */
/** taskOption : affiche « Bloquer aussi les tâches » (périodes communes ; coché par défaut). */
export default function PauseEditor({ pauses, onChange, placeholder = "Ex. : Vacances d'été", taskOption = false }) {
  const set = (i, k, v) => onChange(pauses.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const add = () => {
    const y = todayISO().slice(0, 4);
    onChange([...pauses, { from: `${y}-08-01`, to: `${y}-08-31`, label: '', yearly: false, ...(taskOption && { tasks: true }) }]);
  };
  return (
    <div className="space-y-2">
      {pauses.map((p, i) => (
        <div key={i} className="space-y-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <input className={cx(inputCls, 'flex-1')} value={p.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder={placeholder} />
            <button
              type="button"
              title="Retirer cette période"
              onClick={() => onChange(pauses.filter((_, j) => j !== i))}
              className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-zinc-500">
              Du
              <input type="date" className={inputCls} value={p.from} onChange={(e) => set(i, 'from', e.target.value)} />
            </label>
            <label className="text-xs text-zinc-500">
              Au
              <input type="date" className={inputCls} value={p.to} onChange={(e) => set(i, 'to', e.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={Boolean(p.yearly)} onChange={(e) => set(i, 'yearly', e.target.checked)} />
            Répéter chaque année (mêmes dates)
          </label>
          {taskOption && (
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={p.tasks !== false} onChange={(e) => set(i, 'tasks', e.target.checked)} />
              Bloquer aussi les tâches (le plan n'y place rien, les tâches déjà prévues sont déplacées)
            </label>
          )}
        </div>
      ))}
      <Button type="button" onClick={add}>
        <Plus className="h-4 w-4" /> Ajouter une période
      </Button>
    </div>
  );
}
