// Générateur de planning court / moyen / long terme.
//
// Principe :
// 1. Pour chaque objectif non atteint, on construit une file de travail ordonnée
//    (étapes dans l'ordre, tâches non terminées et non encore programmées ou en retard).
//    Une étape sans tâche produit une tâche élémentaire « Décomposer l'étape… ».
// 2. Chaque jour, on calcule les créneaux libres (activités obligatoires + tâches déjà
//    planifiées déduites) et un budget = part allouée × temps libre planifiable.
// 3. Chaque objectif suit une courbe de progression par paliers : le travail des étapes
//    1 à N doit être terminé à la date cible de l'étape N (moins une marge de sécurité
//    bufferPct, proportionnelle au délai) et tout le travail à l'échéance de l'objectif.
//    Entre deux paliers, la courbe est linéaire. Un objectif n'est servi que s'il est en
//    retard sur sa courbe (pas de « remplissage » du temps libre).
//    En cas de concurrence, le plus en retard (pondéré par la priorité) passe d'abord.
//    Les tâches sont découpées en sessions élémentaires (≤ sessionMax).
import { addDays, diffDays, minToTime, timeToMin, todayISO } from './dates';
import { blockedIntervals, freeSlots, total, weekdayOf, effectiveProtections } from './capacity';
import { commitmentsOn } from './ramadan';
import { effectiveHabits } from './habits';

const WEIGHT = { low: 1, medium: 1.25, high: 1.6, critical: 2 };
const up5 = (m) => Math.max(15, Math.ceil(m / 5) * 5);
const down5 = (m) => Math.floor(m / 5) * 5;
const MIN_SESSION = 15;
const HORIZON_DAYS = 730;

export const HORIZONS = {
  short: { label: 'Court terme', hint: '4 prochaines semaines', maxDays: 27 },
  medium: { label: 'Moyen terme', hint: 'de 1 à 3 mois', maxDays: 90 },
  long: { label: 'Long terme', hint: 'au-delà de 3 mois', maxDays: Infinity },
};

export const horizonOf = (today, date) => {
  const d = diffDays(today, date);
  if (d <= HORIZONS.short.maxDays) return 'short';
  if (d <= HORIZONS.medium.maxDays) return 'medium';
  return 'long';
};

function buildQueues(state, idx, today) {
  const queues = {};
  const eligible = (t) => t.status !== 'done' && (!t.date || t.date < today);
  const rank = { in_progress: 0, postponed: 1, planned: 2 };
  for (const g of state.goals) {
    if (idx.goalStats[g.id].health === 'done') continue;
    const items = [];
    const pushTask = (t) => {
      const rem = up5((t.estimatedMinutes || 0) - (idx.actualByTask[t.id] || 0));
      items.push({ key: t.id, taskId: t.id, goalId: g.id, milestoneId: t.milestoneId, title: t.title, remaining: rem, total: rem });
    };
    const milestones = idx.milestonesByGoal[g.id];
    for (const m of milestones) {
      if (m.status === 'done') continue;
      const tasks = idx.tasksByMilestone[m.id];
      if (!tasks.length) {
        items.push({
          key: `virtual-${m.id}`, taskId: null, virtual: true, goalId: g.id, milestoneId: m.id,
          title: `Décomposer l'étape « ${m.title} » en tâches élémentaires`, remaining: 30, total: 30,
        });
        continue;
      }
      tasks.filter(eligible).sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3)).forEach(pushTask);
    }
    idx.directTasksByGoal[g.id].filter(eligible).forEach(pushTask);
    if (!milestones.length && !idx.tasksByGoal[g.id].length) {
      items.push({
        key: `virtual-${g.id}`, taskId: null, virtual: true, goalId: g.id, milestoneId: null,
        title: "Découper l'objectif en étapes et tâches élémentaires", remaining: 45, total: 45,
      });
    }
    if (items.length) queues[g.id] = items;
  }
  return queues;
}

/**
 * @returns {{ start, placements, goals, milestoneEnd, unplacedTotal }}
 * placements : [{ key, taskId|null, virtual, goalId, milestoneId, title, date, start, minutes }]
 */
