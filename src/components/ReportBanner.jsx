import { useEffect, useMemo, useState } from 'react';
import { FileText, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { pendingReport, previousMonth } from '../lib/monthlyReport';
import { Button, IconButton } from './ui';

const LATER_KEY = 'jalons-report-later';

/**
 * Rappel de fin de mois : du 1er au 7, propose le bilan du mois écoulé tant qu'il n'a pas été ouvert.
 * Ouvre aussi le bilan quand on arrive par la notification (#/stats/report).
 */
export default function ReportBanner() {
  const { state, idx, actions } = useStore();
  const { route, navigate, openModal } = useUI();
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER_KEY));
  const rep = useMemo(() => pendingReport(state, idx), [state, idx]);

  useEffect(() => {
    if (route.view === 'stats' && route.goalId === 'report') {
      navigate('stats');
      openModal('report', { ym: previousMonth() });
    }
  }, [route, navigate, openModal]);

  if (!rep || later === rep.ym) return null;

  const postpone = () => {
    sessionStorage.setItem(LATER_KEY, rep.ym);
    setLater(rep.ym);
  };

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
      <FileText className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <strong>Votre bilan de {rep.label} est prêt.</strong> <span className="opacity-80">{rep.summary}.</span>
      </span>
      <Button size="sm" onClick={() => actions.updateSettings({ reportSeenMonth: rep.ym })} title="Ne plus proposer ce bilan">
        Ignorer
      </Button>
      <Button size="sm" variant="primary" onClick={() => openModal('report', { ym: rep.ym })}>
        <FileText className="h-3.5 w-3.5" /> Voir le bilan
      </Button>
      <IconButton title="Plus tard" onClick={postpone}>
        <X />
      </IconButton>
    </div>
  );
}
