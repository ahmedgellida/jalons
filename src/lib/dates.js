// Utilitaires de dates — toutes les dates sont stockées au format ISO local « YYYY-MM-DD ».

export const pad = (n) => String(n).padStart(2, '0');

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = () => toISO(new Date());

export const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/** Nombre de jours de a vers b (b - a). */
export const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

/** Lundi de la semaine contenant la date. */
export const startOfWeek = (iso) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
};

export const weekDays = (iso) => {
  const s = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
};

export const fmtDate = (iso, opts = { day: 'numeric', month: 'short' }) =>
  iso ? parseISO(iso).toLocaleDateString('fr-FR', opts) : '—';

export const fmtMinutes = (min) => {
  const m = Math.round(min || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${pad(r)}` : `${h} h`;
};

export const fmtHours = (min) => `${(Math.round(((min || 0) / 60) * 10) / 10).toLocaleString('fr-FR')} h`;

export const timeToMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const minToTime = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

export const slotLabel = (start, duration) =>
  start ? `${start} - ${minToTime(timeToMin(start) + (duration || 0))}` : null;

export const fmtClock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};

export const countdownLabel = (days) => {
  if (days === 0) return "Échéance aujourd'hui";
  if (days > 0) return `J-${days}`;
  return `${-days} j de retard`;
};
