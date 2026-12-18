// Événements (ex-« habitudes ») : catégories, types prédéfinis et récurrences.
// Le stockage reste state.habits / state.habitLogs (synchronisation et sauvegardes inchangées) ;
// un événement sans catégorie est une « Routine » (les habitudes créées avant les événements).
import { FEASTS, feastOf } from './feasts';

/** Récurrences des événements ponctuels, ancrées sur la date de début (startDate). */
export const EVENT_FREQUENCIES = ['once', 'monthly', 'quarterly', 'yearly', 'feast'];
export const isEventFrequency = (f) => EVENT_FREQUENCIES.includes(f);

export const FREQUENCY_OPTIONS = [
  { value: 'once', label: 'Une seule fois' },
  { value: 'daily', label: 'Tous les jours' },
  { value: 'days', label: 'Certains jours' },
  { value: 'weekly', label: 'Plusieurs fois par semaine' },
  { value: 'monthly', label: 'Tous les mois' },
  { value: 'quarterly', label: 'Tous les trimestres' },
  { value: 'yearly', label: 'Tous les ans' },
  { value: 'feast', label: 'Fête religieuse (date calculée)' },
];

// Types : f = récurrence proposée, m = durée (min) proposée, e = emoji.
export const EVENT_CATEGORIES = {
  routine: {
    label: 'Routine',
    emoji: '🔁',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
    hint: 'Habitudes à cocher : lecture, sport, travail, révision…',
    types: [
      { key: 'reading', label: 'Lecture', f: 'daily', m: 20, e: '📖' },
      { key: 'sport', label: 'Sport', f: 'weekly', m: 45, e: '🏃' },
      { key: 'work', label: 'Travail', f: 'days', m: 480, e: '💼' },
      { key: 'study', label: 'Révision', f: 'days', m: 30, e: '📚' },
      { key: 'walk', label: 'Marche', f: 'daily', m: 30, e: '🚶' },
    ],
  },
  family: {
    label: 'Famille et amis',
    emoji: '👨‍👩‍👧',
    badge: 'bg-pink-50 text-pink-700 ring-pink-200 dark:bg-pink-500/10 dark:text-pink-300 dark:ring-pink-500/30',
    hint: 'Anniversaires, mariages, visites, invitations…',
    types: [
      { key: 'birthday', label: 'Anniversaire', f: 'yearly', e: '🎂' },
      { key: 'wedding', label: 'Mariage', f: 'once', e: '💍' },
      { key: 'weddingparty', label: 'Fête de mariage', f: 'once', e: '🎉' },
      { key: 'weddinganniv', label: 'Anniversaire de mariage', f: 'yearly', e: '💞' },
      { key: 'engagement', label: 'Fiançailles', f: 'once', e: '💐' },
      { key: 'birth', label: 'Naissance / baptême / aqiqa', f: 'once', e: '👶' },
      { key: 'visit', label: 'Visite familiale', f: 'once', e: '🏠' },
      { key: 'invitation', label: 'Invitation', f: 'once', e: '✉️' },
      { key: 'condolences', label: 'Condoléances', f: 'once', e: '🕊️' },
    ],
  },
  health: {
    label: 'Santé',
    emoji: '🩺',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
    hint: 'Rendez-vous médicaux, analyses, vaccins…',
    types: [
      { key: 'doctor', label: 'Rendez-vous médical', f: 'once', m: 60, e: '🩺' },
      { key: 'checkup', label: 'Analyses / bilan de santé', f: 'yearly', m: 60, e: '🧪' },
      { key: 'dentist', label: 'Dentiste', f: 'once', m: 60, e: '🦷' },
      { key: 'vaccine', label: 'Vaccin / rappel', f: 'yearly', e: '💉' },
      { key: 'prescription', label: 'Renouvellement d’ordonnance', f: 'monthly', e: '💊' },
    ],
  },
  accounting: {
    label: 'Comptabilité',
    emoji: '🧾',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
    hint: 'Déclarations mensuelles, trimestrielles et annuelles…',
    types: [
      { key: 'vatmonthly', label: 'Déclaration mensuelle (TVA)', f: 'monthly', e: '🧾' },
      { key: 'socialmonthly', label: 'Déclaration sociale mensuelle (CNSS)', f: 'monthly', e: '🧾' },
      { key: 'payrollmonthly', label: 'Paie et retenues mensuelles (IR salaires)', f: 'monthly', e: '🧾' },
      { key: 'quarterlydecl', label: 'Déclaration trimestrielle', f: 'quarterly', e: '🗂️' },
      { key: 'incomeannual', label: 'Déclaration annuelle de revenus (IR)', f: 'yearly', e: '📑' },
      { key: 'corpannual', label: 'Déclaration annuelle (IS / liasse fiscale)', f: 'yearly', e: '📑' },
      { key: 'closing', label: 'Clôture des comptes', f: 'yearly', e: '📒' },
    ],
  },
  finance: {
    label: 'Finance',
    emoji: '📊',
    badge: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30',
    hint: 'Publications, assemblées, échéances…',
    types: [
      { key: 'results', label: 'Publication des résultats annuels', f: 'yearly', e: '📊' },
      { key: 'quarterlypub', label: 'Publication trimestrielle', f: 'quarterly', e: '📈' },
      { key: 'halfyear', label: 'Publication semestrielle', f: 'once', e: '📈' },
      { key: 'agm', label: 'Assemblée générale', f: 'yearly', m: 120, e: '🏛️' },
      { key: 'loan', label: 'Échéance de crédit', f: 'monthly', e: '🏦' },
      { key: 'bill', label: 'Facture / paiement', f: 'monthly', e: '💳' },
      { key: 'insurance', label: 'Échéance d’assurance', f: 'yearly', e: '🛡️' },
    ],
  },
  taxes: {
    label: 'Impôts',
    emoji: '🏛️',
    badge: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30',
    hint: 'Impôts et taxes de la maison, des locaux, des terrains…',
    types: [
      { key: 'housingtax', label: 'Taxe d’habitation (maison)', f: 'yearly', e: '🏠' },
      { key: 'communaltax', label: 'Taxe de services communaux', f: 'yearly', e: '🏘️' },
      { key: 'professionaltax', label: 'Taxe professionnelle (locaux)', f: 'yearly', e: '🏢' },
      { key: 'landtax', label: 'Taxe sur les terrains non bâtis', f: 'yearly', e: '🌍' },
      { key: 'rentalincome', label: 'Déclaration des revenus fonciers (loyers)', f: 'yearly', e: '🔑' },
      { key: 'propertytax', label: 'Taxe foncière', f: 'yearly', e: '🏠' },
      { key: 'taxinstallment', label: 'Échéance d’impôt / acompte', f: 'quarterly', e: '🧮' },
    ],
  },
  car: {
    label: 'Voiture',
    emoji: '🚗',
    badge: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-500/30',
    hint: 'Visite technique, assurance, vignette, entretien…',
    types: [
      { key: 'inspection', label: 'Visite technique', f: 'yearly', m: 60, e: '🔧' },
      { key: 'carinsurance', label: 'Assurance auto', f: 'yearly', e: '🛡️' },
      { key: 'vignette', label: 'Vignette', f: 'yearly', e: '🏷️' },
      { key: 'service', label: 'Vidange / entretien', f: 'once', m: 60, e: '🛢️' },
      { key: 'tyres', label: 'Pneus', f: 'once', e: '🛞' },
      { key: 'license', label: 'Renouvellement du permis', f: 'once', e: '🪪' },
      { key: 'registration', label: 'Carte grise', f: 'once', e: '📄' },
      { key: 'carloan', label: 'Échéance de crédit / leasing auto', f: 'monthly', e: '🏦' },
    ],
  },
  religious: {
    label: 'Religieux',
    emoji: '🕌',
    badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/30',
    hint: 'Fêtes de votre religion (profil), prière, office…',
    types: [], // fêtes selon la religion du profil : voir religiousTypes()
  },
  other: {
    label: 'Autre',
    emoji: '📌',
    badge: 'bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
    hint: 'Tout autre événement.',
    types: [],
  },
};
export const CATEGORY_ORDER = ['family', 'health', 'accounting', 'finance', 'taxes', 'car', 'religious', 'routine', 'other'];

