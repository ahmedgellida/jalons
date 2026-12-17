import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Regroupe les bandeaux d'alerte (sauvegarde, retards, bilan…) : un seul visible à la fois,
 * les autres derrière « N autres alertes ». Les bandeaux restent autonomes (chacun décide s'il s'affiche).
 */
export default function AlertStack({ children }) {
  const ref = useRef(null);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setCount(el.childElementCount);
    update();
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true });
    return () => mo.disconnect();
  }, []);
  return (
    <div className={count ? 'mb-6' : ''}>
      <div ref={ref} className={open ? 'alert-stack space-y-3' : 'alert-stack alert-collapsed'}>
        {children}
      </div>
      {count > 1 && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="mt-2 flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {open ? 'Réduire' : `${count - 1} autre${count > 2 ? 's' : ''} alerte${count > 2 ? 's' : ''}`}
        </button>
      )}
    </div>
  );
}
