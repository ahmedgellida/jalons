import { useStore } from '../store/store';
import { goalColor } from './chartColors';

/**
 * Charte : chaque objectif a sa propre couleur (ordre de l'objectif, palette validée daltonisme),
 * la même partout : menu, tâches, planning, graphiques. Renvoie (goal | goalId) => couleur.
 */
export function useGoalColor() {
  const { state } = useStore();
  return (g) => goalColor(state.goals, typeof g === 'string' ? g : g?.id, state.theme);
}
