// Rappel de revue hebdomadaire : au jour et à l'heure choisis (dimanche 19:00 par défaut), si la revue
// de la semaine n'est pas enregistrée ; le lundi matin, rattrapage pour la semaine écoulée.
// Le réglage est synchronisé (settings.reviewReminder) ; la notification passe par les rappels de l'appareil.
import { addDays, startOfWeek, timeToMin, todayISO } from './dates';
import { weekdayOf } from './capacity';
import { reviewId, weekReview } from './review';
import { prioritiesOf } from './priorities';
import { monthOf } from './stats';

export const DEFAULT_REVIEW_REMINDER = { enabled: true, day: 6, time: '19:00' };
export const reviewReminderOf = (settings) => ({ ...DEFAULT_REVIEW_REMINDER, ...(settings?.reviewReminder || {}) });

/**
 * Revue à rappeler maintenant, ou null : { week, late, title, body }.
 * - semaine en cours : à partir du jour et de l'heure choisis, jusqu'à dimanche soir ;
 * - semaine écoulée (late) : le lundi, à partir de catchUpTime (heure du résumé du matin).
 * Rien sans objectif, ou si la revue de cette semaine est déjà enregistrée.
 */
export function pendingReview(state, idx, now = new Date(), catchUpTime = '08:00') {
  const rr = reviewReminderOf(state.settings);
  if (!rr.enabled || !state.goals.length) return null;
  const today = todayISO();
  const wd = weekdayOf(today);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const done = (week) => (state.reviews || []).some((r) => r.id === reviewId(week) || r.weekStart === week);

  let week = null;
  let late = false;
  const cur = startOfWeek(today);
  if ((wd > rr.day || (wd === rr.day && nowMin >= timeToMin(rr.time))) && !done(cur)) week = cur;
  else if (wd === 0 && nowMin >= timeToMin(catchUpTime) && !done(addDays(cur, -7))) {
    week = addDays(cur, -7);
    late = true;
  }
  if (!week) return null;

  const r = weekReview(state, idx, week, today);
  const months = [...new Set([monthOf(week), monthOf(addDays(week, 6))])];
  const openPrios = months.flatMap((ym) => prioritiesOf(state, ym)).filter((p) => !p.done).length;
  const body = [
    '15 minutes pour faire le point',
    openPrios ? `${openPrios} priorité${openPrios > 1 ? 's' : ''} du mois à revoir` : null,
    r.unfinished.length ? `${r.unfinished.length} tâche${r.unfinished.length > 1 ? 's' : ''} non terminée${r.unfinished.length > 1 ? 's' : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    week,
    late,
    title: late ? 'Revue de la semaine dernière à faire' : "C'est l'heure de votre revue hebdomadaire",
    body,
  };
}