const WEEKLY_RITES = {
  islam: { key: 'jumua', label: 'Prière du vendredi', f: 'days', days: [4], e: '🕌', m: 60, time: '13:00' },
  christianity: { key: 'mass', label: 'Messe du dimanche', f: 'days', days: [6], e: '⛪', m: 60, time: '10:00' },
  judaism: { key: 'shabbat', label: 'Chabbat', f: 'days', days: [4], e: '🕯️', time: '18:00' },
};

/** Types religieux proposés selon la religion du profil (fêtes à date calculée + office hebdomadaire). */
export function religiousTypes(religion) {
  const feasts = (FEASTS[religion] || []).map((x) => ({ key: x.key, label: x.label, f: 'feast', feast: x.key, e: x.emoji }));
  return WEEKLY_RITES[religion] ? [...feasts, WEEKLY_RITES[religion]] : feasts;
}

export const categoryOf = (h) => (EVENT_CATEGORIES[h?.category] ? h.category : 'routine');

/** Types d'une catégorie (la catégorie « Religieux » dépend de la religion du profil). */
export const typesOf = (category, religion) => (category === 'religious' ? religiousTypes(religion) : EVENT_CATEGORIES[category]?.types || []);

/** Type d'un événement (ou null). */
export function typeOf(h, religion) {
  if (!h?.kind) return h?.feast ? { key: h.feast, label: feastOf(h.feast)?.label, e: feastOf(h.feast)?.emoji } : null;
  return typesOf(categoryOf(h), religion).find((t) => t.key === h.kind) || (h.feast ? { key: h.feast, label: feastOf(h.feast)?.label, e: feastOf(h.feast)?.emoji } : null);
}

/** Emoji affiché devant un événement. */
export const eventEmoji = (h, religion) => typeOf(h, religion)?.e || EVENT_CATEGORIES[categoryOf(h)].emoji;

/** Rappel à l'avance des événements ponctuels (jours avant), à l'heure du résumé du matin. */
export const REMIND_OPTIONS = [
  { value: 0, label: 'Le jour même' },
  { value: 1, label: 'La veille' },
  { value: 3, label: '3 jours avant' },
  { value: 7, label: 'Une semaine avant' },
  { value: 14, label: 'Deux semaines avant' },
  { value: -1, label: 'Pas de rappel' },
];
/** Jours d'avance du rappel (par défaut : la veille pour les événements ponctuels, aucun pour les routines). */
export const remindDaysOf = (h) => (h.remindDays === undefined || h.remindDays === null ? (isEventFrequency(h.frequency) ? 1 : -1) : Number(h.remindDays));
