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


/** Minutes de tâches déjà rattachées au même élément le même jour (hors `excludeId`). */
export function anchorDayLoad(state, kind, id, date, excludeId = null) {
  if (!id || !date) return 0;
  const key = kind === 'habit' ? 'habitId' : 'commitmentId';
  return (state.tasks || [])
    .filter((t) => t.id !== excludeId && t.date === date && anchorOf(t) === kind && t[key] === id)
    .reduce((s, t) => s + (Number(t.estimatedMinutes) || 0), 0);
}

/** Avertissement (non bloquant) si les tâches de l'élément dépassent sa durée ce jour-là, sinon ''. */
export function overloadWarning(state, form, excludeId = null) {
  const kind = anchorOf(form);
  if ((kind !== 'habit' && kind !== 'commitment') || !form.date) return '';
  const p = anchorPeriod(state, form);
  if (!p?.window) return '';
  const len = p.window.b - p.window.a;
  const total = anchorDayLoad(state, kind, kind === 'habit' ? form.habitId : form.commitmentId, form.date, excludeId) + (Number(form.estimatedMinutes) || 0);
  if (total <= len) return '';
  const h = (m) => (m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`);
  return `Avec les autres tâches de ce jour, ${h(total)} de tâches sont prévues pendant ${p.label}, qui ne dure que ${h(len)}.`;
}

const PRIO = { critical: 0, high: 1, medium: 2, low: 3 };

/** Pause par défaut (min) entre deux tâches placées par « Remplir » (réglage settings.fillGap). */
export const fillGapOf = (settings) => {
  const g = Number(settings?.fillGap);
  return Number.isFinite(g) && g >= 0 ? g : 5;
};

/**
 * « Remplir » : place les tâches à programmer dans les créneaux libres d'une activité obligatoire
 * (kind 'commitment') ou d'un événement (kind 'habit'), un jour donné.
 * Renvoie [{ task, startTime, minutes, patch, undo }] (rien n'est modifié).
 * Options : keep(t) filtre les tâches (ex. filtre d'objectif du planning), from = minute de départ (aujourd'hui : maintenant),
 * gap = pause entre deux tâches (par défaut : réglage settings.fillGap, 5 min).
 */
export function fillAnchor(state, kind, id, date, { keep = () => true, from = 0, gap = fillGapOf(state.settings) } = {}) {
  const key = kind === 'habit' ? 'habitId' : 'commitmentId';
  const p = anchorPeriod(state, { anchor: kind, [key]: id, date });
  if (!p?.window || (kind === 'commitment' && p.item?.type === 'sleep')) return []; // jamais de tâche pendant le sommeil
  const busy = [];
  for (const t of state.tasks || []) {
    if (t.date !== date || !t.startTime) continue;
    let s = timeToMin(t.startTime);
    if (s < p.window.a && p.window.b > 1440) s += 1440;
    busy.push([s, s + (Number(t.estimatedMinutes) || 0) + gap]);
  }
  const goals = Object.fromEntries((state.goals || []).map((g) => [g.id, g]));
  const ms = Object.fromEntries((state.milestones || []).map((m) => [m.id, m]));
  const target = (t) => (t.milestoneId && ms[t.milestoneId]?.targetDate) || goals[t.goalId]?.deadline || '9999-12-31';
  const queue = (state.tasks || [])
    .filter((t) => !t.date && t.status !== 'done' && keep(t))
    .filter((t) => !['habit', 'commitment'].includes(anchorOf(t)) || (anchorOf(t) === kind && t[key] === id))
    .filter((t) => anchorOf(t) !== 'goal' || !anchorError(state, { ...t, date }))
    .sort((a, b) => (PRIO[goals[a.goalId]?.priority] ?? 2) - (PRIO[goals[b.goalId]?.priority] ?? 2) || target(a).localeCompare(target(b)));
  const out = [];
  for (const t of queue) {
    const minutes = Number(t.estimatedMinutes) || 30;
    const begin = fitInWindow(p.window, minutes, busy, from);
    if (begin == null) continue;
    busy.push([begin, begin + minutes + gap]);
    const startTime = minToTime(begin % 1440);
    const patch = { date, startTime, ...(anchorOf(t) === 'goal' ? {} : { anchor: kind, habitId: kind === 'habit' ? id : null, commitmentId: kind === 'commitment' ? id : null }) };
    const undo = { status: t.status, date: t.date ?? null, startTime: t.startTime ?? null, anchor: t.anchor ?? null, habitId: t.habitId ?? null, commitmentId: t.commitmentId ?? null };
    out.push({ task: t, startTime, minutes, patch, undo });
  }
  return out.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** « Remplir l'activité » (compatibilité) : fillAnchor pour une activité obligatoire. */
export const fillCommitment = (state, commitmentId, date, opts) => fillAnchor(state, 'commitment', commitmentId, date, opts);

/**
 * « Remplir » sur plusieurs jours (ex. la semaine) : chaque jour tient compte des tâches déjà placées les jours précédents.
 * Renvoie la liste des placements, dans l'ordre des jours.
 */
export function fillAnchorDays(state, kind, id, dates, { keep, fromFor = () => 0, gap } = {}) {
  let tasks = state.tasks || [];
  const all = [];
  for (const d of dates) {
    const moves = fillAnchor({ ...state, tasks }, kind, id, d, { keep, from: fromFor(d), ...(gap != null ? { gap } : {}) });
    if (!moves.length) continue;
    const byId = Object.fromEntries(moves.map((m) => [m.task.id, m.patch]));
    tasks = tasks.map((t) => (byId[t.id] ? { ...t, ...byId[t.id] } : t));
    all.push(...moves.map((m) => ({ ...m, date: d })));
  }
  return all;
}

/** Patches du store pour appliquer des placements « Remplir », et ceux qui les annulent. */
export function fillPatches(moves) {
  const apply = {};
  const undo = {};
  for (const m of moves) {
    apply[m.task.id] = m.patch;
    undo[m.task.id] = m.undo;
  }
  return { apply, undo };
}

/** Par activité obligatoire, sur [from, to] : temps prévu (tâches rattachées) et temps réel (chronomètre). */
export function commitmentTimeStats(state, from, to) {
  const byTask = {};
  for (const t of state.tasks || []) if (anchorOf(t) === 'commitment' && t.commitmentId) byTask[t.id] = t.commitmentId;
  const out = {};
  const row = (id) => (out[id] ||= { planned: 0, real: 0, tasks: 0, done: 0 });
  for (const t of state.tasks || []) {
    const id = byTask[t.id];
    if (!id || !t.date || t.date < from || t.date > to) continue;
    const r = row(id);
    r.planned += Number(t.estimatedMinutes) || 0;
    r.tasks += 1;
    if (t.status === 'done') r.done += 1;
  }
  for (const e of state.timeEntries || []) {
    const id = byTask[e.taskId];
    if (!id || !e.date || e.date < from || e.date > to) continue;
    row(id).real += Number(e.minutes) || 0;
  }
  return out;
}

/**
 * Temps réel (chronomètre) des tâches rattachées à chaque activité obligatoire, semaine par semaine.
 * Renvoie { rows: [{ wk, label, total, [commitmentId]: heures }], ids } sur `weeks` semaines finissant par celle de `ref`.
 */
export function commitmentWeeklyReal(state, weeks = 8, ref = todayISO()) {
  const byTask = {};
  for (const t of state.tasks || []) if (anchorOf(t) === 'commitment' && t.commitmentId) byTask[t.id] = t.commitmentId;
  const mondayOf = (iso) => addDays(iso, -weekdayOf(iso));
  const last = mondayOf(ref);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(last, -7 * (weeks - 1 - i)));
  const rows = starts.map((wk) => ({ wk, label: fmtDate(wk, { day: 'numeric', month: 'short' }), total: 0 }));
  const idx = Object.fromEntries(starts.map((w, i) => [w, i]));
  const ids = new Set();
  for (const e of state.timeEntries || []) {
    const id = byTask[e.taskId];
    if (!id || !e.date) continue;
    const i = idx[mondayOf(e.date)];
    if (i == null) continue;
    const h = (Number(e.minutes) || 0) / 60;
    rows[i][id] = Math.round(((rows[i][id] || 0) + h) * 100) / 100;
    rows[i].total += Number(e.minutes) || 0;
    ids.add(id);
  }
  return { rows, ids: [...ids] };
}
