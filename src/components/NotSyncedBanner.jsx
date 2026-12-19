import { useState } from 'react';
import { CloudOff, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { useSyncStatus } from './SyncSection';
import { Button, IconButton } from './ui';

const HIDE_KEY = 'stepstime-notsynced-hidden'; // « Ne plus afficher » : propre à cet appareil
const LATER_KEY = 'stepstime-notsynced-later'; // « Plus tard » : jusqu'à la prochaine ouverture

/**
 * Ce navigateur (ou cette application installée) n'est pas relié à la synchronisation :
 * les éléments ajoutés ici restent sur l'appareil et n'arrivent pas dans Supabase.
 */
export default function NotSyncedBanner() {
  const { state } = useStore();
  const { openModal } = useUI();
  const st = useSyncStatus();
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1' || sessionStorage.getItem(LATER_KEY) === '1');
  const n = (state.goals?.length || 0) + (state.tasks?.length || 0) + (state.habits?.length || 0);
  if (st.state !== 'off' || hidden || !n) return null;
  const hide = (forever) => {
    if (forever) localStorage.setItem(HIDE_KEY, '1');
    else sessionStorage.setItem(LATER_KEY, '1');
    setHidden(true);
  };
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <CloudOff className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56">
        <strong>Non synchronisé.</strong>{' '}
        <span className="opacity-80">
          Vos ajouts restent ici, pas dans Supabase.
        </span>
      </span>
      <Button size="sm" onClick={() => hide(true)} title="Ne plus afficher sur cet appareil (appareil volontairement non synchronisé)">
        Ne plus afficher
      </Button>
      <Button size="sm" variant="primary" onClick={() => openModal('settings', { section: 'sync' })}>
        Activer la synchronisation
      </Button>
      <IconButton title="Plus tard" onClick={() => hide(false)}>
        <X />
      </IconButton>
    </div>
  );
}