export function generatePlan(state, idx, options = {}) {
  const today = todayISO();
  const settings = { ...state.settings, ...options };
  const start = options.startDate && options.startDate > today ? options.startDate : today;
  const queues = buildQueues(state, idx, today);
  const goals = state.goals.filter((g) => queues[g.id]);

  const initial = {};
  const curve = {};
  const allocated = {};
  const buffer = (settings.bufferPct ?? 15) / 100;
  // Jour (index depuis le début du plan) où une quantité de travail doit être finie.
  const dueDay = (iso) => {
    const span = diffDays(start, iso) + 1; // nombre de jours disponibles
    return Math.max(0, Math.floor(span * (1 - buffer)) - 1);
  };
  for (const g of goals) {
    initial[g.id] = queues[g.id].reduce((s, i) => s + i.remaining, 0);
    allocated[g.id] = 0;
    // Paliers : cumul de travail à atteindre à la date cible de chaque étape, dans l'ordre de la file.
    const points = [];
    let cum = 0;
    for (const item of queues[g.id]) {
      cum += item.remaining;
      const m = item.milestoneId ? idx.milestoneById[item.milestoneId] : null;
      const target = m?.targetDate && m.targetDate < g.deadline ? m.targetDate : g.deadline;
      const last = points[points.length - 1];
      if (last && last.milestoneId === (item.milestoneId || null)) last.work = cum;
      else points.push({ milestoneId: item.milestoneId || null, day: dueDay(target), work: cum });
    }
    // Le travail étant séquentiel, une étape ne peut être due après l'étape suivante.
    for (let i = points.length - 2; i >= 0; i--) points[i].day = Math.min(points[i].day, points[i + 1].day);
    curve[g.id] = points;
  }
  /** Travail cumulé qui devrait être fait à la fin du jour k (courbe linéaire par paliers). */
  const required = (goalId, k) => {
    let prevDay = -1;
    let prevWork = 0;
    for (const p of curve[goalId]) {
      if (k >= p.day) {
        prevDay = p.day;
        prevWork = p.work;
        continue;
      }
      return prevWork + ((p.work - prevWork) * (k - prevDay)) / (p.day - prevDay);
    }
    return prevWork;
  };

  // Tâches déjà programmées : conservées, elles occupent leur créneau (ou le budget du jour).
  const occupied = {};
  const untimed = {};
  for (const t of state.tasks) {
    if (t.status === 'done' || !t.date || t.date < start) continue;
    if (t.startTime) {
      const s = timeToMin(t.startTime);
      (occupied[t.date] ||= []).push([s, s + (t.estimatedMinutes || 0)]);
    } else {
      untimed[t.date] = (untimed[t.date] || 0) + (t.estimatedMinutes || 0);
    }
  }

  const now = new Date();
  const nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  const placements = [];
  const limit = addDays(start, HORIZON_DAYS);
  const active = () => goals.filter((g) => queues[g.id].length);

  for (let date = start, k = 0; active().length && date <= limit; date = addDays(date, 1), k++) {
    let slots = freeSlots(commitmentsOn(state.commitments, date, settings), weekdayOf(date), settings, [...(occupied[date] || []), ...blockedIntervals(date, settings, effectiveProtections(state), effectiveHabits(state))]);
    if (date === today) {
      slots = slots.map(([a, b]) => [Math.max(a, nowMin), b]).filter(([a, b]) => b - a >= settings.minSlot);
    }
    let budget = down5((total(slots) * settings.allocationPct) / 100) - (untimed[date] || 0);

    while (budget >= MIN_SESSION) {
      const candidates = active()
        .map((g) => ({ g, deficit: required(g.id, k) - allocated[g.id] }))
        .filter((c) => c.deficit > 0)
        .map((c) => ({ ...c, score: c.deficit * (WEIGHT[c.g.priority] || 1) }))
        .sort((a, b) => b.score - a.score || a.g.deadline.localeCompare(b.g.deadline));
      let placed = false;
      for (const { g } of candidates) {
        const item = queues[g.id][0];
        const want = Math.min(item.remaining, settings.sessionMax, budget);
        const slot = slots.find(([a, b]) => b - a >= Math.min(want, 25));
        if (!slot) continue;
        let len = down5(Math.min(want, slot[1] - slot[0]));
        const rest = item.remaining - len;
        if (rest > 0 && rest < MIN_SESSION) {
          // Évite les reliquats trop courts : on finit la tâche d'un coup ou on garde 15 min.
          const fitsWhole = item.remaining <= slot[1] - slot[0] && item.remaining <= budget + MIN_SESSION && item.remaining <= settings.sessionMax;
          len = fitsWhole ? item.remaining : item.remaining - MIN_SESSION;
        }
        if (len < MIN_SESSION) continue;
        placements.push({
          key: item.key, taskId: item.taskId, virtual: Boolean(item.virtual), goalId: g.id, milestoneId: item.milestoneId,
          title: item.title, date, start: minToTime(slot[0]), minutes: len,
        });
        slot[0] += len + (len >= 45 ? 10 : 5); // petite pause entre deux sessions
        item.remaining -= len;
        allocated[g.id] += len;
        budget -= len;
        if (item.remaining <= 0) queues[g.id].shift();
        placed = true;
        break;
      }
      if (!placed) break;
    }
  }

  // Projections : fin d'étape et fin d'objectif (sessions proposées + tâches déjà datées).
  const lastDate = (dates) => dates.reduce((m, d) => (d > m ? d : m), '');
  const futureTasks = state.tasks.filter((t) => t.status !== 'done' && t.date && t.date >= start);
  const milestoneEnd = {};
  for (const m of state.milestones) {
    if (m.status === 'done') continue;
    const d = lastDate([
      ...placements.filter((p) => p.milestoneId === m.id).map((p) => p.date),
      ...futureTasks.filter((t) => t.milestoneId === m.id).map((t) => t.date),
    ]);
    if (d) milestoneEnd[m.id] = d;
  }

  const summaries = state.goals
    .filter((g) => idx.goalStats[g.id].health !== 'done')
    .map((g) => {
      const mine = placements.filter((p) => p.goalId === g.id);
      const scheduled = futureTasks.filter((t) => t.goalId === g.id);
      const remaining = initial[g.id] || 0;
      const unplaced = (queues[g.id] || []).reduce((s, i) => s + i.remaining, 0);
      const end = lastDate([...mine.map((p) => p.date), ...scheduled.map((t) => t.date)]) || null;
      const daysToDeadline = diffDays(start, g.deadline) + 1;
      const toDo = remaining + scheduled.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
      const lateMilestones = idx.milestonesByGoal[g.id]
        .filter((m) => milestoneEnd[m.id] && m.targetDate && milestoneEnd[m.id] > m.targetDate)
        .map((m) => ({ milestone: m, end: milestoneEnd[m.id], lateDays: diffDays(m.targetDate, milestoneEnd[m.id]) }));
      return {
        goal: g,
        lateMilestones,
        remaining,
        alreadyScheduled: scheduled.reduce((s, t) => s + (t.estimatedMinutes || 0), 0),
        planned: allocated[g.id] || 0,
        sessions: mine.length,
        unplaced,
        end,
        lateDays: end ? diffDays(g.deadline, end) : 0,
        needPerWeek: daysToDeadline > 0 ? Math.round((toDo / daysToDeadline) * 7) : toDo,
      };
    });

  return {
    start,
    placements,
    goals: summaries,
    milestoneEnd,
    unplacedTotal: summaries.reduce((s, g) => s + g.unplaced, 0),
  };
}

