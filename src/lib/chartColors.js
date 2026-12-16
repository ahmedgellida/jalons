// Palette catégorielle validée (lisibilité daltonisme) — couleur attribuée selon l'ordre
// de l'objectif (jamais selon son rang dans un graphique), avec une variante pour le mode sombre.
const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

/** Couleurs de séries dans l'ordre fixe de la palette (pour des séries qui ne sont pas des objectifs). */
export const seriesColor = (i, theme) => (theme === 'dark' ? DARK : LIGHT)[i];

export const OTHER_COLOR = { light: '#a1a1aa', dark: '#71717a' };

export function goalColor(goals, goalId, theme) {
  const i = goals.findIndex((g) => g.id === goalId);
  const pal = theme === 'dark' ? DARK : LIGHT;
  return i >= 0 && i < pal.length ? pal[i] : OTHER_COLOR[theme === 'dark' ? 'dark' : 'light'];
}

export const chartTheme = (theme) =>
  theme === 'dark'
    ? { grid: '#27272a', axis: '#71717a', text: '#d4d4d8', tooltipBg: '#18181b', tooltipBorder: '#3f3f46', estimate: '#52525b', actual: '#338ced', cursor: 'rgba(255,255,255,0.04)' }
    : { grid: '#f4f4f5', axis: '#a1a1aa', text: '#3f3f46', tooltipBg: '#ffffff', tooltipBorder: '#e4e4e7', estimate: '#d4d4d8', actual: '#257de0', cursor: 'rgba(0,0,0,0.03)' };
