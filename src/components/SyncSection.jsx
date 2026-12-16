import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Laptop, RefreshCw, Smartphone } from 'lucide-react';
import { useStore } from '../store/store';
import { createGist, encryptSnapshot, findGist, getConfig, getStatus, setConfig, snapshot, subscribeStatus } from '../lib/sync';
import { fetchRemote } from './SyncManager';
import { Button, Field, inputCls } from './ui';

const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

export function useSyncStatus() {
  const [st, setSt] = useState(getStatus());
  useEffect(() => subscribeStatus(setSt), []);
  return st;
}

/** Section « Synchronisation PC ↔ téléphone » des paramètres. */
export default function SyncSection() {
  const { state, actions } = useStore();
  const st = useSyncStatus();
  const [cfg, setCfg] = useState(getConfig());
  const [token, setToken] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState(null); // { cfg, remote } : choix lors de la première connexion

  const connect = async () => {
    if (!token.trim() || pass.length < 8) return setMsg('Renseignez le jeton GitHub et une phrase secrète de 8 caractères minimum.');
    setBusy(true);
    setMsg('');
    try {
      const base = { token: token.trim(), passphrase: pass };
      const gistId = await findGist(base.token);
      if (!gistId) {
        const id = await createGist(base.token, await encryptSnapshot(snapshot(state), pass));
        finish({ ...base, gistId: id }, 'Synchronisation activée : vos données de cet appareil sont envoyées (chiffrées).');
      } else {
        const remote = await fetchRemote({ ...base, gistId });
        if (!remote) finish({ ...base, gistId }, 'Synchronisation activée.');
        else setPending({ cfg: { ...base, gistId }, remote });
      }
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const finish = (c, text) => {
    setConfig(c);
    setCfg(c);
    setPending(null);
    setToken('');
    setPass('');
    setMsg(text);
  };

  const sync = getConfig();
  const lastSync = st.lastSyncAt ? new Date(st.lastSyncAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : null;

  return (
    <section>
      <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        <Laptop className="h-3.5 w-3.5" />
        <RefreshCw className="h-3 w-3" />
        <Smartphone className="h-3.5 w-3.5" /> Synchronisation PC ↔ téléphone
      </h4>

      {pending ? (
        <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <p className="font-medium">Des données synchronisées existent déjà ({pending.remote.snap.goals.length} objectif(s)). Que faire sur cet appareil ?</p>
          <Button
            size="sm"
            variant="primary"
            className="w-full justify-center"
            onClick={() => {
              actions.replaceWithSync(pending.remote.snap);
              finish(pending.cfg, 'Données récupérées depuis la synchronisation.');
            }}
          >
            Récupérer les données synchronisées (remplace celles de cet appareil)
          </Button>
          <Button
            size="sm"
            className="w-full justify-center"
            onClick={() => {
              actions.applySync(pending.remote.snap);
              finish(pending.cfg, 'Données fusionnées.');
            }}
          >
            Fusionner avec les données de cet appareil
          </Button>
          <p className="text-zinc-500">Conseil : sur un nouveau téléphone, choisissez « Récupérer » pour ne pas mélanger les données de démonstration.</p>
        </div>
      ) : sync?.gistId ? (
        <div className="space-y-2 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-800/60">
          <div className="flex items-center gap-2">
            {st.state === 'error' ? (
              <AlertTriangle className="h-4 w-4 text-red-500" />
            ) : st.state === 'syncing' ? (
              <RefreshCw className="h-4 w-4 animate-spin text-indigo-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            )}
            <span className="font-medium">
              {st.state === 'error' ? 'Erreur de synchronisation' : st.state === 'syncing' ? 'Synchronisation…' : 'Synchronisation active'}
            </span>
          </div>
          {st.error && <p className="text-red-600 dark:text-red-400">{st.error}</p>}
          <p className="text-zinc-500">
            {lastSync ? `Dernier échange : ${lastSync}` : 'En attente du premier échange.'} Automatique à l'ouverture, au retour sur l'app et après
            chaque modification. Données chiffrées avec votre phrase secrète.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => window.dispatchEvent(new Event('jalons-sync'))}>
              <RefreshCw className="h-3.5 w-3.5" /> Synchroniser maintenant
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (window.confirm('Arrêter la synchronisation sur cet appareil ? Les données locales sont conservées.')) {
                  setConfig(null);
                  setCfg(null);
                }
              }}
            >
              Déconnecter cet appareil
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-800/60">
          <ol className="list-decimal space-y-1 pl-4 text-zinc-600 dark:text-zinc-400">
            <li>
              Créez un jeton GitHub{' '}
              <a href={TOKEN_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-indigo-600 underline dark:text-indigo-400">
                ici <ExternalLink className="h-3 w-3" />
              </a>{' '}
              : nom « Jalons », expiration au choix, <b>Permissions → Account → Gists : Read and write</b> (rien d'autre).
            </li>
            <li>Choisissez une phrase secrète : la même sur le PC et le téléphone. Elle chiffre vos données et ne peut pas être récupérée.</li>
            <li>Saisissez les deux ci-dessous, sur chaque appareil.</li>
          </ol>
          <Field label="Jeton GitHub">
            <input type="password" autoComplete="off" className={inputCls} value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
          </Field>
          <Field label="Phrase secrète (8 caractères minimum)">
            <input type="password" autoComplete="new-password" className={inputCls} value={pass} onChange={(e) => setPass(e.target.value)} />
          </Field>
          <Button size="sm" variant="primary" disabled={busy} onClick={connect}>
            {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Activer la synchronisation
          </Button>
        </div>
      )}
      {msg && <p className="mt-2 text-xs text-zinc-500">{msg}</p>}
    </section>
  );
}
