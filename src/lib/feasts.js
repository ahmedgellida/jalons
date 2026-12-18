// Fêtes religieuses selon la religion de l'utilisateur (settings.religion) : dates calculées chaque année.
// - islam : calendrier hégirien du navigateur (Umm al-Qura, comme lib/holidays.js) — date estimée, la
//   date observée au Maroc peut différer d'un jour (observation de la lune) ;
// - christianisme : dates fixes + Pâques (calcul grégorien de Meeus/Jones/Butcher) et fêtes mobiles ;
// - judaïsme : calendrier hébraïque du navigateur (Intl, calendrier « hebrew »).
// Les fêtes s'ajoutent comme des événements de fréquence « feast » ({ feast: clé }) : voir lib/habits.js.
import { addDays } from './dates';
import { hijriParts } from './holidays';

export const RELIGIONS = {
  islam: { label: 'Islam' },
  christianity: { label: 'Christianisme' },
  judaism: { label: 'Judaïsme' },
  none: { label: 'Aucune / ne pas afficher' },
};

// hm / hd : mois et jour hégiriens ; md : MM-JJ fixe ; easter : décalage en jours après Pâques ;
// heb : [mois hébraïque, jour] (« Adar » = Adar II les années embolismiques).
export const FEASTS = {
  islam: [
    { key: 'ramadan', label: 'Début du Ramadan', hm: 9, hd: 1, emoji: '🌙' },
    { key: 'qadr', label: 'Laylat al-Qadr (nuit du Destin)', hm: 9, hd: 27, emoji: '✨' },
    { key: 'fitr', label: 'Aïd al-Fitr', hm: 10, hd: 1, emoji: '🌙' },
    { key: 'arafa', label: 'Jour d’Arafa', hm: 12, hd: 9, emoji: '🕋' },
    { key: 'adha', label: 'Aïd al-Adha', hm: 12, hd: 10, emoji: '🐑' },
    { key: 'hijri', label: 'Nouvel an de l’Hégire (1er Moharram)', hm: 1, hd: 1, emoji: '🗓️' },
    { key: 'achoura', label: 'Achoura', hm: 1, hd: 10, emoji: '🌙' },
    { key: 'mawlid', label: 'Aïd al-Mawlid', hm: 3, hd: 12, emoji: '🌙' },
  ],
  christianity: [
    { key: 'epiphany', label: 'Épiphanie', md: '01-06', emoji: '👑' },
    { key: 'goodfriday', label: 'Vendredi saint', easter: -2, emoji: '✝️' },
    { key: 'easter', label: 'Pâques', easter: 0, emoji: '🐣' },
    { key: 'eastermonday', label: 'Lundi de Pâques', easter: 1, emoji: '🐣' },
    { key: 'ascension', label: 'Ascension', easter: 39, emoji: '✝️' },
    { key: 'pentecost', label: 'Pentecôte', easter: 49, emoji: '🕊️' },
    { key: 'assumption', label: 'Assomption', md: '08-15', emoji: '✝️' },
    { key: 'allsaints', label: 'Toussaint', md: '11-01', emoji: '🕯️' },
    { key: 'christmas', label: 'Noël', md: '12-25', emoji: '🎄' },
  ],
  judaism: [
    { key: 'roshhashana', label: 'Roch Hachana', heb: ['Tishri', 1], emoji: '🍎' },
    { key: 'yomkippur', label: 'Yom Kippour', heb: ['Tishri', 10], emoji: '🕍' },
    { key: 'soukkot', label: 'Soukkot', heb: ['Tishri', 15], emoji: '🌿' },
    { key: 'hanoukka', label: 'Hanoukka', heb: ['Kislev', 25], emoji: '🕎' },
    { key: 'pourim', label: 'Pourim', heb: ['Adar', 14], emoji: '🎭' },
    { key: 'pessah', label: 'Pessa’h', heb: ['Nisan', 15], emoji: '🍷' },
    { key: 'chavouot', label: 'Chavouot', heb: ['Sivan', 6], emoji: '📜' },
  ],
};

const BY_KEY = Object.fromEntries(Object.entries(FEASTS).flatMap(([religion, list]) => list.map((f) => [f.key, { ...f, religion }])));
export const feastOf = (key) => BY_KEY[key] || null;

/** Dimanche de Pâques (calendrier grégorien) : 'AAAA-MM-JJ'. */
export function easterDate(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

let hebFmt;
function hebrewParts(iso) {
  if (hebFmt === undefined) {
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
      hebFmt = f.resolvedOptions().calendar === 'hebrew' ? f : null;
    } catch {
      hebFmt = null;
    }
  }
  if (!hebFmt) return null;
  const p = Object.fromEntries(hebFmt.formatToParts(new Date(`${iso}T12:00:00Z`)).map((x) => [x.type, x.value]));
  return { m: p.month, d: Number(p.day) };
}

const yearCache = new Map();
/**
 * { clé de fête: ['AAAA-MM-JJ', …] } pour l'année civile (absente si incalculable). Une fête musulmane
 * peut tomber deux fois la même année civile (année lunaire de 354 jours).
 */
export function feastsForYear(year) {
  if (yearCache.has(year)) return yearCache.get(year);
  const out = {};
  const easter = easterDate(year);
  const add = (k, d) => (out[k] = out[k] || []).push(d);
  for (const f of FEASTS.christianity) add(f.key, f.md ? `${year}-${f.md}` : addDays(easter, f.easter));
  const islam = FEASTS.islam;
  const jud = FEASTS.judaism;
  for (let d = `${year}-01-01`; d.startsWith(String(year)); d = addDays(d, 1)) {
    const h = hijriParts(d);
    if (h) for (const f of islam) if (f.hm === h.m && f.hd === h.d) add(f.key, d);
    const j = hebrewParts(d);
    if (j) {
      const month = j.m === 'Adar II' ? 'Adar' : j.m;
      for (const f of jud) if (f.heb[0] === month && f.heb[1] === j.d) add(f.key, d);
    }
  }
  yearCache.set(year, out);
  return out;
}

/** Dates de la fête pendant l'année civile donnée ([] si incalculable). */
export const feastDates = (key, year) => feastsForYear(year)[key] || [];
/** La fête tombe-t-elle ce jour-là ? */
export const isFeastOn = (key, iso) => feastDates(key, Number(iso.slice(0, 4))).includes(iso);
