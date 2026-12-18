import { useEffect, useRef, useState } from 'react';
import { CloudUpload, Download, FlaskConical, FolderOpen, RotateCcw, Upload } from 'lucide-react';
import { isDemoId } from '../lib/seed';
import { useStore, migrate } from '../store/store';
import { downloadBackup, folderPermission, forgetFolder, fsSupported, getFolder, pickFolder, writeBackup } from '../lib/backup';
import { Button, Field, Modal, inputCls } from './ui';
import SyncSection from './SyncSection';
import ReminderSection from './ReminderSection';
import { DeviceSection } from './DeviceExtras';
import AiSection from './AiSection';

function BackupSection() {
  const { state, actions } = useStore();
  const cfg = state.settings.backup;
  const info = state.backupInfo;
  const [folder, setFolder] = useState(null);
  const [msg, setMsg] = useState('');
  const supported = fsSupported();
  const setCfg = (patch) => actions.updateSettings({ backup: { ...cfg, ...patch } });

  useEffect(() => {
    if (supported) getFolder().then(setFolder);
  }, [supported]);

  const save = async (handle) => {
    try {
      if ((await folderPermission(handle, true)) !== 'granted') return setMsg('Accès au dossier refusé.');
      const file = await writeBackup(handle, state, cfg.keep);
      actions.recordBackup({ at: new Date().toISOString(), file, folder: handle.name });
      setMsg(`Sauvegardé : ${handle.name}/${file}`);
    } catch (e) {
      setMsg(`Échec de la sauvegarde : ${e.message}`);
    }
  };

  const choose = async () => {
    try {
      const handle = await pickFolder();
      setFolder(handle);
      await save(handle);
    } catch (e) {
      if (e.name !== 'AbortError') setMsg(`Impossible d'utiliser ce dossier : ${e.message}`);
    }
  };

  return (
    <section>
      <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        <CloudUpload className="h-3.5 w-3.5" /> Sauvegarde automatique sur Drive
      </h4>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input type="checkbox" className="accent-indigo-600" checked={cfg.enabled} onChange={(e) => setCfg({ enabled: e.target.checked })} />
        Activer la sauvegarde automatique
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fréquence">
          <select className={inputCls} value={cfg.intervalDays} onChange={(e) => setCfg({ intervalDays: Number(e.target.value) })}>
            <option value={1}>Quotidienne</option>
            <option value={7}>Hebdomadaire</option>
            <option value={14}>Toutes les 2 semaines</option>
          </select>
        </Field>
        <Field label="Sauvegardes conservées">
          <select className={inputCls} value={cfg.keep} onChange={(e) => setCfg({ keep: Number(e.target.value) })}>
            {[4, 8, 12, 26, 52].map((n) => (
              <option key={n} value={n}>{n} dernières</option>
            ))}
          </select>
        </Field>
      </div>

      {supported ? (
        <div className="mt-3 space-y-2 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-800/60">
          <div>
            Dossier : <span className="font-medium">{folder ? folder.name : 'non choisi'}</span>
            {!folder && (
              <span className="block text-zinc-500">
                Choisissez <span className="font-mono">G:\Mon Drive\app1\sauvegardes</span> : Google Drive pour ordinateur le synchronise
                automatiquement.
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={choose}>
              <FolderOpen className="h-3.5 w-3.5" /> {folder ? 'Changer de dossier' : 'Choisir le dossier'}
            </Button>
            {folder && (
              <>
                <Button size="sm" variant="primary" onClick={() => save(folder)}>
                  <CloudUpload className="h-3.5 w-3.5" /> Sauvegarder maintenant
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await forgetFolder();
                    setFolder(null);
                  }}
                >
                  Oublier le dossier
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Ce navigateur ne permet pas d'écrire dans un dossier. Utilisez Chrome ou Edge pour la sauvegarde automatique ; sinon un rappel
          vous proposera de télécharger le fichier à la fréquence choisie.
        </p>
      )}
      <p className="mt-2 text-xs text-zinc-500">
        Dernière sauvegarde :{' '}
        {info?.lastAt
          ? `${new Date(info.lastAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} · ${info.folder}/${info.file}`
          : 'jamais'}
      </p>
      {msg && <p className="mt-1 text-xs text-zinc-500">{msg}</p>}
    </section>
  );
}

export default function SettingsModal({ onClose }) {
  const { state, actions } = useStore();
  const [s, setS] = useState({
    focusMin: state.settings.focusMin,
    breakMin: state.settings.breakMin,
    longBreakMin: state.settings.longBreakMin,
  });
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);
  const set = (k) => (e) => setS((x) => ({ ...x, [k]: Math.max(1, Number(e.target.value) || 1) }));

  const importJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = migrate(JSON.parse(await file.text()));
      if (!data) throw new Error('format');
      actions.importData({ ...data, activeTimer: null });
      setMsg('Sauvegarde importée.');
    } catch {
      setMsg('Fichier invalide : sauvegarde non reconnue.');
    }
    e.target.value = '';
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Paramètres"
      width="max-w-md"
      footer={
        <>
          <Button onClick={onClose}>Fermer</Button>
          <Button
            variant="primary"
            onClick={() => {
              actions.updateSettings(s);
              onClose();
            }}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Mode Focus (Pomodoro)</h4>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Focus (min)">
              <input type="number" min="1" className={inputCls} value={s.focusMin} onChange={set('focusMin')} />
            </Field>
            <Field label="Pause (min)">
              <input type="number" min="1" className={inputCls} value={s.breakMin} onChange={set('breakMin')} />
            </Field>
            <Field label="Pause longue">
              <input type="number" min="1" className={inputCls} value={s.longBreakMin} onChange={set('longBreakMin')} />
            </Field>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-400">Une pause longue est proposée tous les 4 cycles de focus.</p>
        </section>

        <DeviceSection />

        <ReminderSection />

        <SyncSection />

        <AiSection />

        <BackupSection />

        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Données (stockées dans ce navigateur)</h4>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => downloadBackup(state)}>
              <Download className="h-3.5 w-3.5" /> Exporter (JSON)
            </Button>
            <Button size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Importer / restaurer
            </Button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={importJson} />
            {state.goals.some((g) => isDemoId(g.id)) ? (
              <Button
                size="sm"
                onClick={() => {
                  if (window.confirm("Retirer les objectifs d'exemple (avec leurs étapes, tâches et temps) ? Vos propres objectifs sont conservés.")) {
                    actions.clearDemo();
                    setMsg("Objectifs d'exemple retirés.");
                  }
                }}
              >
                <FlaskConical className="h-3.5 w-3.5" /> Retirer l'exemple
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  actions.loadDemo();
                  setMsg("3 objectifs d'exemple ajoutés : retirez-les ici quand vous voulez.");
                }}
              >
                <FlaskConical className="h-3.5 w-3.5" /> Charger un exemple
              </Button>
            )}
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (
                  window.confirm(
                    'Tout effacer (objectifs, tâches, temps, revues, activités et réglages) ? Exportez une sauvegarde avant. Si la synchronisation est active, vos autres appareils seront aussi effacés.'
                  )
                ) {
                  actions.resetData();
                  setMsg('Toutes les données ont été effacées.');
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Tout effacer
            </Button>
          </div>
          {msg && <p className="mt-2 text-xs text-zinc-500">{msg}</p>}
        </section>
      </div>
    </Modal>
  );
}
