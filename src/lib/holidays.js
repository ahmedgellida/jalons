// Jours fériés du Maroc, ajoutés aux périodes communes (settings.holidays, synchronisé) :
// { enabled, habits: true, tasks: true, off: [clés exclues], shift: { 'fitr-1448': 1 } }.
// Fêtes fixes : dates civiles. Fêtes religieuses : calendrier hégirien Umm al-Qura (Intl), estimation
// à ± 1 jour près (le Maroc fixe la date à l'observation du croissant) ; décalage réglable par occurrence.
import { addDays, todayISO } from './dates';

export const FIXED_HOLIDAYS = [
  { key: 'newyear', md: '01-01', label: 'Nouvel an' },
  { key: 'manifesto', md: '01-11', label: "Manifeste de l'Indépendance" },
  { key: 'amazigh', md: '01-14', label: 'Nouvel an amazigh' },
  { key: 'labour', md: '05-01', label: 'Fête du Travail' },
  { key: 'throne', md: '07-30', label: 'Fête du Trône' },
  { key: 'oued', md: '08-14', label: 'Allégeance Oued Ed-Dahab' },
  { key: 'revolution', md: '08-20', label: 'Révolution du Roi et du Peuple' },
  { key: 'youth', md: '08-21', label: 'Fête de la Jeunesse' },
  { key: 'unity', md: '10-31', label: "Fête de l'Unité" },
  { key: 'green', md: '11-06', label: 'Marche Verte' },
  { key: 'independence', md: '11-18', label: "Fête de l'Indépendance" },
];

// mois / jour hégiriens du premier jour, nombre de jours fériés
export const RELIGIOUS_HOLIDAYS = [
  { key: 'fitr', hm: 10, hd: 1, days: 2, label: 'Aïd al-Fitr' },
  { key: 'adha', hm: 12, hd: 10, days: 2, label: 'Aïd al-Adha' },
  { key: 'hijri', hm: 1, hd: 1, days: 1, label: '1er Moharram (Nouvel an hégirien)' },
  { key: 'mawlid', hm: 3, hd: 12, days: 2, label: 'Aïd al-Mawlid' },
];

export const HOLIDAY_LABELS = Object.fromEntries([...FIXED_HOLIDAYS, ...RELIGIOUS_HOLIDAYS].map((h) => [h.key, h.label]));

export const DEFAULT_HOLIDAYS = { enabled: false, habits: true, tasks: true, off: [], shift: {} };
export const holidaysOf = (settings) => ({ ...DEFAULT_HOLIDAYS, ...(settings?.holidays || {}) });

let hijriFmt;
function hijriParts(iso) {
  if (hijriFmt === undefined) {
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
      hijriFmt = /islamic/.test(f.resolvedOptions().calendar) ? f : null;
    } catch {
      hijriFmt = null;
    }
  }
  if (!hijriFmt) return null;
  const p = Object.fromEntries(hijriFmt.formatToParts(new Date(`${iso}T12:00:00Z`)).map((x) => [x.type, x.value]));
  return { y: Number(p.year || p.relatedYear), m: Number(p.month), d: Number(p.day) };
}

/** Le navigateur sait-il calculer les fêtes religieuses ? */
export const religiousSupported = () => (hijriParts('2026-01-01'), Boolean(hijriFmt));

const yearCache = new Map();
/** Fêtes (avant exclusions et décalages) qui commencent pendant l'année civile `year`. */
export function holidaysForYear(year) {
  if (yearCache.has(year)) return yearCache.get(year);
  const out = FIXED_HOLIDAYS.map((h) => ({ key: h.key, id: `${h.key}-${year}`, label: h.label, from: `${year}-${h.md}`, to: `${year}-${h.md}`, religious: false }));
  if (religiousSupported()) {
    for (let d = `${year}-01-01`; d.startsWith(String(year)); d = addDays(d, 1)) {
      const h = hijriParts(d);
      const r = RELIGIOUS_HOLIDAYS.find((x) => x.hm === h.m && x.hd === h.d);
      if (r) out.push({ key: r.key, id: `${r.key}-${h.y}`, label: r.label, from: d, to: addDays(d, r.days - 1), religious: true });
    }
  }
  out.sort((a, b) => a.from.localeCompare(b.from));
  yearCache.set(year, out);
  return out;
}

/** Fêtes de l'année précédente à l'année suivante, décalages appliqués ; `all` garde les fêtes exclues. */
export function holidayList(settings, today = todayISO(), all = false) {
  const cfg = holidaysOf(settings);
  const Y = Number(today.slice(0, 4));
  const off = new Set(cfg.off || []);
  return [Y - 1, Y, Y + 1]
    .flatMap(holidaysForYear)
    .filter((h) => all || !off.has(h.key))
    .map((h) => {
      const s = (h.religious && cfg.shift?.[h.id]) || 0;
      return s ? { ...h, from: addDays(h.from, s), to: addDays(h.to, s), shift: s } : h;
    });
}

const pauseCache = new WeakMap();
const NONE = Object.freeze([]);
/**
 * Jours fériés vus comme des périodes communes { from, to, label, holiday: true, tasks } pour `target`
 * ('habits' ou 'tasks') ; [] si désactivé. Résultat stable tant que les réglages et le jour ne changent pas.
 */
export function holidayPauses(settings, target, today = todayISO()) {
  const raw = settings?.holidays;
  if (!raw?.enabled) return NONE;
  const cfg = holidaysOf(settings);
  if (cfg[target] === false) return NONE;
  const hit = pauseCache.get(raw);
  const key = `${target}|${today}`;
  if (hit?.[key]) return hit[key];
  const out = holidayList(settings, today).map((h) => ({ from: h.from, to: h.to, label: h.label, holiday: true, id: h.id, tasks: cfg.tasks !== false }));
  pauseCache.set(raw, { ...(hit || {}), [key]: out });
  return out;
}
