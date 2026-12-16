// Historique des reports (collection synchronisée `dateChanges`) :
// { id, kind: 'milestone' | 'goal', entityId, goalId, title, from, to, at, source: 'manual' | 'proposal', reason }.
import { diffDays } from './dates';

export const SOURCES = { manual: 'à la main', proposal: 'proposition' };

/** Décalage en jours (positif = repoussée, négatif = avancée). */
export const shiftOf = (c) => diffDays(c.from, c.to);

const byRecent = (a, b) => b.at.localeCompare(a.at) || (b.updatedAt || 0) - (a.updatedAt || 0);

/** Changements d'un objectif et de ses étapes, du plus récent au plus ancien. */
export const changesOfGoal = (state, goalId) => (state.dateChanges || []).filter((c) => c.goalId === goalId).sort(byRecent);

/** Changements datés dans [first, last]. */
export const changesBetween = (state, first, last) => (state.dateChanges || []).filter((c) => c.at >= first && c.at <= last).sort(byRecent);

/** Nombre de reports (dates repoussées) d'une étape ou d'un objectif. */
export const postponeCount = (state, entityId) => (state.dateChanges || []).filter((c) => c.entityId === entityId && shiftOf(c) > 0).length;

/** Synthèse : { postponed, advanced, days (jours ajoutés au total) }. */
export function changesSummary(list) {
  const postponed = list.filter((c) => shiftOf(c) > 0);
  return {
    postponed: postponed.length,
    advanced: list.filter((c) => shiftOf(c) < 0).length,
    days: postponed.reduce((s, c) => s + shiftOf(c), 0),
  };
}
