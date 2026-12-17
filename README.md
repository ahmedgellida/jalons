# StepsTime — Objectifs, étapes et suivi du temps

> Anciennement « Jalons ». Tous les noms internes sont passés à `stepstime` : au premier lancement, `lib/migrateKeys.js` recopie les données rangées sous `jalons-*` (localStorage, sessionStorage, dossier de sauvegarde dans IndexedDB) vers `stepstime-*`. Restent reconnus en lecture : les anciennes sauvegardes `jalons-sauvegarde-*.json` (rotation), le gist `jalons-sync.json` et les données chiffrées marquées `jalons`.

Application web (React + Tailwind) pour gérer des **objectifs personnels et professionnels**, les découper en **étapes** et en **tâches programmées**, et suivre précisément **le temps passé** et **la progression**.

## Version en ligne et installation sur téléphone

**https://ahmedgellida.github.io/stepstime/** (GitHub Pages, branche `gh-pages` ; sources sur la branche `main`).

- **Android (Chrome)** : ouvrir l'adresse → menu « Installer l'application » (ou bouton dans le menu de l'app).
- **iPhone (Safari)** : ouvrir l'adresse → Partager → « Sur l'écran d'accueil ».
- Les données restent sur chaque appareil (`localStorage`) ; pour retrouver ses données sur le téléphone : Paramètres → « Importer / restaurer » avec un fichier de `sauvegardes/`.
- Publier une nouvelle version : `.\publier.ps1 "message"`.
- La version publique contient une semaine type neutre ; les prières sont désactivées par défaut.

## Lancer l'application

| Besoin | Commande |
|---|---|
| Ouvrir directement | double-clic sur `dist/index.html` (fichier unique, fonctionne hors ligne) |
| Développement | `.\lancer.ps1` → http://localhost:5173 |
| Régénérer `dist/` | `.\lancer.ps1 -Build` |

> **Pourquoi un script ?** `npm install` échoue sur Google Drive (`EBADF`) et Windows (Smart App Control) bloque les binaires natifs de Rollup/esbuild/Lightning CSS. Le script synchronise les sources vers `%LOCALAPPDATA%\stepstime`, et le projet utilise des équivalents purs JS/WASM (`@rollup/wasm-node`, `esbuild-wasm`, Tailwind v3) via `overrides` dans `package.json`.

Les données sont enregistrées dans le `localStorage` du navigateur (clé `stepstime-app-state`). Au premier lancement, **aucun objectif** n'est créé : le tableau de bord affiche un guide en 3 étapes (activités obligatoires → premier objectif → plan). Seule une semaine type d'activités obligatoires neutres est proposée, à adapter. Un **exemple** de 3 objectifs (identifiants `g_`, `m_`, `t_`, `e_`) peut être chargé puis retiré (Paramètres ou bandeau du tableau de bord) sans toucher aux objectifs de l'utilisateur ; le retrait se synchronise. **Paramètres** (barre latérale) : export/import JSON, charger/retirer l'exemple, tout effacer, durées Pomodoro.

## Structure du projet

```
app1/
├── index.html
├── package.json · vite.config.js · tailwind.config.js · postcss.config.js
├── lancer.ps1                  # synchro locale + dev/build
├── publier.ps1                 # publication sur GitHub Pages
├── public/                     # manifeste, service worker, icônes (PWA)
├── dist/index.html             # build autonome
└── src/
    ├── main.jsx                # point d'entrée (StoreProvider)
    ├── App.jsx                 # layout, routage par hash, modales, contexte UI
    ├── index.css
    ├── store/store.jsx         # reducer, actions, persistance localStorage
    ├── lib/
    │   ├── seed.js             # état initial vide + exemple optionnel
    │   ├── calc.js             # progression, temps cumulés, santé, KPIs
    │   ├── dates.js            # utilitaires de dates/durées (fr-FR)
    │   ├── constants.js        # catégories, priorités, statuts, couleurs
    │   ├── capacity.js         # temps disponible (activités obligatoires → créneaux libres)
    │   ├── planner.js          # génération du plan court / moyen / long terme
    │   ├── review.js           # revue hebdomadaire (prévu/réalisé, précision, recommandations)
    │   ├── sync.js             # synchronisation chiffrée PC ↔ téléphone (gist GitHub)
    │   ├── reminders.js        # rappels des tâches du jour (calcul, notifications)
    │   ├── ics.js              # export agenda (.ics) et lien Google Agenda par tâche
    │   ├── reschedule.js       # replanification des tâches en retard
    │   ├── split.js            # découpage des tâches trop longues en sessions
    │   ├── habits.js           # habitudes : séries, taux de réussite, créneaux réservés
    │   ├── stats.js            # statistiques mensuelles et tendances
    │   ├── estimates.js        # ajustement automatique des estimations
    │   ├── backup.js           # sauvegarde automatique dans un dossier synchronisé par Drive
    │   ├── prayer.js           # horaires de prière calculés (méthode marocaine, 6 villes)
    │   └── chartColors.js      # palette des graphiques (clair/sombre)
    ├── components/
    │   ├── ui.jsx              # Button, Badge, ProgressBar, Modal, Field…
    │   ├── Sidebar.jsx         # navigation, liste des objectifs, thème
    │   ├── GoalCard.jsx        # carte objectif (compte à rebours, étapes, temps)
    │   ├── TaskRow.jsx         # ligne de tâche + actions (chrono, Pomodoro, planifier…)
    │   ├── TimerWidget.jsx     # chronomètre flottant / mode Focus Pomodoro
    │   ├── GoalFormModal.jsx   # création/édition + découpage initial en étapes
    │   ├── MilestoneFormModal.jsx
    │   ├── TaskFormModal.jsx
    │   ├── ScheduleModal.jsx   # planification rapide (date + créneau)
    │   ├── TimeEntryModal.jsx  # saisie manuelle + historique du temps
    │   ├── CommitmentFormModal.jsx # activité obligatoire
    │   └── SettingsModal.jsx
    └── views/
        ├── Dashboard.jsx       # KPIs, cartes, agenda du jour, graphiques
        ├── GoalsView.jsx       # liste filtrable/triable
        ├── GoalDetail.jsx      # stepper, étapes glisser-déposer, tâches
        ├── Planner.jsx         # vues Jour/Semaine + « À programmer »
        ├── Capacity.jsx        # activités obligatoires, semaine type, capacité
        ├── WeeklyReview.jsx    # revue hebdomadaire et bilan personnel
        └── LongPlan.jsx        # plan proposé (faisabilité, 3 horizons, application)
```

## Schéma de données

Modèle normalisé (tableaux plats reliés par identifiants) ; tous les agrégats sont **calculés** (`lib/calc.js`), jamais stockés.

```
Goal 1 ──< Milestone 1 ──< Task 1 ──< TimeEntry
  └──────────────────────────< Task (sans étape)
```

**Goal (objectif)**
| Champ | Type | Description |
|---|---|---|
| id, title, description | string | |
| category | `work` \| `personal` \| `finance` \| `health` \| `learning` | |
| priority | `low` \| `medium` \| `high` \| `critical` | |
| startDate, deadline | `YYYY-MM-DD` | début et échéance cible |
| estimateMode | `auto` \| `manual` | auto = somme des durées estimées des tâches |
| manualEstimateMinutes | number | utilisé si `manual` |
| autoValidate | boolean | valide une étape quand toutes ses tâches sont terminées |

**Milestone (étape / jalon)** : `id`, `goalId`, `title`, `description`, `order` (séquence), `targetDate`, `status` (`todo` \| `in_progress` \| `done`).

**Task (tâche programmée)**
| Champ | Type | Description |
|---|---|---|
| id, goalId | string | |
| milestoneId | string \| null | `null` = rattachée directement à l'objectif |
| title, notes | string | |
| date | `YYYY-MM-DD` \| null | `null` = « à programmer » |
| startTime | `HH:MM` \| null | créneau = startTime → startTime + estimatedMinutes |
| estimatedMinutes | number | durée estimée |
| status | `planned` \| `in_progress` \| `done` \| `postponed` | |
| recurrence | `none` \| `daily` \| `weekly` | l'occurrence suivante est créée à la fin de la tâche |

**Commitment (activité obligatoire)** : `id`, `title`, `type` (`sleep` \| `work` \| `commute` \| `meals` \| `family` \| `routine` \| `other`), `days` (0 = lundi … 6 = dimanche), `start`, `end` (`HH:MM` ; si fin ≤ début, l'activité se termine le lendemain).

**settings** : durées Pomodoro + `dayStart`/`dayEnd` (plage où placer des sessions), `allocationPct` (part du temps libre consacrée aux objectifs), `minSlot` (créneau minimal), `sessionMax` (durée max d'une session élémentaire).

**TimeEntry** : `id`, `taskId`, `date`, `minutes`, `source` (`manual` \| `stopwatch` \| `pomodoro`), `note`. La **durée réelle** d'une tâche = somme de ses entrées ; elle remonte automatiquement à l'étape puis à l'objectif.

**activeTimer** (un seul à la fois, survit au rechargement) : `taskId`, `mode` (`stopwatch` \| `pomodoro`), `runningSince`, `elapsedBefore`, `phase` (`focus` \| `break`), `cycles`, durées.

## Règles de calcul

- **Progression d'une étape** : 100 % si validée, sinon tâches terminées / tâches.
- **Progression d'un objectif** : moyenne des progressions de ses étapes (à défaut, ratio de tâches).
- **Validation automatique** : toutes les tâches terminées → `done` ; une tâche rouverte ou ajoutée → `in_progress`. Validation/réouverture manuelle possible.
- **Santé** : *Atteint* (100 %), *En retard* (échéance dépassée), *À risque* (progression < attendu − 15 pts, ou < 75 % à moins de 7 jours, ou temps passé > 120 % de l'estimé avant 90 %), sinon *Dans les temps*. L'« attendu » est la part du délai écoulée.
- **Pomodoro** : 25 min de focus (enregistrées automatiquement) / 5 min de pause, pause longue de 15 min tous les 4 cycles. Arrêter pendant un focus enregistre le temps écoulé (≥ 30 s).
- **Temps disponible** : 168 h − activités obligatoires (union des plages, chevauchements comptés une fois) = temps libre ; libre *exploitable* = créneaux ≥ `minSlot` dans la plage `dayStart`–`dayEnd` ; *pour les objectifs* = exploitable × `allocationPct`.
- **Temps protégé** (`state.protections`, `protectedIntervals` dans `lib/capacity.js`, écran « Temps disponible ») : temps libre réservé (repos, famille, congés), soit chaque semaine (`kind: 'weekly'`, `days`), soit à des dates précises (`kind: 'dates'`, `from`–`to` inclus), en journée entière (`allDay`) ou sur une plage `start`–`end` (qui peut passer minuit). Il n'est pas compté comme activité obligatoire mais est retiré du libre exploitable : le plan et la replanification n'y placent jamais de tâche ; le planificateur l'affiche et signale une tâche programmée à la main dessus. Synchronisé. **Libération** (`protectedConflicts`, `reschedule(…, { tasks })`) : une tâche à venir (non terminée, avec heure) qui chevauche un temps protégé est signalée par un bandeau « Libérer… » ; elle est déplacée vers le premier créneau libre à partir de son jour d'origine (jamais avant), mêmes règles que la replanification. En mode `auto`, l'ajout ou la modification d'une protection (ici ou reçue par synchronisation) déplace aussitôt les tâches concernées, avec « Annuler ». Une tâche programmée à la main sur un temps protégé, ou confirmée par « Les garder là », porte `keepProtected` et n'est plus signalée.
- **Prières** (`lib/prayer.js`) : calcul astronomique local, Fajr 19°, Isha 17°, Asr standard, Dhuhr +5 min, Maghrib +2 min ; heure légale du Maroc = GMT depuis le 20/09/2026. Chaque prière bloque `settings.prayers.duration` minutes, recalculées pour chaque jour du plan (`settings.prayers` : `enabled`, `city`, `duration`).
- **Sauvegarde** (`lib/backup.js`, `components/BackupBanner.jsx`) : à l'ouverture puis toutes les 30 min, si la dernière sauvegarde date de plus de `settings.backup.intervalDays` jours, l'état est écrit dans `stepstime-sauvegarde-AAAA-MM-JJ.json` du dossier choisi (API File System Access, Chrome/Edge ; handle conservé dans IndexedDB). Seules les `keep` plus récentes sont gardées. Dossier conseillé : `G:\Mon Drive\app1\sauvegardes`, synchronisé par Google Drive pour ordinateur. Autres navigateurs : rappel avec téléchargement.
- **Synchronisation PC ↔ téléphone** (`lib/sync.js`, `components/SyncManager.jsx`) : gist GitHub privé contenant l'état chiffré (AES-GCM 256, clé PBKDF2-SHA256 250 000 itérations dérivée d'une phrase secrète ; jeton à permission « Gists » uniquement). Chaque entité porte `updatedAt` (posé automatiquement par `withSyncStamps` autour du reducer) et chaque suppression une pierre tombale (`tombstones`, conservées 120 jours) ; la fusion garde la version la plus récente de chaque entité. Réglages : le plus récent gagne, sauf la sauvegarde (locale). Échanges : à l'ouverture, au retour sur l'app, 15 s après une modification et toutes les 5 min. Jeton et phrase secrète restent sur l'appareil (`localStorage`, clé `stepstime-sync-config`).
- **Synchronisation via Supabase** (`lib/supabaseSync.js`, `lib/supabaseConfig.js`, `supabase/schema.sql`, guide `supabase/GUIDE.md`) : second fournisseur au choix dans Paramètres → Synchronisation (`providerOf`, `isConfigured`, `pullRemote`/`pushRemote` dans `lib/sync.js`). Même instantané chiffré et même fusion que GitHub, stocké dans une ligne par compte de la table `sync_state` (RLS : `auth.uid() = user_id`, aucun accès `anon`). Connexion par e-mail + mot de passe (`signUp` / `signInWithPassword`, modèles d'e-mail par défaut ; l'adresse du lien de confirmation est nettoyée au retour) ou, avec un SMTP personnel, par code à usage unique (`signInWithOtp` / `verifyOtp`, modèles avec `{{ .Token }}`), session conservée sur l'appareil (`stepstime-supabase-auth`). Realtime : un envoi de l'autre appareil déclenche un échange immédiat (écho de ses propres envois ignoré 4 s) ; échange 5 s après une modification locale. Bibliothèque `@supabase/supabase-js` chargée à la demande. URL et clé publique saisies par appareil, ou intégrées dans `supabaseConfig.js`.
- **Rappels même application fermée** (`lib/pushSchedule.js`, `lib/push.js`, `components/PushScheduler.jsx`, `components/PushSection.jsx`, `supabase/push.sql`, `supabase/functions/send-reminders/index.ts`) : notifications Web Push via Supabase (nécessite la synchronisation Supabase). Chaque appareil abonné (`push_devices` : abonnement + réglages de rappel) reçoit un programme sur 3 jours (`push_reminders`), recalculé par n'importe quel appareil 20 s après une modification, à l'ouverture et toutes les 30 min (`upcomingPushes` : tâches, habitudes, résumé du matin, échéances, bilan, revue ; mêmes clés que les rappels locaux, donc même étiquette de notification). `push_replace` (RPC) remplace le programme d'un appareil ; un rappel déjà envoyé n'est renvoyé que si son heure change. pg_cron appelle chaque minute `push_dispatch()` (security definer) qui marque les rappels dus et les poste via pg_net à la fonction Edge `send-reminders` (web-push, clés VAPID ; protégée par l'en-tête `x-cron-secret`, secret dans Vault). Le service worker n'affiche rien si l'application est visible (sauf test). Option « Notifications discrètes » : textes génériques, aucun titre envoyé. Secrets générés hors dépôt dans `%LOCALAPPDATA%\stepstime-secrets`.
- **Boutons des notifications** (`public/sw.js`, `notifActions` / `parseReminderKey` dans `lib/reminders.js`, `components/ReminderManager.jsx`) : tâche → « ▶ Démarrer » / « +10 min », habitude → « ✓ Fait » / « +10 min ». Démarrer / Fait : message à l'application ouverte, sinon ouverture sur `?act=start|done&key=…` (chronomètre lancé ou habitude cochée, adresse nettoyée). +10 min : sans ouvrir l'application, appel `rpc/push_snooze` (anon) avec la signature HMAC-SHA256 (`appareil:clé`, secret Vault) que `push_dispatch` ajoute à l'adresse de chaque push (`?n=<appareil>.<signature>`) ; le report crée une ligne `<clé>|snooze|<horodatage>` que `push_replace` conserve ; un rappel local est aussi reporté.
- **Rappels** (`lib/reminders.js`, `components/ReminderManager.jsx`) : vérification toutes les 20 s et au retour sur l'app. Une tâche du jour non terminée avec heure de début déclenche un rappel entre (début − avance) et début + 15 min, sauf si le chrono tourne déjà dessus ; résumé du matin (tâches du jour et durée totale) entre l'heure choisie et 3 h après. Au premier plan : rappel dans la page (Démarrer / +5 min) ; en arrière-plan : notification système via le service worker (clic → planning). Pas de serveur de push : rien n'est envoyé si l'application est complètement fermée. Réglages et historique propres à l'appareil (`localStorage`, clés `stepstime-reminders` et `stepstime-reminders-log`).
- **Export agenda** (`lib/ics.js`, `components/CalendarExportModal.jsx`, bouton « Google Agenda » du planificateur) : fichier iCalendar des tâches non terminées datées d'aujourd'hui à la fin de la période (7/30/90 j ou tout), heures converties en UTC, UID stable `<id tâche>@stepstime` (anciennement `@jalons` : un réimport après le changement de nom crée des doublons, repartir d'un agenda vide) et `SEQUENCE` issu de `updatedAt` (réimport = mise à jour), alarme `VALARM` optionnelle (ignorée en général par Google Agenda : régler les notifications par défaut de l'agenda « StepsTime »), tâches sans heure en option (journée entière). Chaque tâche datée a aussi un bouton « Ajouter à Google Agenda » (lien `calendar.google.com/calendar/render?action=TEMPLATE`).
- **Habitudes** (`lib/habits.js`, écran « Habitudes ») : `habits` { title, goalId, frequency `daily` | `days` (jours, lundi = 0) | `weekly` (`timesPerWeek`), minutes, time, startDate, archived } et `habitLogs` { id `habitId@date`, habitId, date, minutes } — identifiant déterministe, donc un même jour coché sur deux appareils ne fait qu'un ; recocher efface la pierre tombale. Série : jours attendus consécutifs cochés (aujourd'hui non coché ne casse pas la série) ; pour « N fois / semaine », semaines consécutives où N est atteint (semaine en cours comptée dès qu'elle l'est). Réussite : 30 derniers jours (ou 4 dernières semaines). Une habitude quotidienne / certains jours avec une heure réserve [heure, heure + durée] : le plan, la replanification et le découpage l'évitent, et « Temps disponible » le déduit du libre exploitable. Rappel à l'heure (bouton « Fait »), carte « Habitudes du jour » sur le tableau de bord, bilan par habitude dans la revue. Supprimer un objectif détache ses habitudes ; supprimer une habitude efface son historique. **Temps dans l'objectif lié** (`habitTimeEntries` dans `lib/calc.js`, option `countsForGoal`, activée par défaut) : chaque jour coché ajoute sa durée au temps investi de l'objectif (`goalStats.habitTime`, `invested`), au graphique et au total de la semaine du tableau de bord, aux statistiques mensuelles et au « Par objectif » de la revue. Il n'entre pas dans `actual` (temps des tâches comparé à l'estimation) : santé, précision et calibrage des estimations restent calculés sur les tâches.
- **Statistiques mensuelles** (`lib/stats.js`, écran « Statistiques ») : par mois (navigation mois par mois) : temps investi (et évolution vs mois précédent), tâches terminées (date `doneAt` posée à la complétion ; pour les anciennes tâches : dernier temps saisi, sinon date prévue), taux de réalisation des tâches prévues échues, écart aux estimations (Σ réel / Σ estimé des tâches terminées), jours actifs, réussite des habitudes. Graphiques : temps par objectif sur 6 mois (barres empilées, couleur fixe par objectif), calendrier d'intensité du mois (une teinte), réalisation et habitudes sur 6 mois (courbes) ; chaque graphique a une vue tableau. Constats automatiques : variation du temps (±10 %), objectifs sans temps, dérive des estimations (> 20 % ou < −20 %), jour le plus productif, réalisation < 60 %, habitudes < 50 % ou ≥ 85 %.
- **Bilan mensuel en PDF** (`components/MonthlyReport.jsx`, `components/ReportModal.jsx`) : bouton « Bilan PDF » de l'écran Statistiques → aperçu du mois (navigation mois par mois) → « Exporter en PDF » ouvre l'impression du navigateur ; choisir « Enregistrer au format PDF ». Page A4 en thème clair, quel que soit le thème de l'application : chiffres clés, constats, temps par objectif sur 6 mois (graphique + tableau), calendrier du mois, objectifs (temps dont habitudes, tâches terminées, progression, gain depuis la dernière revue, état, échéance), habitudes, estimations, notes des revues hebdomadaires du mois. Le nom de fichier proposé est « StepsTime – Bilan <mois> ». Aucune bibliothèque : le PDF est produit par le navigateur, graphiques vectoriels. Sur iPhone, utiliser Safari (Partager → Imprimer) si l'application installée n'ouvre pas l'impression.
- **Priorités du mois** (`lib/priorities.js`, `components/Priorities.jsx`) : collection synchronisée `priorities` `{ id, ym, text, goalId, done, order }`, 3 au plus par mois. Carte « Priorités de <mois> » sur le tableau de bord (cocher « tenue », objectif lié avec sa progression ; dans les 4 derniers jours du mois, invitation à préparer le mois suivant). Saisie : fenêtre « Priorités » (modification immédiate, objectif lié facultatif, rappel du mois précédent), ou directement dans l'aperçu du bilan mensuel (panneau « Priorités de <mois suivant> »). Si le mois est vide, les priorités non tenues du mois précédent peuvent être reprises en un clic. Bilan mensuel PDF : section « Priorités » (tenues / non tenues / en cours, et priorités fixées pour le mois suivant) ; bilan annuel : taux de priorités tenues. Supprimer un objectif détache ses priorités. Revue hebdomadaire : section « Priorités du mois » (les deux mois si la semaine est à cheval) ; chaque priorité se coche, affiche le temps investi dans la semaine sur l'objectif lié (« aucun temps cette semaine » en orange sinon) et un bouton « Focus » la reprend dans « Priorités de la semaine prochaine » ; l'enregistrement de la revue garde le compte des priorités tenues (`stats.priorities`).
- **Bilan annuel** (`yearStats` / `yearInsights` dans `lib/stats.js`, `components/AnnualReport.jsx`) : dans la fenêtre des bilans (Statistiques → « Bilans PDF »), onglet « Annuel », navigation année par année, export PDF (« StepsTime – Bilan annuel <année> »). Contenu : temps investi (vs année précédente), objectifs atteints et étapes validées dans l'année (date = fin de leur dernière tâche, faute de date d'achèvement enregistrée), tâches terminées et part des prévues, jours actifs, habitudes, revues hebdomadaires (nombre, note moyenne) ; faits marquants (meilleur mois, objectif le plus investi, jour le plus productif, plus longue série, estimations) ; temps par mois et par objectif (barres empilées + tableau des 12 mois) ; calendrier de l'année (une case par jour, une teinte) ; tableau des objectifs (temps dont habitudes, part, tâches, étapes, progression depuis la dernière revue précédant l'année, atteint le / état) ; habitudes (plus longue série de l'année). Les statistiques de période sont communes au mois et à l'année (`periodStats`). L'objectif d'une habitude hebdomadaire est compté depuis sa création.
- **Rappel des échéances** (`lib/deadlines.js`, `components/Deadlines.jsx`) : réglage synchronisé `settings.deadlineReminder` `{ enabled, days }` (3 jours par défaut ; Paramètres → Rappels). Étapes (date cible) et objectifs (échéance) non terminés dont la date est dans `days` jours ou moins, ou dépassée. Tableau de bord : carte « Échéances » (en retard d'abord, puis par date) avec stade (« en retard de 4 j », « aujourd'hui », « dans 2 j »), progression, tâches restantes et temps restant estimé (estimation − temps passé), alerte si des tâches ne sont pas planifiées avant la date ; boutons « Date » (modifier la date cible) et « Voir ». Notification groupée à partir de l'heure du résumé du matin, une fois par élément et par stade (`deadlineNotified` dans `stepstime-reminders`, propre à l'appareil) ; elle ouvre l'objectif concerné ou le tableau de bord.
- **Proposition de nouvelles dates** (`lib/newDates.js`, `components/NewDateModal.jsx`) : pour chaque étape ou objectif en retard (date dépassée, fin projetée après la date cible, ou travail qui ne tient pas dans l'horizon), date réaliste = fin projetée par `generatePlan` (créneaux libres, part allouée aux objectifs, autres objectifs, tâches déjà datées) + marge de 15 % du délai (1 à 14 jours) ; l'échéance d'un objectif n'est jamais proposée avant celles de ses étapes. Fenêtre « Nouvelles dates proposées » : date actuelle → date proposée (modifiable), explication (travail restant, fin prévue, marge), cases à cocher ; « Appliquer » met à jour les dates cibles, avec bandeau « Annuler » et « Relancer le plan ». Accès : carte « Échéances » (« Proposer des dates », « Nouvelle date » par ligne : l'objectif est coché aussi si la nouvelle date de l'étape dépasse son échéance) et Plan long terme (« Proposer de nouvelles dates »).
- **Historique des reports** (`lib/dateChanges.js`, `components/DateHistory.jsx`) : collection synchronisée `dateChanges` `{ kind, entityId, goalId, title, from, to, at, source: 'manual' | 'proposal', reason }`, alimentée par le store à chaque changement de date cible d'étape ou d'échéance d'objectif (formulaires, proposition de dates…) ; une annulation (`meta.source = 'undo'`) retire l'entrée au lieu d'en ajouter une ; supprimer une étape ou un objectif supprime son historique. Raison facultative : champ affiché dans les formulaires quand la date change, et dans la fenêtre « Nouvelles dates proposées ». Affichage : section « Historique des reports » de la page objectif (nombre de reports, jours ajoutés, ancienne → nouvelle date, écart, origine, raison), « reportée N× » sur l'étape et dans la carte « Échéances », section « Reports de dates » du bilan mensuel PDF, ligne de synthèse du bilan annuel (objectif le plus souvent reporté).
- **Rappel de revue hebdomadaire** (`lib/reviewReminder.js`) : réglage synchronisé `settings.reviewReminder` `{ enabled, day (0 = lundi … 6 = dimanche), time }`, dimanche 19:00 par défaut (Paramètres → Rappels). Si la revue de la semaine n'est pas enregistrée et qu'il existe au moins un objectif : rappel à partir du jour et de l'heure choisis, au plus une fois par jour jusqu'à dimanche ; le lundi, à partir de l'heure du résumé du matin, rattrapage pour la semaine écoulée. Contenu : priorités du mois encore ouvertes et tâches non terminées de la semaine. Dans l'application : rappel avec « Faire la revue » et « Dans 1 h », retiré dès que la revue est enregistrée ; hors de l'application : notification qui ouvre `#/review`. Nécessite les rappels activés sur l'appareil.
- **Rappel de fin de mois** (`lib/monthlyReport.js`, `components/ReportBanner.jsx`) : du 1er au 7 du mois (en janvier, aussi pour le bilan de l'année écoulée : `settings.reportSeenYear`, `yearNotified`, lien `#/stats/report-year`), un bandeau « Votre bilan de <mois> est prêt » (temps, tâches terminées, habitudes) propose le bilan du mois écoulé, s'il a eu de l'activité. Il disparaît quand le bilan de ce mois est ouvert ou ignoré (`settings.reportSeenMonth`, synchronisé : lu sur le PC, plus proposé sur le téléphone) ; « × » le masque jusqu'à la prochaine ouverture. Avec les rappels activés, une notification est envoyée une fois par mois et par appareil (`reportNotified` dans `stepstime-reminders`), à partir de l'heure du résumé du matin ; elle ouvre `#/stats/report`, qui affiche directement le bilan. Désactivable : Paramètres → Rappels → « Rappel du bilan mensuel » (`settings.reportReminder`).
- **Ajustement des estimations** (`lib/estimates.js`, `components/EstimateModal.jsx`) : mesures = tâches terminées sur 90 jours avec estimation et temps saisi ; ratio réel / estimation d'origine (`estimateBase`, sinon `estimatedMinutes`) borné à [0,5 ; 2,5] ; facteur = Σ réel / Σ estimé, rapproché de 1 selon le nombre de mesures n : 1 + (brut − 1) × n / (n + 5). Facteur propre à l'objectif dès 5 mesures, sinon facteur général. Tâches ouvertes non récurrentes : nouvelle estimation = origine × facteur (multiple de 5, ≥ 15 min) si l'écart est d'au moins 10 % ; l'origine est conservée (pas d'effet cumulatif), une estimation modifiée à la main la remplace. Les tâches à venir qui ne tiennent plus dans leur créneau sont replacées. Accès : Statistiques, constats du mois, revue hebdomadaire ; `settings.autoEstimate` applique l'ajustement une fois par semaine (`estimateAdjustedAt`), annulable.
- **Revue hebdomadaire** (`lib/review.js`) : taux de réalisation = tâches terminées / tâches échues de la semaine (pour la semaine en cours, les tâches à venir sont exclues) ; temps réel vs prévu vs capacité (au prorata des jours écoulés) ; précision = Σ temps réel / Σ estimé des tâches terminées ; recommandations automatiques (seuils : réalisation < 60 % ou ≥ 90 %, écart d'estimation > 20 %, moins de 50 % de la capacité utilisée, ≤ 2 jours actifs). Le bilan (`reviews`, synchronisé) enregistre une photo de la progression des objectifs, comparée à la revue suivante. Rappel sur le tableau de bord du vendredi au mardi.
- **Plan** (`lib/planner.js`) : file de travail par objectif (étapes dans l'ordre ; tâches non terminées sans date ou en retard ; une étape sans tâche génère « Décomposer l'étape… »). Chaque objectif suit une courbe par paliers : le travail des étapes 1 à N doit être fini à la date cible de l'étape N, puis tout le travail à l'échéance, chaque délai étant réduit de la marge de sécurité ; une étape ne peut être due après la suivante. Le tableau de faisabilité signale les étapes qui dépasseraient leur date cible ; chaque jour, le budget (créneaux libres × part allouée, moins les tâches déjà programmées) sert d'abord l'objectif le plus en retard sur son rythme, pondéré par la priorité. Les tâches sont découpées en sessions de `sessionMax` au plus, numérotées (1/n). Horizons : court ≤ 4 semaines, moyen ≤ 3 mois, long au-delà. « Appliquer » programme les sessions (annulable tant qu'on reste sur l'écran).
- **Replanification des tâches en retard** (`lib/reschedule.js`, `components/RescheduleBanner.jsx`, `RescheduleModal.jsx`) : en retard = non terminée et datée d'avant aujourd'hui, ou prévue aujourd'hui sur un créneau fini depuis plus de 30 min sans temps saisi (hors chrono en cours). Ordre : priorité de l'objectif, date cible de l'étape, date d'origine. Chaque tâche (reste = estimé − temps passé) est placée entière dans le premier créneau libre à partir de maintenant (début arrondi à 5 min), sur 60 jours au plus, sans chevaucher activités, prières et tâches déjà prévues, et sans dépasser chaque jour la part allouée du temps libre. Les autres tâches ne bougent pas. Les tâches trop longues pour un créneau sont signalées. `settings.reschedule` : `ask` (bandeau + aperçu), `auto` (dès l'ouverture puis chaque minute, uniquement sur l'appareil affiché ; annulable, l'annulation suspend l'automatique jusqu'au prochain lancement), `off`. Chaque déplacement incrémente `task.reschedules`.
- **Découpage en sessions** (`lib/split.js`, `components/SplitModal.jsx`) : candidates = tâches non terminées, non récurrentes, hors chrono, sans `noSplit`, dont le reste (estimé − temps passé) dépasse `sessionMax` (« trop longue ») ou replanifiées au moins 3 fois avec un reste ≥ 30 min (coupées en 2 ou plus). Le reste est réparti en n parties équilibrées (multiples de 5 min, ≥ 15 min, somme conservée). La tâche d'origine devient « Titre (1/n) » (créneau, temps passé et historique conservés, compteur de replanifications remis à 0) ; les parties suivantes sont créées dans le même objectif/étape et placées comme pour la replanification, à partir du même jour (la partie 1 aussi si elle n'avait pas de créneau). Accès : bandeau, bouton ciseaux d'une tâche (durée de session réglable), tâches « sans créneau » de la replanification ; « Ignorer » pose `noSplit`. `settings.autoSplit` découpe automatiquement (appareil affiché, annulable : `task/unsplit` retire les parties et restaure la tâche).
- **Reporter** : décale la tâche au jour suivant et la marque *Reportée* (repasse *Planifiée* une fois replanifiée).
