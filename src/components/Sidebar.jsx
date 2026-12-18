import { BarChart3, CalendarDays, Cloud, CloudOff, Hourglass, RefreshCw, Moon, Settings, Sun, SunMedium } from 'lucide-react';
import LogoMark from './Logo';
import { useStore, useUI } from '../store/store';
import { cx } from './ui';
import InstallApp from './InstallApp';
import { useSyncStatus } from './SyncSection';
import { AccountChip } from './Account';

const NAV = [
  { view: 'today', label: "Aujourd'hui", icon: SunMedium },
  { view: 'planner', label: 'Planning', icon: CalendarDays },
  // Événements : retirés du menu (bouton « + » flottant « Nouvel événement », lien « Mes événements » sur Aujourd'hui).
  { view: 'capacity', label: 'Solde-time', icon: Hourglass },
  // Vue d'ensemble, Plan long terme et Revue hebdo : retirés du menu (liens en bas de la page Aujourd'hui).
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

/** Menu de gauche : Aujourd'hui, Planning, Solde-time, Statistiques. */
export default function Sidebar({ onNavigate }) {
  const { state, actions } = useStore();
  const { route, navigate, openModal } = useUI();
  const go = (view, id) => {
    navigate(view, id);
    onNavigate?.();
  };

  return (
    <aside className="safe-top flex h-full w-64 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <LogoMark />
        <div>
          <div className="font-display text-[15px] font-bold tracking-tight">StepsTime</div>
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
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25'
                  : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* « Mes objectifs » retiré du menu : page Objectifs par le bouton « Mes objectifs » d'Aujourd'hui et le bouton flottant « Nouvel objectif ». */}
      <div className="flex-1" />

      <InstallApp />
      <div className="safe-bottom flex items-center gap-1 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={actions.toggleTheme}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm font-medium text-zinc-600 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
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
