// Rattachement d'une tâche à un événement, une activité obligatoire ou un objectif :
// la tâche doit se dérouler pendant la période de l'élément choisi.
import { addDays, fmtDate, minToTime, timeToMin, todayISO } from './dates';
import { atDate, isScheduled } from './habits';
import { commitmentsOn } from './ramadan';
import { weekdayOf } from './capacity';

export const ANCHORS = {
  '': 'Aucun',
  habit: 'Événement',
  commitment: 'Activité obligatoire',
  goal: 'Objectif',
};

/** Type de rattachement d'une tâche (déduit pour les anciennes tâches liées à un événement). */
export const anchorOf = (t) => t?.anchor ?? (t?.habitId ? 'habit' : '');

/** Créneau horaire [a, b] (minutes, b peut dépasser 1440) d'un événement à une date, ou null. */
function habitWindow(h, date) {
  if (!isScheduled(h, date)) return { off: true };
  const x = atDate(h, date);
  if (!x.time) return null;
  const a = timeToMin(x.time);
  let b = x.endTime ? timeToMin(x.endTime) : a + (x.minutes || 0);
  if (b <= a) b += x.endTime ? 1440 : 0;
  return b > a ? { a, b } : null;
}

/** Créneau d'une activité obligatoire à une date (jour où elle commence), ou { off }. */
function commitmentWindow(c, date, settings) {
  const cc = commitmentsOn([c], date, settings)[0] || c;
  if (!cc.days?.includes(weekdayOf(date))) return { off: true };
  const a = timeToMin(cc.start);
  let b = timeToMin(cc.end);
  if (b <= a) b += 1440;
  return { a, b };
}

/**
 * Période imposée par le rattachement.
 * Renvoie { label, dateMin, dateMax, window: {a,b}|null, off, item } ou null si pas de rattachement.
 */
export function anchorPeriod(state, form) {
  const kind = anchorOf(form);
  const date = form.date || null;
  if (kind === 'habit') {
    const h = (state.habits || []).find((x) => x.id === form.habitId);
    if (!h) return null;
    const w = date ? habitWindow(h, date) : null;
    return { kind, item: h, label: `l'événement « ${h.title} »`, off: Boolean(w?.off), window: w?.off ? null : w };
  }
  if (kind === 'commitment') {
    const c = (state.commitments || []).find((x) => x.id === form.commitmentId);
    if (!c) return null;
    const w = date ? commitmentWindow(c, date, state.settings) : null;
    return { kind, item: c, label: `l'activité « ${c.title} »`, off: Boolean(w?.off), window: w?.off ? null : w };
  }
  if (kind === 'goal') {
    const g = (state.goals || []).find((x) => x.id === form.goalId);
    if (!g) return null;
    // Étape choisie : son échéance limite aussi la date (la plus proche des deux).
    const m = form.milestoneId ? (state.milestones || []).find((x) => x.id === form.milestoneId && x.goalId === g.id) : null;
    const md = m?.targetDate || null;
    const dateMax = md && (!g.deadline || md < g.deadline) ? md : g.deadline || null;
    const label = md && dateMax === md ? `l'étape « ${m.title} »` : `l'objectif « ${g.title} »`;
    return { kind, item: g, milestone: m, label, dateMin: g.startDate || null, dateMax, window: null, off: false };
  }
  return null;
}

const hm = (m) => minToTime(m % 1440);
export const windowLabel = (w) => (w ? `${hm(w.a)}–${hm(w.b)}${w.b > 1440 ? ' (+1 j)' : ''}` : '');

