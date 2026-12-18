// Replanification des tâches en retard.
// Ne touche qu'aux tâches en retard ; le reste du planning est conservé et occupe ses créneaux.
//
// En retard : non terminée et datée d'avant aujourd'hui, ou prévue aujourd'hui sur un
// créneau fini depuis plus de MISSED_GRACE minutes sans temps enregistré.
// Chaque tâche est placée entière dans le premier créneau libre qui la contient, à partir
// de maintenant, en respectant la part du temps libre allouée aux objectifs chaque jour.
// Ordre : priorité de l'objectif, date cible de l'étape, date d'origine.
import { addDays, diffDays, minToTime, timeToMin, todayISO } from './dates';
import { anchorOf, anchorPeriod, fitInWindow } from './taskAnchor';
import { blockedIntervals, freeSlots, protectedIntervals, total, weekdayOf, effectiveProtections } from './capacity';
import { commitmentsOn } from './ramadan';
import { effectiveHabits } from './habits';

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

/** La tâche (avec heure) chevauche-t-elle un temps protégé ? */
export function onProtected(protections, t) {
  if (!t?.date || !t.startTime) return null;
  const s = timeToMin(t.startTime);
  const e = s + Math.max(1, t.estimatedMinutes || 0);
  const hit = protectedIntervals(protections, t.date).find(([a, b]) => s < b && a < e);
  return hit ? hit[2] : null;
}

/**
 * Tâches à venir posées sur un temps protégé (hors celles que l'utilisateur a choisi d'y garder,
 * `keepProtected`, posé aussi quand il les y programme lui-même).
 */
export function protectedConflicts(state, now = new Date()) {
  const today = todayISO();
  const nm = nowMinutes(now);
  return state.tasks.filter((t) => {
    if (t.status === 'done' || !t.date || !t.startTime || t.keepProtected || t.date < today) return false;
    if (state.activeTimer?.taskId === t.id) return false;
    if (t.date === today && timeToMin(t.startTime) + (t.estimatedMinutes || 0) <= nm) return false;
    return Boolean(onProtected(effectiveProtections(state), t));
  });
}

/**
 * Déplace des tâches vers les premiers créneaux libres.
 * Par défaut : les tâches en retard. { tasks } : une autre liste (ex. conflits avec un temps protégé),
 * chaque tâche étant alors replacée à partir de son jour d'origine, jamais avant.
 * @returns {{ moves: [{ task, minutes, from: {date,startTime}, to: {date,startTime}, lateForMilestone }], unplaced: [task] }}
 */
export function reschedule(state, idx, now = new Date(), { tasks } = {}) {
  const settings = state.settings;
  const today = todayISO();
  const keepDay = Boolean(tasks);
  const late = tasks || overdueTasks(state, idx, now);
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
  // Fenêtre de recherche : SEARCH_DAYS jours après le jour d'origine le plus lointain.
  const furthest = keepDay ? late.reduce((m, t) => (t.date > m ? t.date : m), today) : today;
  const span = SEARCH_DAYS + Math.max(0, diffDays(today, furthest));
  for (let i = 0; i < span; i++) {
    const date = addDays(today, i);
    let slots = freeSlots(commitmentsOn(state.commitments, date, settings), weekdayOf(date), settings, [...(occupied[date] || []), ...blockedIntervals(date, settings, effectiveProtections(state), effectiveHabits(state))]);
    if (i === 0) slots = slots.map(([a, b]) => [Math.max(a, startMin), b]).filter(([a, b]) => b - a >= MIN);
    const free = freeSlots(commitmentsOn(state.commitments, date, settings), weekdayOf(date), settings, blockedIntervals(date, settings, effectiveProtections(state), effectiveHabits(state)));
    const budget = Math.floor((total(free) * settings.allocationPct) / 100) - (used[date] || 0);
    days.push({ date, slots, budget });
  }

  const moves = [];
  const unplaced = [];
  for (const t of queue) {
    const minutes = up5((t.estimatedMinutes || 30) - (idx.actualByTask[t.id] || 0));
    let done = false;
    const kind = anchorOf(t);
    if (kind === 'habit' || kind === 'commitment') {
      // Tâche à faire pendant un événement / une activité : on la replace dans un créneau de cet élément.
      for (const d of days) {
        if (keepDay && d.date < t.date) continue;
        const p = anchorPeriod(state, { ...t, date: d.date });
        if (!p || p.off) continue;
        if (!p.window) {
          moves.push({ task: t, minutes, from: { date: t.date, startTime: t.startTime }, to: { date: d.date, startTime: t.startTime }, lateForMilestone: false });
          done = true;
          break;
        }
        const len = Math.min(minutes, p.window.b - p.window.a);
        const begin = fitInWindow(p.window, len, occupied[d.date] || [], d.date === today ? startMin : 0);
        if (begin == null) continue;
        (occupied[d.date] ||= []).push([begin, begin + len]);
        moves.push({ task: t, minutes: len, from: { date: t.date, startTime: t.startTime }, to: { date: d.date, startTime: minToTime(begin % 1440) }, lateForMilestone: false, exact: true });
        done = true;
        break;
      }
      if (!done) unplaced.push(t);
      continue;
    }
    const limit = kind === 'goal' ? anchorPeriod(state, t) : null;
    for (const d of days) {
      if (keepDay && d.date < t.date) continue;
      if (limit?.dateMin && d.date < limit.dateMin) continue;
      if (limit?.dateMax && d.date > limit.dateMax) break;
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
    apply[t.id] = { date: m.to.date, startTime: m.to.startTime, estimatedMinutes: m.exact ? m.minutes : Math.max(t.estimatedMinutes || 0, m.minutes), reschedules: (t.reschedules || 0) + 1, keepProtected: false };
    undo[t.id] = { date: t.date, startTime: t.startTime, estimatedMinutes: t.estimatedMinutes, reschedules: t.reschedules || 0, status: t.status, keepProtected: Boolean(t.keepProtected) };
  }
  return { apply, undo };
}
