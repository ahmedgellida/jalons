// Horaires de prière calculés localement (aucune connexion requise).
// Méthode marocaine : Fajr 19°, Isha 17°, Asr standard (ombre = 1×), Dhuhr +5 min, Maghrib +2 min.
// Algorithme astronomique classique (cf. praytimes.org) ; l'heure locale est obtenue via le fuseau
// « Africa/Casablanca ». Le Maroc est revenu à l'heure GMT permanente le 20/09/2026 : à partir de
// cette date l'heure légale est forcée à UTC+0 (des navigateurs peuvent encore avoir l'ancienne règle).
// Précision attendue : ± 2 min par rapport aux horaires officiels du ministère des Habous.

export const CITIES = {
  marrakech: { label: 'Marrakech', lat: 31.6295, lon: -7.9811 },
  casablanca: { label: 'Casablanca', lat: 33.5731, lon: -7.5898 },
  rabat: { label: 'Rabat', lat: 34.0209, lon: -6.8416 },
  fes: { label: 'Fès', lat: 34.0181, lon: -5.0078 },
  tanger: { label: 'Tanger', lat: 35.7595, lon: -5.834 },
  agadir: { label: 'Agadir', lat: 30.4278, lon: -9.5981 },
};

export const PRAYERS = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

const METHOD = { fajrAngle: 19, ishaAngle: 17, asrFactor: 1, offsets: { fajr: 0, sunrise: 0, dhuhr: 5, asr: 0, maghrib: 2, isha: 0 } };
const TIME_ZONE = 'Africa/Casablanca';

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const sin = (d) => Math.sin(rad(d));
const cos = (d) => Math.cos(rad(d));
const tan = (d) => Math.tan(rad(d));
const arcsin = (x) => deg(Math.asin(x));
const arccos = (x) => deg(Math.acos(Math.max(-1, Math.min(1, x))));
const arctan2 = (y, x) => deg(Math.atan2(y, x));
const arccot = (x) => deg(Math.atan(1 / x));
const fix = (a, b) => ((a % b) + b) % b;

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = fix(arctan2(cos(e) * sin(L), cos(L)) / 15, 24);
  let eqt = q / 15 - RA;
  eqt = fix(eqt + 12, 24) - 12;
  return { decl: arcsin(sin(e) * sin(L)), eqt };
}

/** Calcule les horaires (heures décimales UTC) pour une date ISO et une ville. */
function computeUTC(iso, { lat, lon }) {
  const [y, m, d] = iso.split('-').map(Number);
  const jd = Date.UTC(y, m - 1, d) / 86400000 + 2440587.5 - lon / (15 * 24);

  const midDay = (t) => fix(12 - sunPosition(jd + t / 24).eqt, 24);
  const angleTime = (angle, t, before) => {
    const { decl } = sunPosition(jd + t / 24);
    const T = arccos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
    return midDay(t) + (before ? -T : T);
  };
  const asrTime = (t) => {
    const { decl } = sunPosition(jd + t / 24);
    return angleTime(-arccot(METHOD.asrFactor + tan(Math.abs(lat - decl))), t, false);
  };

  // Deux itérations : la position du soleil est recalculée à l'heure estimée de chaque prière.
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    t = {
      fajr: angleTime(METHOD.fajrAngle, t.fajr, true),
      sunrise: angleTime(0.833, t.sunrise, true),
      dhuhr: midDay(t.dhuhr),
      asr: asrTime(t.asr),
      maghrib: angleTime(0.833, t.maghrib, false),
      isha: angleTime(METHOD.ishaAngle, t.isha, false),
    };
  }
  const out = {};
  for (const [k, v] of Object.entries(t)) out[k] = v - lon / 15 + METHOD.offsets[k] / 60; // heure solaire → UTC
  return out;
}

const GMT_FROM = '2026-09-20';
const pad2 = (n) => String(n).padStart(2, '0');
const fmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const cache = new Map();

/** Horaires locaux « HH:MM » : { fajr, sunrise, dhuhr, asr, maghrib, isha }. */
export function prayerTimes(iso, cityKey = 'marrakech') {
  const key = `${cityKey}|${iso}`;
  if (cache.has(key)) return cache.get(key);
  const city = CITIES[cityKey] || CITIES.marrakech;
  const [y, m, d] = iso.split('-').map(Number);
  const base = Date.UTC(y, m - 1, d);
  const res = {};
  for (const [k, h] of Object.entries(computeUTC(iso, city))) {
    const ms = base + Math.round(h * 60) * 60000; // arrondi à la minute
    const dt = new Date(ms);
    res[k] = iso >= GMT_FROM ? `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}` : fmt.format(dt);
  }
  cache.set(key, res);
  return res;
}

const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Intervalles bloqués par les prières un jour donné, au format des activités :
 * [[début, fin, { id, title, type: 'prayer', start, end }]].
 */
export function prayerIntervals(iso, settings) {
  const p = settings.prayers;
  if (!p?.enabled) return [];
  const times = prayerTimes(iso, p.city);
  const dur = Math.max(5, Number(p.duration) || 15);
  return PRAYERS.map(({ key, label }) => {
    const a = toMin(times[key]);
    const b = Math.min(1440, a + dur);
    const pad = (n) => String(n).padStart(2, '0');
    return [a, b, { id: `prayer-${key}`, title: `Prière — ${label}`, type: 'prayer', start: times[key], end: `${pad(Math.floor(b / 60) % 24)}:${pad(b % 60)}` }];
  });
}
