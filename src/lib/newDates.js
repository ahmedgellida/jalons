// Proposition de nouvelles dates : pour chaque étape ou objectif en retard (date dépassée, ou fin projetée
// après la date cible), une date réaliste = fin projetée par le plan (vos créneaux libres, la part de temps
// allouée aux objectifs, les autres objectifs et les tâches déjà programmées) + une marge.
import { generatePlan } from './planner';
import { addDays, diffDays, fmtMinutes, todayISO } from './dates';

/** Marge ajoutée à la fin projetée : 15 % du délai restant, entre 1 et 14 jours. */
export const marginDays = (span) => Math.min(14, Math.max(1, Math.round(Math.max(0, span) * 0.15)));

const leftMin = (tasks, idx) =>
  tasks.filter((t) => t.status !== 'done').reduce((s, t) => s + Math.max(0, (t.estimatedMinutes || 0) - (idx.actualByTask[t.id] || 0)), 0);

/**
 * @returns {{ items: [{ key, kind, id, goalId, title, goalTitle, current, end, proposed, margin, remainingMin, feasible, entity }] }}
 * feasible = false : le travail ne tient pas dans l'horizon du plan (2 ans) — pas de date proposée.
 */
export function proposeDates(state, idx, today = todayISO()) {
  const plan = generatePlan(state, idx);
  const items = [];
  for (const g of state.goals) {
    const gs = idx.goalStats[g.id];
    if (!gs || gs.progress >= 100) continue;
    const summary = plan.goals.find((s) => s.goal.id === g.id);
    let latestProposed = null;

    for (const m of idx.milestonesByGoal[g.id] || []) {
      if (m.status === 'done' || idx.milestoneStats[m.id]?.progress >= 100 || !m.targetDate) continue;
      const end = plan.milestoneEnd[m.id] || null;
      const late = m.targetDate < today || (end && end > m.targetDate);
      if (!late) continue;
      const tasks = idx.tasksByMilestone[m.id] || [];
      // Étape dont tout le travail est fait mais non validée : rien à replanifier.
      if (!end && tasks.length && tasks.every((t) => t.status === 'done')) continue;
      const base = end || today;
      const margin = marginDays(diffDays(today, base));
      const proposed = addDays(base, margin);
      latestProposed = latestProposed && latestProposed > proposed ? latestProposed : proposed;
      items.push({
        key: `milestone:${m.id}`, kind: 'milestone', id: m.id, goalId: g.id, title: m.title, goalTitle: g.title,
        current: m.targetDate, end, proposed, margin, remainingMin: leftMin(tasks, idx), feasible: true, entity: m, noTasks: !tasks.length,
      });
    }

    const end = summary?.end || null;
    const unplaced = summary?.unplaced || 0;
    const goalLate = g.deadline < today || (end && end > g.deadline) || unplaced > 0 || (latestProposed && latestProposed > g.deadline);
    if (goalLate) {
      const base = end || today;
      const margin = marginDays(diffDays(today, base));
      let proposed = addDays(base, margin);
      if (latestProposed && latestProposed > proposed) proposed = latestProposed;
      items.push({
        key: `goal:${g.id}`, kind: 'goal', id: g.id, goalId: g.id, title: g.title, goalTitle: g.title,
        current: g.deadline, end, proposed: unplaced > 0 ? null : proposed, margin, remainingMin: leftMin(idx.tasksByGoal[g.id] || [], idx),
        feasible: unplaced === 0, unplaced, entity: g,
      });
    }
  }
  return { items };
}

/** Explication courte : « ~4 h 30 de travail restant · fin prévue le 23 déc. · + 2 j de marge ». */
export function proposalReason(p, fmtDate) {
  if (!p.feasible) return `~${fmtMinutes(p.unplaced)} de travail ne trouvent pas de place dans les 2 prochaines années : augmentez le temps alloué ou réduisez l'objectif.`;
  return [
    p.noTasks ? 'étape sans tâche : 30 min prévues pour la découper, date à revoir ensuite' : null,
    p.remainingMin ? `~${fmtMinutes(p.remainingMin)} de travail restant` : null,
    p.end ? `fin prévue le ${fmtDate(p.end)} selon votre temps disponible` : 'aucun travail planifié restant',
    `+ ${p.margin} j de marge`,
  ]
    .filter(Boolean)
    .join(' · ');
}
