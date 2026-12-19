import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudUpload, X } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { downloadBackup, folderPermission, fsSupported, getFolder, isDue, writeBackup } from '../lib/backup';
import { Button, IconButton } from './ui';

/**
 * Déclenche la sauvegarde automatique quand elle est due (au lancement puis toutes les 30 min)
 * et affiche un bandeau seulement si une action est nécessaire.
 */
export default function BackupBanner() {
  const { state, actions } = useStore();
  const { openModal } = useUI();
  const stateRef = useRef(state);
  stateRef.current = state;
  const [status, setStatus] = useState(null); // null | 'permission' | 'nofolder' | 'unsupported' | 'error'
  const [folderName, setFolderName] = useState('');
  const [dismissed, setDismissed] = useState(false);

  const run = useCallback(
    async (interactive = false) => {
      const s = stateRef.current;
      const cfg = s.settings.backup;
      if (!cfg.enabled || (!interactive && !isDue(s.backupInfo?.lastAt, cfg.intervalDays))) return setStatus(null);
      if (!fsSupported()) return setStatus('unsupported');
      const handle = await getFolder();
      if (!handle) return setStatus('nofolder');
      setFolderName(handle.name);
      try {
        if ((await folderPermission(handle, interactive)) !== 'granted') return setStatus('permission');
        const file = await writeBackup(handle, s, cfg.keep);
        actions.recordBackup({ at: new Date().toISOString(), file, folder: handle.name });
        setStatus(null);
      } catch {
        setStatus('error');
      }
    },
    [actions]
  );

  useEffect(() => {
    run(false);
    const i = setInterval(() => run(false), 30 * 60000);
    return () => clearInterval(i);
  }, [run, state.settings.backup.enabled, state.settings.backup.intervalDays]);

  if (!status || dismissed) return null;

  const content = {
    permission: {
      text: `Sauvegarde hebdomadaire prête : autorisez l'écriture dans « ${folderName} » (choisissez « Autoriser à chaque visite » pour qu'elle reste automatique).`,
      action: <Button size="sm" variant="primary" onClick={() => run(true)}>Sauvegarder maintenant</Button>,
    },
    nofolder: {
      text: 'Sauvegarde hebdomadaire : choisissez une fois un dossier dans « Mon Drive » pour que vos données y soient copiées automatiquement.',
      action: <Button size="sm" variant="primary" onClick={() => openModal('settings', { section: 'backup' })}>Configurer</Button>,
    },
    unsupported: {
      text: "Ce navigateur ne permet pas d'écrire automatiquement dans Drive. Téléchargez la sauvegarde puis déplacez-la dans « Mon Drive ».",
      action: (
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            const file = downloadBackup(stateRef.current);
            actions.recordBackup({ at: new Date().toISOString(), file, folder: 'Téléchargements' });
            setStatus(null);
          }}
        >
          Télécharger
        </Button>
      ),
    },
    error: {
      text: "La sauvegarde a échoué (dossier déplacé ou supprimé ?). Réessayez ou choisissez un autre dossier dans les paramètres.",
      action: <Button size="sm" onClick={() => run(true)}>Réessayer</Button>,
    },
  }[status];

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
      <CloudUpload className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-56">{content.text}</span>
      {content.action}
      <IconButton title="Plus tard" onClick={() => setDismissed(true)}>
        <X />
      </IconButton>
    </div>
  );
}
