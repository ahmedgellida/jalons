import { useState } from 'react';
import { ExternalLink, KeyRound, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { AI_MODELS, PROVIDERS, getAiKey, getAiModel, getAiProvider, listModels, looksLikeKey, setAiKey, setAiModel, setAiProvider, testAiKey } from '../lib/ai';
import { Button, Field, cx, inputCls } from './ui';

const fmtUsd = (x) => (x < 0.01 ? '< 0,01 $' : `${x.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} $`);
const LIST_KEY = (p) => `stepstime-ai-models:${p}`;
const cachedModels = (p) => {
  try {
    return JSON.parse(localStorage.getItem(LIST_KEY(p)) || '[]');
  } catch {
    return [];
  }
};

/** Paramètres de l'assistant IA : fournisseur, clé API personnelle (sur cet appareil uniquement), modèle. */
export default function AiSection() {
  const [provider, setProvider] = useState(getAiProvider);
  const [key, setKey] = useState(() => getAiKey(provider));
  const [saved, setSaved] = useState(() => Boolean(getAiKey(provider)));
  const [model, setModel] = useState(() => getAiModel(provider));
  const [models, setModels] = useState(() => (provider === 'anthropic' ? Object.keys(AI_MODELS) : cachedModels(provider)));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const P = PROVIDERS[provider];

  const switchTo = (p) => {
    setProvider(p);
    setAiProvider(p);
    setKey(getAiKey(p));
    setSaved(Boolean(getAiKey(p)));
    setModel(getAiModel(p));
    setModels(p === 'anthropic' ? Object.keys(AI_MODELS) : cachedModels(p));
    setMsg(null);
  };
  const chooseModel = (m) => {
    setModel(m);
    setAiModel(m, provider);
  };
  const remember = (list) => {
    setModels(list);
    if (provider !== 'anthropic') localStorage.setItem(LIST_KEY(provider), JSON.stringify(list));
    if (list.length && !list.includes(model)) chooseModel(P.pick?.(list) || list[0]);
  };

  const save = async () => {
    if (!looksLikeKey(key, provider)) return setMsg({ bad: true, text: `Format inattendu pour une clé ${P.label.split(' (')[0]} (${P.keyHint}).` });
    setBusy(true);
    setMsg({ text: 'Vérification de la clé…' });
    const r = await testAiKey(key.trim(), model, provider);
    setBusy(false);
    if (!r.ok) return setMsg({ bad: true, text: r.error });
    setAiKey(key, provider);
    setSaved(true);
    if (r.models?.length) remember(r.models);
    setMsg({
      text: `Clé valide et enregistrée sur cet appareil${provider === 'anthropic' ? ` (test : ${fmtUsd(r.cost || 0)})` : ` · ${r.models?.length || 0} modèle(s) disponible(s)`}.`,
    });
  };
  const reload = async () => {
    setBusy(true);
    try {
      const list = await listModels(provider, getAiKey(provider));
      remember(list);
      setMsg({ text: list.length ? `${list.length} modèle(s) disponible(s).` : 'Aucun modèle disponible pour cette clé.' });
    } catch (e) {
      setMsg({ bad: true, text: e.message });
    }
    setBusy(false);
  };
  const remove = () => {
    setAiKey('', provider);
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
          Propose les étapes, les dates et la durée des tâches de vos objectifs. Il utilise <strong>votre propre clé API</strong> chez le fournisseur choisi : gratuit chez Gemini, Groq ou
          OpenRouter (avec un nombre de demandes limité), payant chez Anthropic ou DeepSeek, jamais facturé par StepsTime.
        </p>
        <Field label="Fournisseur">
          <div className="grid gap-1.5 sm:grid-cols-2">
            {Object.entries(PROVIDERS).map(([id, p]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchTo(id)}
                className={cx(
                  'rounded-md border px-2.5 py-1.5 text-left transition',
                  provider === id ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700'
                )}
              >
                <span className="block text-sm font-medium">{p.label}</span>
                <span className={cx('block text-[11px]', p.free ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-500')}>
                  {getAiKey(id) ? '✓ clé enregistrée · ' : ''}
                  {p.note}
                </span>
              </button>
            ))}
          </div>
        </Field>
        <Field label={`Clé API ${P.label.split(' (')[0]}`} hint="Gardée uniquement sur cet appareil : ni synchronisée, ni incluse dans les sauvegardes. À saisir sur chaque appareil.">
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              className={inputCls}
              value={key}
              placeholder={P.keyHint}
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
          <div className="flex gap-2">
            {provider === 'anthropic' ? (
              <select className={inputCls} value={model} onChange={(e) => chooseModel(e.target.value)}>
                {Object.entries(AI_MODELS).map(([id, m]) => (
                  <option key={id} value={id}>
                    {m.label} : {m.input} $ / {m.output} $ par million de jetons
                  </option>
                ))}
              </select>
            ) : models.length ? (
              <select className={inputCls} value={models.includes(model) ? model : ''} onChange={(e) => chooseModel(e.target.value)}>
                {!models.includes(model) && <option value="">{model ? `${model} (non listé)` : '— choisir —'}</option>}
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input className={inputCls} value={model} placeholder="Nom du modèle" onChange={(e) => chooseModel(e.target.value.trim())} />
            )}
            {provider !== 'anthropic' && (
              <Button size="sm" onClick={reload} disabled={busy || !saved} title="Charger la liste des modèles disponibles pour votre clé">
                <RefreshCw className={cx('h-3.5 w-3.5', busy && 'animate-spin')} /> Charger les modèles
              </Button>
            )}
          </div>
        </Field>
        {msg && <p className={msg.bad ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}>{msg.text}</p>}
        <p className="text-zinc-400">
          Pas encore de clé ?{' '}
          <a className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline dark:text-indigo-400" href={P.keyUrl} target="_blank" rel="noreferrer">
            Créez-la ici <ExternalLink className="h-3 w-3" />
          </a>
          . Le titre, la description, les dates et les étapes de l'objectif sont envoyés au fournisseur au moment de la proposition
          {P.free ? ' ; les offres gratuites peuvent utiliser ces données pour améliorer leurs modèles' : ''}.
        </p>
      </div>
    </section>
  );
}
