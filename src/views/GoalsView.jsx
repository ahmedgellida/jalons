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
        ? 'bg-indigo-600 text-white ring-indigo-600'
        : 'text-zinc-600 ring-zinc-200 hover:bg-zinc-100 dark:text-zinc-400 dark:ring-zinc-700 dark:hover:bg-zinc-800'
    );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:items-end">
        <div>
          {/* Téléphone : le titre est déjà dans la barre du haut. */}
          <h1 className="hidden text-2xl font-bold tracking-tight sm:block">Objectifs</h1>
          <p className="text-sm text-zinc-500 sm:mt-1">{state.goals.length} objectif(s) · personnels et professionnels</p>
        </div>
        <Button variant="primary" className="max-sm:!px-3 max-sm:!py-1.5" onClick={() => openModal('goal')}>
          <Plus className="h-4 w-4" /> Nouvel objectif
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className={cx(inputCls, 'pl-8')} placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="-mx-4 flex flex-nowrap gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:shrink-0 [&>*]:whitespace-nowrap w-full sm:w-auto">
          <button type="button" className={chip(cat === 'all')} onClick={() => setCat('all')}>Toutes</button>
          {Object.entries(CATEGORIES).map(([k, v]) => (
            <button key={k} type="button" className={chip(cat === k)} onClick={() => setCat(k)}>{v.label}</button>
          ))}
        </div>
        <div className="grid w-full grid-cols-2 items-center gap-2 sm:ml-auto sm:flex sm:w-auto">
          <select className={cx(inputCls, 'sm:w-auto')} value={health} onChange={(e) => setHealth(e.target.value)}>
            <option value="all">Tous les états</option>
            {Object.entries(HEALTH).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select className={cx(inputCls, 'sm:w-auto')} value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>Trier : {v.label}</option>
            ))}
          </select>
        </div>
      </div>

      {list.length ? (
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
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
