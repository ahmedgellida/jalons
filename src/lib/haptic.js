// Retour haptique léger (cocher, déposer, glisser une tâche).
// Android et navigateurs compatibles : API Vibration.
// iPhone (Safari 18 et plus, sans API Vibration) : basculer un interrupteur natif
// (<input type="checkbox" switch>) produit un petit « tic » ; sans effet sur les versions plus anciennes.

let sw = null;

export function haptic(ms = 12) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
      return;
    }
    if (typeof document === 'undefined') return;
    if (!sw) {
      sw = document.createElement('label');
      sw.setAttribute('aria-hidden', 'true');
      sw.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      sw.appendChild(input);
      document.body.appendChild(sw);
    }
    sw.click();
  } catch {
    /* ignoré */
  }
}
