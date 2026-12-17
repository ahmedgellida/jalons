import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, CalendarCheck, Gauge, Scissors, ShieldCheck, Undo2, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { effectiveProtections } from '../lib/capacity';
import { movesToPatches, overdueTasks, protectedConflicts, reschedule } from '../lib/reschedule';
import { announceReschedule, onReschedule } from '../lib/rescheduleEvents';
import { buildSplit, splitCandidates } from '../lib/split';
import { autoDue, buildAdjust, calibrate, proposals } from '../lib/estimates';
import { fmtMinutes, todayISO } from '../lib/dates';
import { Button, IconButton } from './ui';

const signature = (protections = []) =>
  JSON.stringify(protections.map(({ id, kind, days, from, to, allDay, start, end }) => [id, kind, days, from, to, allDay, start, end]));

/**
 * Tâches en retard et tâches posées sur un temps protégé.
 * Mode « ask » : bandeau + aperçu. Mode « auto » : les retards sont replanifiés dès l'ouverture,
 * et un temps protégé ajouté ou modifié est libéré aussitôt ; chaque fois avec « Annuler ».
 */
export default function RescheduleBanner() {
  const { state, idx, actions } = useStore();
  const { openModal, navigate } = useUI();
  const mode = state.settings.reschedule || 'ask';
  const [tick, setTick] = useState(0);
  const [done, setDone] = useState(null); // { count, undo, auto, kind }
  const [dismissed, setDismissed] = useState({});
  const [paused, setPaused] = useState(false); // après « Annuler », plus d'automatique jusqu'au prochain lancement
  const ref = useRef({ state, idx });
  ref.current = { state, idx };

  // Les tâches du jour deviennent « manquées » au fil des heures.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => onReschedule(setDone), []);

  const overdue = useMemo(() => overdueTasks(state, idx), [state, idx, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const conflicts = useMemo(() => protectedConflicts(state), [state, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const longOnes = useMemo(() => splitCandidates(state, idx), [state, idx]);
  const longSig = longOnes.map((c) => c.task.id).join();

  // Découpage automatique (réglage autoSplit), sur l'appareil affiché uniquement.
  useEffect(() => {
    if (!state.settings.autoSplit || paused || !longOnes.length || document.visibilityState !== 'visible') return;
    const { state: s, idx: i } = ref.current;
    const items = splitCandidates(s, i);
    if (!items.length) return;
    const res = buildSplit(s, i, items);
    actions.applySplit(res);
    announceReschedule({ kind: 'split', count: items.length, undo: res.undo, auto: true });
  }, [state.settings.autoSplit, paused, longSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAuto = (kind) => {
    const { state: s, idx: i } = ref.current;
    const { moves } = kind === 'protected' ? reschedule(s, i, new Date(), { tasks: protectedConflicts(s) }) : reschedule(s, i);
    if (!moves.length) return;
    const { apply, undo } = movesToPatches(moves);
    actions.bulkUpdateTasks(apply);
    announceReschedule({ count: moves.length, undo, auto: true, kind });
  };

  // Ajustement hebdomadaire des estimations (réglage autoEstimate).
  useEffect(() => {
    if (paused || !autoDue(state.settings) || document.visibilityState !== 'visible') return;
    const { state: s, idx: i } = ref.current;
    const list = proposals(s, i, calibrate(s, i));
    actions.updateSettings({ estimateAdjustedAt: todayISO() });
    if (!list.length) return;
    const res = buildAdjust(s, i, list);
    actions.bulkUpdateTasks(res.apply);
    announceReschedule({ kind: 'estimate', count: res.count, undo: res.undo, auto: true, added: res.added, moved: res.moved });
  }, [state.settings.autoEstimate, state.settings.estimateAdjustedAt, paused, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Retards : seulement sur l'appareil utilisé (page visible), pour éviter deux replanifications concurrentes.
  useEffect(() => {
    if (mode !== 'auto' || paused || !overdue.length || document.visibilityState !== 'visible') return;
    runAuto('late');
  }, [mode, paused, overdue.length, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Temps protégés : quand une protection est ajoutée ou modifiée (ici ou sur un autre appareil).
  const sig = signature(effectiveProtections(state));
  const prevSig = useRef(sig);
  useEffect(() => {
    if (prevSig.current === sig) return;
    prevSig.current = sig;
    setDismissed((d) => ({ ...d, protected: false }));
    if (mode === 'auto' && !paused && document.visibilityState === 'visible' && protectedConflicts(ref.current.state).length) runAuto('protected');
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done?.kind === 'dates') {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <CalendarCheck className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-56">
          {done.count} date{done.count > 1 ? 's' : ''} cible{done.count > 1 ? 's' : ''} mise{done.count > 1 ? 's' : ''} à jour. Relancez le plan pour reprogrammer les tâches en
          conséquence.
        </span>
        <Button
          size="sm"
          onClick={() => {
            for (const [id, date] of Object.entries(done.undo.milestones)) actions.updateMilestone(id, { targetDate: date }, { source: 'undo' });
            for (const [id, date] of Object.entries(done.undo.goals)) actions.updateGoal(id, { deadline: date }, { source: 'undo' });
            setDone(null);
          }}
        >
          <Undo2 className="h-3.5 w-3.5" /> Annuler
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            navigate('plan');
            setDone(null);
          }}
        >
          Relancer le plan
        </Button>
        <IconButton title="Fermer" onClick={() => setDone(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  if (done?.kind === 'estimate') {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <Gauge className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-56">
          Estimations de {done.count} tâche{done.count > 1 ? 's' : ''} ajustées{done.auto ? ' automatiquement' : ''} selon votre temps réel (
          {done.added >= 0 ? '+' : '−'}
          {fmtMinutes(Math.abs(done.added))} au total)
          {done.moved ? `, ${done.moved} déplacée${done.moved > 1 ? 's' : ''} faute de place` : ''}.
        </span>
        <Button
          size="sm"
          onClick={() => {
            actions.bulkUpdateTasks(done.undo);
            setPaused(true);
            setDone(null);
          }}
        >
          <Undo2 className="h-3.5 w-3.5" /> Annuler
        </Button>
        <IconButton title="Fermer" onClick={() => setDone(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  if (done?.kind === 'split') {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <Scissors className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 basis-56">
          {done.count} tâche{done.count > 1 ? 's' : ''} découpée{done.count > 1 ? 's' : ''} en sessions{done.auto ? ' automatiquement' : ''} ; les parties sont placées
          sur vos prochains créneaux libres.
        </span>
        <Button
          size="sm"
          onClick={() => {
            actions.undoSplit(done.undo);
            setPaused(true);
            setDone(null);
          }}
        >
          <Undo2 className="h-3.5 w-3.5" /> Annuler
        </Button>
        <IconButton title="Fermer" onClick={() => setDone(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  if (done) {
    const prot = done.kind === 'protected';
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        {prot ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <CalendarClock className="h-4 w-4 shrink-0" />}
        <span className="min-w-0 flex-1 basis-56">
          {done.count} tâche{done.count > 1 ? 's' : ''} {prot ? 'retirée' : 'en retard replanifiée'}
          {done.count > 1 ? 's' : ''}
          {prot ? ' du temps protégé' : ''}
          {done.auto ? ' automatiquement' : ''} vers vos prochains créneaux libres.
        </span>
        <Button
          size="sm"
          onClick={() => {
            actions.bulkUpdateTasks(done.undo);
            setPaused(true);
            setDone(null);
          }}
        >
          <Undo2 className="h-3.5 w-3.5" /> Annuler
        </Button>
        <IconButton title="Fermer" onClick={() => setDone(null)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  const s = (n) => (n > 1 ? 's' : '');
  const splitBanner = longOnes.length > 0 && !dismissed.split && (!state.settings.autoSplit || paused) && (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <Scissors className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56">
        {longOnes.length} tâche{s(longOnes.length)} trop longue{s(longOnes.length)} ou souvent reportée{s(longOnes.length)} : découpez-la{longOnes.length > 1 ? 's' : ''} en sessions.
      </span>
      <Button size="sm" variant="primary" onClick={() => openModal('split')}>
        Découper…
      </Button>
      <IconButton title="Plus tard" onClick={() => setDismissed((d) => ({ ...d, split: true }))}>
        <X className="h-4 w-4" />
      </IconButton>
    </div>
  );
  if (mode === 'off') return splitBanner || null;
  const autoActive = mode === 'auto' && !paused;
  return (
    <>
      {splitBanner}
      {conflicts.length > 0 && !dismissed.protected && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 basis-56">
            {conflicts.length} tâche{s(conflicts.length)} programmée{s(conflicts.length)} sur un temps protégé
            {autoActive ? ` sans autre créneau assez long.` : '.'}
          </span>
          <Button size="sm" variant="primary" onClick={() => openModal('reschedule', { kind: 'protected' })}>
            Libérer…
          </Button>
          <IconButton title="Plus tard" onClick={() => setDismissed((d) => ({ ...d, protected: true }))}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
      {overdue.length > 0 && !dismissed.late && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <CalendarClock className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 basis-56">
            {overdue.length} tâche{s(overdue.length)} en retard
            {autoActive ? ` sans créneau assez long pour être replanifiée${s(overdue.length)} automatiquement.` : '.'}
          </span>
          <Button size="sm" variant="primary" onClick={() => openModal('reschedule')}>
            {autoActive ? 'Voir' : 'Replanifier…'}
          </Button>
          <IconButton title="Plus tard" onClick={() => setDismissed((d) => ({ ...d, late: true }))}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      )}
    </>
  );
}
