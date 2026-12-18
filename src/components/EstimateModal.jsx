import { useMemo, useState } from 'react';
import { useGoalColor } from '../lib/useGoalColor';
import { Gauge } from 'lucide-react';
import { useStore } from '../store/store';
import { CATEGORIES } from '../lib/constants';
import { fmtMinutes, todayISO } from '../lib/dates';
import { MIN_SAMPLES, THRESHOLD, WINDOW_DAYS, buildAdjust, calibrate, factorFor, proposals } from '../lib/estimates';
import { announceReschedule } from '../lib/rescheduleEvents';
import { Button, Modal, cx } from './ui';

const pct = (f) => `${f >= 1 ? '+' : '−'}${Math.round(Math.abs(f - 1) * 100)} %`;

/** Aperçu et application de l'ajustement des estimations. */
export default function EstimateModal({ onClose }) {
  const goalColorOf = useGoalColor();
  const { state, idx, actions } = useStore();
  const cal = useMemo(() => calibrate(state, idx), [state, idx]);
  const all = useMemo(() => proposals(state, idx, cal), [state, idx, cal]);
  const [off, setOff] = useState({});

  // Regroupement par objectif.
  const groups = useMemo(() => {
    const ids = [...new Set([...state.goals.map((g) => g.id), ...all.map((p) => p.goalId)])];
    return ids
      .map((id) => {
        const list = all.filter((p) => p.goalId === id);
        const f = factorFor(cal, id);
        return {
          id,
          goal: idx.goalById[id],
          f,
          measured: cal.byGoal[id]?.n || 0,
          list,
          before: list.reduce((s, p) => s + p.from, 0),
          after: list.reduce((s, p) => s + p.to, 0),
        };
      })
      .filter((g) => g.list.length || g.measured);
  }, [all, cal, idx, state.goals]);

  const chosen = all.filter((p) => !off[p.goalId]);
  const preview = useMemo(() => (chosen.length ? buildAdjust(state, idx, chosen) : null), [chosen.length, off, all]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = () => {
    actions.bulkUpdateTasks(preview.apply);
    actions.updateSettings({ estimateAdjustedAt: todayISO() });
    announceReschedule({ kind: 'estimate', count: preview.count, undo: preview.undo, auto: false, added: preview.added, moved: preview.moved });
    onClose();
  };

  const enough = cal.overall.n >= MIN_SAMPLES;

  return (
    <Modal
      open
      onClose={onClose}
      title="Ajuster les estimations"
      width="max-w-xl"
      footer={
        <>
          <Button onClick={onClose}>Fermer</Button>
          <Button variant="primary" onClick={apply} disabled={!preview}>
            <Gauge className="h-4 w-4" /> Ajuster {chosen.length || ''} tâche{chosen.length > 1 ? 's' : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-800/60">
          {enough ? (
            <p>
              Sur les {WINDOW_DAYS} derniers jours, <b>{cal.overall.n} tâches terminées</b> ont été mesurées : elles ont pris en moyenne{' '}
              <b>{pct(cal.overall.raw)}</b> de temps par rapport à leur estimation. Facteur retenu : <b>×{cal.overall.factor.toFixed(2).replace('.', ',')}</b> (prudent
              tant que les mesures sont peu nombreuses).
            </p>
          ) : (
            <p>
              Pas encore assez de mesures : {cal.overall.n} tâche{cal.overall.n > 1 ? 's' : ''} terminée{cal.overall.n > 1 ? 's' : ''} avec du temps saisi sur les {WINDOW_DAYS}{' '}
              derniers jours (il en faut {MIN_SAMPLES}). Utilisez le chronomètre ou saisissez le temps passé, puis revenez ici.
            </p>
          )}
        </div>

        {groups.length > 0 && (
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {groups.map((g) => {
              const checked = !off[g.id];
              const small = Math.abs(g.f.factor - 1) < THRESHOLD;
              return (
                <li key={g.id} className={cx('flex items-start gap-2.5 px-3 py-2.5', g.list.length && !checked && 'opacity-50')}>
                  {g.list.length > 0 ? (
                    <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => setOff((o) => ({ ...o, [g.id]: !e.target.checked }))} aria-label={`Ajuster ${g.goal?.title}`} />
                  ) : (
                    <span className="w-[13px]" />
                  )}
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: goalColorOf(g.goal) }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{g.goal?.title || 'Sans objectif'}</div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {g.f.source === 'goal'
                        ? `${g.measured} tâches mesurées · ${pct(g.f.factor)}`
                        : g.f.source === 'overall'
                          ? `${g.measured || 'aucune'} mesure${g.measured > 1 ? 's' : ''} propre${g.measured > 1 ? 's' : ''} (moins de ${MIN_SAMPLES}) · facteur général ${pct(g.f.factor)}`
                          : 'pas assez de mesures'}
                      {small && g.f.source !== 'none' && ' · estimations déjà fiables'}
                    </div>
                  </div>
                  {g.list.length > 0 && (
                    <div className="shrink-0 text-right text-xs tabular-nums">
                      <div className="font-medium">
                        {fmtMinutes(g.before)} → {fmtMinutes(g.after)}
                      </div>
                      <div className="text-zinc-500">
                        {g.list.length} tâche{g.list.length > 1 ? 's' : ''}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {enough && !all.length && <p className="text-zinc-500">Vos estimations sont déjà à jour : aucun changement nécessaire. 👌</p>}

        {preview && (
          <p className="text-xs text-zinc-500">
            Travail restant {preview.added >= 0 ? 'majoré' : 'réduit'} de <b>{fmtMinutes(Math.abs(preview.added))}</b>.
            {preview.moved > 0 && ` ${preview.moved} tâche${preview.moved > 1 ? 's' : ''} programmée${preview.moved > 1 ? 's' : ''} ne tien${preview.moved > 1 ? 'nent' : 't'} plus dans ${preview.moved > 1 ? 'leur' : 'son'} créneau et ${preview.moved > 1 ? 'seront déplacées' : 'sera déplacée'}.`}{' '}
            Chaque tâche garde son estimation d'origine : un prochain ajustement repart d'elle, et une estimation modifiée à la main redevient la référence.
          </p>
        )}

        <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
          <input type="checkbox" checked={Boolean(state.settings.autoEstimate)} onChange={(e) => actions.updateSettings({ autoEstimate: e.target.checked })} />
          Ajuster automatiquement chaque semaine (annulable)
        </label>
      </div>
    </Modal>
  );
}
