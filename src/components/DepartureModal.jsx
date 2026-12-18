import { useMemo, useState } from 'react';
import { CalendarClock, Flag, Plane, Target } from 'lucide-react';
import { useStore } from '../store/store';
import { departureAlertOf, departureLabel, departureProposals, departureRisks, departureWhen } from '../lib/departures';
import { announceReschedule } from '../lib/rescheduleEvents';
import { diffDays, fmtDate, fmtMinutes, todayISO } from '../lib/dates';
import { Button, EmptyState, Modal, cx, inputCls } from './ui';

const fmt = (d) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });

/** Échéances d'un départ : garder, avancer avant le départ ou reporter après le retour. */
export default function DepartureModal({ depKey, onClose }) {
  const { state, idx, actions } = useStore();
  const T = todayISO();
  const cfg = departureAlertOf(state.settings);
  // Calcul unique à l'ouverture (simulation du plan coûteuse ; les dates ne bougent pas pendant la saisie).
  const { dep, items } = useMemo(() => {
    const all = departureRisks(state, idx, T, cfg);
    const d = all.find((r) => r.key === depKey) || all[0];
    return { dep: d, items: d ? departureProposals(state, idx, d, T, cfg) : [] };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [rows, setRows] = useState(() =>
    Object.fromEntries(items.map((p) => [p.key, p.status === 'after' ? { on: true, date: p.proposed } : { on: false, date: p.date }]))
  );
  const setRow = (k, patch) => setRows((r) => ({ ...r, [k]: { ...r[k], ...patch } }));
  const chosen = items.filter((p) => rows[p.key].on && rows[p.key].date && rows[p.key].date !== p.date);

  const apply = () => {
    const meta = { source: 'proposal', reason: `Absence : ${dep.label}` };
    const undo = { milestones: {}, goals: {} };
    for (const p of chosen) {
      const date = rows[p.key].date;
      if (p.kind === 'milestone') {
        undo.milestones[p.id] = p.date;
        actions.updateMilestone(p.id, { targetDate: date }, meta);
      } else {
        undo.goals[p.id] = p.date;
        actions.updateGoal(p.id, { deadline: date }, meta);
      }
    }
    // Ce départ est traité : ne plus l'annoncer pour cette liste d'échéances.
    actions.updateSettings({ departureDismissed: [...(state.settings.departureDismissed || []), dep.key].slice(-20) });
    if (chosen.length) announceReschedule({ kind: 'dates', count: chosen.length, undo, auto: false });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Échéances autour de votre départ"
      width="max-w-2xl"
      footer={
        <>
          <Button onClick={onClose}>Plus tard</Button>
          <Button variant="primary" onClick={apply} disabled={!dep}>
            <CalendarClock className="h-4 w-4" /> {chosen.length ? `Appliquer (${chosen.length})` : 'Garder les dates'}
          </Button>
        </>
      }
    >
      {!dep ? (
        <EmptyState icon={Plane} title="Rien à ajuster" text="Aucune échéance ne tombe pendant une absence prévue ni juste au retour." />
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">
            <Plane className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>
                {departureWhen(dep)} : {departureLabel(dep)}.
              </strong>{' '}
              Aucune tâche n'est planifiée pendant l'absence. Le plan indique pour chaque échéance si le travail restant tient avant le départ.
            </span>
          </div>
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {items.map((p) => {
              const row = rows[p.key];
              const Icon = p.kind === 'milestone' ? Flag : Target;
              const shift = row.date ? diffDays(p.date, row.date) : 0;
              return (
                <li key={p.key} className="space-y-2 p-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 accent-indigo-600"
                      checked={row.on}
                      onChange={(e) => setRow(p.key, { on: e.target.checked })}
                      aria-label={`Changer la date de ${p.title}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-medium">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate">{p.title}</span>
                      </div>
                      <div className="text-xs text-zinc-500">
                        {p.kind === 'milestone' ? `Étape de « ${p.goalTitle} »` : 'Objectif'} · prévue le {fmt(p.date)} ({p.during ? "pendant l'absence" : 'juste au retour'})
                        {p.remainingMin ? ` · reste ~${fmtMinutes(p.remainingMin)}` : ''}
                      </div>
                      <div
                        className={cx(
                          'mt-1 text-xs',
                          p.status === 'after' ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                        )}
                      >
                        {p.status === 'free' && 'Tout le travail est fait : pensez à valider avant de partir.'}
                        {p.status === 'before' && `Le travail restant est planifié avant le départ (fin prévue le ${fmt(p.end)}). Vous pouvez garder la date ou l'avancer à la veille du départ.`}
                        {p.status === 'after' &&
                          (p.end
                            ? `Le travail ne tient pas avant le départ (fin projetée le ${fmt(p.end)}) : report proposé après le retour.`
                            : 'Le travail ne tient pas avant le départ : report proposé après le retour.')}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-7">
                    {p.eve >= T && (
                      <Button size="sm" variant={row.on && row.date === p.eve ? 'primary' : 'secondary'} onClick={() => setRow(p.key, { on: true, date: p.eve })}>
                        Avant le départ ({fmtDate(p.eve, { day: 'numeric', month: 'short' })})
                      </Button>
                    )}
                    {p.status === 'after' && (
                      <Button size="sm" variant={row.on && row.date === p.proposed ? 'primary' : 'secondary'} onClick={() => setRow(p.key, { on: true, date: p.proposed })}>
                        Après le retour ({fmtDate(p.proposed, { day: 'numeric', month: 'short' })})
                      </Button>
                    )}
                    <input
                      type="date"
                      className={cx(inputCls, 'w-auto')}
                      value={row.date || ''}
                      min={T}
                      onChange={(e) => setRow(p.key, { on: true, date: e.target.value })}
                      aria-label="Autre date"
                    />
                    {row.on && shift !== 0 && (
                      <span className="text-xs text-zinc-500">
                        {shift > 0 ? `+${shift}` : shift} j
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-zinc-500">Les changements sont enregistrés dans l'historique des reports (motif : « Absence : {dep.label} ») et peuvent être annulés.</p>
        </div>
      )}
    </Modal>
  );
}
