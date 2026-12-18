// Notification « Ma journée » : prochaine tâche du jour et ce qui reste, mise à jour quand on quitte
// l'application (écran verrouillé, centre de notifications). Réglage propre à chaque appareil.
import { fmtMinutes, minToTime, timeToMin, todayISO } from './dates';

export const DAY_NOTICE_KEY = 'stepstime-day-notice';
const LAST_KEY = 'stepstime-day-notice-last';
const TAG = 'ma-journee';

export const dayNoticeOn = () => localStorage.getItem(DAY_NOTICE_KEY) === '1';

/** Contenu de la notification (null : plus rien à faire aujourd'hui). */
export function dayNoticeContent(tasks, date = todayISO(), nowMin = new Date().getHours() * 60 + new Date().getMinutes()) {
  const open = tasks.filter((t) => t.date === date && t.status !== 'done' && t.status !== 'postponed');
  if (!open.length) return null;
  const timed = open.filter((t) => t.startTime).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const current = timed.find((t) => timeToMin(t.startTime) <= nowMin && nowMin < timeToMin(t.startTime) + (t.estimatedMinutes || 0));
  const next = current || timed.find((t) => timeToMin(t.startTime) >= nowMin) || open.find((t) => !t.startTime) || timed[timed.length - 1];
  const left = open.reduce((s, t) => s + (t.estimatedMinutes || 0), 0);
  const head = current ? 'En cours' : next.startTime && timeToMin(next.startTime) < nowMin ? 'En retard' : 'Prochaine';
  const slot = next.startTime ? `${next.startTime}–${minToTime((timeToMin(next.startTime) + (next.estimatedMinutes || 0)) % 1440)} · ` : '';
  return {
    title: `${head} : ${next.title}`,
    body: `${slot}${fmtMinutes(next.estimatedMinutes || 0)}\n${open.length} tâche${open.length > 1 ? 's' : ''} restante${open.length > 1 ? 's' : ''} aujourd'hui · ${fmtMinutes(left)}`,
  };
}

/** Affiche, remplace ou retire la notification. force : même si le contenu n'a pas changé. */
export async function showDayNotice(tasks, { force = false } = {}) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return false;
  const reg = await navigator.serviceWorker.ready;
  const c = dayNoticeContent(tasks);
  const sig = c ? `${todayISO()}|${c.title}|${c.body}` : `${todayISO()}|-`;
  if (!force && localStorage.getItem(LAST_KEY) === sig) return true;
  localStorage.setItem(LAST_KEY, sig);
  if (!c) {
    (await reg.getNotifications?.({ tag: TAG }))?.forEach((n) => n.close());
    return true;
  }
  await reg.showNotification(c.title, {
    body: c.body,
    tag: TAG,
    renotify: false,
    silent: true,
    icon: './icon-192.png',
    badge: './icon-192.png',
    data: { url: './#/today' },
  });
  return true;
}

export async function clearDayNotice() {
  localStorage.removeItem(LAST_KEY);
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  (await reg.getNotifications?.({ tag: TAG }))?.forEach((n) => n.close());
}
