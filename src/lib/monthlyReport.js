// Rappel de fin de mois : le bilan du mois écoulé est proposé pendant les premiers jours du mois suivant,
// jusqu'à ce qu'il soit ouvert (sur n'importe quel appareil : la date de lecture est synchronisée).
import { fmtMinutes, todayISO } from './dates';
import { addMonths, monthLabel, monthOf, monthStats } from './stats';

/** Le rappel reste proposé du 1er au REPORT_DAYS du mois. */
export const REPORT_DAYS = 7;

/** Mois précédant celui de `today` (AAAA-MM). */
export const previousMonth = (today = todayISO()) => addMonths(monthOf(today), -1);

/**
 * Bilan à proposer maintenant, ou null : rappel désactivé, après le 7, bilan déjà ouvert,
 * ou mois écoulé sans aucune activité (ni temps, ni tâche terminée, ni habitude cochée).
 */
export function pendingReport(state, idx, today = todayISO()) {
  if (state.settings?.reportReminder === false) return null;
  if (Number(today.slice(8, 10)) > REPORT_DAYS) return null;
  const ym = previousMonth(today);
  if ((state.settings?.reportSeenMonth || '') >= ym) return null;
  const m = monthStats(state, idx, ym, today);
  const habitDays = (state.habitLogs || []).some((l) => l.date?.startsWith(ym));
  if (!m.total && !m.tasksDone && !habitDays) return null;
  return { ym, label: monthLabel(ym), stats: m, summary: reportSummary(m) };
}

/** Résumé en une ligne : « 22 h 30 investies · 18 tâches terminées · habitudes 86 % ». */
export function reportSummary(m) {
  return [
    m.total ? `${fmtMinutes(m.total)} investies` : null,
    `${m.tasksDone} tâche${m.tasksDone > 1 ? 's' : ''} terminée${m.tasksDone > 1 ? 's' : ''}`,
    m.habitRate != null ? `habitudes ${m.habitRate} %` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
