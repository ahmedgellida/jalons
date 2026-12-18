import { CalendarDays, CalendarPlus, Menu, Plus, Sun, Target } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { todayISO } from '../lib/dates';
import { cx } from './ui';

const TABS = [
  { view: 'today', label: "Aujourd'hui", icon: Sun },
  { view: 'planner', label: 'Planning', icon: CalendarDays },
  // Objectifs : « Mes objectifs » dans le menu Plus, bouton flottant « Nouvel objectif ».
  // Événements : accessibles par le bouton flottant « Nouvel événement » et « Mes événements » sur Aujourd'hui.
];

/** Barre d'onglets du bas (téléphone). « Plus » ouvre le menu complet. */
export function BottomNav({ onMore }) {
  const { route, navigate } = useUI();
  const inTabs = TABS.some((t) => t.view === route.view || t.also?.includes(route.view));
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-900/95">
      <div className="mx-auto grid max-w-lg grid-cols-3">
        {TABS.map(({ view, label, icon: Icon, also }) => {
          const active = route.view === view || also?.includes(route.view);
          return (
            <button
              key={view}
              type="button"
              onClick={() => {
                navigate(view);
              }}
              className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', active ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-500')}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className={cx('h-5 w-5', active && 'stroke-[2.4]')} />
              {label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', !inTabs ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-500')}
        >
          <Menu className="h-5 w-5" />
          Plus
        </button>
      </div>
    </nav>
  );
}

/**
 * Boutons « + » flottants, empilés en bas à droite : le principal (tâche ; objectif sur la page Objectifs,
 * événement sur la page Événements) et, au-dessus, « Nouvel événement » et « Nouvel objectif »
 * (masqués quand le bouton principal fait déjà la même chose).
 */
export function Fab() {
  const { state } = useStore();
  const { route, openModal } = useUI();
  if (state.activeTimer) return null; // le chronomètre occupe déjà ce coin
  const add = () => {
    if (route.view === 'goals') return openModal('goal');
    if (route.view === 'habits') return openModal('habit');
    openModal('task', { defaults: route.view === 'today' ? { date: todayISO() } : route.view === 'goal' ? { goalId: route.goalId } : {} });
  };
  const label = route.view === 'goals' ? 'Nouvel objectif' : route.view === 'habits' ? 'Nouvel événement' : 'Nouvelle tâche';
  const extras = [
    route.view !== 'habits' && { key: 'habit', label: 'Nouvel événement', icon: CalendarPlus },
    route.view !== 'goals' && { key: 'goal', label: 'Nouvel objectif', icon: Target },
  ].filter(Boolean);
  const btn =
    'pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 transition-transform hover:bg-indigo-500 active:scale-95';
  return (
    <div className="pointer-events-none fixed right-4 z-30 flex flex-col-reverse gap-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6">
      <button type="button" onClick={add} aria-label={label} title={label} className={btn}>
        <Plus className="h-6 w-6" />
      </button>
      {extras.map(({ key, label: l, icon: Icon }) => (
        <button key={key} type="button" onClick={() => openModal(key)} aria-label={l} title={l} className={btn}>
          <span className="relative">
            <Icon className="h-6 w-6" />
            {key === 'goal' && <Plus className="absolute -right-2 -top-2 h-3.5 w-3.5 rounded-full bg-indigo-600 stroke-[3]" />}
          </span>
        </button>
      ))}
    </div>
  );
}
