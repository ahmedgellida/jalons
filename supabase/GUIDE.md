# Passer StepsTime sur Supabase

Durée : environ 15 minutes. Coût : 0 € (offre gratuite).

Vos données restent **chiffrées dans le navigateur** avec votre phrase secrète. Supabase ne stocke qu'un texte illisible : une ligne par compte, dans la table `sync_state`.

## 1. Créer le projet
1. Allez sur https://supabase.com, cliquez sur **Start your project** et connectez-vous, par exemple avec votre compte GitHub.
2. Cliquez sur **New project** et remplissez :
   - Name : `stepstime` ;
   - Database password : générez-le et gardez-le, il ne sert pas dans l'application ;
   - Region : **Europe (Paris ou Frankfurt)**, la plus proche du Maroc.
3. Attendez 1 à 2 minutes que le projet soit prêt.

## 2. Créer la table
1. Dans le menu de gauche, ouvrez **SQL Editor**, puis **New query**.
2. Collez tout le contenu de `supabase/schema.sql` et cliquez sur **Run**. Le résultat attendu est « Success. No rows returned ».

## 3. Régler l'authentification
1. Ouvrez **Authentication → URL Configuration** et mettez `https://ahmedgellida.github.io/stepstime/` comme **Site URL**. Le lien de confirmation de l'e-mail ramènera alors vers StepsTime.
2. Ne touchez pas aux modèles d'e-mail. Supabase ne permet de les modifier qu'avec un serveur SMTP personnel, et la connexion **e-mail + mot de passe** fonctionne avec les modèles par défaut.
3. *Facultatif* : pour éviter l'e-mail de confirmation, ouvrez **Authentication → Sign In / Providers → Email** et désactivez **Confirm email**.

## 4. Récupérer l'URL et la clé publique
Ouvrez **Project Settings → API Keys**, puis copiez :
- l'**URL du projet**, de la forme `https://xxxx.supabase.co` (aussi visible dans **Project Settings → Data API**) ;
- la **clé publique** : *Publishable key* (`sb_publishable_…`) ou, sur les anciens projets, *anon key*.

⚠️ Ne copiez jamais la clé **secret** ni la clé **service_role**. Elles donnent un accès total.

## 5. Connecter le PC
Dans StepsTime, ouvrez **Paramètres → Synchronisation PC ↔ téléphone → Supabase**, puis :
1. collez l'URL et la clé publique ;
2. saisissez votre e-mail, un **mot de passe de compte** et une **phrase secrète** différente, d'au moins 8 caractères chacun ;
3. cliquez sur **Créer le compte (première fois)** ;
4. ouvrez l'e-mail « Confirm your email address » de Supabase et cliquez sur le lien. Il ouvre StepsTime, ce qui est normal ;
5. revenez dans *Paramètres → Synchronisation* et cliquez sur **Se connecter**. Les données du PC sont envoyées, chiffrées.

Le **mot de passe** ouvre votre compte Supabase. La **phrase secrète** chiffre vos données et n'est jamais envoyée. Gardez les deux.

## 6. Connecter le téléphone
Dans l'application du téléphone, saisissez l'URL, la clé, **le même e-mail, le même mot de passe et la même phrase secrète**, puis cliquez sur **Se connecter**. Choisissez ensuite **« Récupérer les données synchronisées »**.

## 7. Fermer les inscriptions (recommandé)
Une fois vos deux appareils connectés, ouvrez **Authentication → Sign In / Providers** et désactivez **Allow new users to sign up**. Personne d'autre ne pourra alors créer de compte sur votre projet. Vous pourrez toujours vous reconnecter avec votre e-mail.

