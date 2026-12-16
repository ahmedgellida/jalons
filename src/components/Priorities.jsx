import { useEffect, useState } from 'react';
import { Check, Flag, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { MAX_PRIORITIES, carryOver, prioritiesOf } from '../lib/priorities';
import { addMonths, monthBounds, monthLabel, monthOf } from '../lib/stats';
import { diffDays, todayISO } from '../lib/dates';
import { goalColor } from '../lib/chartColors';
import { Button, Card, IconButton, Modal, SectionTitle, cx, inputCls } from './ui';

const monthName = (ym) => monthLabel(ym).split(' ')[0];

/** Case « tenue » d'une priorité. */
export function PriorityCheck({ p }) {
  const { actions } = useStore();
  return (
    <button
      type="button"
      onClick={() => actions.updatePriority(p.id, { done: !p.done })}
      aria-pressed={!!p.done}
      title={p.done ? 'Tenue — cliquer pour rouvrir' : 'Marquer comme tenue'}
      className={cx(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition',
        p.done ? 'border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600' : 'border-zinc-300 text-transparent hover:border-emerald-400 hover:text-emerald-400 dark:border-zinc-600'
      )}
    >
      <Check className="h-3.5 w-3.5" strokeWidth={3} />
    </button>
  );
}

export function GoalChip({ goalId }) {
  const { state, idx } = useStore();
  const g = idx.goalById[goalId];
  if (!g) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: goalColor(state.goals, g.id, state.theme) }} />
      <span className="truncate">{g.title}</span>
      <span className="text-zinc-400">· {idx.goalStats[g.id]?.progress ?? 0} %</span>
    </span>
  );
}

/** Ligne modifiable : texte (enregistré en quittant le champ), objectif lié, suppression. */
function PriorityRow({ p, n, goals }) {
  const { actions } = useStore();
  const [text, setText] = useState(p.text);
  useEffect(() => setText(p.text), [p.text]);
  const commit = () => {
    const t = text.trim();
    if (!t) setText(p.text);
    else if (t !== p.text) actions.updatePriority(p.id, { text: t });
  };
  return (
    <li className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">{n}</span>
      <input
        className={cx(inputCls, 'min-w-0 flex-1')}
        value={text}
        maxLength={140}
        aria-label={`Priorité ${n}`}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <select
        className={cx(inputCls, 'w-full sm:w-44')}
        value={p.goalId || ''}
        aria-label={`Objectif lié à la priorité ${n}`}
        onChange={(e) => actions.updatePriority(p.id, { goalId: e.target.value || null })}
      >
        <option value="">Sans objectif</option>
        {goals.map((g) => (
          <option key={g.id} value={g.id}>
            {g.title}
          </option>
        ))}
      </select>
      <IconButton title="Supprimer cette priorité" onClick={() => actions.deletePriority(p.id)}>
        <Trash2 className="h-4 w-4" />
      </IconButton>
    </li>
  );
}

/** Saisie des priorités d'un mois (1 à 3). Les changements sont enregistrés immédiatement. */
export function PriorityEditor({ ym }) {
  const { state, idx, actions } = useStore();
  const list = prioritiesOf(state, ym);
  const prev = carryOver(state, ym);
  const [draft, setDraft] = useState('');
  const [goalId, setGoalId] = useState('');
  const goals = state.goals.filter((g) => idx.goalStats[g.id]?.progress < 100 || list.some((p) => p.goalId === g.id));

  const add = () => {
    const text = draft.trim();
    if (!text || list.length >= MAX_PRIORITIES) return;
    actions.addPriority({ ym, text, goalId: goalId || null });
    setDraft('');
    setGoalId('');
  };

  return (
    <div className="space-y-3">
      {list.length > 0 && (
        <ol className="space-y-2">
          {list.map((p, i) => (
            <PriorityRow key={p.id} p={p} n={i + 1} goals={goals} />
          ))}
        </ol>
      )}

      {list.length < MAX_PRIORITIES && (
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-zinc-300 text-xs text-zinc-400 dark:border-zinc-600">
            {list.length + 1}
          </span>
          <input
            className={cx(inputCls, 'min-w-0 flex-1')}
            value={draft}
            maxLength={140}
            placeholder={list.length ? 'Ajouter une priorité…' : 'Ex. : terminer le module 3 de la certification'}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            aria-label="Nouvelle priorité"
          />
          <select className={cx(inputCls, 'w-full sm:w-44')} value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Objectif lié">
            <option value="">Sans objectif</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
          <Button size="sm" variant="primary" onClick={add} disabled={!draft.trim()}>
            <Plus className="h-3.5 w-3.5" /> Ajouter
          </Button>
        </div>
      )}

      {list.length === 0 && prev.length > 0 && (
        <Button
          size="sm"
          onClick={() => prev.slice(0, MAX_PRIORITIES).forEach((p) => actions.addPriority({ ym, text: p.text, goalId: idx.goalById[p.goalId] ? p.goalId : null }))}
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reprendre {prev.length > 1 ? `les ${Math.min(prev.length, MAX_PRIORITIES)} priorités non tenues` : 'la priorité non tenue'} de {monthName(addMonths(ym, -1))}
        </Button>
      )}

      <p className="text-xs text-zinc-500">
        {MAX_PRIORITIES} priorités au plus : des résultats concrets à obtenir dans le mois. Cochez-les au fil du mois ; le bilan mensuel indique celles qui ont été tenues.
      </p>
    </div>
  );
}

