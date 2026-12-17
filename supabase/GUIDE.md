# Passer StepsTime sur Supabase

Durée : environ 15 minutes. Coût : 0 € (offre gratuite).

Vos données restent **chiffrées dans le navigateur** avec votre phrase secrète. Supabase ne stocke qu'un texte illisible : une ligne par compte, dans la table `sync\\\\\\\_state`.

## 1\. Créer le projet

1. Allez sur https://supabase.com, cliquez sur **Start your project** et connectez-vous, par exemple avec votre compte GitHub.
2. Cliquez sur **New project** et remplissez :

   * Name : `stepstime` ;
   * Database password : générez-le et gardez-le, il ne sert pas dans l'application ;
   * Region : **Europe (Paris ou Frankfurt)**, la plus proche du Maroc.
3. Attendez 1 à 2 minutes que le projet soit prêt.

## 2\. Créer la table

1. Dans le menu de gauche, ouvrez **SQL Editor**, puis **New query**.
2. Collez tout le contenu de `supabase/schema.sql` et cliquez sur **Run**. Le résultat attendu est « Success. No rows returned ».

## 3\. Activer la connexion par code e-mail

1. Ouvrez **Authentication → Emails → Templates**.
2. Dans les modèles **Magic Link** et **Confirm signup**, remplacez le texte par :

```html
   <h2>Votre code StepsTime</h2>
   <p>Saisissez ce code dans l'application : <strong>{{ .Token }}</strong></p>
   <p>Il expire dans une heure. Si vous n'avez rien demandé, ignorez ce message.</p>
   ```

Sans `{{ .Token }}`, vous recevriez un lien au lieu d'un code.

3. Dans **Authentication → URL Configuration**, mettez `https://ahmedgellida.github.io/jalons/` comme **Site URL**.

## 4\. Récupérer l'URL et la clé publique

Ouvrez **Project Settings → API Keys**, puis copiez :

* l'**URL du projet**, de la forme `https://xxxx.supabase.co` (aussi visible dans **Project Settings → Data API**) ;
* la **clé publique** : *Publishable key* (`sb\\\\\\\_publishable\\\\\\\_…`) ou, sur les anciens projets, *anon key*.

⚠️ Ne copiez jamais la clé **secret** ni la clé **service\_role**. Elles donnent un accès total.

## 5\. Connecter le PC

Dans StepsTime, ouvrez **Paramètres → Synchronisation PC ↔ téléphone → Supabase**, puis :

1. collez l'URL et la clé publique ;
2. saisissez votre e-mail et cliquez sur **Recevoir le code** ;
3. saisissez le code reçu et choisissez une **phrase secrète** d'au moins 8 caractères ;
4. cliquez sur **Activer la synchronisation**. Les données du PC sont envoyées, chiffrées.

## 6\. Connecter le téléphone

Faites la même chose dans l'application du téléphone, avec **le même e-mail et la même phrase secrète**. Choisissez ensuite **« Récupérer les données synchronisées »**.

## 7\. Fermer les inscriptions (recommandé)

Une fois vos deux appareils connectés, ouvrez **Authentication → Sign In / Providers** et désactivez **Allow new users to sign up**. Personne d'autre ne pourra alors créer de compte sur votre projet. Vous pourrez toujours vous reconnecter avec votre e-mail.

## Bon à savoir

* **Offre gratuite** : 500 Mo de base de données, largement suffisant (StepsTime fait moins de 1 Mo). Un projet **inactif pendant 7 jours est mis en pause** : un usage quotidien l'évite. S'il est en pause, réactivez-le depuis le tableau de bord Supabase. Les données sont conservées.
* **E-mails de code** : le service d'envoi intégré de Supabase est limité à quelques e-mails par heure. Cela suffit pour se connecter une fois par appareil.
* **Phrase secrète oubliée** : les données en ligne sont perdues, car illisibles. Les données de chaque appareil restent intactes. Supprimez la ligne dans **Table Editor → sync\_state**, puis reconnectez-vous avec une nouvelle phrase.
* **Intégrer le projet à l'application** : si l'URL et la clé sont renseignées dans `src/lib/supabaseConfig.js`, les deux premiers champs disparaissent. Il ne reste que l'e-mail, le code et la phrase secrète. La clé publique peut être publiée sans risque, car la sécurité repose sur la Row Level Security du script SQL.
* **Retour à GitHub** : choisissez « Déconnecter cet appareil », puis l'onglet GitHub.

