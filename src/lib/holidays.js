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
  school: false, schoolSystem: 'public', schoolHabits: false, schoolTasks: true, schoolEdits: {}, // vacances scolaires
  confirmed: [], // fêtes religieuses et vacances « à confirmer » dont la date a été confirmée
  eve: true, eveTime: '19:00', // rappel la veille
};
export const holidaysOf = (settings) => ({ ...DEFAULT_HOLIDAYS, ...(settings?.holidays || {}) });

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

// Vacances scolaires 2026-2027, à compléter chaque année à la publication des nouveaux calendriers.
// Enseignement public : décision du ministère de l'Éducation nationale n° 047.26 du 3 juillet 2026.
// Congés de l'Aïd : dates prévisionnelles (lune). Mission française (AEFE) : calendrier de l'enseignement français
// au Maroc du 1er juin 2026 (reprise le lundi : dernier jour de congé le dimanche).
// Recoupé avec https://agendamaroc.com/vacances-scolaires/2026-2027 (mise à jour du 30/11/2026).
// tentative : date non officielle (affichée « à confirmer », modifiable, confirmable).
// linked : fête religieuse dont les congés suivent le décalage et la confirmation (sauf dates modifiées à la main).
export const SCHOOL_CALENDARS = {
  public: {
    label: 'Enseignement public',
    year: '2026-2027',
    items: [
      { id: 'school-2026-1', from: '2026-10-18', to: '2026-10-25', label: 'Vacances scolaires (1re pause)' },
      { id: 'school-2026-2', from: '2026-12-06', to: '2026-12-13', label: 'Vacances scolaires (2e pause)' },
      { id: 'school-2027-mid', from: '2027-01-24', to: '2027-01-31', label: 'Vacances de mi-année' },
      { id: 'school-2027-fitr', from: '2027-03-08', to: '2027-03-11', label: 'Congés scolaires de l’Aïd al-Fitr', tentative: true, linked: 'fitr-1448' },
      { id: 'school-2027-3', from: '2027-03-21', to: '2027-03-28', label: 'Vacances scolaires (3e pause)' },
      { id: 'school-2027-4', from: '2027-05-09', to: '2027-05-16', label: 'Vacances scolaires (4e pause)' },
      { id: 'school-2027-adha', from: '2027-05-16', to: '2027-05-18', label: 'Congés scolaires de l’Aïd al-Adha', tentative: true, linked: 'adha-1448' },
      { id: 'school-2027-summer', from: '2027-07-03', to: '2027-09-02', label: "Grandes vacances d'été" },
    ],
  },
  aefe: {
    label: 'Mission française (AEFE)',
    year: '2026-2027',
    items: [
      { id: 'aefe-2026-toussaint', from: '2026-10-17', to: '2026-11-01', label: 'Vacances de la Toussaint' },
      { id: 'aefe-2026-noel', from: '2026-12-19', to: '2027-01-03', label: 'Vacances de Noël' },
      { id: 'aefe-2027-hiver', from: '2027-02-20', to: '2027-03-07', label: "Vacances d'hiver" },
      { id: 'aefe-2027-printemps', from: '2027-04-24', to: '2027-05-09', label: 'Vacances de printemps' },
      { id: 'aefe-2027-ete', from: '2027-07-03', to: '2027-08-31', label: "Grandes vacances d'été" },
    ],
  },
};
export const SCHOOL_HOLIDAYS = SCHOOL_CALENDARS.public.items;
export const SCHOOL_YEAR_LABEL = SCHOOL_CALENDARS.public.year;
export const schoolCalendarOf = (cfg) => SCHOOL_CALENDARS[cfg?.schoolSystem] || SCHOOL_CALENDARS.public;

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

const dow = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = dimanche

/**
 * Jours fériés (décalages appliqués), ponts et vacances scolaires selon les réglages, de l'année précédente
 * à l'année suivante, triés : [{ key, id, label, from, to, kind: 'holiday'|'bridge'|'school', religious?, shift?, off? }].
 * `all` garde les éléments exclus (marqués off) pour l'écran de réglage.
 */
export function holidayList(settings, today = todayISO(), all = false) {
  const cfg = holidaysOf(settings);
  const Y = Number(today.slice(0, 4));
  const off = new Set(cfg.off || []);
  const confirmed = new Set(cfg.confirmed || []);
  const out = [];
  if (cfg.enabled) {
    const hol = [Y - 1, Y, Y + 1].flatMap(holidaysForYear).map((h) => {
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
  if (cfg.school) {
    const edits = cfg.schoolEdits || {};
    for (const v of schoolCalendarOf(cfg).items) {
      const e = edits[v.id];
      const ok = e?.from && e?.to && e.to >= e.from;
      const ls = !ok && v.linked ? holidayShift(settings, v.linked) : 0;
      out.push({
        ...v,
        ...(ok ? { from: e.from, to: e.to, edited: true } : {}),
        ...(ls ? { from: addDays(v.from, ls), to: addDays(v.to, ls), shift: ls } : {}),
        tentative: Boolean(v.tentative && !ok && !confirmed.has(v.id) && !(v.linked && confirmed.has(v.linked))),
        key: v.id,
        kind: 'school',
        ...(off.has(v.id) ? { off: true } : {}),
      });
    }
  }
  return out.filter((h) => all || !h.off).sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

/** Effet d'un élément : { habits, tasks } (vacances scolaires : réglages propres). */
export function holidayEffect(cfg, h) {
  return h.kind === 'school' ? { habits: Boolean(cfg.schoolHabits), tasks: cfg.schoolTasks !== false } : { habits: cfg.habits !== false, tasks: cfg.tasks !== false };
}

const pauseCache = new WeakMap();
const NONE = Object.freeze([]);
/**
 * Jours fériés, ponts et vacances scolaires vus comme des périodes communes { from, to, label, holiday: true, id, tasks }
 * pour `target` ('habits' ou 'tasks') ; [] si rien n'est activé. Résultat stable tant que les réglages et le jour ne changent pas.
 */
export function holidayPauses(settings, target, today = todayISO()) {
  const raw = settings?.holidays;
  if (!raw?.enabled && !raw?.school) return NONE;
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
 * Toutes les périodes (jours fériés, ponts selon le réglage, vacances scolaires du système choisi), même si elles ne
 * sont pas activées pour toutes les habitudes : une habitude peut les demander pour elle seule (pauseHolidays /
 * pauseSchool). Les éléments exclus à la main (off) restent exclus. Mis en cache.
 */
const allCache = new WeakMap();
const NO_CFG = {};
export function allHolidayPeriods(settings, today = todayISO()) {
  const raw = settings?.holidays || NO_CFG;
  const key = `${today}|${JSON.stringify(settings?.ramadan?.shift || {})}`;
  const hit = allCache.get(raw);
  if (hit?.[key]) return hit[key];
  const forced = { ...settings, holidays: { ...holidaysOf(settings), enabled: true, school: true } };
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
  if ((!cfg.enabled && !cfg.school) || cfg.eve === false) return null;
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
    e.habits && 'habitudes en pause',
    e.tasks && (n ? `${n} tâche${n > 1 ? 's' : ''} prévue${n > 1 ? 's' : ''} à déplacer` : 'aucune tâche planifiée'),
  ].filter(Boolean);
  return {
    key: `hol:${e.id}`,
    title: `Demain : ${e.label}${e.days > 1 ? ` (${e.days} jours)` : ''}`,
    body: effects.length ? `${effects.join(', ').replace(/^./, (c) => c.toUpperCase())}.` : 'Jour férié.',
    url: n ? './#/today' : './#/habits',
  };
}
