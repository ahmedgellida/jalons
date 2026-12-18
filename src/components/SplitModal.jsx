import { useMemo, useState } from 'react';
import { useGoalColor } from '../lib/useGoalColor';
import { Scissors } from 'lucide-react';
import { useStore } from '../store/store';
import { CATEGORIES } from '../lib/constants';
import { fmtDate, fmtMinutes } from '../lib/dates';
import { SLIP_LIMIT, buildSplit, remainingOf, splitCandidates, splitMinutes } from '../lib/split';
import { announceReschedule } from '../lib/rescheduleEvents';
import { Button, Field, Modal, cx, inputCls } from './ui';

const partsLabel = (parts) => {
  const same = parts.every((p) => p === parts[0]);
  return same ? `${parts.length} × ${fmtMinutes(parts[0])}` : parts.map(fmtMinutes).join(' + ');
};

/**
 * Découpage des tâches trop longues.
 * taskIds : tâches précises (bouton d'une tâche, tâches sans créneau) ; sinon toutes les candidates.
 */
export default function SplitModal({ taskIds, onClose }) {
  const goalColorOf = useGoalColor();
  const { state, idx, actions } = useStore();
  const max = state.settings.sessionMax || 60;
  const single = taskIds?.length === 1 ? idx.taskById[taskIds[0]] : null;
  const [len, setLen] = useState(() => Math.min(max, single ? Math.max(15, Math.round(remainingOf(single, idx) / 2 / 5) * 5) : max));

  const items = useMemo(() => {
    if (taskIds) {
      return taskIds
        .map((id) => idx.taskById[id])
        .filter((t) => t && t.status !== 'done' && remainingOf(t, idx) >= 30)
        .map((t) => {
          const rem = remainingOf(t, idx);
          return { task: t, reason: 'manual', remaining: rem, parts: splitMinutes(rem, single ? len : Math.min(max, Math.max(15, Math.round(rem / 2 / 5) * 5))) };
        });
    }
    return splitCandidates(state, idx);
  }, [taskIds, state, idx, len, max, single]);

  const [off, setOff] = useState({}); // tâches décochées
  const chosen = items.filter((i) => !off[i.task.id]);
  const preview = useMemo(() => (chosen.length ? buildSplit(state, idx, chosen) : null), [chosen.map((c) => c.task.id + c.parts.join()).join('|'), state]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = () => {
    actions.applySplit(preview);
    announceReschedule({ kind: 'split', count: chosen.length, undo: preview.undo, auto: false });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Découper en sessions"
      width="max-w-xl"
      footer={
        <>
          <Button onClick={onClose}>Fermer</Button>
          <Button variant="primary" onClick={apply} disabled={!chosen.length}>
            <Scissors className="h-4 w-4" /> Découper {chosen.length > 1 ? `${chosen.length} tâches` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-xs text-zinc-500">
          Chaque tâche devient « Titre (1/n) … (n/n) ». La partie 1 garde son créneau, le temps déjà passé et l'historique ; les suivantes sont placées dans les premiers
          créneaux libres à partir du même jour (activités, prières, temps protégés et part allouée respectés).
        </p>

        {single && (
          <Field label={`Durée des sessions (reste à faire : ${fmtMinutes(remainingOf(single, idx))})`}>
            <select className={inputCls} value={len} onChange={(e) => setLen(Number(e.target.value))}>
              {[...new Set([15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, len])].sort((a, b) => a - b).filter((m) => m < remainingOf(single, idx)).map((m) => (
                <option key={m} value={m}>
                  {fmtMinutes(m)}
                </option>
              ))}
            </select>
          </Field>
        )}

        {!items.length && <p className="text-zinc-500">Aucune tâche à découper : toutes tiennent dans une session de {fmtMinutes(max)} au plus. 👌</p>}

        {items.length > 0 && (
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {items.map((it) => {
              const t = it.task;
              const goal = idx.goalById[t.goalId];
              const checked = !off[t.id];
              return (
                <li key={t.id} className={cx('flex items-start gap-2.5 px-3 py-2', !checked && 'opacity-50')}>
                  {!single && (
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={checked}
                      onChange={(e) => setOff((o) => ({ ...o, [t.id]: !e.target.checked }))}
                      aria-label={`Découper ${t.title}`}
                    />
                  )}
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: goalColorOf(goal) }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{t.title}</div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {fmtMinutes(it.remaining)} restantes → <span className="font-medium text-zinc-700 dark:text-zinc-200">{partsLabel(it.parts)}</span>
                      {it.reason === 'long' && ` · plus long qu'une session (${fmtMinutes(max)})`}
                      {it.reason === 'slipping' && ` · replanifiée ${t.reschedules} fois (≥ ${SLIP_LIMIT})`}
                    </div>
                  </div>
                  {!taskIds && (
                    <Button size="sm" variant="ghost" title="Ne plus proposer de découper cette tâche" onClick={() => actions.bulkUpdateTasks({ [t.id]: { noSplit: true } })}>
                      Ignorer
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {preview && (
          <div className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
            <p className="font-medium">Placement prévu</p>
            <ul className="mt-1 space-y-0.5">
              {[...preview.updates.map((u) => ({ title: u.patch.title, date: u.patch.date ?? idx.taskById[u.id].date, startTime: u.patch.startTime ?? idx.taskById[u.id].startTime })), ...preview.adds]
                .sort((a, b) => a.title.localeCompare(b.title, 'fr', { numeric: true }))
                .map((x) => (
                  <li key={x.title} className="flex justify-between gap-2">
                    <span className="truncate">{x.title}</span>
                    <span className="shrink-0 tabular-nums text-zinc-500">{x.date ? `${fmtDate(x.date)}${x.startTime ? ` ${x.startTime}` : ''}` : 'à programmer'}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {!taskIds && (
          <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
            <input type="checkbox" checked={Boolean(state.settings.autoSplit)} onChange={(e) => actions.updateSettings({ autoSplit: e.target.checked })} />
            Découper automatiquement les tâches trop longues (annulable)
          </label>
        )}
      </div>
    </Modal>
  );
}
