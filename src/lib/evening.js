// Résumé du soir : ce qui a été fait aujourd'hui, ce qui reste, et le programme de demain.
// Envoyé à l'heure choisie (21:00 par défaut) en notification locale et en rappel serveur (application fermée).
import { addDays, fmtMinutes } from './dates';
import { minutesBetween } from './calc';

const open = (t) => t.status !== 'done' && t.status !== 'postponed';
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const list = (arr) => arr.slice(0, 3).map((t) => t.title).join(', ') + (arr.length > 3 ? ` +${arr.length - 3}` : '');

/** { title, body } ou null s'il n'y avait rien aujourd'hui et qu'il n'y a rien demain. */
export function eveningSummary(state, date) {
  const tasks = state.tasks.filter((t) => t.date === date && t.status !== 'postponed');
  const done = tasks.filter((t) => t.status === 'done');
  const left = tasks.filter(open);
  const tmr = state.tasks
    .filter((t) => t.date === addDays(date, 1) && open(t))
    .sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'));
  if (!tasks.length && !tmr.length) return null;

  let spent = 0;
  try {
    spent = minutesBetween({ timeEntries: [], habits: [], habitLogs: [], ...state }, date, date);
  } catch {
    /* données incomplètes : temps investi non affiché */
  }
  const title = tasks.length
    ? `Bilan du jour : ${done.length}/${plural(tasks.length, 'tâche')} faite${done.length > 1 ? 's' : ''}${spent ? ` · ${fmtMinutes(spent)} investies` : ''}`
    : 'Bilan du jour';
  const lines = [];
  if (tasks.length) lines.push(left.length ? `Reste : ${list(left)}` : 'Tout est fait, bravo !');
  if (tmr.length) {
    const total = tmr.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
    const first = tmr.find((t) => t.startTime);
    lines.push(`Demain : ${plural(tmr.length, 'tâche')} · ${fmtMinutes(total)}${first ? ` · 1re à ${first.startTime} : ${first.title}` : ''}`);
  } else lines.push('Demain : rien de prévu pour l’instant');
  return { title, body: lines.join('\n') };
}
