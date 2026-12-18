# StepsTime — Charte graphique v1

Objectifs · étapes · temps. Référence visuelle de l'application, en mode clair et en mode sombre.
Mise en œuvre : `tailwind.config.js` (jetons), `src/fonts.js` (polices), `src/index.css` (titres),
`src/components/ui.jsx` (boutons, champs, cartes).

## Palette

| Rôle | Couleur | Classe Tailwind | Usage |
|---|---|---|---|
| Primaire | `#5B4CE6` | `indigo-600` | boutons principaux, élément actif du menu, cases cochées, liens |
| Primaire foncé | `#4839C8` | `indigo-700` | survol et appui des boutons principaux |
| Primaire doux | `#F1EFFD` | `indigo-50` | carte d'accueil, fonds d'accent, sélection |
| Succès | `#10B981` | `emerald-500` | habitudes, tâche faite, état « ok » |
| Attention | `#F59E0B` | `amber-500` | retards, échéances proches |
| Information | `#3B82F6` | `blue-500` | tâches sans objectif, informations |
| Surface sombre | `#111827` | `zinc-900` | cartes et menu en mode sombre |
| Fond clair | `#F8F9FC` | `zinc-50` | fond de page en mode clair |
| Fond sombre | `#0F1117` | `zinc-950` | fond de page en mode sombre |

Les échelles `indigo` (primaire) et `zinc` (gris froids) de Tailwind sont redéfinies dans
`tailwind.config.js` : toutes les classes existantes suivent la charte. Alias disponibles :
`primary`, `primary-dark`, `primary-soft`, `success`, `warning`, `info`.

Règles :
- une seule couleur d'action par écran : le primaire ; les autres couleurs indiquent un état ;
- un état n'est jamais signalé par la couleur seule (icône ou texte avec) ;
- la couleur d'un objectif (catégorie) le suit partout : bordure gauche des tâches, anneau de progression.

## Typographie

| Niveau | Police | Taille / graisse |
|---|---|---|
| H1 titre de page | Plus Jakarta Sans | 24 px, gras (700), interlettrage −1,5 % |
| H2 section | Plus Jakarta Sans | 14–16 px, demi-gras (600) |
| Élément de tâche | Inter | 14 px, demi-gras (600) ; détail 12 px |
| Texte courant | Inter | 14 px, normal |
| Heures, durées, pourcentages | Inter, chiffres tabulaires | classe `tabular-nums` |

Les deux polices (jeu latin, variable) sont intégrées à l'application : elle reste utilisable hors ligne
et n'appelle aucun service externe.

## Formes

- Rayons : **16 px** pour les cartes (`rounded-xl`), **10 px** pour les boutons, champs et éléments (`rounded-lg`).
- Bordure fine `zinc-200` (clair) / `zinc-800` (sombre), ombre légère sur les cartes.
- Cases à cocher carrées (rayon 5 px), pleines en primaire une fois cochées.

## Composants

- **Logo** : fléchette plantée dans une cible, blanche, dans un carré arrondi en dégradé primaire (`#6F61EA` → `#4839C8`) ;
  composant `src/components/Logo.jsx` (dessin sur grille 24, trait 2) ; icônes de l'application dans `public/`
  (192 / 512 px, « maskable » à marge de sécurité pour Android, 180 px sans transparence pour iPhone).
- **Menu latéral** : élément actif plein primaire, texte blanc ; « Mes objectifs » avec anneau de progression
  à la couleur de l'objectif ; bas du menu : « Installer l'application », « Mode sombre » encadrés.
- **En-tête du jour** : « Bonsoir, prénom » (H1) puis la date et le résumé de la journée.
- **Carte d'accueil** : fond primaire doux (clair) ou surface sombre, emoji, bouton « + Tâche ».
- **Ma journée** : ligne du temps dans une carte ; l'heure à gauche, chaque tâche dans sa carte avec
  bordure gauche à la couleur de l'objectif (vert pour les habitudes), case à cocher, étiquette
  (objectif ou « Habitude · durée ») ; créneaux fixes (sommeil, trajets…) en pointillés.
- **Sélecteurs à onglets** (Jour / Semaine / Mois / Année…) : onglet actif plein primaire.
- **Bouton flottant** « + » : cercle primaire en bas à droite.

## Modes clair et sombre

Les deux modes utilisent les mêmes jetons : fond `zinc-50` / `zinc-950`, cartes blanches / `zinc-900`,
texte `zinc-900` / `zinc-100`. En sombre, les accents passent aux teintes 300–400 (`indigo-400`, `emerald-300`)
pour garder un contraste lisible.
