// Rappel de secours : tâches et habitudes à heure fixe dont l'alerte n'a pas été délivrée.
//
// Une alerte compte comme délivrée si cet appareil l'a affichée (historique local, 3 jours) ou si le
// serveur l'a envoyée à cet appareil (push_reminders.sent_at). Les éléments programmés après l'heure
// de leur alerte, ou d'avant l'activation des rappels sur l'appareil, ne sont pas signalés.
import { addDays, toISO } from './dates';
import { doneDates, habitsForDay } from './habits';
import { EXACT_SUFFIX, GRACE } from './reminders';

const HISTORY_KEY = 'stepstime-alert-history'; // { "date|clé": ms } alertes affichées par cet appareil
const SEEN_KEY = 'stepstime-alert-seen'; // { "date|clé": ms } première fois que l'appareil a vu l'élément à cette heure
const SINCE_KEY = 'stepstime-alert-since'; // ms : rappels actifs sur cet appareil depuis
const DISMISS_KEY = 'stepstime-missed-dismissed'; // { "date|clé": ms }
const TICK_KEY = 'stepstime-alert-tick'; // ms : dernière vérification des rappels
const KEEP_MS = 3 * 86400000;

const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}') || {};
  } catch {
    return {};
  }
};
const write = (k, obj, now = Date.now()) => {
  const out = {};
  for (const [key, v] of Object.entries(obj)) if (now - Math.abs(v) < KEEP_MS) out[key] = v;
  localStorage.setItem(k, JSON.stringify(out));
};

/** Clé de base d'un rappel : sans report (« |snooze|… ») ni alerte à l'heure (« :pile »). */
export const baseKey = (key) => {
  const k = String(key || '').split('|snooze|')[0];
  return k.endsWith(EXACT_SUFFIX) ? k.slice(0, -EXACT_SUFFIX.length) : k;
};

const minutes = (hm) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
const atMs = (date, hm, minus = 0) => {
  const d = new Date(`${date}T00:00:00`);
  d.setHours(0, minutes(hm) - minus, 0, 0);
  return d.getTime();
};
const open = (t) => t.status !== 'done' && t.status !== 'postponed';

/** Éléments à heure fixe d'une journée : [{ id: "date|clé", key, kind, refId, date, time, title, minutes }]. */
export function timedItems(state, date) {
  const out = [];
  for (const t of state.tasks) {
    if (t.date !== date || !t.startTime) continue;
    const key = `t:${t.id}:${t.startTime}`;
    out.push({ id: `${date}|${key}`, key, kind: 'task', refId: t.id, date, time: t.startTime, title: t.title, task: t });
  }
  for (const h of habitsForDay(state, date)) {
    if (!h.time) continue;
    const key = `h:${h.id}:${date}`;
    out.push({ id: `${date}|${key}`, key, kind: 'habit', refId: h.id, date, time: h.time, title: h.title, minutes: h.minutes });
  }
  return out;
}

/**
 * Alertes manquées d'hier et d'aujourd'hui.
 * ctx : { now: Date, lead, since (ms), delivered: Set("date|clé" ou "clé"), seen: { "date|clé": ms }, dismissed: { "date|clé": ms } }
 */
export function missedAlerts(state, ctx) {
  const now = ctx.now || new Date();
  const ms = now.getTime();
  const today = toISO(now);
  const hDone = doneDates(state.habitLogs);
  const out = [];
  for (const date of [addDays(today, -1), today]) {
    for (const it of timedItems(state, date)) {
      if (it.kind === 'task' && (!open(it.task) || state.activeTimer?.taskId === it.refId)) continue;
      if (it.kind === 'habit' && hDone[it.refId]?.has(date)) continue;
      const fire = atMs(date, it.time, ctx.lead || 0);
      if (ms < atMs(date, it.time) + GRACE * 60000) continue; // fenêtre d'alerte pas encore terminée
      if (!ctx.since || fire < ctx.since) continue; // rappels pas encore actifs sur cet appareil
      const seen = ctx.seen?.[it.id];
      if (seen > fire) continue; // programmé après l'heure de l'alerte
      if (ctx.delivered?.has(it.id) || ctx.delivered?.has(it.key)) continue;
      if (ctx.dismissed?.[it.id]) continue;
      const { task, ...rest } = it; // eslint-disable-line no-unused-vars
      out.push(rest);
    }
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

// --- Mémoire de l'appareil (localStorage) ---------------------------------------------------

/** À chaque vérification des rappels (rappels actifs) : début du suivi et éléments vus. */
export function noteTick(state, now = new Date()) {
  const ms = now.getTime();
  if (!localStorage.getItem(SINCE_KEY)) localStorage.setItem(SINCE_KEY, String(ms));
  // Application ouverte sans interruption : un nouvel élément vient d'être créé ou déplacé (heure connue).
  // Après une interruption, on ne sait pas quand il a été programmé (peut-être sur un autre appareil) :
  // horodatage négatif (« vu à cette heure, programmé avant ou après ? inconnu »).
  const last = Number(localStorage.getItem(TICK_KEY)) || 0;
  localStorage.setItem(TICK_KEY, String(ms));
  const stamp = ms - last < 90000 ? ms : -ms;
  const seen = read(SEEN_KEY);
  let changed = false;
  const today = toISO(now);
  for (const date of [today, addDays(today, 1)]) {
    for (const it of timedItems(state, date)) {
      if (!seen[it.id]) {
        seen[it.id] = stamp;
        changed = true;
      }
    }
  }
  if (changed) write(SEEN_KEY, seen, ms);
}

/** Alertes affichées par cet appareil (clés des rappels du jour). */
export function noteDelivered(keys, now = new Date()) {
  const hist = read(HISTORY_KEY);
  const today = toISO(now);
  for (const k of keys) {
    const b = baseKey(k);
    if (b.startsWith('t:') || b.startsWith('h:')) hist[`${today}|${b}`] = now.getTime();
  }
  write(HISTORY_KEY, hist, now.getTime());
}

export function dismissMissed(ids, now = Date.now()) {
  const d = read(DISMISS_KEY);
  for (const id of ids) d[id] = now;
  write(DISMISS_KEY, d, now);
}

/** Contexte local pour missedAlerts (le serveur s'ajoute à « delivered »). */
export function localContext(cfg, now = new Date()) {
  return {
    now,
    lead: cfg.lead,
    since: Number(localStorage.getItem(SINCE_KEY)) || 0,
    delivered: new Set(Object.keys(read(HISTORY_KEY))),
    seen: read(SEEN_KEY),
    dismissed: read(DISMISS_KEY),
  };
}
