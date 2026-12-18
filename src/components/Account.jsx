import { useState } from 'react';
import { CloudOff, LogIn, RefreshCw } from 'lucide-react';
import { useStore, useUI } from '../store/store';
import { getConfig, isConfigured } from '../lib/sync';
import ReligionPicker from './ReligionPicker';
import SyncSection, { useSyncStatus } from './SyncSection';
import { Button, Field, Modal, cx, inputCls } from './ui';

/** Nom affiché : réglage userName (synchronisé), sinon la partie avant @ de l'e-mail du compte. */
export function displayName(settings, cfg = getConfig()) {
  const n = (settings?.userName || '').trim();
  if (n) return n;
  const e = isConfigured(cfg) ? cfg.email : '';
  return e ? e.split('@')[0] : '';
}

const initialOf = (name) => (name || '?').trim().charAt(0).toUpperCase() || '?';

/**
 * Pastille de compte (page d'accueil, menu) : nom, état de connexion ; ouvre la fenêtre « Mon compte ».
 * Non connecté : bouton « Se connecter ».
 */
export function AccountChip({ className }) {
  const { state } = useStore();
  const { openModal } = useUI();
  const st = useSyncStatus(); // re-rendu quand la connexion change
  const cfg = getConfig();
  const connected = isConfigured(cfg);
  const name = displayName(state.settings, cfg);
  if (!connected) {
    return (
      <Button size="sm" variant="primary" className={className} onClick={() => openModal('account')}>
        <LogIn className="h-3.5 w-3.5" /> Se connecter
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => openModal('account')}
      title={`Mon compte${cfg.email ? ` (${cfg.email})` : ''}`}
      className={cx('flex items-center gap-2 rounded-full border border-zinc-200 bg-white p-1 text-sm sm:pr-3 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800', className)}
    >
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 text-xs font-bold text-white">
        {initialOf(name)}
        <span
          className={cx(
            'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-zinc-900',
            st.state === 'error' ? 'bg-red-500' : st.state === 'syncing' ? 'bg-indigo-400' : 'bg-emerald-500'
          )}
        />
      </span>
      {/* Téléphone : l'initiale suffit, le nom est déjà dans « Bonsoir, … ». */}
      <span className="hidden max-w-[9rem] truncate font-medium sm:inline">{name || 'Mon compte'}</span>
      {st.state === 'syncing' && <RefreshCw className="h-3 w-3 animate-spin text-indigo-500" />}
      {st.state === 'error' && <CloudOff className="h-3 w-3 text-red-500" />}
    </button>
  );
}

/** Fenêtre « Mon compte » : nom d'utilisateur et religion (synchronisés), connexion / inscription / déconnexion. */
export default function AccountModal({ onClose }) {
  const { state, actions } = useStore();
  const [name, setName] = useState(state.settings.userName || '');
  const save = () => {
    const n = name.trim().slice(0, 40);
    if (n !== (state.settings.userName || '')) actions.updateSettings({ userName: n });
  };
  return (
    <Modal
      open
      onClose={() => {
        save();
        onClose();
      }}
      title="Mon compte"
      footer={
        <Button
          variant="primary"
          onClick={() => {
            save();
            onClose();
          }}
        >
          Terminé
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nom d'utilisateur" hint="Affiché sur la page d'accueil ; le même sur tous vos appareils une fois connecté.">
          <input className={inputCls} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={save} placeholder="Votre prénom" autoComplete="given-name" />
        </Field>
        <ReligionPicker />
        <SyncSection />
      </div>
    </Modal>
  );
}
