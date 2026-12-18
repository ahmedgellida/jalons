import { useRef, useState } from 'react';
import { Check, RotateCcw, SkipForward } from 'lucide-react';
import { isTouchDragging } from '../lib/touchDrag';
import { haptic } from '../lib/haptic';
import { cx } from './ui';

const LIMIT = 90; // px à dépasser pour déclencher l'action

/**
 * Ligne de tâche qu'on fait glisser au doigt : vers la droite = terminer (ou rouvrir),
 * vers la gauche = reporter (onLeft absent : pas de geste vers la gauche).
 * Le geste ne démarre que s'il est nettement horizontal ; un geste vertical fait défiler la page.
 */
export default function SwipeRow({ enabled = true, done = false, onRight, onLeft, leftLabel = 'Demain', className, children }) {
  const [dx, setDx] = useState(0);
  const g = useRef(null);
  const swiped = useRef(false);
  const clamp = (v) => Math.max(onLeft ? -140 : 0, Math.min(onRight ? 140 : 0, v));
  const start = (e) => {
    // Pas depuis un champ, ni depuis un menu ouvert en portail (ses évènements remontent jusqu'ici).
    if (e.touches.length !== 1 || !e.currentTarget.contains(e.target) || e.target.closest('input, select, textarea')) return (g.current = null);
    const t = e.touches[0];
    g.current = { x: t.clientX, y: t.clientY, lock: null, armed: false };
  };
  const moveT = (e) => {
    const s = g.current;
    if (!s || isTouchDragging()) return;
    const t = e.touches[0];
    const x = t.clientX - s.x;
    const y = t.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(x) > 12 && Math.abs(x) > 1.5 * Math.abs(y)) s.lock = 'h';
      else if (Math.abs(y) > 10) s.lock = 'v';
    }
    if (s.lock !== 'h') return;
    const v = clamp(x);
    const armed = Math.abs(v) >= LIMIT;
    if (armed !== s.armed) {
      s.armed = armed;
      if (armed) haptic(8);
    }
    setDx(v);
  };
  const end = () => {
    const s = g.current;
    g.current = null;
    if (!s || s.lock !== 'h') return;
    swiped.current = true;
    setTimeout(() => (swiped.current = false), 350);
    const v = dx;
    setDx(0);
    if (v >= LIMIT && onRight) {
      haptic();
      onRight();
    } else if (v <= -LIMIT && onLeft) {
      haptic();
      onLeft();
    }
  };
  const armed = Math.abs(dx) >= LIMIT;
  if (!enabled || (!onRight && !onLeft)) return children;
  return (
    <div
      data-swipe-row=""
      className={cx('relative', className)}
      onTouchStart={start}
      onTouchMove={moveT}
      onTouchEnd={end}
      onTouchCancel={() => {
        g.current = null;
        setDx(0);
      }}
      // Pas de clic (ouverture de la fiche) juste après un glissement.
      onClickCapture={(e) => {
        if (swiped.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {dx !== 0 && (
        <div
          aria-hidden="true"
          className={cx(
            'absolute inset-0 flex items-center gap-1.5 rounded-lg px-4 text-sm font-medium text-white transition-colors',
            dx > 0 ? 'justify-start' : 'justify-end',
            dx > 0 ? (armed ? 'bg-emerald-500' : 'bg-emerald-400/70') : armed ? 'bg-sky-500' : 'bg-sky-400/70'
          )}
        >
          {dx > 0 ? (
            <>
              {done ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />} {done ? 'Rouvrir' : 'Terminer'}
            </>
          ) : (
            <>
              {leftLabel} <SkipForward className="h-4 w-4" />
            </>
          )}
        </div>
      )}
      <div
        className={cx('relative [touch-action:pan-y]', dx === 0 && 'transition-transform duration-200')}
        style={dx ? { transform: `translateX(${dx}px)` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
