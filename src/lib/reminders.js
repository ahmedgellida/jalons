// Rappels des tâches du jour.
// Aucun serveur : les rappels sont calculés sur l'appareil tant que Time-Out est ouvert
// (onglet, fenêtre ou application installée encore active en arrière-plan).
// Les réglages et l'historique restent propres à chaque appareil (non synchronisés).
import { fmtMinutes, timeToMin, todayISO } from './dates';
import { doneDates, habitNotice, habitTasksOn, habitsForDay } from './habits';
import { pendingReport, pendingTitle } from './monthlyReport';
import { pendingReview } from './reviewReminder';
import { deadlineNotification, deadlineReminderOf, upcomingDeadlines } from './deadlines';
import { holidayEveNotification, holidaysOf } from './holidays';
import { checkNotification, datesToCheck } from './dateChecks';
import { eventNotices } from './eventReminders';
import { eveningSummary } from './evening';

const CFG_KEY = 'stepstime-reminders';
const LOG_KEY = 'stepstime-reminders-log';

// alarm : alerte insistante (vibration longue, nouvelle alerte même si elle en remplace une autre) ;
// keep : la notification reste affichée jusqu'à ce qu'on la touche (tâches et habitudes).
export const DEFAULT_REMINDERS = { enabled: false, lead: 5, exact: true, morning: true, morningTime: '08:00', evening: true, eveningTime: '21:00', alarm: true, keep: true };

/** Seconde alerte à l'heure exacte (en plus de celle « X min avant ») : clé suffixée « :pile ». */
export const EXACT_SUFFIX = ':pile';
export const wantsExact = (cfg) => Boolean(cfg.exact !== false && cfg.lead > 0);

/** Vibrations (ms : vibre, pause, vibre…). */
export const VIBRATE_ALARM = [600, 200, 600, 200, 600, 200, 1000];
export const VIBRATE_SOFT = [200, 100, 200];

/** Options d'affichage d'une notification selon le style choisi (mêmes règles que public/sw.js). */
export function notifStyle(key = '', cfg = getReminderConfig()) {
  const timed = key.startsWith('t:') || key.startsWith('h:') || key.startsWith('test');
  return {
    vibrate: cfg.alarm ? VIBRATE_ALARM : VIBRATE_SOFT,
    renotify: Boolean(cfg.alarm && key),
    requireInteraction: Boolean(cfg.keep && timed),
    silent: false,
  };
}

/** Le service worker (notifications application fermée) ne lit pas localStorage : copie du style dans le cache. */
export async function shareNotifPrefs(cfg = getReminderConfig()) {
  try {
    const c = await caches.open('stepstime-prefs');
    await c.put('./__notif-prefs', new Response(JSON.stringify({ alarm: Boolean(cfg.alarm), keep: Boolean(cfg.keep), local: Boolean(cfg.enabled) }), { headers: { 'Content-Type': 'application/json' } }));
  } catch {
    /* navigateur sans Cache Storage : le service worker garde son style par défaut (insistant) */
  }
}
/**
 * Alerte dans l'application ouverte : vibration + court carillon (le rappel serveur n'est pas
 * affiché quand Time-Out est à l'écran, c'est donc la seule alerte audible à ce moment-là).
 */
let audioCtx = null;
export function alarmInApp(cfg = getReminderConfig()) {
  try {
    navigator.vibrate?.(cfg.alarm ? VIBRATE_ALARM : VIBRATE_SOFT);
  } catch {
    /* pas de vibreur */
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    audioCtx.resume?.();
    const t0 = audioCtx.currentTime + 0.05;
    const notes = cfg.alarm ? [880, 1175, 880, 1175, 1568] : [880, 1175];
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = t0 + i * 0.28;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 0.27);
    });
  } catch {
    /* son bloqué par le navigateur : la vibration et l'encadré restent */
  }
}
/** Un rappel manqué de plus de GRACE minutes (appli fermée) n'est plus envoyé. */
export const GRACE = 15;

const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

export const getReminderConfig = () => ({ ...DEFAULT_REMINDERS, ...read(CFG_KEY, {}) });
export const setReminderConfig = (cfg) => {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  shareNotifPrefs({ ...DEFAULT_REMINDERS, ...cfg });
};

/** Historique : { clé: 'sent' | horodatage de report (ms) }, uniquement pour aujourd'hui. */
export function getLog(today = todayISO()) {
  const log = read(LOG_KEY, {});
  return log.day === today ? log : { day: today };
}
export const saveLog = (log) => localStorage.setItem(LOG_KEY, JSON.stringify(log));

export const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notifPermission = () => (notifSupported() ? Notification.permission : 'unsupported');

const open = (t) => t.status !== 'done' && t.status !== 'postponed';

