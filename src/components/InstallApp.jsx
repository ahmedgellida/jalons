import { useEffect, useState } from 'react';
import { Share, Smartphone } from 'lucide-react';
import { canPromptInstall, isIOS, isStandalone, promptInstall, subscribeInstall } from '../lib/install';

/** Bouton « Installer l'application » (Android / Chrome / Edge) ou consigne pour iPhone (Safari). */
export default function InstallApp() {
  const [, force] = useState(0);
  useEffect(() => subscribeInstall(() => force((n) => n + 1)), []);
  if (isStandalone()) return null;

  if (canPromptInstall()) {
    return (
      <button
        type="button"
        onClick={promptInstall}
        className="mx-3 mb-2 flex items-center gap-2 rounded-md bg-indigo-600 px-2.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
      >
        <Smartphone className="h-4 w-4" /> Installer l'application
      </button>
    );
  }
  if (isIOS()) {
    return (
      <div className="mx-3 mb-2 rounded-md bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-300">
        <div className="mb-0.5 flex items-center gap-1.5 font-semibold">
          <Smartphone className="h-3.5 w-3.5" /> Installer sur l'iPhone
        </div>
        Dans Safari, touchez <Share className="inline h-3.5 w-3.5" /> Partager puis « Sur l'écran d'accueil ».
      </div>
    );
  }
  return null;
}