## Bon à savoir
- **Offre gratuite** : 500 Mo de base de données, largement suffisant (StepsTime fait moins de 1 Mo). Un projet **inactif pendant 7 jours est mis en pause** : un usage quotidien l'évite. S'il est en pause, réactivez-le depuis le tableau de bord Supabase. Les données sont conservées.
- **E-mails** : le service d'envoi intégré de Supabase est limité à quelques e-mails par heure. Cela suffit pour la confirmation du compte. La connexion par code e-mail reste possible si vous configurez un serveur SMTP personnel : les modèles doivent alors contenir `{{ .Token }}`.
- **Phrase secrète oubliée** : les données en ligne sont perdues, car illisibles. Les données de chaque appareil restent intactes. Supprimez la ligne dans **Table Editor → sync_state**, puis reconnectez-vous avec une nouvelle phrase.
- **Intégrer le projet à l'application** : si l'URL et la clé sont renseignées dans `src/lib/supabaseConfig.js`, les deux premiers champs disparaissent. Il ne reste que l'e-mail, le mot de passe et la phrase secrète. La clé publique peut être publiée sans risque, car la sécurité repose sur la Row Level Security du script SQL.
- **Retour à GitHub** : choisissez « Déconnecter cet appareil », puis l'onglet GitHub.

---

# Rappels même application fermée (notifications push)

Durée : environ 10 minutes, une seule fois. Il faut que la synchronisation Supabase soit déjà active.

Trois fichiers servent ici :
- `supabase/push.sql` : les tables, la planification et la sécurité (dans le dépôt, sans secret) ;
- `supabase/functions/send-reminders/index.ts` : la fonction qui envoie les notifications ;
- dans `%LOCALAPPDATA%\stepstime-secrets\` (sur le PC seulement, **jamais publiés**) :
  - `push-activation.sql` : le secret partagé entre la base et la fonction ;
  - `secrets-fonction.txt` : les 3 secrets à saisir dans Supabase.

## A. La base de données
1. Ouvrez **SQL Editor → New query**, collez le contenu de `supabase/push.sql`, puis cliquez sur **Run**.
2. Ouvrez une nouvelle requête, collez le contenu de `push-activation.sql`, puis cliquez sur **Run**.

## B. La fonction d'envoi
1. Ouvrez **Edge Functions → Deploy a new function → Via Editor**.
2. Nommez la fonction exactement **`send-reminders`**.
3. Remplacez le code d'exemple par le contenu de `supabase/functions/send-reminders/index.ts`, puis cliquez sur **Deploy function**.
4. Dans les réglages de la fonction (**Details** ou **Settings**), désactivez **Enforce JWT verification** (ou « Verify JWT »), puis enregistrez. L'accès reste protégé par le secret `CRON_SECRET`.
5. Ouvrez **Edge Functions → Secrets** et ajoutez les 3 secrets de `secrets-fonction.txt` (nom puis valeur) :
   - `VAPID_PUBLIC_KEY` ;
   - `VAPID_PRIVATE_KEY` ;
   - `CRON_SECRET`.

## C. Sur chaque appareil
Ouvrez **⚙ Paramètres → Rappels des tâches du jour** :
1. si les rappels ne sont pas encore activés, activez-les ;
2. dans **Rappels même application fermée**, cliquez sur **Activer sur cet appareil** et autorisez les notifications ;
3. cliquez sur **Tester (application fermée)**, puis fermez StepsTime. La notification doit arriver dans la minute.

## Bon à savoir
- **Fonctionnement** : chaque minute, la base repère les rappels arrivés à l'heure et les confie à la fonction, qui les envoie aux appareils abonnés. Un rappel qui ne peut pas partir dans les 15 minutes est abandonné.
- **Programme** : il couvre les 3 prochains jours et chaque appareil le met à jour après une modification. Une tâche ajoutée sur le PC programme donc aussi le rappel du téléphone.
- **Pas de doublon** : si StepsTime est affiché à l'écran, le rappel apparaît seulement dans l'application.
- **Confidentialité** : les titres et horaires des rappels des 3 prochains jours sont stockés en clair dans votre projet, puis effacés après 3 jours. Pour l'éviter, cochez **Notifications discrètes** : le serveur ne reçoit alors qu'un texte générique.
- **Rien n'arrive au test** :
  - **Edge Functions → send-reminders → Logs** montre les envois en échec ;
  - **Database → Cron Jobs** doit montrer `stepstime-push` actif ;
  - vérifiez que la notification n'est pas bloquée dans les réglages Android de Chrome ou de StepsTime.
- **Gratuit** : pg_cron, pg_net et les Edge Functions (500 000 appels par mois) sont inclus dans l'offre gratuite. La fonction n'est appelée que lorsqu'un rappel est dû.
