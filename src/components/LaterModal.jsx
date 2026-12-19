import { useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronRight, Clock, Play } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { laterOptions } from '../lib/later';
import { Button, Modal, cx } from './ui';

/** Relance d'une tâche : la reporter en un geste (ou la démarrer / la marquer faite). Issue #49. */
export default function LaterModal({ taskId, onClose }) {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const task = idx.taskById[taskId];
  const options = useMemo(() => laterOptions(state, task), [state, task]);
  const [msg, setMsg] = useState('');
  if (!task) return null;
  const done = task.status === 'done';

  const pick = (o) => {
    if (o.error) return setMsg(o.error);
    actions.scheduleTask(task.id, { date: o.date, startTime: o.startTime });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Reporter la tâche" width="max-w-md">
      <div className="later-modal space-y-4">
        <div>
          <p className="font-medium">{task.title}</p>
          <p className="text-xs text-zinc-500">
            {done ? 'Déjà terminée.' : `Prévue ${task.startTime ? `à ${task.startTime}` : 'sans heure'}${task.estimatedMinutes ? ` · ${options[0]?.duration || ''}` : ''}`}
          </p>
        </div>
        {!done && (
          <>
            <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {options.map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => pick(o)}
                    className={cx('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60', o.error && 'opacity-50')}
                    title={o.error || undefined}
                  >
                    <Clock className="h-4 w-4 shrink-0 text-indigo-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{o.label}</span>
                      <span className="block text-xs text-zinc-500">{o.error ? 'hors du créneau de rattachement' : o.hint}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openModal('schedule', { taskId: task.id });
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                >
                  <CalendarClock className="h-4 w-4 shrink-0 text-zinc-400" />
                  <span className="flex-1 text-sm font-medium">Choisir une date et une heure…</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                </button>
              </li>
            </ul>
            {msg && <p className="text-xs text-red-600 dark:text-red-400">{msg}</p>}
            <div className="flex gap-2">
              <Button
                className="flex-1 justify-center"
                onClick={() => {
                  actions.setTaskStatus(task.id, 'done');
                  onClose();
                }}
              >
                <Check className="h-4 w-4" /> Fait
              </Button>
              <Button
                variant="primary"
                className="flex-1 justify-center"
                onClick={() => {
                  if (state.activeTimer?.taskId !== task.id) actions.startTimer(task.id);
                  onClose();
                }}
              >
                <Play className="h-4 w-4" /> Démarrer
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