/** Message d'erreur si la tâche sort de la période du rattachement, sinon ''. */
export function anchorError(state, form) {
  const kind = anchorOf(form);
  if (!kind) return '';
  if (kind === 'habit' && !form.habitId) return 'Choisissez l’événement.';
  if (kind === 'commitment' && !form.commitmentId) return 'Choisissez l’activité obligatoire.';
  if (kind === 'goal' && !form.goalId) return 'Choisissez l’objectif.';
  const p = anchorPeriod(state, form);
  if (!p) return '';
  if (!form.date) return kind === 'goal' ? '' : `Choisissez une date où ${p.label} a lieu.`;
  if (p.dateMin && form.date < p.dateMin) return `La date doit être dans la période de ${p.label} (à partir du ${fmtDate(p.dateMin)}).`;
  if (p.dateMax && form.date > p.dateMax) return `La date doit être dans la période de ${p.label} (au plus tard le ${fmtDate(p.dateMax)}).`;
  if (p.off) return `${p.label[0].toUpperCase()}${p.label.slice(1)} n'a pas lieu le ${fmtDate(form.date)}.`;
  if (!p.window) return '';
  if (!form.startTime) return `Indiquez l'heure de début (créneau de ${p.label} : ${windowLabel(p.window)}).`;
  let s = timeToMin(form.startTime);
  if (s < p.window.a && p.window.b > 1440) s += 1440; // après minuit, dans une activité de nuit
  const e = s + (Number(form.estimatedMinutes) || 0);
  if (s < p.window.a || e > p.window.b) return `La tâche (${hm(s)}–${hm(e)}) doit se dérouler pendant ${p.label} : ${windowLabel(p.window)}.`;
  return '';
}

/** Première date (à partir de `from`) où l'élément a lieu, et son créneau, pour « Placer dans le créneau ». */
export function nextAnchorSlot(state, form, from = form.date || todayISO()) {
  let d = from;
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) {
    const p = anchorPeriod(state, { ...form, date: d });
    if (!p) return null;
    if (p.dateMax && d > p.dateMax) return null;
    if (p.dateMin && d < p.dateMin) continue;
    if (!p.off) return { date: d, window: p.window };
  }
  return null;
}

/** Premier début possible (minutes) dans le créneau `win` pour `minutes`, en évitant `busy` ([a,b]) et avant `from`. */
export function fitInWindow(win, minutes, busy = [], from = 0) {
  let start = Math.max(win.a, from);
  const sorted = [...busy].sort((x, y) => x[0] - y[0]);
  for (const [a, b] of sorted) {
    if (start + minutes <= a) break;
    if (b > start) start = b;
  }
  return start + minutes <= win.b ? start : null;
}

/**
 * Déplacement d'une tâche à une autre date (glisser-déposer, « Demain »…) en respectant son rattachement.
 * Renvoie { patch } (date, et si besoin heure/durée ramenées dans le créneau) ou { error }.
 */
export function placeOnDate(state, task, date) {
  const kind = anchorOf(task);
  if (!kind) return { patch: { date } };
  const moved = { ...task, date };
  const p = anchorPeriod(state, moved);
  if (!p) return { patch: { date } };
  if (kind === 'goal') {
    const err = anchorError(state, moved);
    return err ? { error: err } : { patch: { date } };
  }
  if (p.off) return { error: anchorError(state, moved) };
  if (!p.window) return { patch: { date } };
  if (task.startTime && !anchorError(state, moved)) return { patch: { date } };
  const len = p.window.b - p.window.a;
  const minutes = Math.min(Number(task.estimatedMinutes) || len, len);
  return { patch: { date, startTime: minToTime(p.window.a % 1440), estimatedMinutes: minutes }, adjusted: true };
}

/** Minutes de tâches rattachées à chaque activité obligatoire sur une période (dates incluses). */
export function commitmentLoad(state, from, to) {
  const out = {};
  for (const t of state.tasks || []) {
    if (anchorOf(t) !== 'commitment' || !t.commitmentId || !t.date || t.date < from || t.date > to) continue;
    out[t.commitmentId] = (out[t.commitmentId] || 0) + (Number(t.estimatedMinutes) || 0);
  }
  return out;
}

