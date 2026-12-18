import { useEffect, useState } from 'react';
import { Undo2, X } from 'lucide-react';
import { cx } from './ui';

// Petit message en bas de l'écran, avec « Annuler » facultatif (5 s).
let listener = null;

/** Affiche un message ; undo : fonction appelée par « Annuler ». */
export function showToast(msg, undo = null, ms = 5000) {
  listener?.({ msg, undo, ms, key: Date.now() + Math.random() });
}

/** Terminer / rouvrir une tâche avec possibilité d'annuler. */
export function toggleDoneWithUndo(actions, task) {
  const prev = { ...task };
  const to = task.status === 'done' ? 'planned' : 'done';
  actions.setTaskStatus(task.id, to);
  showToast(to === 'done' ? `« ${task.title} » terminée` : `« ${task.title} » rouverte`, () => actions.restoreTask(prev));
}

/** Reporter une tâche au jour suivant avec possibilité d'annuler. */
export function postponeWithUndo(actions, task, label = 'à demain') {
  const prev = { ...task };
  actions.postponeTask(task.id);
  showToast(`« ${task.title} » reportée ${label}`, () => actions.restoreTask(prev));
}

export default function Toast() {
  const [t, setT] = useState(null);
  // Réseau : prévenir quand il disparaît et quand il revient (la synchronisation repart seule).
  useEffect(() => {
    const off = () => showToast('Hors ligne : vos modifications sont gardées sur cet appareil et partiront au retour du réseau.', null, 6000);
    const on = () => showToast('De retour en ligne : synchronisation…', null, 3000);
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
    };
  }, []);
  useEffect(() => {
    listener = setT;
    return () => {
      if (listener === setT) listener = null;
    };
  }, []);
  useEffect(() => {
    if (!t) return undefined;
    const id = setTimeout(() => setT(null), t.ms);
    return () => clearTimeout(id);
  }, [t]);
  if (!t) return null;
  return (
    <div
      role="status"
      key={t.key}
      className={cx(
        'fixed z-40 flex items-center gap-2 rounded-xl bg-zinc-900 py-2 pl-4 pr-2 text-sm text-white shadow-xl dark:bg-zinc-100 dark:text-zinc-900',
        'left-4 right-20 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:left-1/2 lg:right-auto lg:bottom-6 lg:-translate-x-1/2'
      )}
    >
      <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug">{t.msg}</span>
      {t.undo && (
        <button
          type="button"
          onClick={() => {
            t.undo();
            setT(null);
          }}
          className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold text-indigo-300 hover:bg-white/10 dark:text-indigo-700 dark:hover:bg-black/5"
        >
          <Undo2 className="h-4 w-4" /> Annuler
        </button>
      )}
      <button type="button" aria-label="Fermer" onClick={() => setT(null)} className="shrink-0 rounded-lg p-1.5 opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
