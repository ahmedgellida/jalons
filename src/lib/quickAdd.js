// Saisie rapide d'une tâche en une phrase :
// « Appeler banque demain 10h 30min » → { title: 'Appeler banque', date: demain, startTime: '10:00', estimatedMinutes: 30 }.
// Reconnaît : durées (30min, 1h30min sans espace — « 10h 30min » = 10:00 pendant 30 min —, 2 heures, pendant 1h), heures (10h, 10h30, 10:30, à 9h),
// dates (aujourd'hui, ce soir, demain, après-demain, lundi… [prochain], le 25 [décembre], 25/12[/2027],
// dans 3 jours, semaine prochaine) et les formes dictées (« à 10 heures et demie », « une demi-heure »,
// « pendant deux heures »). Le reste devient le titre.
import { addDays, pad, parseISO, toISO, todayISO } from './dates';

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février|fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août|aout', 'septembre', 'octobre', 'novembre', 'décembre|decembre'];
const B = '(?<![\\p{L}\\d])'; // début de mot (lettres accentuées comprises)
const E = '(?![\\p{L}\\d])'; // fin de mot

const nextWeekday = (from, wd, forceNext) => {
  const cur = parseISO(from).getDay();
  let n = (wd - cur + 7) % 7;
  if (n === 0 || forceNext) n = n === 0 ? 7 : n;
  return addDays(from, n);
};

/** Date du jour `d` du mois `m` (0-11), année donnée ou la prochaine occurrence. */
const dayMonth = (today, d, m, y) => {
  const yy = y ? (y < 100 ? 2000 + y : y) : parseISO(today).getFullYear();
  const dt = new Date(yy, m, d);
  if (dt.getMonth() !== m) return null; // 31/02…
  let iso = toISO(dt);
  if (!y && iso < today) iso = toISO(new Date(yy + 1, m, d));
  return iso;
};

