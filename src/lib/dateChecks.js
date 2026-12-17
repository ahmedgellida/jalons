// Alerte « vérifiez la date » : fêtes religieuses, début du Ramadan et congés scolaires encore estimés
// (« à confirmer ») qui commencent dans les CHECK_DAYS prochains jours. Le Maroc fixe ces dates à
// l'observation du croissant, annoncée la veille ou l'avant-veille : l'alerte propose de décaler
// d'un jour ou de confirmer, sans passer par les réglages.
import { diffDays, fmtDate, todayISO } from './dates';
import { confirmHoliday, holidayList, holidaysOf } from './holidays';
import { nextRamadan, ramadanOf } from './ramadan';

export const CHECK_DAYS = 3;

/**
 * Dates à vérifier : [{ id, target: 'holidays'|'ramadan', label, from, to, daysUntil, shift, canShift }],
 * triées par date. id est la clé de décalage et de confirmation (ex. 'fitr-1448', 'ramadan-1448').
 */
export function datesToCheck(settings, today = todayISO(), days = CHECK_DAYS) {
  const cfg = holidaysOf(settings);
  const out = [];
  const near = (from) => from >= today && diffDays(today, from) <= days;
  const list = holidayList(settings, today);
  const ids = new Set();
  for (const h of list) {
    if (h.kind === 'holiday' && h.religious && !h.confirmed && near(h.from)) {
      out.push({ id: h.id, target: 'holidays', label: h.label, from: h.from, to: h.to, shift: h.shift || 0, canShift: true });
      ids.add(h.id);
    }
  }
  for (const h of list) {
    if (h.kind !== 'school' || !h.tentative || !near(h.from)) continue;
    if (h.linked) {
      // Congés liés à une fête : vérifiés avec elle (alerte de la fête si les jours fériés sont activés).
      if (ids.has(h.linked) || cfg.confirmed?.includes(h.linked)) continue;
      out.push({ id: h.linked, target: 'holidays', label: h.label, from: h.from, to: h.to, shift: h.shift || 0, canShift: true });
      ids.add(h.linked);
    } else {
      out.push({ id: h.id, target: 'holidays', label: h.label, from: h.from, to: h.to, shift: 0, canShift: false });
    }
  }
  if (ramadanOf(settings).enabled) {
    const r = nextRamadan(settings, today);
    if (r && !r.confirmed && near(r.from)) out.push({ id: r.id, target: 'ramadan', label: 'Début du Ramadan', from: r.from, to: r.to, shift: r.shift || 0, canShift: true });
  }
  return out.map((x) => ({ ...x, daysUntil: diffDays(today, x.from) })).sort((a, b) => a.from.localeCompare(b.from));
}

/** Réglages à enregistrer pour décaler (d = ±1) ou confirmer (d = 0) une date à vérifier. */
export function checkPatch(settings, item, d) {
  const cur = item.target === 'ramadan' ? ramadanOf(settings) : holidaysOf(settings);
  if (!d) {
    if (item.target === 'holidays') return { holidays: confirmHoliday(settings, item.id, true) };
    return { ramadan: { ...cur, confirmed: [...new Set([...(cur.confirmed || []), item.id])] } };
  }
  const n = Math.max(-2, Math.min(2, (cur.shift?.[item.id] || 0) + d));
  const shift = { ...(cur.shift || {}) };
  if (n) shift[item.id] = n;
  else delete shift[item.id];
  return { [item.target]: { ...cur, shift } };
}

export const checkWhen = (x) =>
  `${x.daysUntil === 0 ? "aujourd'hui" : x.daysUntil === 1 ? 'demain' : `dans ${x.daysUntil} jours`} (${fmtDate(x.from, { weekday: 'long', day: 'numeric', month: 'long' })})`;

/** Notification (2 jours avant, au résumé du matin) pour une date à vérifier. */
export function checkNotification(x) {
  return {
    key: `chk:${x.id}`,
    title: `${x.label} ${checkWhen(x)} : date estimée`,
    body: x.canShift ? 'Vérifiez l’annonce officielle, puis confirmez ou décalez d’un jour dans StepsTime.' : 'Vérifiez la date annoncée, puis confirmez-la dans StepsTime.',
    url: './#/today',
  };
}
