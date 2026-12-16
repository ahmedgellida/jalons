import { useState } from 'react';
import { Plus, Search, Target } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES, HEALTH, PRIORITIES } from '../lib/constants';
import { Button, EmptyState, cx, inputCls } from '../components/ui';
import GoalCard from '../components/GoalCard';

const SORTS = {
  deadline: { label: 'Échéance', fn: (a, b) => a.goal.deadline.localeCompare(b.goal.deadline) },
  progress: { label: 'Progression', fn: (a, b) => b.stats.progress - a.stats.progress },
  priority: { label: 'Priorité', fn: (a, b) => PRIORITIES[b.goal.priority].rank - PRIORITIES[a.goal.priority].rank },
};

export default function GoalsView() {
  const { state, idx } = useStore();
  const { openModal } = useUI();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [health, setHealth] = useState('all');
  const [sort, setSort] = useState('deadline');

  const list = state.goals
    .map((goal) => ({ goal, stats: idx.goalStats[goal.id] }))
    .filter(({ goal, stats }) =>
      (cat === 'all' || goal.category === cat) &&
      (health === 'all' || stats.health === health) &&
      (!q || `${goal.title} ${goal.description}`.toLowerCase().includes(q.toLowerCase()))
    )
    .sort(SORTS[sort].fn);

  const chip = (active) =>
    cx(
      'rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition',
      active
        ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:ring-zinc-100'
        : 'text-zinc-600 ring-zinc-200 hover:bg-zinc-100 dark:text-zinc-400 dark:ring-zinc-700 dark:hover:bg-zinc-800'
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Objectifs</h1>
          <p className="mt-1 text-sm text-zinc-500">{state.goals.length} objectif(s) · personnels et professionnels</p>
        </div>
        <Button variant="primary" onClick={() => openModal('goal')}>
          <Plus className="h-4 w-4" /> Nouvel objectif
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className={cx(inputCls, 'pl-8')} placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={chip(cat === 'all')} onClick={() => setCat('all')}>Toutes</button>
          {Object.entries(CATEGORIES).map(([k, v]) => (
            <button key={k} type="button" className={chip(cat === k)} onClick={() => setCat(k)}>{v.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <select className={cx(inputCls, 'w-auto')} value={health} onChange={(e) => setHealth(e.target.value)}>
            <option value="all">Tous les états</option>
            {Object.entries(HEALTH).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select className={cx(inputCls, 'w-auto')} value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>Trier : {v.label}</option>
            ))}
          </select>
        </div>
      </div>

      {list.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ goal }) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Target}
          title={state.goals.length ? 'Aucun objectif ne correspond aux filtres' : 'Aucun objectif'}
          action={!state.goals.length && <Button variant="primary" onClick={() => openModal('goal')}>Créer un objectif</Button>}
        />
      )}
    </div>
  );
}
