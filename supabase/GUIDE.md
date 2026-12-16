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
1. Ouvrez **Authentication → URL Configuration** et mettez `https://ahmedgellida.github.io/jalons/` comme **Site URL**. Le lien de confirmation de l'e-mail ramènera alors vers StepsTime.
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
