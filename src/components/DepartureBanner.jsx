import { useMemo, useState } from 'react';
import { Plane, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { departureAlertOf, departureLabel, departureRisks, departureWhen } from '../lib/departures';
import { todayISO } from '../lib/dates';
import { Button, IconButton } from './ui';

const LATER_KEY = 'stepstime-departure-later';

/**
 * Alerte d'échéance avant un départ : une période commune « tâches aussi » commence bientôt (ou est en cours)
 * et des étapes / objectifs tombent pendant l'absence ou juste au retour.
 * « Ignorer » est mémorisé (synchronisé) pour ce départ et cette liste d'échéances : une nouvelle échéance réalerte.
 */
export default function DepartureBanner() {
  const { state, idx, actions } = useStore();
  const { openModal } = useUI();
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER_KEY));
  const T = todayISO();
  const cfg = departureAlertOf(state.settings);
  const risks = useMemo(() => departureRisks(state, idx, T, cfg), [state, idx, T]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = state.settings.departureDismissed || [];
  const dep = risks.find((r) => !seen.includes(r.key) && r.key !== later);
  if (!dep) return null;

  const n = dep.items.length;
  const during = dep.items.filter((x) => x.during).length;
  const ignore = () => actions.updateSettings({ departureDismissed: [...seen, dep.key].slice(-20) });
  const postpone = () => {
    sessionStorage.setItem(LATER_KEY, dep.key);
    setLater(dep.key);
  };

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
      <Plane className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56">
        <strong>
          {departureWhen(dep)} : {departureLabel(dep)}.
        </strong>{' '}
        <span className="opacity-80">
          {n === 1 ? '1 échéance tombe' : `${n} échéances tombent`}{' '}
          {during === n ? "pendant l'absence" : during === 0 ? 'juste au retour' : "pendant l'absence ou juste au retour"} : {dep.items.slice(0, 2).map((x) => x.title).join(', ')}
          {n > 2 ? '…' : ''}
        </span>
      </span>
      <Button size="sm" onClick={ignore} title="Ne plus signaler ce départ (sauf nouvelle échéance)">
        Ignorer
      </Button>
      <Button size="sm" variant="primary" onClick={() => openModal('departure', { depKey: dep.key })}>
        Ajuster les dates
      </Button>
      <IconButton title="Plus tard" onClick={postpone}>
        <X />
      </IconButton>
    </div>
  );
}
