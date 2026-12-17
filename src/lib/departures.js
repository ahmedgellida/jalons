// Alerte d'échéance avant un départ : périodes communes qui bloquent les tâches (settings.habitPauses,
// tasks !== false) et qui commencent bientôt (ou sont en cours), croisées avec les étapes et objectifs
// non terminés dont la date tombe pendant l'absence ou juste après le retour.
import { generatePlan } from './planner';
import { addDays, diffDays, fmtDate, todayISO } from './dates';
import { marginDays } from './newDates';

export const DEFAULT_DEPARTURE_ALERT = { days: 14, after: 3 };
export const departureAlertOf = (settings) => ({ ...DEFAULT_DEPARTURE_ALERT, ...(settings?.departureAlert || {}) });

/** Occurrence concrète (en cours ou prochaine) d'une période ; annuelle : recalculée sur l'année. */
export function occurrence(p, today = todayISO()) {
  if (!p?.from || !p?.to) return null;
  if (!p.yearly) return p.to >= today ? { from: p.from, to: p.to } : null;
  const a = p.from.slice(5);
  const b = p.to.slice(5);
  const wrap = b < a;
  const Y = Number(today.slice(0, 4));
  for (const y of [Y - 1, Y, Y + 1]) {
    const from = `${y}-${a}`;
    const to = `${wrap ? y + 1 : y}-${b}`;
    if (to >= today) return { from, to };
  }
  return null;
}

/** Départs à surveiller : périodes « tâches aussi » en cours ou commençant dans `days` jours. */
export function upcomingDepartures(state, today = todayISO(), days = DEFAULT_DEPARTURE_ALERT.days) {
  return (state.settings?.habitPauses || [])
    .filter((p) => p.tasks !== false)
    .map((p) => ({ period: p, label: p.label || 'Période commune', ...occurrence(p, today) }))
    .filter((d) => d.from && diffDays(today, d.from) <= days)
    .sort((a, b) => a.from.localeCompare(b.from));
}

const leftMin = (tasks, idx) =>
  tasks.filter((t) => t.status !== 'done').reduce((s, t) => s + Math.max(0, (t.estimatedMinutes || 0) - (idx.actualByTask[t.id] || 0)), 0);

/**
 * Échéances menacées par chaque départ :
 * [{ key, from, to, label, daysUntil, ongoing, items: [{ key, kind, id, goalId, title, goalTitle, date, during, remainingMin }] }]
 * (seulement les départs qui ont au moins une échéance concernée).
 */
export function departureRisks(state, idx, today = todayISO(), opts = {}) {
  const { days, after } = { ...DEFAULT_DEPARTURE_ALERT, ...opts };
  const out = [];
  for (const d of upcomingDepartures(state, today, days)) {
    const until = addDays(d.to, after);
    const items = [];
    const take = (base, date, tasks) => {
      if (!date || date < today || date < d.from || date > until) return;
      items.push({ ...base, key: `${base.kind}:${base.id}`, date, during: date <= d.to, remainingMin: leftMin(tasks, idx) });
    };
    for (const g of state.goals) {
      const gs = idx.goalStats[g.id];
      if (!gs || gs.progress >= 100 || g.status === 'done') continue;
      for (const m of idx.milestonesByGoal[g.id] || []) {
        if (m.status === 'done' || idx.milestoneStats[m.id]?.progress >= 100) continue;
        take({ kind: 'milestone', id: m.id, goalId: g.id, title: m.title, goalTitle: g.title }, m.targetDate, idx.tasksByMilestone[m.id] || []);
      }
      take({ kind: 'goal', id: g.id, goalId: g.id, title: g.title, goalTitle: g.title }, g.deadline, idx.tasksByGoal[g.id] || []);
    }
    if (!items.length) continue;
    items.sort((a, b) => a.date.localeCompare(b.date));
    out.push({
      key: `${d.from}|${d.to}|${items.map((x) => `${x.key}@${x.date}`).join(',')}`,
      from: d.from,
      to: d.to,
      label: d.label,
      daysUntil: diffDays(today, d.from),
      ongoing: d.from <= today,
      items,
    });
  }
  return out;
}

/**
 * Analyse par le plan (qui évite déjà la période) : pour chaque échéance,
 * - 'free' : plus de travail restant (il suffit de valider) ;
 * - 'before' : le travail restant est planifié avant le départ (end < from) → date conservée, « avancer » possible ;
 * - 'after' : il ne tient pas avant → date proposée après le retour (fin projetée + marge, au moins retour + `after` j).
 */
export function departureProposals(state, idx, dep, today = todayISO(), opts = {}) {
  const { after } = { ...DEFAULT_DEPARTURE_ALERT, ...opts };
  const plan = generatePlan(state, idx);
  const eve = addDays(dep.from, -1);
  return dep.items.map((it) => {
    const end = it.kind === 'milestone' ? plan.milestoneEnd[it.id] || null : plan.goals.find((s) => s.goal.id === it.id)?.end || null;
    const unplaced = it.kind === 'goal' ? plan.goals.find((s) => s.goal.id === it.id)?.unplaced || 0 : 0;
    if (!it.remainingMin) return { ...it, status: 'free', end, eve, proposed: null };
    if (end && end < dep.from && !unplaced && eve >= today) return { ...it, status: 'before', end, eve, proposed: null };
    const back = addDays(dep.to, after);
    const base = end && end > back ? end : back;
    const proposed = end && end > back ? addDays(base, marginDays(diffDays(today, base))) : base;
    return { ...it, status: 'after', end, eve, proposed: proposed > it.date ? proposed : addDays(it.date, after) };
  });
}

/** « Voyage (15 → 24 déc.) » */
export const departureLabel = (d) =>
  `${d.label} (${fmtDate(d.from, { day: 'numeric', month: 'short' })} → ${fmtDate(d.to, { day: 'numeric', month: 'short' })})`;

/** « Départ dans 5 j », « Départ demain », « Pendant l'absence ». */
export const departureWhen = (d) =>
  d.ongoing ? 'Absence en cours' : d.daysUntil === 0 ? "Départ aujourd'hui" : d.daysUntil === 1 ? 'Départ demain' : `Départ dans ${d.daysUntil} j`;
