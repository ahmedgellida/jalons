import { useState } from 'react';
import { ExternalLink, KeyRound, Sparkles, Trash2 } from 'lucide-react';
import { AI_MODELS, getAiKey, getAiModel, looksLikeKey, setAiKey, setAiModel, testAiKey } from '../lib/ai';
import { Button, Field, inputCls } from './ui';

const fmtUsd = (x) => (x < 0.01 ? '< 0,01 $' : `${x.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} $`);

/** Paramètres de l'assistant IA : clé API personnelle (sur cet appareil uniquement) et modèle. */
export default function AiSection() {
  const [key, setKey] = useState(getAiKey);
  const [saved, setSaved] = useState(Boolean(getAiKey()));
  const [model, setModel] = useState(getAiModel);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!looksLikeKey(key)) return setMsg({ bad: true, text: 'Format inattendu : une clé Anthropic commence par « sk-ant- ».' });
    setBusy(true);
    setMsg({ text: 'Vérification de la clé…' });
    const r = await testAiKey(key.trim(), model);
    setBusy(false);
    if (!r.ok) return setMsg({ bad: true, text: r.error });
    setAiKey(key);
    setSaved(true);
    setMsg({ text: `Clé valide et enregistrée sur cet appareil (test : ${fmtUsd(r.cost || 0)}).` });
  };
  const remove = () => {
    setAiKey('');
    setKey('');
    setSaved(false);
    setMsg({ text: 'Clé supprimée de cet appareil.' });
  };

  return (
    <section>
      <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        <Sparkles className="h-3.5 w-3.5" /> Assistant IA (facultatif)
      </h4>
      <div className="space-y-3 rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800">
        <p className="text-zinc-500">
          Propose les étapes, les dates et la durée des tâches d'un objectif (bouton « Proposer avec l'IA » dans la fiche objectif). Il utilise <strong>votre propre clé API Anthropic</strong> :
          chaque proposition est facturée sur votre compte Anthropic (en général quelques centimes), jamais par StepsTime.
        </p>
        <Field label="Clé API Anthropic" hint="Gardée uniquement sur cet appareil : ni synchronisée, ni incluse dans les sauvegardes. À saisir sur chaque appareil.">
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              className={inputCls}
              value={key}
              placeholder="sk-ant-…"
              onChange={(e) => {
                setKey(e.target.value);
                setSaved(false);
              }}
            />
            {saved ? (
              <Button size="sm" onClick={remove} title="Supprimer la clé de cet appareil">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="sm" variant="primary" onClick={save} disabled={busy || !key}>
                <KeyRound className="h-3.5 w-3.5" /> Vérifier
              </Button>
            )}
          </div>
        </Field>
        <Field label="Modèle">
          <select
            className={inputCls}
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setAiModel(e.target.value);
            }}
          >
            {Object.entries(AI_MODELS).map(([id, m]) => (
              <option key={id} value={id}>
                {m.label} : {m.input} $ / {m.output} $ par million de jetons
              </option>
            ))}
          </select>
        </Field>
        {msg && <p className={msg.bad ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}>{msg.text}</p>}
        <p className="text-zinc-400">
          Pas encore de clé ?{' '}
          <a className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline dark:text-indigo-400" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
            Créez-la sur console.anthropic.com <ExternalLink className="h-3 w-3" />
          </a>{' '}
          (compte séparé de claude.ai, avec son propre crédit). Le titre, la description et les dates de l'objectif sont envoyés à Anthropic au moment de la proposition.
        </p>
      </div>
    </section>
  );
}
