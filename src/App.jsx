import { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu, Settings, Target } from 'lucide-react';
import { UIContext, useStore } from './store/store';
import Sidebar from './components/Sidebar';
import TimerWidget from './components/TimerWidget';
import BackupBanner from './components/BackupBanner';
import SyncManager from './components/SyncManager';
import PushScheduler from './components/PushScheduler';
import ReminderManager from './components/ReminderManager';
import GoalFormModal from './components/GoalFormModal';
import MilestoneFormModal from './components/MilestoneFormModal';
import TaskFormModal from './components/TaskFormModal';
import ScheduleModal from './components/ScheduleModal';
import TimeEntryModal from './components/TimeEntryModal';
import SettingsModal from './components/SettingsModal';
import CommitmentFormModal from './components/CommitmentFormModal';
import CalendarExportModal from './components/CalendarExportModal';
import RescheduleModal from './components/RescheduleModal';
import RescheduleBanner from './components/RescheduleBanner';
import ReportBanner from './components/ReportBanner';
import ProtectionFormModal from './components/ProtectionFormModal';
import SplitModal from './components/SplitModal';
import EstimateModal from './components/EstimateModal';
import ReportModal from './components/ReportModal';
import PrioritiesModal from './components/Priorities';
import NewDateModal from './components/NewDateModal';
import Dashboard from './views/Dashboard';
import GoalsView from './views/GoalsView';
import GoalDetail from './views/GoalDetail';
import Planner from './views/Planner';
import Capacity from './views/Capacity';
import LongPlan from './views/LongPlan';
import WeeklyReview from './views/WeeklyReview';
import Habits from './views/Habits';
import Stats from './views/Stats';
import HabitFormModal from './components/HabitFormModal';

const MODALS = {
  goal: GoalFormModal,
  milestone: MilestoneFormModal,
  task: TaskFormModal,
  schedule: ScheduleModal,
  time: TimeEntryModal,
  settings: SettingsModal,
  commitment: CommitmentFormModal,
  calendar: CalendarExportModal,
  reschedule: RescheduleModal,
  protection: ProtectionFormModal,
  split: SplitModal,
  habit: HabitFormModal,
  estimate: EstimateModal,
  report: ReportModal,
  priorities: PrioritiesModal,
  newDates: NewDateModal,
};

// Retour du lien de confirmation Supabase (#access_token=… ou #error=…) : on nettoie l'adresse.
if (typeof window !== 'undefined' && /(^#|&)(access_token|error_description|error)=/.test(window.location.hash)) {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/dashboard`);
}

// Navigation par hash : #/dashboard, #/goals, #/goal/<id>, #/planner, #/capacity, #/plan
const parseHash = () => {
  const [, view = 'dashboard', goalId = null] = window.location.hash.split('/');
  return { view: ['dashboard', 'goals', 'goal', 'planner', 'habits', 'capacity', 'plan', 'review', 'stats'].includes(view) ? view : 'dashboard', goalId };
};

export default function App() {
  const { idx } = useStore();
  const [route, setRoute] = useState(parseHash);
  const [modal, setModal] = useState(null);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((view, goalId = null) => {
    window.location.hash = goalId ? `/${view}/${goalId}` : `/${view}`;
    window.scrollTo({ top: 0 });
  }, []);
  const openModal = useCallback((type, props = {}) => setModal({ type, props }), []);
  const closeModal = useCallback(() => setModal(null), []);
  const ui = useMemo(() => ({ route, navigate, openModal, closeModal }), [route, navigate, openModal, closeModal]);

  const goalMissing = route.view === 'goal' && !idx.goalById[route.goalId];
  const ModalComponent = modal ? MODALS[modal.type] : null;

  return (
    <UIContext.Provider value={ui}>
      <div className="flex h-full">
        <div className="hidden lg:block">
          <div className="sticky top-0 h-screen">
            <Sidebar />
          </div>
        </div>

        {navOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-zinc-950/40" onClick={() => setNavOpen(false)} />
            <div className="relative h-full w-64 shadow-xl">
              <Sidebar onNavigate={() => setNavOpen(false)} />
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <header className="safe-top sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-white/80 px-4 py-3 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-900/80">
            <button type="button" onClick={() => setNavOpen(true)} className="rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </button>
            <Target className="h-4 w-4 text-indigo-500" />
            <span className="flex-1 text-sm font-bold">StepsTime</span>
            <button
              type="button"
              onClick={() => openModal('settings')}
              className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              aria-label="Paramètres"
              title="Paramètres"
            >
              <Settings className="h-5 w-5" />
            </button>
          </header>

          <div className="mx-auto max-w-7xl px-4 pb-40 pt-6 sm:px-6 lg:px-8 lg:pt-8">
            <BackupBanner />
            <RescheduleBanner />
            <ReportBanner />
            {route.view === 'dashboard' && <Dashboard />}
            {route.view === 'goals' && <GoalsView />}
            {route.view === 'goal' && !goalMissing && <GoalDetail key={route.goalId} goalId={route.goalId} />}
            {route.view === 'goal' && goalMissing && <GoalsView />}
            {route.view === 'planner' && <Planner />}
            {route.view === 'capacity' && <Capacity />}
            {route.view === 'plan' && <LongPlan />}
            {route.view === 'review' && <WeeklyReview />}
            {route.view === 'habits' && <Habits />}
            {route.view === 'stats' && <Stats />}
          </div>
        </main>
      </div>

      <SyncManager />
      <PushScheduler />
      <ReminderManager />
      <TimerWidget />
      {ModalComponent && <ModalComponent {...modal.props} onClose={closeModal} />}
    </UIContext.Provider>
  );
}
