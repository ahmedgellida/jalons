// Rappel des échéances : étapes (date cible) et objectifs (échéance) non terminés dont la date
// approche (dans `days` jours ou moins) ou est dépassée. Réglage synchronisé settings.deadlineReminder.
import { diffDays, fmtMinutes, todayISO } from './dates';

export const DEFAULT_DEADLINE_REMINDER = { enabled: true, days: 3 };
export const deadlineReminderOf = (settings) => ({ ...DEFAULT_DEADLINE_REMINDER, ...(settings?.deadlineReminder || {}) });

const open = (t) => t.status !== 'done';

/** Travail restant d'une liste de tâches et tâches non planifiées avant la date. */
function remaining(tasks, date, idx) {
  const left = tasks.filter(open);
  return {
    remainingTasks: left.length,
    remainingMin: left.reduce((s, t) => s + Math.max(0, (t.estimatedMinutes || 0) - (idx.actualByTask[t.id] || 0)), 0),
    unplanned: left.filter((t) => !t.date || t.date > date).length,
  };
}

/**
 * Échéances à surveiller : [{ key, kind, id, goalId, title, goalTitle, date, daysLeft, stage, progress,
 * remainingTasks, remainingMin, unplanned }], en retard d'abord puis par date.
 */
export function upcomingDeadlines(state, idx, today = todayISO(), days = DEFAULT_DEADLINE_REMINDER.days) {
  const out = [];
  const push = (base, date, tasks) => {
    const daysLeft = diffDays(today, date);
    if (daysLeft > days) return;
    const stage = daysLeft < 0 ? 'overdue' : daysLeft === 0 ? 'today' : 'soon';
    out.push({ ...base, date, daysLeft, stage, key: `${base.kind}:${base.id}:${date}:${stage}`, ...remaining(tasks, date, idx) });
  };
  for (const g of state.goals) {
    const gs = idx.goalStats[g.id];
    if (!gs || gs.progress >= 100) continue;
    for (const m of idx.milestonesByGoal[g.id] || []) {
      const ms = idx.milestoneStats[m.id];
      if (!m.targetDate || m.status === 'done' || ms?.progress >= 100) continue;
      push({ kind: 'milestone', id: m.id, goalId: g.id, title: m.title, goalTitle: g.title, progress: ms?.progress ?? 0, milestone: m }, m.targetDate, idx.tasksByMilestone[m.id] || []);
    }
    if (g.deadline) push({ kind: 'goal', id: g.id, goalId: g.id, title: g.title, goalTitle: g.title, progress: gs.progress, goal: g }, g.deadline, idx.tasksByGoal[g.id] || []);
  }
  // Par date : les échéances dépassées (dates passées) viennent naturellement en premier.
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'milestone' ? -1 : 1));
}

/** « dans 3 j », « aujourd'hui », « en retard de 2 j ». */
export const whenLabel = (d) =>
  d.daysLeft < 0 ? `en retard de ${-d.daysLeft} j` : d.daysLeft === 0 ? "aujourd'hui" : d.daysLeft === 1 ? 'demain' : `dans ${d.daysLeft} j`;

/** Détail en une ligne : « Étape de « X » · 60 % · 2 tâches restantes (~1 h 30) ». */
export function deadlineDetail(d) {
  return [
    d.kind === 'milestone' ? `Étape de « ${d.goalTitle} »` : 'Objectif',
    `${d.progress} %`,
    d.remainingTasks ? `${d.remainingTasks} tâche${d.remainingTasks > 1 ? 's' : ''} restante${d.remainingTasks > 1 ? 's' : ''}${d.remainingMin ? ` (~${fmtMinutes(d.remainingMin)})` : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Notification groupée pour les échéances pas encore annoncées à ce stade. */
export function deadlineNotification(items) {
  if (!items.length) return null;
  if (items.length === 1) {
    const d = items[0];
    const what = d.kind === 'milestone' ? 'Étape' : 'Objectif';
    const title =
      d.stage === 'overdue' ? `${what} en retard : ${d.title}` : d.stage === 'today' ? `Échéance aujourd'hui : ${d.title}` : `Échéance ${whenLabel(d)} : ${d.title}`;
    return { title, body: deadlineDetail(d) };
  }
  const late = items.filter((d) => d.stage === 'overdue').length;
  return {
    title: `${items.length} échéances à surveiller${late ? ` (dont ${late} en retard)` : ''}`,
    body: items
      .slice(0, 4)
      .map((d) => `${d.title} (${whenLabel(d)})`)
      .join(' · '),
  };
}
