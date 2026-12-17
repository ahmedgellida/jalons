// Petit canal d'événements : après une replanification, le bandeau propose d'annuler.
const EVENT = 'stepstime-rescheduled';
export const announceReschedule = (detail) => window.dispatchEvent(new CustomEvent(EVENT, { detail }));
export const onReschedule = (f) => {
  const h = (e) => f(e.detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
};