/** Fenêtre « Priorités du mois ». */
export default function PrioritiesModal({ ym, onClose }) {
  const { state } = useStore();
  const prevYm = addMonths(ym, -1);
  const prev = prioritiesOf(state, prevYm);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Priorités de ${monthLabel(ym)}`}
      width="max-w-2xl"
      footer={
        <Button variant="primary" onClick={onClose}>
          Terminé
        </Button>
      }
    >
      <PriorityEditor ym={ym} />
      {prev.length > 0 && (
        <div className="mt-5 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Le mois dernier · {prev.filter((p) => p.done).length}/{prev.length} tenue{prev.filter((p) => p.done).length > 1 ? 's' : ''}
          </h4>
          <ul className="space-y-1.5 text-sm">
            {prev.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <PriorityCheck p={p} />
                <span className={cx('min-w-0 flex-1', p.done && 'text-zinc-400 line-through')}>{p.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}

/** Carte du tableau de bord : priorités du mois en cours, à cocher. */
export function MonthPriorities() {
  const { state } = useStore();
  const { openModal } = useUI();
  const T = todayISO();
  const ym = monthOf(T);
  const next = addMonths(ym, 1);
  const list = prioritiesOf(state, ym);
  const done = list.filter((p) => p.done).length;
  const daysLeft = diffDays(T, monthBounds(ym).last);
  const prepareNext = daysLeft <= 4 && prioritiesOf(state, next).length === 0;
  const prev = carryOver(state, ym);

  return (
    <Card className="p-4">
      <SectionTitle
        icon={Flag}
        action={
          list.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => openModal('priorities', { ym })}>
              Modifier
            </Button>
          )
        }
      >
        Priorités de {monthName(ym)}
        {list.length > 0 && <span className="font-normal text-zinc-500">· {done}/{list.length} tenue{done > 1 ? 's' : ''}</span>}
      </SectionTitle>
      {list.length ? (
        <ol className="space-y-2">
          {list.map((p) => (
            <li key={p.id} className="flex items-start gap-2.5">
              <PriorityCheck p={p} />
              <div className="min-w-0 flex-1">
                <p className={cx('text-sm', p.done && 'text-zinc-400 line-through')}>{p.text}</p>
                {p.goalId && (
                  <div className="mt-0.5">
                    <GoalChip goalId={p.goalId} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500">
          <span className="flex-1">
            Fixez 1 à {MAX_PRIORITIES} priorités pour donner un cap à ce mois.
            {prev.length > 0 && ` ${prev.length} priorité${prev.length > 1 ? 's' : ''} de ${monthName(addMonths(ym, -1))} non tenue${prev.length > 1 ? 's' : ''} peu${prev.length > 1 ? 'vent' : 't'} être reprise${prev.length > 1 ? 's' : ''}.`}
          </span>
          <Button size="sm" variant="primary" onClick={() => openModal('priorities', { ym })}>
            <Flag className="h-3.5 w-3.5" /> Définir mes priorités
          </Button>
        </div>
      )}
      {prepareNext && list.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
          <span className="flex-1">Le mois se termine : préparez déjà celles de {monthName(next)}.</span>
          <Button size="sm" onClick={() => openModal('priorities', { ym: next })}>
            Priorités de {monthName(next)}
          </Button>
        </div>
      )}
    </Card>
  );
}