/** Transforme un plan en modifications du store (mises à jour + nouvelles tâches). */
export function planToChanges(plan, idx) {
  const groups = new Map();
  for (const p of plan.placements) {
    if (!groups.has(p.key)) groups.set(p.key, []);
    groups.get(p.key).push(p);
  }
  const updates = [];
  const adds = [];
  for (const parts of groups.values()) {
    const n = parts.length;
    const first = parts[0];
    const label = (title, i) => (n > 1 ? `${title} (${i + 1}/${n})` : title);
    if (first.virtual) {
      parts.forEach((p, i) =>
        adds.push({
          title: label(p.title, i), goalId: p.goalId, milestoneId: p.milestoneId, date: p.date, startTime: p.start,
          estimatedMinutes: p.minutes, notes: 'Tâche générée par le plan.',
        })
      );
      continue;
    }
    const task = idx.taskById[first.taskId];
    if (!task) continue;
    const actual = idx.actualByTask[task.id] || 0;
    updates.push({
      id: task.id,
      patch: {
        date: first.date,
        startTime: first.start,
        title: label(task.title, 0),
        estimatedMinutes: n > 1 ? actual + first.minutes : task.estimatedMinutes,
        ...(task.status === 'postponed' ? { status: 'planned' } : {}),
      },
    });
    parts.slice(1).forEach((p, j) =>
      adds.push({
        title: label(task.title, j + 1), goalId: task.goalId, milestoneId: task.milestoneId, date: p.date, startTime: p.start,
        estimatedMinutes: p.minutes, notes: task.notes ? `${task.notes}\n(Session générée par le plan)` : 'Session générée par le plan.',
      })
    );
  }
  return { updates, adds };
}
