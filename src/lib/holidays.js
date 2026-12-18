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

export const DEFAULT_HOLIDAYS = {
  enabled: false, habits: true, tasks: true, off: [], shift: {},
  bridges: false, // ponts : vendredi après un jeudi férié, lundi avant un mardi férié
  confirmed: [], // fêtes religieuses dont la date a été confirmée
  eve: true, eveTime: '19:00', // rappel la veille
};
// Les vacances scolaires ont été retirées (issue #11) : d'anciens réglages school* sont ignorés.
export const holidaysOf = (settings) => ({ ...DEFAULT_HOLIDAYS, ...(settings?.holidays || {}), school: false });

let hijriFmt;
export function hijriParts(iso) {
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

/**
 * Décalage effectif d'une fête religieuse : le sien, plus pour l'Aïd al-Fitr celui du début du Ramadan de la même
 * année hégirienne (un Ramadan commencé un jour plus tard décale l'estimation de l'Aïd d'autant). Un Aïd confirmé
 * garde sa date : il ne suit plus le Ramadan.
 */
export function holidayShift(settings, id) {
  const cfg = holidaysOf(settings);
  const own = cfg.shift?.[id] || 0;
  if (!id?.startsWith('fitr-')) return own;
  const pin = cfg.fitrPin?.[id];
  if (pin != null && (cfg.confirmed || []).includes(id)) return pin;
  return own + (settings?.ramadan?.shift?.[`ramadan-${id.slice(5)}`] || 0);
}

/** Réglage des jours fériés après confirmation (on) ou annulation : un Aïd al-Fitr confirmé fige son décalage. */
export function confirmHoliday(settings, id, on = true) {
  const cfg = holidaysOf(settings);
  const set = new Set(cfg.confirmed || []);
  const pin = { ...(cfg.fitrPin || {}) };
  if (on) {
    if (id.startsWith('fitr-')) pin[id] = holidayShift(settings, id);
    set.add(id);
  } else {
    set.delete(id);
    delete pin[id];
  }
  return { ...cfg, confirmed: [...set], fitrPin: pin };
}

/** Années couvertes autour de l'année Y : la précédente et les 5 suivantes (jours fériés reportés d'année en année). */
export const YEARS_AHEAD = 5;
export const yearsAround = (Y) => Array.from({ length: YEARS_AHEAD + 2 }, (_, i) => Y - 1 + i);

const dow = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = dimanche

/**
 * Jours fériés (décalages appliqués) et ponts selon les réglages, de l'année précédente
 * aux 5 années suivantes (yearsAround), triés : [{ key, id, label, from, to, kind: 'holiday'|'bridge', religious?, shift?, off? }].
 * `all` garde les éléments exclus (marqués off) pour l'écran de réglage.
 */
export function holidayList(settings, today = todayISO(), all = false) {
  const cfg = holidaysOf(settings);
  const Y = Number(today.slice(0, 4));
  const off = new Set(cfg.off || []);
  const confirmed = new Set(cfg.confirmed || []);
  const out = [];
  if (cfg.enabled) {
    const hol = yearsAround(Y).flatMap(holidaysForYear).map((h) => {
      const s = h.religious ? holidayShift(settings, h.id) : 0;
      return {
        ...h,
        kind: 'holiday',
        ...(s ? { from: addDays(h.from, s), to: addDays(h.to, s), shift: s } : {}),
        ...(h.religious && confirmed.has(h.id) ? { confirmed: true } : {}),
        ...(off.has(h.key) ? { off: true } : {}),
      };
    });
    out.push(...hol);
    if (cfg.bridges) {
      const on = hol.filter((h) => !h.off);
      const isHol = (d) => on.some((h) => d >= h.from && d <= h.to);
      for (const h of on) {
        const cands = [];
        if (dow(h.to) === 4) cands.push(addDays(h.to, 1)); // jeudi férié → vendredi
        if (dow(h.from) === 2) cands.push(addDays(h.from, -1)); // mardi férié → lundi
        for (const d of cands) {
          if (isHol(d) || out.some((x) => x.kind === 'bridge' && x.from === d)) continue;
          const key = `bridge:${h.key}`;
          out.push({ key, id: `bridge-${h.id}`, label: `Pont (${h.label})`, from: d, to: d, kind: 'bridge', ...(off.has(key) ? { off: true } : {}) });
        }
      }
    }
  }
  return out.filter((h) => all || !h.off).sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

/** Effet d'un élément : { habits, tasks }. */
export function holidayEffect(cfg) {
  return { habits: cfg.habits !== false, tasks: cfg.tasks !== false };
}

const pauseCache = new WeakMap();
const NONE = Object.freeze([]);
/**
 * Jours fériés et ponts vus comme des périodes communes { from, to, label, holiday: true, id, tasks }
 * pour `target` ('habits' ou 'tasks') ; [] si rien n'est activé. Résultat stable tant que les réglages et le jour ne changent pas.
 */
export function holidayPauses(settings, target, today = todayISO()) {
  const raw = settings?.holidays;
  if (!raw?.enabled) return NONE;
  const cfg = holidaysOf(settings);
  const hit = pauseCache.get(raw);
  const key = `${target}|${today}|${JSON.stringify(settings?.ramadan?.shift || {})}`;
  if (hit?.[key]) return hit[key];
  const list = holidayList(settings, today)
    .map((h) => ({ h, e: holidayEffect(cfg, h) }))
    .filter(({ e }) => e[target])
    .map(({ h, e }) => ({ from: h.from, to: h.to, label: h.label, holiday: true, kind: h.kind, id: h.id, tasks: e.tasks }));
  const out = list.length ? list : NONE;
  pauseCache.set(raw, { ...(hit || {}), [key]: out });
  return out;
}

/**
 * Toutes les périodes (jours fériés, ponts selon le réglage), même si elles ne sont pas activées pour toutes
 * les habitudes : une habitude peut les demander pour elle seule (pauseHolidays). Les éléments exclus à la main (off) restent exclus. Mis en cache.
 */
const allCache = new WeakMap();
const NO_CFG = {};
export function allHolidayPeriods(settings, today = todayISO()) {
  const raw = settings?.holidays || NO_CFG;
  const key = `${today}|${JSON.stringify(settings?.ramadan?.shift || {})}`;
  const hit = allCache.get(raw);
  if (hit?.[key]) return hit[key];
  const forced = { ...settings, holidays: { ...holidaysOf(settings), enabled: true } };
  const list = holidayList(forced, today).map((h) => ({ from: h.from, to: h.to, label: h.label, holiday: true, kind: h.kind, id: h.id }));
  const out = list.length ? list : NONE;
  allCache.set(raw, { ...(hit || {}), [key]: out });
  return out;
}

/**
 * Rappel de la veille : période (jour férié, pont, vacances) qui commence le lendemain de `date`, fusionnée avec
 * celles qui la prolongent ; null si `date` est déjà dans une période. { id, label, from, to, days, habits, tasks }.
 */
export function holidayEve(settings, date) {
  const cfg = holidaysOf(settings);
  if (!cfg.enabled || cfg.eve === false) return null;
  const list = holidayList(settings, date)
    .map((h) => ({ ...h, ...holidayEffect(cfg, h) }))
    .filter((h) => h.habits || h.tasks);
  const tomorrow = addDays(date, 1);
  if (list.some((h) => date >= h.from && date <= h.to)) return null;
  const first = list.filter((h) => h.from === tomorrow);
  if (!first.length) return null;
  let to = tomorrow;
  const parts = [];
  for (let grew = true; grew; ) {
    grew = false;
    for (const h of list) {
      if (h.from <= addDays(to, 1) && h.to >= tomorrow && !parts.includes(h)) {
        parts.push(h);
        if (h.to > to) to = h.to;
        grew = true;
      }
    }
  }
  const main = first.find((h) => h.kind === 'holiday') || first[0];
  return {
    id: `${main.id}`,
    label: (() => {
      const names = [...new Set(parts.filter((h) => h.kind !== 'bridge').map((h) => h.label))].slice(0, 3);
      const bridge = parts.some((h) => h.kind === 'bridge');
      return names.length ? `${names.join(' + ')}${bridge ? ' + pont' : ''}` : parts[0].label;
    })(),
    from: tomorrow,
    to,
    days: Math.round((new Date(`${to}T12:00:00Z`) - new Date(`${tomorrow}T12:00:00Z`)) / 864e5) + 1,
    habits: parts.some((h) => h.habits),
    tasks: parts.some((h) => h.tasks),
  };
}

/** Texte de la notification de la veille (tâches prévues sur la période comptées). */
export function holidayEveNotification(state, date) {
  const e = holidayEve(state.settings, date);
  if (!e) return null;
  const n = e.tasks ? state.tasks.filter((t) => t.status !== 'done' && t.status !== 'postponed' && t.date >= e.from && t.date <= e.to).length : 0;
  const effects = [
    e.habits && 'routines en pause',
    e.tasks && (n ? `${n} tâche${n > 1 ? 's' : ''} prévue${n > 1 ? 's' : ''} à déplacer` : 'aucune tâche planifiée'),
  ].filter(Boolean);
  return {
    key: `hol:${e.id}`,
    title: `Demain : ${e.label}${e.days > 1 ? ` (${e.days} jours)` : ''}`,
    body: effects.length ? `${effects.join(', ').replace(/^./, (c) => c.toUpperCase())}.` : 'Jour férié.',
    url: n ? './#/today' : './#/habits',
  };
}
