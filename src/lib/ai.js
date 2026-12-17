// Assistant IA (clé API de l'utilisateur, coût à sa charge) : propose les étapes, leurs dates et les tâches
// chiffrées d'un objectif. Appel direct du navigateur vers l'API Anthropic avec la clé de l'utilisateur.
// La clé reste sur l'appareil (localStorage), elle n'est ni synchronisée ni sauvegardée.
import Anthropic from '@anthropic-ai/sdk';
import { addDays, diffDays, todayISO } from './dates';

const KEY_STORAGE = 'stepstime-ai-key';
const MODEL_STORAGE = 'stepstime-ai-model';

/** Modèles proposés, avec leur prix public ($ par million de jetons : entrée / sortie). */
export const AI_MODELS = {
  'claude-opus-5-5': { label: 'Claude Opus 5.5 (recommandé, le plus précis)', input: 4, output: 20, fallback: true },
  'claude-sonnet-5-5': { label: 'Claude Sonnet 5.5 (équilibré)', input: 2, output: 10, fallback: true },
  'claude-haiku-5-5': { label: 'Claude Haiku 5.5 (le moins cher)', input: 0.1, output: 0.5, fallback: false },
};
export const DEFAULT_AI_MODEL = 'claude-opus-5-5';

export const getAiKey = () => localStorage.getItem(KEY_STORAGE) || '';
export const setAiKey = (k) => (k ? localStorage.setItem(KEY_STORAGE, k.trim()) : localStorage.removeItem(KEY_STORAGE));
export const getAiModel = () => {
  const m = localStorage.getItem(MODEL_STORAGE);
  return AI_MODELS[m] ? m : DEFAULT_AI_MODEL;
};
export const setAiModel = (m) => localStorage.setItem(MODEL_STORAGE, m);
export const looksLikeKey = (k) => /^sk-ant-[\w-]{20,}$/.test((k || '').trim());

/** Coût estimé en dollars d'une réponse (usage renvoyé par l'API). */
export function costOf(usage, model) {
  const p = AI_MODELS[model] || AI_MODELS[DEFAULT_AI_MODEL];
  if (!usage) return null;
  const inTok = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) * 1.25 + (usage.cache_read_input_tokens || 0) * 0.1;
  return (inTok * p.input + (usage.output_tokens || 0) * p.output) / 1e6;
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'milestones'],
  properties: {
    summary: { type: 'string', description: "Deux ou trois phrases en français : logique du découpage et conseil principal." },
    milestones: {
      type: 'array',
      description: 'Étapes dans l’ordre chronologique.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'targetDate', 'tasks'],
        properties: {
          title: { type: 'string', description: "Nom court de l'étape, en français." },
          targetDate: { type: 'string', description: 'Date cible de fin de l’étape, format AAAA-MM-JJ.' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['title', 'minutes', 'recurrence'],
              properties: {
                title: { type: 'string', description: 'Action concrète, verbe à l’infinitif, en français.' },
                minutes: { type: 'integer', description: 'Durée estimée d’une séance, en minutes (multiple de 5).' },
                recurrence: { type: 'string', enum: ['none', 'daily', 'weekly'], description: 'none = à faire une fois ; daily / weekly = répétée jusqu’à la fin de l’étape.' },
              },
            },
          },
        },
      },
    },
  },
};

const SYSTEM = `Tu es un coach de planification pour l'application StepsTime. À partir d'un objectif personnel ou professionnel, tu proposes un découpage réaliste en étapes (jalons) datées, chacune avec des tâches concrètes et une durée estimée par tâche.
Règles :
- Réponds en français.
- 3 à 8 étapes, dans l'ordre, chacune avec 2 à 8 tâches. Les dates cibles sont croissantes, comprises entre la date de début et l'échéance ; la dernière étape se termine à l'échéance.
- Les durées sont celles d'une séance de travail réelle (15 à 240 minutes, multiples de 5). Découpe le travail long en plusieurs tâches.
- Utilise "daily" ou "weekly" seulement pour une pratique répétée (révision, entraînement) ; sinon "none".
- Tiens compte du temps disponible par semaine indiqué : le total du travail doit tenir dans la période. S'il ne tient pas, dis-le clairement dans le résumé et propose quand même le meilleur découpage.`;

/**
 * Demande une proposition au modèle.
 * goal : { title, description, category, startDate, deadline } ; context : { weeklyMinutes, existingSteps }
 * @returns {{ summary, milestones: [{ title, targetDate, tasks: [{ title, minutes, recurrence }] }], cost, model }}
 */