/**
 * Rappels à envoyer maintenant.
 * - une tâche datée du jour avec heure de début : entre (début − avance) et (début + GRACE) ;
 * - le résumé du matin : entre l'heure choisie et 3 h après, s'il reste des tâches.
 * - le bilan du mois écoulé (et, en janvier, celui de l'année) : une fois par appareil, à partir de l'heure
 *   du résumé du matin, du 1er au 7, tant qu'il n'a pas été ouvert (cfg.reportNotified / cfg.yearNotified).
 * Une entrée reportée revient à son heure de report, sans délai de grâce.
 */
export function dueReminders(state, idx, cfg, log, now = new Date()) {
  if (!cfg.enabled) return [];
  const today = todayISO();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const ms = now.getTime();
  const out = [];
  const ready = (key, inWindow) => {
    const v = log[key];
    if (v === 'sent') return false;
    if (typeof v === 'number') return ms >= v;
    return inWindow;
  };

  const todays = state.tasks.filter((t) => t.date === today && open(t));
  // Habitudes à heure fixe non cochées : leur alerte annonce aussi leurs tâches (pas d'alerte en double à la même heure).
  const hDone = doneDates(state.habitLogs);
  const habitAt = {};
  for (const h of habitsForDay(state, today)) if (h.time && !hDone[h.id]?.has(today)) habitAt[h.id] = h.time;
  for (const t of todays) {
    if (!t.startTime || state.activeTimer?.taskId === t.id) continue;
    if (t.habitId && habitAt[t.habitId] === t.startTime) continue;
    const start = timeToMin(t.startTime);
    const key = `t:${t.id}:${t.startTime}`;
    const goal = idx.goalById[t.goalId];
    const exact = wantsExact(cfg);
    // Alerte à l'heure pile : remplace l'alerte « avant » si celle-ci n'a pas pu partir à temps.
    if (exact && ready(key + EXACT_SUFFIX, nowMin >= start && nowMin <= start + GRACE)) {
      if (!log[key]) log[key] = 'sent';
      out.push({
        key: key + EXACT_SUFFIX,
        kind: 'task',
        taskId: t.id,
        title: t.title,
        body: [`C'est l'heure (${t.startTime})`, fmtMinutes(t.estimatedMinutes), goal?.title].filter(Boolean).join(' · '),
      });
      continue;
    }
    if (!ready(key, nowMin >= start - cfg.lead && (exact ? nowMin < start : nowMin <= start + GRACE))) continue;
    const delta = start - nowMin;
    out.push({
      key,
      kind: 'task',
      taskId: t.id,
      title: t.title,
      body: [
        delta > 0 ? `Dans ${delta} min (${t.startTime})` : delta === 0 ? `Maintenant (${t.startTime})` : `Prévue à ${t.startTime}`,
        fmtMinutes(t.estimatedMinutes),
        goal?.title,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  }

  // Habitudes à heure fixe, non cochées aujourd'hui.
  for (const h of habitsForDay(state, today)) {
    if (!h.time || hDone[h.id]?.has(today)) continue;
    const start = timeToMin(h.time);
    const key = `h:${h.id}:${today}`;
    const n = habitNotice(h, habitTasksOn(state, h.id, today));
    const exact = wantsExact(cfg);
    if (exact && ready(key + EXACT_SUFFIX, nowMin >= start && nowMin <= start + GRACE)) {
      if (!log[key]) log[key] = 'sent';
      out.push({ key: key + EXACT_SUFFIX, kind: 'habit', habitId: h.id, minutes: h.minutes, title: n.title, body: `C'est l'heure · ${n.body}` });
      continue;
    }
    if (!ready(key, nowMin >= start - cfg.lead && (exact ? nowMin < start : nowMin <= start + GRACE))) continue;
    out.push({ key, kind: 'habit', habitId: h.id, minutes: h.minutes, title: n.title, body: n.body });
  }

  // Événements à venir (anniversaires, déclarations, fêtes…) : à l'heure du résumé du matin.
  {
    const m = timeToMin(cfg.morningTime || '08:00');
    for (const e of eventNotices(state, today)) {
      if (!ready(e.key, nowMin >= m && nowMin <= m + 180)) continue;
      out.push({ key: e.key, kind: 'event', title: e.title, body: e.body, url: e.url });
    }
  }

  if (cfg.morning && todays.length) {
    const m = timeToMin(cfg.morningTime);
    const key = `m:${today}`;
    if (ready(key, nowMin >= m && nowMin <= m + 180)) {
      const total = todays.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
      const first = todays.filter((t) => t.startTime).sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
      out.push({
        key,
        kind: 'morning',
        title: `${todays.length} tâche${todays.length > 1 ? 's' : ''} aujourd'hui · ${fmtMinutes(total)}`,
        body: first ? `Première : ${first.title} à ${first.startTime}` : todays.slice(0, 3).map((t) => t.title).join(', '),
      });
    }
  }
  // Résumé du soir : fait / reste / demain (3 h de fenêtre).
  if (cfg.evening !== false) {
    const m = timeToMin(cfg.eveningTime || '21:00');
    const key = `e:${today}`;
    const n = nowMin >= m && nowMin <= m + 180 ? eveningSummary(state, today) : null;
    if (n && ready(key, true)) out.push({ key, kind: 'evening', url: './#/today', ...n });
  }
  // Revue hebdomadaire : une fois par jour au plus, tant qu'elle n'est pas enregistrée.
  const rv = pendingReview(state, idx, now, cfg.morningTime || '08:00');
  if (rv && ready(`v:${rv.week}`, true)) out.push({ key: `v:${rv.week}`, kind: 'review', week: rv.week, url: './#/review', title: rv.title, body: rv.body });

  // Échéances : à partir de l'heure du résumé du matin, une notification groupée pour les étapes et objectifs
  // qui entrent dans un nouveau stade (proche, aujourd'hui, dépassée) ; cfg.deadlineNotified retient ceux déjà annoncés.
  const dr = deadlineReminderOf(state.settings);
  if (dr.enabled && nowMin >= timeToMin(cfg.morningTime || '08:00')) {
    const seen = new Set(cfg.deadlineNotified || []);
    const fresh = upcomingDeadlines(state, idx, today, dr.days).filter((d) => !seen.has(d.key));
    const n = deadlineNotification(fresh);
    if (n && ready(`dl:${today}`, true)) {
      out.push({ key: `dl:${today}`, kind: 'deadline', deadlineKeys: fresh.map((d) => d.key), goalId: fresh.length === 1 ? fresh[0].goalId : null, url: fresh.length === 1 ? `./#/goal/${fresh[0].goalId}` : './#/today', ...n });
    }
  }

  // Date estimée à vérifier : à partir du résumé du matin, 2 jours avant (ou plus tard si l'appli était fermée).
  if (nowMin >= timeToMin(cfg.morningTime || '08:00')) {
    for (const x of datesToCheck(state.settings, today).filter((y) => y.daysUntil <= 2)) {
      const n = checkNotification(x);
      if (ready(n.key, true)) out.push({ ...n, kind: 'holiday' });
    }
  }

  // Veille d'un jour férié, ou d'un pont : à l'heure choisie (3 h de fenêtre).
  const he = holidayEveNotification(state, today);
  if (he) {
    const at = timeToMin(holidaysOf(state.settings).eveTime || '19:00');
    if (ready(he.key, nowMin >= at && nowMin <= at + 180)) out.push({ ...he, kind: 'holiday' });
  }

  const rep = pendingReport(state, idx, today);
  const fresh = rep && ((rep.month && cfg.reportNotified !== rep.month.ym) || (rep.year && cfg.yearNotified !== rep.year.year));
  if (fresh && nowMin >= timeToMin(cfg.morningTime || '08:00')) {
    const key = `r:${rep.month?.ym || ''}:${rep.year?.year || ''}`;
    if (ready(key, true)) {
      out.push({
        key,
        kind: 'report',
        ym: rep.month?.ym || null,
        year: rep.year?.year || null,
        url: rep.year ? './#/stats/report-year' : './#/stats/report',
        title: pendingTitle(rep),
        body: (rep.year || rep.month).summary,
      });
    }
  }
  return out;
}

/** Boutons d'une notification (tâche : Démarrer / +10 min ; habitude : Fait / +10 min). Voir public/sw.js. */
export function notifActions(key = '') {
  if (key.startsWith('t:')) return [{ action: 'start', title: '▶ Démarrer' }, { action: 'snooze', title: '+10 min' }];
  if (key.startsWith('h:')) return [{ action: 'done', title: '✓ Fait' }, { action: 'snooze', title: '+10 min' }];
  return [];
}

/** Action demandée depuis une notification → { kind, id, date? } (null si la clé n'est pas reconnue). */
export function parseReminderKey(key = '') {
  const base = String(key).split('|snooze|')[0];
  const [p, id, rest] = base.split(':');
  if (p === 't' && id) return { kind: 'task', id };
  if (p === 'h' && id) return { kind: 'habit', id, date: rest || null };
  return null;
}

/** Notification système (via le service worker si possible : obligatoire sur Android). */
export async function systemNotify({ key, title, body, url }) {
  if (notifPermission() !== 'granted') return false;
  const opts = { body, tag: key, icon: './icon-192.png', badge: './icon-192.png', data: { url: url || './#/planner', key }, timestamp: Date.now(), ...notifStyle(key) };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { ...opts, actions: notifActions(key) });
      return true;
    }
    new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}
