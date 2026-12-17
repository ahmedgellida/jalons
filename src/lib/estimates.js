// Ajustement automatique des estimations à partir du temps réellement passé.
//
// 1. Calibration : tâches terminées sur WINDOW_DAYS jours, avec estimation et temps saisi.
//    Ratio par tâche = temps réel / estimation d'origine (estimateBase, sinon estimatedMinutes),
//    borné à [0,5 ; 2,5] contre les valeurs aberrantes. Facteur = Σ réel / Σ estimé (bornés),
//    rapproché de 1 quand il y a peu de mesures : 1 + (brut − 1) × n / (n + PRIOR).
//    Par objectif dès MIN_SAMPLES mesures, sinon facteur général.
// 2. Ajustement : pour chaque tâche ouverte non récurrente, nouvelle estimation =
//    estimation d'origine × facteur (arrondie à 5 min, ≥ 15 min). L'estimation d'origine est
//    conservée (estimateBase) : un nouvel ajustement repart d'elle, sans effet cumulatif.
//    Écart < THRESHOLD : rien ne change.
// 3. Les tâches à venir avec un horaire qui ne tiennent plus dans leur créneau sont déplacées.
import { addDays, timeToMin, todayISO } from './dates';
import { blockedIntervals, busyIntervals, weekdayOf, effectiveProtections } from './capacity';
import { commitmentsOn } from './ramadan';
import { reschedule } from './reschedule';
import { effectiveHabits } from './habits';

export const WINDOW_DAYS = 90;
export const MIN_SAMPLES = 5;
export const THRESHOLD = 0.1;
export const AUTO_EVERY_DAYS = 7;
const PRIOR = 5;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r5 = (m) => Math.round(m / 5) * 5;

export const baseOf = (t) => t.estimateBase ?? t.estimatedMinutes ?? 0;

function lastEntryDates(timeEntries) {
  const out = {};
  for (const e of timeEntries) if (!out[e.taskId] || e.date > out[e.taskId]) out[e.taskId] = e.date;
  return out;
}

function factorOf(rows) {
  const n = rows.length;
  if (!n) return { factor: 1, raw: null, n: 0 };
  const est = rows.reduce((s, r) => s + r.est, 0);
  const act = rows.reduce((s, r) => s + r.est * r.ratio, 0);
  const raw = act / est;
  return { factor: 1 + (raw - 1) * (n / (n + PRIOR)), raw, n };
}

/** Mesures et facteurs (général et par objectif). */
export function calibrate(state, idx, today = todayISO()) {
  const from = addDays(today, -WINDOW_DAYS);
  const last = lastEntryDates(state.timeEntries);
  const rows = [];
  for (const t of state.tasks) {
    if (t.status !== 'done') continue;
    const when = t.doneAt || last[t.id] || t.date;
    if (!when || when < from) continue;
    const est = baseOf(t);
    const act = idx.actualByTask[t.id] || 0;
    if (est < 5 || act < 5) continue;
    rows.push({ taskId: t.id, goalId: t.goalId, est, act, ratio: clamp(act / est, 0.5, 2.5) });
  }
  const overall = factorOf(rows);
  const byGoal = {};
  const groups = {};
  for (const r of rows) (groups[r.goalId] ||= []).push(r);
  for (const [g, list] of Object.entries(groups)) byGoal[g] = factorOf(list);
  return { overall, byGoal, samples: rows.length };
}

/** Facteur retenu pour un objectif : le sien s'il est assez mesuré, sinon le facteur général, sinon 1. */
export function factorFor(cal, goalId) {
  const g = cal.byGoal[goalId];
  if (g && g.n >= MIN_SAMPLES) return { ...g, source: 'goal' };
  if (cal.overall.n >= MIN_SAMPLES) return { ...cal.overall, source: 'overall' };
  return { factor: 1, n: 0, source: 'none' };
}

/** Tâches dont l'estimation changerait. */
export function proposals(state, idx, cal) {
  const out = [];
  for (const t of state.tasks) {
    if (t.status === 'done' || (t.recurrence && t.recurrence !== 'none') || state.activeTimer?.taskId === t.id) continue;
    const f = factorFor(cal, t.goalId);
    const base = baseOf(t);
    if (!base) continue;
    const target = Math.abs(f.factor - 1) < THRESHOLD ? base : Math.max(15, r5(base * f.factor));
    if (target === t.estimatedMinutes) continue;
    // Facteur sous le seuil : on ne restaure l'origine que si un ajustement précédent existait.
    if (Math.abs(f.factor - 1) < THRESHOLD && t.estimateBase == null) continue;
    out.push({ task: t, goalId: t.goalId, base, from: t.estimatedMinutes, to: target, factor: f.factor, source: f.source });
  }
  return out;
}

/** Une tâche (avec heure, à venir) chevauche-t-elle quelque chose, ou dépasse-t-elle la plage ? */
function doesNotFit(state, t) {
  const s = timeToMin(t.startTime);
  const e = s + (t.estimatedMinutes || 0);
  if (e > timeToMin(state.settings.dayEnd)) return true;
  const busy = [
    ...busyIntervals(commitmentsOn(state.commitments, t.date, state.settings), weekdayOf(t.date)),
    ...blockedIntervals(t.date, state.settings, t.keepProtected ? [] : effectiveProtections(state), effectiveHabits(state)),
    ...state.tasks
      .filter((o) => o.id !== t.id && o.date === t.date && o.startTime && o.status !== 'done')
      .map((o) => [timeToMin(o.startTime), timeToMin(o.startTime) + (o.estimatedMinutes || 0)]),
  ];
  return busy.some(([a, b]) => s < b && a < e);
}

/**
 * Patches d'application et d'annulation. Les tâches à venir qui grandissent et ne tiennent
 * plus dans leur créneau sont replacées (premier créneau libre à partir de leur jour).
 */
export function buildAdjust(state, idx, list, now = new Date()) {
  const today = todayISO();
  const apply = {};
  const undo = {};
  for (const p of list) {
    const t = p.task;
    apply[t.id] = { estimatedMinutes: p.to, estimateBase: p.base, estimateFactor: Math.round(p.factor * 100) / 100 };
    undo[t.id] = { estimatedMinutes: t.estimatedMinutes, estimateBase: t.estimateBase ?? null, estimateFactor: t.estimateFactor ?? null };
  }
  const next = { ...state, tasks: state.tasks.map((t) => (apply[t.id] ? { ...t, ...apply[t.id] } : t)) };
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const grown = list
    .filter((p) => p.to > p.from)
    .map((p) => next.tasks.find((t) => t.id === p.task.id))
    .filter((t) => t.date && t.startTime && (t.date > today || (t.date === today && timeToMin(t.startTime) >= nowMin)))
    .filter((t) => doesNotFit(next, t));
  let moved = 0;
  if (grown.length) {
    const { moves } = reschedule(next, idx, now, { tasks: grown });
    for (const m of moves) {
      apply[m.task.id] = { ...apply[m.task.id], date: m.to.date, startTime: m.to.startTime };
      undo[m.task.id] = { ...undo[m.task.id], date: m.from.date, startTime: m.from.startTime };
    }
    moved = moves.length;
  }
  const added = list.reduce((s, p) => s + (p.to - p.from), 0);
  return { apply, undo, count: list.length, moved, added };
}

/** L'ajustement automatique est-il dû (réglage actif et dernier passage il y a ≥ 7 jours) ? */
export const autoDue = (settings, today = todayISO()) =>
  Boolean(settings.autoEstimate) && (!settings.estimateAdjustedAt || addDays(settings.estimateAdjustedAt, AUTO_EVERY_DAYS) <= today);
