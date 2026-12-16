// Priorités du mois : 1 à 3 intentions par mois (collection synchronisée `priorities`,
// { id, ym: 'AAAA-MM', text, goalId | null, done, order }), fixées en début de mois
// (tableau de bord ou aperçu du bilan) et rappelées dans le bilan suivant.
import { addMonths } from './stats';

export const MAX_PRIORITIES = 3;

/** Priorités d'un mois, dans l'ordre de saisie. */
export const prioritiesOf = (state, ym) =>
  (state.priorities || []).filter((p) => p.ym === ym).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

/** Priorités non tenues du mois précédent, que l'on peut reprendre. */
export const carryOver = (state, ym) => prioritiesOf(state, addMonths(ym, -1)).filter((p) => !p.done);

/** Bilan des priorités d'une liste de mois : { set, done }. */
export function prioritiesScore(state, months) {
  const list = (state.priorities || []).filter((p) => months.includes(p.ym));
  return { set: list.length, done: list.filter((p) => p.done).length };
}
