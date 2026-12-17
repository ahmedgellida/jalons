// Calculs de la revue hebdomadaire : prévu vs réalisé, précision des estimations, recommandations.
import { diffDays, fmtHours, todayISO, weekDays } from './dates';
import { weeklyCapacity, effectiveProtections } from './capacity';
import { habitTimeEntries } from './calc';
import { effectiveHabits } from './habits';

const sum = (list, f) => list.reduce((s, x) => s + (f(x) || 0), 0);

export const reviewId = (weekStart) => `review-${weekStart}`;

export function weekReview(state, idx, weekStart, today = todayISO()) {
  const days = weekDays(weekStart);
  const from = days[0];
  const to = days[6];
  const inWeek = (d) => d && d >= from && d <= to;

  // Semaine en cours : seules les tâches déjà échues comptent dans le taux de réalisation.
  const ongoing = today >= from && today <= to;
  const elapsedDays = ongoing ? diffDays(from, today) + 1 : today < from ? 0 : 7;
  const allTasks = state.tasks.filter((t) => inWeek(t.date));
  const tasks = allTasks.filter((t) => t.date <= today || t.status === 'done');
  const upcoming = allTasks.filter((t) => t.date > today && t.status !== 'done');
  const done = tasks.filter((t) => t.status === 'done');
  const unfinished = tasks.filter((t) => t.status !== 'done').sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));
  const entries = state.timeEntries.filter((e) => inWeek(e.date));

  const plannedMin = sum(tasks, (t) => t.estimatedMinutes);
  const actualMin = sum(entries, (e) => e.minutes);
  const byDay = days.map((date) => ({
    date,
    planned: sum(tasks.filter((t) => t.date === date), (t) => t.estimatedMinutes),
    actual: sum(entries.filter((e) => e.date === date), (e) => e.minutes),
  }));

  // Précision : tâches terminées de la semaine ayant une estimation et du temps enregistré.
  const measured = done
    .filter((t) => t.estimatedMinutes > 0 && (idx.actualByTask[t.id] || 0) > 0)
    .map((t) => ({ task: t, estimated: t.estimatedMinutes, actual: idx.actualByTask[t.id] }));
  const accuracy = measured.length ? sum(measured, (m) => m.actual) / sum(measured, (m) => m.estimated) : null;
  const overruns = measured
    .filter((m) => m.actual > m.estimated)
    .sort((a, b) => b.actual - b.estimated - (a.actual - a.estimated))
    .slice(0, 5);

  const habitWeek = habitTimeEntries(state).filter((e) => inWeek(e.date));
  const byGoal = state.goals
    .map((g) => {
      const gt = tasks.filter((t) => t.goalId === g.id);
      const ge = entries.filter((e) => idx.taskById[e.taskId]?.goalId === g.id);
      const habitMin = sum(habitWeek.filter((e) => e.goalId === g.id), (e) => e.minutes);
      return {
        goal: g,
        planned: gt.length,
        done: gt.filter((t) => t.status === 'done').length,
        plannedMin: sum(gt, (t) => t.estimatedMinutes),
        actualMin: sum(ge, (e) => e.minutes) + habitMin, // temps investi (tâches + habitudes liées)
        habitMin,
      };
    })
    .filter((r) => r.planned || r.actualMin);

  const weekCapacity = weeklyCapacity(state.commitments || [], state.settings, weekStart, effectiveProtections(state), effectiveHabits(state));
  // Capacité au prorata des jours écoulés pour la semaine en cours.
  const capacity = weekCapacity.days.slice(0, elapsedDays).reduce((s, d) => s + d.plannableMin, 0) * (state.settings.allocationPct / 100);

  return {
    from,
    to,
    ongoing,
    elapsedDays,
    upcoming,
    days,
    tasks,
    done,
    unfinished,
    plannedMin,
    actualMin,
    byDay,
    byGoal,
    completion: tasks.length ? Math.round((done.length / tasks.length) * 100) : null,
    accuracy,
    overruns,
    activeDays: byDay.filter((d) => d.actual > 0).length,
    pomodoros: entries.filter((e) => e.source === 'pomodoro').length,
    capacity,
  };
}

/** Recommandations déduites des chiffres de la semaine. */
export function insights(r, state, idx) {
  const out = [];
  const pct = state.settings.allocationPct;
  if (r.tasks.length >= 3 && r.completion < 60) {
    out.push({
      tone: 'warning',
      text: `${r.completion} % des tâches prévues ont été réalisées. Allégez le plan : baissez la part du temps libre allouée aux objectifs (${pct} % actuellement) ou découpez les tâches en sessions plus courtes.`,
      action: 'capacity',
    });
  } else if (r.tasks.length >= 3 && r.completion >= 90) {
    out.push({ tone: 'good', text: `Excellent : ${r.completion} % des tâches prévues réalisées. Si vous gardez de l'énergie, vous pouvez augmenter légèrement la part allouée.` });
  }
  if (r.accuracy != null && r.accuracy > 1.2) {
    out.push({
      tone: 'warning',
      text: `Vos tâches ont pris en moyenne ${Math.round((r.accuracy - 1) * 100)} % de temps en plus que prévu. Ajustez les estimations des tâches restantes pour un plan réaliste.`,
      action: 'estimate',
    });
  } else if (r.accuracy != null && r.accuracy < 0.8) {
    out.push({ tone: 'info', action: 'estimate', text: `Vous surestimez vos tâches (${Math.round((1 - r.accuracy) * 100)} % de temps en moins que prévu) : vos estimations peuvent être réduites.` });
  } else if (r.accuracy != null) {
    out.push({ tone: 'good', text: 'Vos estimations sont fiables (écart inférieur à 20 %).' });
  }
  if (r.capacity > 0 && r.actualMin < r.capacity * 0.5) {
    out.push({ tone: 'info', text: `${fmtHours(r.actualMin)} investies sur ${fmtHours(r.capacity)} disponibles pour vos objectifs. Pensez à lancer le chronomètre pour que le temps réel soit enregistré.` });
  }
  if (r.activeDays > 0 && r.activeDays <= 2) {
    out.push({ tone: 'info', text: `Travail concentré sur ${r.activeDays} jour(s) : de courtes sessions plus régulières facilitent la progression.` });
  }
  if (r.unfinished.length) {
    out.push({ tone: 'warning', text: `${r.unfinished.length} tâche(s) non terminée(s) : replanifiez-les ci-dessous ou remettez-les « à programmer » puis relancez le plan.`, action: 'plan' });
  }
  const risky = state.goals.filter((g) => ['late', 'at_risk'].includes(idx.goalStats[g.id].health));
  if (risky.length) {
    out.push({ tone: 'warning', text: `Objectifs à surveiller : ${risky.map((g) => g.title).join(', ')}.`, action: 'plan' });
  }
  return out;
}
