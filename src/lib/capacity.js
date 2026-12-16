// Calcul du temps disponible à partir des activités obligatoires.
// Les intervalles sont exprimés en minutes depuis minuit : [début, fin[.
import { parseISO, timeToMin, todayISO, weekDays } from './dates';
import { prayerIntervals } from './prayer';

/** 0 = lundi … 6 = dimanche */
export const weekdayOf = (iso) => (parseISO(iso).getDay() + 6) % 7;

export const total = (intervals) => intervals.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);

export function mergeIntervals(list) {
  const sorted = list.filter(([a, b]) => b > a).map(([a, b]) => [a, b]).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/**
 * Intervalles occupés par chaque activité un jour de semaine donné.
 * Une activité qui passe minuit (ex. sommeil 23:00 → 07:00) occupe la fin du jour
 * sélectionné et le début du jour suivant.
 */
export function commitmentIntervals(commitments, weekday) {
  const res = [];
  for (const c of commitments) {
    const s = timeToMin(c.start);
    const e = timeToMin(c.end);
    if (e > s) {
      if (c.days.includes(weekday)) res.push([s, e, c]);
    } else {
      if (c.days.includes(weekday)) res.push([s, 1440, c]);
      if (c.days.includes((weekday + 6) % 7) && e > 0) res.push([0, e, c]);
    }
  }
  return res;
}

export const busyIntervals = (commitments, weekday) =>
  mergeIntervals(commitmentIntervals(commitments, weekday).map(([a, b]) => [a, b]));

/** Complément des intervalles occupés dans la plage [from, to[. */
export function complement(busy, from, to) {
  const out = [];
  let cur = from;
  for (const [a, b] of busy) {
    if (b <= cur) continue;
    if (a >= to) break;
    if (a > cur) out.push([cur, Math.min(a, to)]);
    cur = Math.max(cur, b);
  }
  if (cur < to) out.push([cur, to]);
  return out;
}

/** Créneaux libres exploitables d'un jour (dans la plage de planification, ≥ créneau minimal). */
export function freeSlots(commitments, weekday, settings, extraBusy = []) {
  const busy = mergeIntervals([...busyIntervals(commitments, weekday), ...extraBusy]);
  return complement(busy, timeToMin(settings.dayStart), timeToMin(settings.dayEnd)).filter(
    ([a, b]) => b - a >= settings.minSlot
  );
}

/** Durée hebdomadaire (minutes) d'une activité. */
export function commitmentWeeklyMinutes(c) {
  const s = timeToMin(c.start);
  const e = timeToMin(c.end);
  const perDay = e > s ? e - s : 1440 - s + e;
  return perDay * c.days.length;
}

/** Intervalles bloqués par les prières à une date (format [début, fin]). */
export const prayerBusy = (iso, settings) => prayerIntervals(iso, settings).map(([a, b]) => [a, b]);

/**
 * Synthèse hebdomadaire (semaine contenant refDate, les prières variant chaque jour) :
 * temps obligatoire, libre, planifiable et alloué aux objectifs.
 */
export function weeklyCapacity(commitments, settings, refDate = todayISO()) {
  const days = weekDays(refDate).map((date, d) => {
    const prayers = prayerIntervals(date, settings);
    const prayerIv = prayers.map(([a, b]) => [a, b]);
    const busy = mergeIntervals([...busyIntervals(commitments, d), ...prayerIv]);
    const slots = freeSlots(commitments, d, settings, prayerIv);
    return { weekday: d, date, prayers, busy, slots, busyMin: total(busy), freeMin: 1440 - total(busy), plannableMin: total(slots) };
  });
  const sum = (k) => days.reduce((s, x) => s + x[k], 0);
  const byType = {};
  for (const c of commitments) byType[c.type] = (byType[c.type] || 0) + commitmentWeeklyMinutes(c);
  const prayerMin = days.reduce((s, x) => s + total(x.prayers), 0);
  if (prayerMin) byType.prayer = (byType.prayer || 0) + prayerMin;
  const plannableMin = sum('plannableMin');
  return {
    days,
    byType,
    busyMin: sum('busyMin'),
    freeMin: sum('freeMin'),
    plannableMin,
    goalMin: Math.round((plannableMin * settings.allocationPct) / 100),
  };
}
