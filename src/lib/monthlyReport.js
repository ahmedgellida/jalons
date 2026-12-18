// Rappel des bilans : le bilan du mois écoulé est proposé pendant les premiers jours du mois suivant,
// et, en janvier, celui de l'année écoulée, jusqu'à ce qu'ils soient ouverts (sur n'importe quel appareil :
// les dates de lecture sont synchronisées).
import { fmtMinutes, todayISO } from './dates';
import { addMonths, monthLabel, monthOf, monthStats, periodStats } from './stats';

/** Le rappel reste proposé du 1er au REPORT_DAYS du mois. */
export const REPORT_DAYS = 7;

/** Mois précédant celui de `today` (AAAA-MM). */
export const previousMonth = (today = todayISO()) => addMonths(monthOf(today), -1);

const hasActivity = (state, s, prefix) => s.total || s.tasksDone || (state.habitLogs || []).some((l) => l.date?.startsWith(prefix));

/**
 * Bilans à proposer maintenant, ou null : { month: {ym, label, summary} | null, year: {year, label, summary} | null }.
 * Rien si le rappel est désactivé, après le 7, si le bilan a déjà été ouvert ou si la période n'a eu aucune activité
 * (ni temps, ni tâche terminée, ni habitude cochée).
 */
export function pendingReport(state, idx, today = todayISO()) {
  if (state.settings?.reportReminder === false) return null;
  if (Number(today.slice(8, 10)) > REPORT_DAYS) return null;
  let month = null;
  let year = null;
  const ym = previousMonth(today);
  if ((state.settings?.reportSeenMonth || '') < ym) {
    const m = monthStats(state, idx, ym, today);
    if (hasActivity(state, m, ym)) month = { ym, label: monthLabel(ym), summary: reportSummary(m) };
  }
  if (today.slice(5, 7) === '01') {
    const y = Number(today.slice(0, 4)) - 1;
    if ((state.settings?.reportSeenYear || 0) < y) {
      const s = periodStats(state, idx, `${y}-01-01`, `${y}-12-31`, today);
      if (hasActivity(state, s, String(y))) year = { year: y, label: String(y), summary: reportSummary(s) };
    }
  }
  return month || year ? { month, year } : null;
}

/** Résumé en une ligne : « 22 h 30 investies · 18 tâches terminées · habitudes 86 % ». */
export function reportSummary(m) {
  return [
    m.total ? `${fmtMinutes(m.total)} investies` : null,
    `${m.tasksDone} tâche${m.tasksDone > 1 ? 's' : ''} terminée${m.tasksDone > 1 ? 's' : ''}`,
    m.habitRate != null ? `événements ${m.habitRate} %` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Titre commun au bandeau et à la notification. */
export function pendingTitle(p) {
  if (p.month && p.year) return `Vos bilans de ${p.month.label} et de l'année ${p.year.label} sont prêts`;
  if (p.year) return `Votre bilan de l'année ${p.year.label} est prêt`;
  return `Votre bilan de ${p.month.label} est prêt`;
}
