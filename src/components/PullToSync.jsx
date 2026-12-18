import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getConfig, isConfigured } from '../lib/sync';
import { useSyncStatus } from './SyncSection';
import { isTouchDragging } from '../lib/touchDrag';
import { haptic } from '../lib/haptic';
import { cx } from './ui';

const LIMIT = 80; // px de tirage pour lancer la synchronisation

/** « Tirer vers le bas pour synchroniser » (téléphone) : en haut de la page, tirer puis relâcher. */
export default function PullToSync() {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const st = useSyncStatus();
  const g = useRef(null);
  const pullRef = useRef(0);

  useEffect(() => {
    if (busy && st.state !== 'syncing') {
      const t = setTimeout(() => setBusy(false), 600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [busy, st.state]);

  useEffect(() => {
    const scrolledParent = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return true;
      return false;
    };
    const onStart = (e) => {
      g.current = null;
      if (e.touches.length !== 1 || window.scrollY > 0 || !isConfigured(getConfig())) return;
      if (e.target.closest('[role="dialog"], [data-swipe-row], input, select, textarea') || scrolledParent(e.target)) return;
      g.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, armed: false };
    };
    const onMove = (e) => {
      const s = g.current;
      if (!s || isTouchDragging()) return;
      const dy = e.touches[0].clientY - s.y;
      const dx = e.touches[0].clientX - s.x;
      if (dy <= 0 || window.scrollY > 0 || Math.abs(dx) > dy) {
        if (pullRef.current) setPull((pullRef.current = 0));
        return;
      }
      const v = Math.min(120, dy * 0.5);
      if ((v >= LIMIT) !== s.armed) {
        s.armed = v >= LIMIT;
        if (s.armed) haptic(8);
      }
      setPull((pullRef.current = v));
    };
    const onEnd = () => {
      const v = pullRef.current;
      g.current = null;
      setPull((pullRef.current = 0));
      if (v >= LIMIT) {
        setBusy(true);
        window.dispatchEvent(new Event('stepstime-sync'));
      }
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  if (!pull && !busy) return null;
  const armed = pull >= LIMIT;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center lg:hidden"
      style={{ top: `calc(env(safe-area-inset-top) + ${busy ? 64 : Math.max(8, pull - 8)}px)` }}
    >
      <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-lg ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700">
        <RefreshCw
          className={cx('h-4 w-4 text-indigo-600 dark:text-indigo-400', busy && 'animate-spin')}
          style={busy ? undefined : { transform: `rotate(${pull * 3}deg)` }}
        />
        {busy ? (st.state === 'error' ? 'Erreur de synchronisation' : st.state === 'syncing' ? 'Synchronisation…' : 'Synchronisé') : armed ? 'Relâchez pour synchroniser' : 'Tirez pour synchroniser'}
      </span>
    </div>
  );
}
