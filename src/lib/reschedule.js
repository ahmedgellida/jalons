// Replanification des tâches en retard.
// Ne touche qu'aux tâches en retard ; le reste du planning est conservé et occupe ses créneaux.
//
// En retard : non terminée et datée d'avant aujourd'hui, ou prévue aujourd'hui sur un
// créneau fini depuis plus de MISSED_GRACE minutes sans temps enregistré.
// Chaque tâche est placée entière dans le premier créneau libre qui la contient, à partir
// de maintenant, en respectant la part du temps libre allouée aux objectifs chaque jour.
// Ordre : priorité de l'objectif, date cible de l'étape, date d'origine.
import { addDays, minToTime, timeToMin, todayISO } from './dates';
import { blockedIntervals, freeSlots, total, weekdayOf } from './capacity';

export const MISSED_GRACE = 30;
export const SEARCH_DAYS = 60;
const PRIO = { critical: 0, high: 1, medium: 2, low: 3 };
const MIN = 15;
const up5 = (m) => Math.max(MIN, Math.ceil(m / 5) * 5);
const ceil5 = (m) => Math.ceil(m / 5) * 5;

const nowMinutes = (now) => now.getHours() * 60 + now.getMinutes();

export function overdueTasks(state, idx, now = new Date()) {
  const today = todayISO();
  const nm = nowMinutes(now);
  return state.tasks.filter((t) => {
    if (t.status === 'done' || !t.date || state.activeTimer?.taskId === t.id) return false;
    if (t.date < today) return true;
    if (t.date === today && t.startTime) {
      const end = timeToMin(t.startTime) + (t.estimatedMinutes || 0);
      return end + MISSED_GRACE <= nm && !(idx.actualByTask[t.id] > 0);
    }
    return false;
  });
}

/**
 * @returns {{ moves: [{ task, minutes, from: {date,startTime}, to: {date,startTime}, lateForMilestone }], unplaced: [task] }}
 */
export function reschedule(state, idx, now = new Date()) {
  const settings = state.settings;
  const today = todayISO();
  const late = overdueTasks(state, idx, now);
  if (!late.length) return { moves: [], unplaced: [] };
  const lateIds = new Set(late.map((t) => t.id));

  // Ce qui reste en place : tâches futures (ou d'aujourd'hui pas encore manquées).
  const occupied = {};
  const used = {};
  for (const t of state.tasks) {
    if (t.status === 'done' || !t.date || t.date < today || lateIds.has(t.id)) continue;
    used[t.date] = (used[t.date] || 0) + (t.estimatedMinutes || 0);
    if (t.startTime) {
      const s = timeToMin(t.startTime);
      (occupied[t.date] ||= []).push([s, s + (t.estimatedMinutes || 0)]);
    }
  }

  const goalOf = (t) => idx.goalById[t.goalId];
  const target = (t) => (t.milestoneId && idx.milestoneById[t.milestoneId]?.targetDate) || goalOf(t)?.deadline || '9999-12-31';
  const queue = [...late].sort(
    (a, b) =>
      (PRIO[goalOf(a)?.priority] ?? 2) - (PRIO[goalOf(b)?.priority] ?? 2) ||
      target(a).localeCompare(target(b)) ||
      (a.date + (a.startTime || '')).localeCompare(b.date + (b.startTime || ''))
  );

  const startMin = Math.ceil(nowMinutes(now) / 15) * 15;
  const days = [];
  for (let i = 0; i < SEARCH_DAYS; i++) {
    const date = addDays(today, i);
    let slots = freeSlots(state.commitments, weekdayOf(date), settings, [...(occupied[date] || []), ...blockedIntervals(date, settings, state.protections)]);
    if (i === 0) slots = slots.map(([a, b]) => [Math.max(a, startMin), b]).filter(([a, b]) => b - a >= MIN);
    const free = freeSlots(state.commitments, weekdayOf(date), settings, blockedIntervals(date, settings, state.protections));
    const budget = Math.floor((total(free) * settings.allocationPct) / 100) - (used[date] || 0);
    days.push({ date, slots, budget });
  }

  const moves = [];
  const unplaced = [];
  for (const t of queue) {
    const minutes = up5((t.estimatedMinutes || 30) - (idx.actualByTask[t.id] || 0));
    let done = false;
    for (const d of days) {
      if (d.budget < minutes) continue;
      // Début arrondi aux 5 min suivantes (les fins de prière tombent à la minute près).
      const slot = d.slots.find(([a, b]) => b - ceil5(a) >= minutes);
      if (!slot) continue;
      const begin = ceil5(slot[0]);
      const to = { date: d.date, startTime: minToTime(begin) };
      slot[0] = begin + minutes + (minutes >= 45 ? 10 : 5);
      d.budget -= minutes;
      const tgt = t.milestoneId ? idx.milestoneById[t.milestoneId]?.targetDate : null;
      moves.push({ task: t, minutes, from: { date: t.date, startTime: t.startTime }, to, lateForMilestone: Boolean(tgt && d.date > tgt) });
      done = true;
      break;
    }
    if (!done) unplaced.push(t);
  }
  moves.sort((a, b) => (a.to.date + a.to.startTime).localeCompare(b.to.date + b.to.startTime));
  return { moves, unplaced };
}

/** Patches du store pour appliquer les déplacements, et ceux qui les annulent. */
export function movesToPatches(moves) {
  const apply = {};
  const undo = {};
  for (const m of moves) {
    const t = m.task;
    apply[t.id] = { date: m.to.date, startTime: m.to.startTime, estimatedMinutes: Math.max(t.estimatedMinutes || 0, m.minutes), reschedules: (t.reschedules || 0) + 1 };
    undo[t.id] = { date: t.date, startTime: t.startTime, estimatedMinutes: t.estimatedMinutes, reschedules: t.reschedules || 0, status: t.status };
  }
  return { apply, undo };
}