export function parseQuickAdd(text, today = todayISO()) {
  let s = ` ${text || ''} `;
  const out = { title: '', date: null, startTime: null, estimatedMinutes: null, found: [] };
  const take = (re, fn) => {
    const r = new RegExp(re, 'iu');
    const m = s.match(r);
    if (!m) return false;
    const ok = fn(m);
    if (ok === false) return false;
    s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
    return true;
  };

  // ── Formes dictées : « à 10 heures [30 | et demie | et quart | moins le quart] » = heure de début ──
  take(`${B}(?:à|a|vers|dès|des)\\s+([01]?\\d|2[0-3])\\s*heures?(?:\\s+(et\\s+demie|et\\s+quart|moins\\s+le\\s+quart|[0-5]\\d))?${E}`, (m) => {
    let h = +m[1];
    let mi = 0;
    const x = (m[2] || '').toLowerCase().replace(/\s+/g, ' ');
    if (x === 'et demie') mi = 30;
    else if (x === 'et quart') mi = 15;
    else if (x === 'moins le quart') {
      h = (h + 23) % 24;
      mi = 45;
    } else if (x) mi = +x;
    out.startTime = `${pad(h)}:${pad(mi)}`;
  });

  // ── Durée ──
  const NUM = { une: 1, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
  const num = (w) => (/^\d/.test(w) ? +w : NUM[w.toLowerCase()]);
  const W = `(\\d{1,2}|${Object.keys(NUM).join('|')})`;
  take(`${B}(?:pendant|durée|duree)?\\s*(\\d{1,2})h(\\d{1,2})\\s*(?:min|mn)${E}`, (m) => (out.estimatedMinutes = +m[1] * 60 + +m[2])) ||
    take(`${B}(?:pendant\\s+)?(?:une\\s+)?demi[-\\s]heure${E}`, () => (out.estimatedMinutes = 30)) ||
    take(`${B}(?:pendant\\s+)?trois\\s+quarts?\\s+d['’]\\s*heure${E}`, () => (out.estimatedMinutes = 45)) ||
    take(`${B}(?:pendant\\s+)?(?:un\\s+)?quart\\s+d['’]\\s*heure${E}`, () => (out.estimatedMinutes = 15)) ||
    take(`${B}(?:pendant\\s+)?${W}\\s*heures?\\s+et\\s+demie${E}`, (m) => (out.estimatedMinutes = num(m[1]) * 60 + 30)) ||
    take(`${B}(?:pendant\\s+)?(une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\\s+heures?${E}`, (m) => (out.estimatedMinutes = num(m[1]) * 60)) ||
    take(`${B}(?:pendant|durée|duree)?\\s*(\\d{1,3})\\s*(?:minutes?|min|mn)${E}`, (m) => (out.estimatedMinutes = +m[1])) ||
    take(`${B}(?:pendant|durée|duree)\\s*(\\d{1,2})\\s*h(?:eures?)?\\s*(\\d{1,2})?${E}`, (m) => (out.estimatedMinutes = +m[1] * 60 + (+m[2] || 0))) ||
    take(`${B}(\\d{1,2}(?:[.,]5)?)\\s*heures?${E}`, (m) => (out.estimatedMinutes = Math.round(parseFloat(m[1].replace(',', '.')) * 60)));

  // ── Date ──
  take(`${B}(?:aujourd['’]?hui|ce\\s+matin|cet\\s+après-midi|cet\\s+apres-midi)${E}`, () => (out.date = today)) ||
    take(`${B}ce\\s+soir${E}`, () => {
      out.date = today;
      out.evening = true;
    }) ||
    take(`${B}apr[eè]s[-\\s]demain${E}`, () => (out.date = addDays(today, 2))) ||
    take(`${B}demain${E}`, () => (out.date = addDays(today, 1))) ||
    take(`${B}dans\\s+(\\d{1,3})\\s+jours?${E}`, (m) => (out.date = addDays(today, +m[1]))) ||
    take(`${B}(?:la\\s+)?semaine\\s+prochaine${E}`, () => (out.date = nextWeekday(today, 1, true))) ||
    take(`${B}(?:le\\s+)?(\\d{1,2})[/.-](\\d{1,2})(?:[/.-](\\d{2,4}))?${E}`, (m) => {
      const d = dayMonth(today, +m[1], +m[2] - 1, m[3] ? +m[3] : 0);
      if (!d) return false;
      out.date = d;
    }) ||
    take(`${B}(?:le\\s+)?(\\d{1,2})(?:er)?\\s+(${MONTHS.join('|')})(?:\\s+(\\d{4}))?${E}`, (m) => {
      const mi = MONTHS.findIndex((x) => new RegExp(`^(?:${x})$`, 'i').test(m[2]));
      const d = dayMonth(today, +m[1], mi, m[3] ? +m[3] : 0);
      if (!d) return false;
      out.date = d;
    }) ||
    take(`${B}(?:le\\s+|ce\\s+)?(${DAYS.join('|')})(\\s+prochain)?${E}`, (m) => (out.date = nextWeekday(today, DAYS.indexOf(m[1].toLowerCase()), Boolean(m[2])))) ||
    take(`${B}le\\s+(\\d{1,2})(?:er)?${E}`, (m) => {
      const t = parseISO(today);
      let d = dayMonth(today, +m[1], t.getMonth(), t.getFullYear());
      if (!d) return false;
      if (d < today) d = dayMonth(today, +m[1], (t.getMonth() + 1) % 12, t.getMonth() === 11 ? t.getFullYear() + 1 : t.getFullYear());
      if (!d) return false;
      out.date = d;
    });

  // ── Heure ──
  take(`${B}(?:à|a|vers|dès|des)?\\s*([01]?\\d|2[0-3])\\s*(?:h|:)\\s*([0-5]\\d)?${E}`, (m) => (out.startTime = `${pad(+m[1])}:${m[2] || '00'}`)) ||
    take(`${B}(?:à|a|vers)\\s+midi${E}`, () => (out.startTime = '12:00'));
  if (!out.startTime && out.evening) out.startTime = '19:00';
  delete out.evening;

  // ── Titre ──
  let title = s.replace(/\s+/g, ' ').trim();
  title = title.replace(/^(?:(?:à|a|le|la|pour|de|du)\s+)+/iu, '').replace(/(?:\s+(?:à|a|le|la|pour|de|du|et|,|-))+$/iu, '').replace(/[\s,;:.!-]+$/u, '');
  out.title = title ? title.charAt(0).toUpperCase() + title.slice(1) : '';
  if (out.date) out.found.push('date');
  if (out.startTime) out.found.push('heure');
  if (out.estimatedMinutes) out.found.push('durée');
  return out;
}
