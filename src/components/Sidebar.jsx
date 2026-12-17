import { BarChart3, CalendarDays, ClipboardCheck, Repeat, Cloud, CloudOff, Hourglass, RefreshCw, LayoutDashboard, Moon, Plus, Route, Settings, Sun, SunMedium, Target } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { CATEGORIES } from '../lib/constants';
import { cx } from './ui';
import InstallApp from './InstallApp';
import { useSyncStatus } from './SyncSection';
import { AccountChip } from './Account';

const NAV = [
  { view: 'today', label: "Aujourd'hui", icon: SunMedium },
  { view: 'dashboard', label: "Vue d'ensemble", icon: LayoutDashboard },
  { view: 'goals', label: 'Objectifs', icon: Target },
  { view: 'planner', label: 'Planning', icon: CalendarDays },
  { view: 'habits', label: 'Habitudes', icon: Repeat },
  { view: 'capacity', label: 'Temps disponible', icon: Hourglass },
  { view: 'plan', label: 'Plan long terme', icon: Route },
  { view: 'review', label: 'Revue hebdo', icon: ClipboardCheck },
  { view: 'stats', label: 'Statistiques', icon: BarChart3 },
];

function SyncIndicator({ onClick }) {
  const st = useSyncStatus();
  if (st.state === 'off') {
    return (
      <button type="button" title="Non synchronisé : cliquez pour activer la synchronisation" onClick={onClick} className="rounded-md p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
        <CloudOff className="h-4 w-4" />
      </button>
    );
  }
  const Icon = st.state === 'error' ? CloudOff : st.state === 'syncing' ? RefreshCw : Cloud;
  const title =
    st.state === 'error' ? `Synchronisation : ${st.error}` : st.state === 'syncing' ? 'Synchronisation…' : 'Synchronisé avec vos autres appareils';
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cx(
        'rounded-md p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800',
        st.state === 'error' ? 'text-red-500' : st.state === 'syncing' ? 'text-indigo-500' : 'text-emerald-500'
      )}
    >
      <Icon className={cx('h-4 w-4', st.state === 'syncing' && 'animate-spin')} />
    </button>
  );
}

export default function Sidebar({ onNavigate }) {
  const { state, idx, actions } = useStore();
  const { route, navigate, openModal } = useUI();
  const go = (view, id) => {
    navigate(view, id);
    onNavigate?.();
  };

  return (
    <aside className="safe-top flex h-full w-64 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
          <Target className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight">StepsTime</div>
          <div className="text-[11px] text-zinc-500">Objectifs · étapes · temps</div>
        </div>
      </div>
      <div className="px-4 pb-3">
        <AccountChip className="w-full justify-center" />
      </div>

      <nav className="space-y-0.5 px-3">
        {NAV.map(({ view, label, icon: Icon }) => {
          const active = route.view === view || (view === 'goals' && route.view === 'goal');
          return (
            <button
              key={view}
              type="button"
              onClick={() => go(view)}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 flex items-center justify-between px-5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Mes objectifs</span>
        <button
          type="button"
          title="Nouvel objectif"
          onClick={() => {
            openModal('goal');
            onNavigate?.();
          }}
          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-1.5 flex-1 space-y-0.5 overflow-y-auto px-3">
        {state.goals.map((g) => {
          const active = route.view === 'goal' && route.goalId === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => go('goal', g.id)}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
                active
                  ? 'bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
              )}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORIES[g.category]?.color }} />
              <span className="min-w-0 flex-1 truncate">{g.title}</span>
              <span className="text-[11px] tabular-nums text-zinc-400">{idx.goalStats[g.id].progress}%</span>
            </button>
          );
        })}
        {state.goals.length === 0 && <p className="px-2.5 py-1.5 text-xs text-zinc-400">Aucun objectif.</p>}
      </div>

      <InstallApp />
      <div className="safe-bottom flex items-center gap-1 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={actions.toggleTheme}
          className="flex flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          {state.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {state.theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
        </button>
        <SyncIndicator
          onClick={() => {
            onNavigate?.();
            openModal('settings');
          }}
        />
        <button
          type="button"
          title="Paramètres"
          aria-label="Paramètres"
          onClick={() => {
            onNavigate?.();
            openModal('settings');
          }}
          className="rounded-md p-2.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>
    </aside>
  );
}
