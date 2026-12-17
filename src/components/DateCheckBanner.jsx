import { useState } from 'react';
import { CalendarCheck, X } from 'lucide-react';
import { useStore } from '../store/store';
import { checkPatch, checkWhen, datesToCheck } from '../lib/dateChecks';
import { fmtDate, todayISO } from '../lib/dates';
import { Button, IconButton } from './ui';

const LATER_KEY = 'stepstime-datecheck-later';

/**
 * Alerte « vérifiez la date » : une fête religieuse, le début du Ramadan ou des congés scolaires encore estimés
 * commencent dans les 3 prochains jours. Décaler d'un jour ou confirmer directement ; « Plus tard » : jusqu'à
 * la prochaine ouverture de l'application.
 */
export default function DateCheckBanner() {
  const { state, actions } = useStore();
  const [later, setLater] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(LATER_KEY)) || [];
    } catch {
      return [];
    }
  });
  const x = datesToCheck(state.settings, todayISO()).find((d) => !later.includes(d.id));
  if (!x) return null;

  const apply = (d) => actions.updateSettings(checkPatch(state.settings, x, d));
  const postpone = () => {
    const next = [...later, x.id];
    sessionStorage.setItem(LATER_KEY, JSON.stringify(next));
    setLater(next);
  };
  const range = x.to !== x.from ? ` → ${fmtDate(x.to, { weekday: 'short', day: 'numeric', month: 'short' })}` : '';

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
      <CalendarCheck className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56">
        <strong>
          {x.label} {checkWhen(x)}
          {range}
        </strong>{' '}
        <span className="opacity-80">
          : date estimée{x.shift ? ` (décalée de ${x.shift > 0 ? '+' : ''}${x.shift} j)` : ''}. Vérifiez l’annonce officielle{x.canShift ? ', puis confirmez ou décalez d’un jour.' : ', puis confirmez.'}
        </span>
      </span>
      {x.canShift && (
        <>
          <Button size="sm" onClick={() => apply(-1)} title="Un jour plus tôt">
            −1 j
          </Button>
          <Button size="sm" onClick={() => apply(1)} title="Un jour plus tard">
            +1 j
          </Button>
        </>
      )}
      <Button size="sm" variant="primary" onClick={() => apply(0)} title="La date affichée est la date officielle">
        Date confirmée
      </Button>
      <IconButton title="Plus tard" onClick={postpone}>
        <X />
      </IconButton>
    </div>
  );
}
