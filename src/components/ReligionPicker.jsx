import { useStore } from '../store/store';
import { RELIGIONS } from '../lib/feasts';
import { Field, cx, inputCls } from './ui';

/** Choix de la religion du profil (settings.religion, synchronisé) : fêtes proposées dans la catégorie « Religieux ». */
export default function ReligionPicker({ className, hint = 'Les fêtes de votre religion sont proposées dans la catégorie « Religieux » des événements, avec leur date calculée chaque année.' }) {
  const { state, actions } = useStore();
  const value = state.settings.religion || '';
  return (
    <Field label="Religion (pour les fêtes religieuses)" hint={hint}>
      <select className={cx(inputCls, className)} value={value} onChange={(e) => actions.updateSettings({ religion: e.target.value })}>
        {!value && <option value="">— À renseigner —</option>}
        {Object.entries(RELIGIONS).map(([k, r]) => (
          <option key={k} value={k}>
            {r.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Carte affichée tant que la religion n'est pas renseignée (page Événements, après l'inscription). */
export function ReligionPrompt() {
  const { state } = useStore();
  if (state.settings.religion) return null;
  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
      <p className="mb-2 text-sm font-medium text-indigo-900 dark:text-indigo-200">Complétez votre profil : quelle est votre religion ?</p>
      <ReligionPicker hint="Pour vous proposer les bonnes fêtes religieuses (ramadan, Aïd, Pâques, Noël, Roch Hachana…). Modifiable à tout moment dans « Mon compte »." />
    </div>
  );
}
