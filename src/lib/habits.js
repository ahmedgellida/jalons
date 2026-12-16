// Habitudes récurrentes : cochage quotidien, séries (streaks), taux de réussite.
//
// Habitude : { id, title, goalId|null, frequency: 'daily'|'days'|'weekly', days: [0..6] (lundi = 0),
//              timesPerWeek, minutes, time ('HH:MM' ou null), startDate, archived }
// Cochage : collection habitLogs { id: `${habitId}@${date}`, habitId, date, minutes } —
// identifiant déterministe : cocher le même jour sur deux appareils ne crée pas de doublon.
import { addDays, diffDays, parseISO, startOfWeek, timeToMin, todayISO } from './dates';

const weekdayOf = (iso) => (parseISO(iso).getDay() + 6) % 7; // 0 = lundi

export const FREQUENCIES = {
  daily: 'Tous les jours',
  days: 'Certains jours',
  weekly: 'Plusieurs fois par semaine',
};
export const logId = (habitId, date) => `${habitId}@${date}`;

const DAY_SHORT = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

export function frequencyLabel(h) {
  if (h.frequency === 'daily') return 'Tous les jours';
  if (h.frequency === 'weekly') return `${h.timesPerWeek} fois par semaine`;
  const d = [...(h.days || [])].sort();
  if (d.join() === '0,1,2,3,4') return 'Du lundi au vendredi';
  if (d.join() === '5,6') return 'Le week-end';
  return d.map((x) => DAY_SHORT[x]).join(', ');
}

/** L'habitude est-elle attendue ce jour-là ? (pour « N fois par semaine », n'importe quel jour compte) */
export const isScheduled = (h, date) =>
  date >= (h.startDate || '0000') && (h.frequency !== 'days' || (h.days || []).includes(weekdayOf(date)));

/** { habitId: Set(dates cochées) } */
export function doneDates(logs = []) {
  const out = {};
  for (const l of logs) (out[l.habitId] ||= new Set()).add(l.date);
  return out;
}

/**
 * Statistiques d'une habitude.
 * - quotidienne / certains jours : série = jours attendus consécutifs cochés (aujourd'hui non coché ne casse pas la série) ;
 * - N fois par semaine : série = semaines consécutives où l'objectif est atteint (semaine en cours comptée si atteinte).
 * rate : réussite sur les 30 derniers jours (ou 4 dernières semaines), en %.
 */
export function habitStats(h, done = new Set(), today = todayISO()) {
  const start = h.startDate || today;
  if (h.frequency === 'weekly') {
    const n = Math.max(1, h.timesPerWeek || 1);
    const countWeek = (ws) => {
      let c = 0;
      for (let i = 0; i < 7; i++) if (done.has(addDays(ws, i))) c++;
      return c;
    };
    const cur = startOfWeek(today);
    const thisWeek = countWeek(cur);
    let current = thisWeek >= n ? 1 : 0;
    const first = startOfWeek(start);
    for (let ws = addDays(cur, -7); ws >= first; ws = addDays(ws, -7)) {
      if (countWeek(ws) >= n) current++;
      else break;
    }
    let best = 0;
    let run = 0;
    for (let ws = first; ws <= cur; ws = addDays(ws, 7)) {
      if (countWeek(ws) >= n) best = Math.max(best, ++run);
      else if (ws !== cur) run = 0;
    }
    const weeks = [];
    for (let k = 1; k <= 4; k++) {
      const ws = addDays(cur, -7 * k);
      if (addDays(ws, 6) >= start) weeks.push(Math.min(n, countWeek(ws)));
    }
    if (thisWeek >= n) weeks.push(n);
    const rate = weeks.length ? Math.round((weeks.reduce((s, x) => s + x, 0) / (weeks.length * n)) * 100) : null;
    return { unit: 'semaine', current, best: Math.max(best, current), rate, thisWeek, target: n, doneToday: done.has(today) };
  }

  let current = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    if (!isScheduled(h, d)) continue;
    if (done.has(d)) current++;
    else if (d !== today) break;
  }
  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue;
    if (done.has(d)) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  let sched = 0;
  let hit = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    if (d < start) break;
    if (!isScheduled(h, d)) continue;
    if (d === today && !done.has(d)) continue;
    sched++;
    if (done.has(d)) hit++;
  }
  return { unit: 'jour', current, best: Math.max(best, current), rate: sched ? Math.round((hit / sched) * 100) : null, doneToday: done.has(today), scheduledToday: isScheduled(h, today) };
}

/** Habitudes à faire aujourd'hui (actives, attendues ce jour, objectif hebdo pas encore atteint). */
export function habitsForDay(state, date = todayISO()) {
  const done = doneDates(state.habitLogs);
  return (state.habits || [])
    .filter((h) => !h.archived && isScheduled(h, date))
    .filter((h) => {
      if (h.frequency !== 'weekly') return true;
      const s = habitStats(h, done[h.id], date);
      return s.doneToday || s.thisWeek < s.target;
    })
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title));
}

/** Plages réservées par les habitudes à heure fixe (quotidiennes ou certains jours) : [début, fin, habitude]. */
export function habitIntervals(habits = [], date) {
  const out = [];
  for (const h of habits) {
    if (h.archived || !h.time || !h.minutes || h.frequency === 'weekly' || !isScheduled(h, date)) continue;
    const s = timeToMin(h.time);
    out.push([s, Math.min(1440, s + h.minutes), h]);
  }
  return out;
}

/** Bilan d'une semaine (lundi → dimanche, jusqu'à aujourd'hui) pour la revue hebdomadaire. */
export function weekHabits(state, weekStart, today = todayISO()) {
  const done = doneDates(state.habitLogs);
  const end = addDays(weekStart, 6);
  return (state.habits || [])
    .filter((h) => !h.archived && (h.startDate || '0000') <= end)
    .map((h) => {
      const set = done[h.id] || new Set();
      let target = 0;
      let hit = 0;
      let minutes = 0;
      for (let i = 0; i < 7; i++) {
        const d = addDays(weekStart, i);
        if (set.has(d)) {
          hit++;
          minutes += h.minutes || 0;
        }
        if (h.frequency !== 'weekly' && isScheduled(h, d) && d <= today) target++;
      }
      if (h.frequency === 'weekly') {
        const elapsed = Math.min(7, diffDays(weekStart, today) + 1);
        target = elapsed >= 7 ? h.timesPerWeek : Math.min(h.timesPerWeek, Math.ceil((h.timesPerWeek * elapsed) / 7));
      }
      return { habit: h, hit, target, minutes, rate: target ? Math.min(100, Math.round((hit / target) * 100)) : null };
    });
}