export async function suggestGoalPlan(goal, context = {}, { apiKey = getAiKey(), model = getAiModel() } = {}) {
  if (!apiKey) throw new AiError('nokey', 'Ajoutez votre clé API Anthropic pour utiliser l’assistant.');
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
  const lines = [
    `Objectif : ${goal.title}`,
    goal.description ? `Description : ${goal.description}` : null,
    goal.category ? `Catégorie : ${goal.category}` : null,
    `Aujourd'hui : ${todayISO()}`,
    `Date de début : ${goal.startDate}`,
    `Échéance : ${goal.deadline} (${diffDays(goal.startDate, goal.deadline) + 1} jours)`,
    context.weeklyMinutes ? `Temps disponible pour les objectifs : environ ${Math.round(context.weeklyMinutes / 60)} h par semaine (à partager avec les autres objectifs).` : null,
    context.existingSteps?.length ? `Étapes déjà envisagées par l'utilisateur (à reprendre ou améliorer) : ${context.existingSteps.join(' ; ')}` : null,
  ].filter(Boolean);

  let res;
  try {
    res = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      ...(AI_MODELS[model]?.fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: lines.join('\n') }],
    });
  } catch (e) {
    throw toAiError(e);
  }
  if (res.stop_reason === 'refusal') throw new AiError('refusal', 'Le modèle a refusé de traiter cette demande. Reformulez l’objectif.');
  if (res.stop_reason === 'max_tokens') throw new AiError('truncated', 'Réponse incomplète : relancez, ou simplifiez la description.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AiError('format', 'Réponse illisible : relancez la proposition.');
  }
  return { ...normalizePlan(data, goal), cost: costOf(res.usage, model), model: res.model || model };
}

/** Remet la proposition d'aplomb : dates dans la période et croissantes, durées raisonnables, tailles bornées. */
export function normalizePlan(data, goal) {
  const ok = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const list = Array.isArray(data?.milestones) ? data.milestones.slice(0, 12) : [];
  const span = Math.max(0, diffDays(goal.startDate, goal.deadline));
  let prev = goal.startDate;
  const milestones = list
    .filter((m) => m && typeof m.title === 'string' && m.title.trim())
    .map((m, i, arr) => {
      let d = ok(m.targetDate) ? m.targetDate : addDays(goal.startDate, Math.round((span * (i + 1)) / arr.length));
      if (d < prev) d = prev;
      if (d > goal.deadline) d = goal.deadline;
      if (i === arr.length - 1) d = goal.deadline;
      prev = d;
      const tasks = (Array.isArray(m.tasks) ? m.tasks : [])
        .slice(0, 12)
        .filter((t) => t && typeof t.title === 'string' && t.title.trim())
        .map((t) => ({
          title: t.title.trim().slice(0, 160),
          minutes: Math.min(480, Math.max(5, Math.round((Number(t.minutes) || 30) / 5) * 5)),
          recurrence: ['daily', 'weekly'].includes(t.recurrence) ? t.recurrence : 'none',
        }));
      return { title: m.title.trim().slice(0, 120), targetDate: d, tasks };
    });
  return { summary: typeof data?.summary === 'string' ? data.summary.trim() : '', milestones };
}

export class AiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function toAiError(e) {
  if (e instanceof Anthropic.AuthenticationError) return new AiError('auth', 'Clé API refusée : vérifiez-la dans Paramètres → Assistant IA.');
  if (e instanceof Anthropic.PermissionDeniedError) return new AiError('permission', "Cette clé n'a pas accès à ce modèle.");
  if (e instanceof Anthropic.RateLimitError) return new AiError('rate', 'Trop de demandes : réessayez dans une minute.');
  if (e instanceof Anthropic.BadRequestError) {
    const msg = String(e.message || '');
    if (/credit|balance|billing/i.test(msg)) return new AiError('credit', 'Crédit insuffisant sur votre compte Anthropic : rechargez-le sur console.anthropic.com (Billing).');
    return new AiError('request', `Requête refusée par l'API : ${msg.slice(0, 160)}`);
  }
  if (e instanceof Anthropic.APIConnectionError) return new AiError('network', 'Connexion impossible : vérifiez votre accès à Internet.');
  if (e instanceof Anthropic.APIError) return new AiError('api', `Erreur de l'API (${e.status ?? '?'}) : réessayez plus tard.`);
  return new AiError('unknown', e?.message || 'Erreur inconnue.');
}

/** Petit appel de vérification de la clé (quelques jetons). */
export async function testAiKey(apiKey, model = getAiModel()) {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 0 });
  try {
    const res = await client.messages.create({ model, max_tokens: 256, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Réponds seulement : OK' }] });
    return { ok: true, cost: costOf(res.usage, model) };
  } catch (e) {
    return { ok: false, error: toAiError(e).message };
  }
}
