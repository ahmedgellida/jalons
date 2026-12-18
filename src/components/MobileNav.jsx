import { CalendarDays, CalendarPlus, Menu, Plus, Sun, Target } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { todayISO } from '../lib/dates';
import { cx } from './ui';

const TABS = [
  { view: 'today', label: "Aujourd'hui", icon: Sun },
  { view: 'planner', label: 'Planning', icon: CalendarDays },
  { view: 'goals', label: 'Objectifs', icon: Target, also: ['goal'] },
  // Événements : accessibles par le bouton flottant « Nouvel événement » et « Mes événements » sur Aujourd'hui.
];

/** Barre d'onglets du bas (téléphone). « Plus » ouvre le menu complet. */
export function BottomNav({ onMore }) {
  const { route, navigate } = useUI();
  const inTabs = TABS.some((t) => t.view === route.view || t.also?.includes(route.view));
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-900/95">
      <div className="mx-auto grid max-w-lg grid-cols-4">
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
 * Boutons « + » flottants : ajout rapide d'une tâche (aujourd'hui sur l'écran Aujourd'hui) et, juste au-dessus,
 * d'un événement (sauf sur la page Événements, où le bouton principal crée déjà un événement).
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
  return (
    <>
    {route.view !== 'habits' && (
      <button
        type="button"
        onClick={() => openModal('habit')}
        aria-label="Nouvel événement"
        title="Nouvel événement"
        className="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 transition-transform hover:bg-indigo-500 active:scale-95 lg:bottom-[6.5rem] lg:right-6 bottom-[calc(9.25rem+env(safe-area-inset-bottom))]"
      >
        <CalendarPlus className="h-6 w-6" />
      </button>
    )}
    <button
      type="button"
      onClick={add}
      aria-label={label}
      title={label}
      className="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 transition-transform hover:bg-indigo-500 active:scale-95 lg:bottom-6 lg:right-6 bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
    >
      <Plus className="h-6 w-6" />
    </button>
    </>
  );
}
