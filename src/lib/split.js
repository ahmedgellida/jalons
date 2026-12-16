// Découpage automatique des tâches trop longues en sessions élémentaires « (k/n) ».
//
// Candidates (non terminées, non récurrentes, sans chrono en cours, sans refus « noSplit ») :
// - 'long'     : reste à faire (estimé − temps passé) > sessionMax ;
// - 'slipping' : replanifiée au moins SLIP_LIMIT fois et reste ≥ 30 min (on la coupe en deux ou plus).
// La partie 1 reste la tâche d'origine (temps passé, historique, créneau conservés) ;
// les suivantes sont créées puis placées dans les premiers créneaux libres à partir du même jour.
import { todayISO } from './dates';
import { reschedule } from './reschedule';

export const SLIP_LIMIT = 3;
const MIN = 15;
const r5 = (m) => Math.round(m / 5) * 5;

export const remainingOf = (t, idx) => Math.max(0, (t.estimatedMinutes || 0) - (idx.actualByTask[t.id] || 0));
export const baseTitle = (title) => String(title).replace(/\s*\(\d+\/\d+\)\s*$/, '');

/** Durées des parties : n parties équilibrées (multiples de 5 min, ≥ 15 min). */
export function splitMinutes(total, target) {
  const tgt = Math.max(MIN, target);
  const n = Math.max(2, Math.ceil(total / tgt));
  const parts = Array.from({ length: n }, () => Math.max(MIN, r5(total / n)));
  // Ajuste la dernière partie pour que la somme corresponde (à 5 min près).
  const diff = r5(total) - parts.reduce((s, x) => s + x, 0);
  parts[n - 1] = Math.max(MIN, parts[n - 1] + diff);
  return parts;
}

export function splitCandidates(state, idx) {
  const max = state.settings.sessionMax || 60;
  const out = [];
  for (const t of state.tasks) {
    if (t.status === 'done' || t.noSplit || (t.recurrence && t.recurrence !== 'none') || state.activeTimer?.taskId === t.id) continue;
    const rem = remainingOf(t, idx);
    if (rem > max) out.push({ task: t, reason: 'long', remaining: rem, parts: splitMinutes(rem, max) });
    else if ((t.reschedules || 0) >= SLIP_LIMIT && rem >= 2 * MIN) {
      out.push({ task: t, reason: 'slipping', remaining: rem, parts: splitMinutes(rem, Math.min(max, Math.max(MIN, r5(rem / 2)))) });
    }
  }
  return out;
}

const newId = () =>
  globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

/**
 * Prépare le découpage de plusieurs tâches.
 * @param items [{ task, parts }]
 * @returns {{ updates: [{id, patch}], adds: [task], undo: { patches, removeIds }, placed, unplaced }}
 */
export function buildSplit(state, idx, items, now = new Date()) {
  const today = todayISO();
  const updates = [];
  const adds = [];
  const undo = { patches: {}, removeIds: [] };
  for (const { task: t, parts } of items) {
    const n = parts.length;
    const title = baseTitle(t.title);
    const label = (k) => `${title} (${k}/${n})`;
    const actual = idx.actualByTask[t.id] || 0;
    updates.push({ id: t.id, patch: { title: label(1), estimatedMinutes: actual + parts[0], reschedules: 0 } });
    undo.patches[t.id] = { title: t.title, estimatedMinutes: t.estimatedMinutes, reschedules: t.reschedules || 0 };
    parts.slice(1).forEach((m, i) => {
      const id = newId();
      undo.removeIds.push(id);
      adds.push({
        id, splitOf: t.id, title: label(i + 2), goalId: t.goalId, milestoneId: t.milestoneId, estimatedMinutes: m,
        // Jour de départ pour la recherche de créneau (au plus tôt le jour de la tâche d'origine).
        date: t.date && t.date > today ? t.date : today, startTime: null,
        notes: t.notes ? `${t.notes}\n(Partie ${i + 2}/${n})` : `Partie ${i + 2}/${n} de « ${title} ».`,
        status: 'planned', recurrence: 'none', priority: t.priority,
      });
    });
  }

  // État après découpage (sans les nouvelles parties) pour chercher leurs créneaux.
  // La partie 1 garde son créneau (raccourci) ; si elle n'en a pas (sans heure, non datée
  // ou en retard), elle est placée elle aussi, avant les suivantes.
  const patchOf = Object.fromEntries(updates.map((u) => [u.id, u.patch]));
  const patched = { ...state, tasks: state.tasks.map((t) => (patchOf[t.id] ? { ...t, ...patchOf[t.id] } : t)) };
  const moving = [];
  for (const { task: t } of items) {
    if (!t.date || !t.startTime || t.date < today) {
      moving.push({ ...t, ...patchOf[t.id], date: t.date && t.date > today ? t.date : today });
      undo.patches[t.id] = { ...undo.patches[t.id], date: t.date ?? null, startTime: t.startTime ?? null };
    }
    moving.push(...adds.filter((x) => x.splitOf === t.id));
  }
  const { moves, unplaced } = reschedule(patched, idx, now, { tasks: moving });
  const placedById = Object.fromEntries(moves.map((m) => [m.task.id, m.to]));
  for (const u of updates) if (placedById[u.id]) Object.assign(u.patch, placedById[u.id]);
  const finalAdds = adds.map(({ splitOf, ...a }) => (placedById[a.id] ? { ...a, ...placedById[a.id] } : { ...a, date: null, startTime: null }));
  return { updates, adds: finalAdds, undo, placed: moves.length, unplaced: unplaced.length, moving: moving.length };
}
