import { useState } from 'react';
import { ArrowRight, Flag, History, Target } from 'lucide-react';
import { useStore } from '../store/store';
import { SOURCES, changesOfGoal, changesSummary, shiftOf } from '../lib/dateChanges';
import { fmtDate } from '../lib/dates';
import { Button, Card, cx } from './ui';

const fmt = (d) => fmtDate(d, { day: 'numeric', month: 'short', year: '2-digit' });
const SHOWN = 6;

/** Historique des reports d'un objectif et de ses étapes (page de l'objectif). */
export default function DateHistory({ goalId }) {
  const { state, idx } = useStore();
  const [all, setAll] = useState(false);
  const list = changesOfGoal(state, goalId);
  if (!list.length) return null;
  const sum = changesSummary(list);

  return (
    <Card className="p-4">
      <h2 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
        <History className="h-4 w-4 text-zinc-400" /> Historique des reports
        <span className="font-normal text-zinc-500">
          · {sum.postponed} report{sum.postponed > 1 ? 's' : ''}
          {sum.days ? `, +${sum.days} j au total` : ''}
          {sum.advanced ? ` · ${sum.advanced} date${sum.advanced > 1 ? 's' : ''} avancée${sum.advanced > 1 ? 's' : ''}` : ''}
        </span>
      </h2>
      <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
        {(all ? list : list.slice(0, SHOWN)).map((c) => {
          const shift = shiftOf(c);
          const title = c.kind === 'goal' ? 'Échéance de l’objectif' : idx.milestoneById[c.entityId]?.title || c.title;
          return (
            <li key={c.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
              <span className="w-20 shrink-0 pt-0.5 text-xs tabular-nums text-zinc-500">{fmt(c.at)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {c.kind === 'goal' ? <Target className="h-3.5 w-3.5 shrink-0 text-zinc-400" /> : <Flag className="h-3.5 w-3.5 shrink-0 text-zinc-400" />}
                  <span className="truncate font-medium">{title}</span>
                </div>
                {c.reason && <p className="mt-0.5 text-xs italic text-zinc-500">« {c.reason} »</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                <span className="tabular-nums text-zinc-500">{fmt(c.from)}</span>
                <ArrowRight className="h-3 w-3 text-zinc-400" />
                <span className="tabular-nums">{fmt(c.to)}</span>
                <span
                  className={cx(
                    'rounded-full px-1.5 py-0.5 font-medium tabular-nums ring-1 ring-inset',
                    shift > 0
                      ? 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30'
                      : 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30'
                  )}
                >
                  {shift > 0 ? '+' : ''}
                  {shift} j
                </span>
                <span className="w-20 text-zinc-400">{SOURCES[c.source] || ''}</span>
              </div>
            </li>
          );
        })}
      </ul>
      {list.length > SHOWN && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll((x) => !x)}>
          {all ? 'Réduire' : `Tout voir (${list.length})`}
        </Button>
      )}
    </Card>
  );
}
