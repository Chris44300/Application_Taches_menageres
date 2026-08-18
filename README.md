# Tâches ménagères

Application web installable sur téléphone (PWA) pour organiser les tâches
ménagères du foyer à plusieurs, avec mise à jour en temps réel entre les
appareils. Reconstruite à partir de l'organisateur Excel d'origine (dossier
[`reference/`](reference)), dont les règles de récurrence ont été reprises
et l'historique renforcé.

## Sommaire

- [Comment ça marche](#comment-ça-marche)
- [Structure du dossier](#structure-du-dossier)
- [Mise en route (à faire une fois)](#mise-en-route-à-faire-une-fois)
- [Notifications push (optionnel)](#notifications-push-optionnel)
- [Utilisation au quotidien](#utilisation-au-quotidien)
- [Modèle de données](#modèle-de-données)
- [Hypothèses documentées](#hypothèses-documentées)
- [Idées pour plus tard (hors MVP)](#idées-pour-plus-tard-hors-mvp)

## Comment ça marche

- **Next.js** (React) affiche l'application, hébergée gratuitement sur **Vercel**.
- **Supabase** est la base de données commune : c'est elle qui permet à Chris
  et Mel de voir les mêmes tâches, mises à jour en direct sur les deux
  téléphones (fonctionnalité "temps réel").
- Chacun se connecte avec son **email** (un lien de connexion est envoyé,
  sans mot de passe à retenir).
- L'application est une **PWA** : elle s'installe depuis le navigateur
  (Safari sur iPhone, Chrome sur Android) et fonctionne ensuite comme une
  app normale, sans passer par l'App Store / Play Store.

Coût : 0 € — tout tient dans les paliers gratuits de Supabase et Vercel pour
un usage à 2-3 personnes.

## Structure du dossier

```
reference/        Le fichier Excel d'origine (conservé pour mémoire, plus utilisé au quotidien)
supabase/
  schema.sql                          Crée toute la base de données (tables, sécurité, règles)
  migration_002_temps_et_deplacement.sql   Temps estimé, compteur de reports, déplacement de tâche
  migration_003_notifications.sql          Table des abonnements aux notifications push
  migration_004_todo_annuler_reset.sql     To do, annulation de complétion, réinitialisation
  migration_005_corriger_annulation.sql    Corrige l'annulation pour les tâches importées de l'Excel
  import_data.sql                     Généré une fois : les tâches de l'Excel prêtes à importer
scripts/
  generate_import_sql.py  Génère supabase/import_data.sql depuis le fichier Excel
web/               L'application Next.js
  vercel.json              Planifie l'envoi quotidien des notifications (Vercel Cron)
  src/lib/recurrence.ts    Le moteur qui calcule les prochaines échéances (avec tests)
  src/lib/supabase/        Connexion à la base de données
  src/app/                 Les écrans de l'application
```

Les 3 fichiers `supabase/*.sql` s'exécutent une fois chacun, dans l'ordre
(`schema.sql` puis les migrations), en collant leur contenu dans l'éditeur
SQL Supabase — voir [Mise en route](#mise-en-route-à-faire-une-fois).

Aucune clé privilégiée (service_role / secret) n'est utilisée par
l'application elle-même (qui n'utilise que la clé publique `anon`, protégée
par RLS) ni par l'import (qui génère du SQL en clair, exécuté avec votre
propre compte Supabase). La seule exception volontaire est l'envoi
quotidien des notifications (tâche automatique sans utilisateur connecté,
qui doit donc lire tous les foyers) — voir [Notifications
push](#notifications-push-optionnel), à activer seulement si vous le
souhaitez.

## Mise en route (à faire une fois)

### 1. Créer le projet Supabase

1. Allez sur [supabase.com](https://supabase.com) et créez un compte gratuit.
2. Créez un nouveau projet (choisissez une région proche de vous, ex. Europe).
   Notez le mot de passe de base de données qu'on vous demande — vous n'en
   aurez normalement plus besoin après cette étape.
3. Une fois le projet prêt, ouvrez **SQL Editor** (menu de gauche) > **New query**.
4. Ouvrez le fichier [`supabase/schema.sql`](supabase/schema.sql) de ce
   dossier, modifiez les deux emails tout en bas du fichier (section
   "Création du foyer et des deux premiers membres") avec les vraies
   adresses de Chris et Mel, puis copiez-collez tout le contenu dans l'éditeur
   SQL de Supabase et cliquez sur **Run**. Ce script ne s'exécute qu'**une
   seule fois**.
5. Allez dans **Project Settings > API**. Vous y trouverez le **Project URL**
   et la **anon public key** — c'est tout ce dont l'application a besoin. Ne
   récupérez ni n'utilisez la clé secrète/`service_role` : elle n'est jamais
   nécessaire pour ce projet.

### 2. Configurer l'application

1. Dans le dossier `web/`, copiez `.env.local.example` en `.env.local`.
2. Remplissez les 2 valeurs avec celles récupérées à l'étape précédente.
   `.env.local` n'est jamais envoyé sur internet ni dans git (il est ignoré
   volontairement) — c'est l'endroit prévu pour les informations sensibles.

### 3. Importer les tâches de l'Excel (facultatif mais recommandé)

```bash
pip install -r scripts/requirements.txt
python scripts/generate_import_sql.py
```

Ce script lit le fichier Excel dans `reference/` et écrit
`supabase/import_data.sql` — un fichier SQL en clair que vous pouvez relire
avant de l'exécuter. Collez-le dans le même éditeur SQL Supabase que
`schema.sql` (après lui) et cliquez sur **Run**. Il crée les catégories et
les 30 tâches (avec leur fréquence et leur dernière date de réalisation)
sans jamais dupliquer si vous le relancez par erreur. Aucune clé d'API
n'est nécessaire : vous l'exécutez avec votre propre compte Supabase, comme
`schema.sql`.

### 4. Tester en local (facultatif)

```bash
cd web
npm install
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000), connectez-vous avec
l'email de Chris ou Mel (tel que saisi dans le script SQL), et vérifiez que
tout fonctionne avant de déployer.

### 5. Déployer sur Vercel

1. Créez un compte gratuit sur [vercel.com](https://vercel.com) (le plus
   simple est de vous connecter avec GitHub).
2. Si ce n'est pas déjà fait, mettez ce dossier sur GitHub (un dépôt privé
   suffit).
3. Sur Vercel, **Add New > Project**, choisissez le dépôt, et indiquez que
   le dossier racine du projet est `web/` (Root Directory).
4. Dans **Environment Variables**, ajoutez les 2 variables de votre
   `.env.local` (`NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
5. Cliquez sur **Deploy**. Vous obtenez une adresse en `https://....vercel.app`.

### 6. Installer sur les téléphones

- **iPhone (Safari)** : ouvrir le lien Vercel, bouton Partager (⎋), puis
  "Sur l'écran d'accueil".
- **Android (Chrome)** : ouvrir le lien, menu ⋮, puis "Installer l'application".

## Notifications push (optionnel)

Un rappel chaque matin ("3 tâches aujourd'hui, ≈ 45 min. Bonne journée !")
peut être activé depuis **Réglages > Notifications** sur chaque téléphone
(nécessite d'avoir installé l'app sur l'écran d'accueil, surtout sur iPhone).

Pour que l'envoi automatique du matin fonctionne, deux choses en plus des
réglages habituels :

1. Exécutez `supabase/migration_003_notifications.sql` (comme les
   précédentes migrations).
2. Dans Vercel, ajoutez 4 variables d'environnement supplémentaires — les 3
   premières sont déjà dans votre `web/.env.local` local (générées
   automatiquement, aucun compte externe requis) :
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT`
   - `CRON_SECRET`
   - `SUPABASE_SECRET_KEY` : celle-ci est la seule clé privilégiée de tout le
     projet, nécessaire uniquement parce que l'envoi automatique tourne sans
     personne connectée et doit donc lire tous les foyers pour savoir à qui
     envoyer. Copiez-la directement depuis Supabase (Project Settings > API
     > Secret keys) vers Vercel — jamais ailleurs.

Le bouton "Envoyer une notification de test" dans Réglages, lui, fonctionne
sans cette dernière clé (il n'agit que sur votre propre compte connecté) :
c'est le moyen le plus rapide de vérifier que tout le reste est bien
configuré avant d'attendre le lendemain matin.

## Utilisation au quotidien

- **Aujourd'hui** : To do (tâches ponctuelles), tâches faites du jour,
  retard, à faire — chaque section se déplie en un tap. Gros boutons
  "✓ Fait" et "Reporter" (+1 / +3 / +7 ou un nombre de jours libre). Une
  tâche faite par erreur peut être **annulée** juste après (bouton "Annuler"
  sous la tâche faite, uniquement pour la complétion du jour même).
- **Semaine** : vue du lundi au dimanche, navigation entre semaines. Les
  tâches fréquentes affichent aussi leurs occurrences suivantes en aperçu
  (bordure pointillée, non cliquables) pour que les semaines à venir ne
  paraissent pas vides. Chaque tâche peut être déplacée vers un autre jour
  (bouton 📅).
- **To do** : tâches ponctuelles sans récurrence ("+", un nom, à qui —
  c'est tout). Une fois cochées, elles apparaissent dans "Fait" puis
  disparaissent définitivement (pas d'historique, contrairement aux tâches
  récurrentes).
- **Historique** : onglet Journal (tout ce qui a été fait, avec qui l'a
  fait) et onglet Statistiques (répartition par personne/catégorie, tâches
  les plus reportées, temps total).
- **Réglages** : personnes, catégories, tâches (ajouter/modifier/archiver),
  notifications, et une zone dangereuse pour réinitialiser l'historique
  (utile après des essais — n'efface pas les tâches/catégories/personnes).

Pour ajouter une 3ᵉ personne au foyer plus tard : allez dans **Réglages >
Personnes > Ajouter une personne** avec son email — elle pourra ensuite se
connecter directement, aucune manipulation technique nécessaire.

## Modèle de données

- **households** : le foyer.
- **members** : les personnes (actives ou non), rattachées à leur compte
  email lors de leur première connexion.
- **categories** : les catégories de tâches (Cuisine, Lessives...).
- **tasks** : les tâches, avec leur fréquence en jours et leur personne
  assignée (facultative). La prochaine échéance n'est **jamais stockée** :
  elle est recalculée automatiquement par la base de données à partir de la
  dernière réalisation, donc jamais périmée.
- **completions** : l'historique, jamais modifié ni supprimé par
  l'application une fois écrit — même si la tâche correspondante est
  ensuite renommée, réattribuée ou supprimée. Seule exception contrôlée :
  "Annuler" juste après une complétion du jour même (fonction dédiée,
  vérifiée côté base, jamais possible sur une complétion plus ancienne).
- **todos** : tâches ponctuelles, sans fréquence ni échéance. Ne rejoignent
  jamais `completions` : une fois faites, elles ne laissent pas de trace
  dans l'historique — c'est voulu, ce sont des rappels jetables, pas des
  tâches du foyer à suivre dans la durée.

La vue Semaine peut afficher les occurrences suivantes d'une tâche fréquente
au-delà de sa seule échéance réelle, en aperçu non cliquable — elles sont
calculées à l'affichage, jamais stockées, et se décalent automatiquement si
l'échéance réelle change.

Le détail des règles de récurrence (et leurs tests) est dans
[`web/src/lib/recurrence.ts`](web/src/lib/recurrence.ts) et
[`web/src/lib/recurrence.test.ts`](web/src/lib/recurrence.test.ts).

## Hypothèses documentées

- **Fuseau horaire figé sur Europe/Paris** pour déterminer "quel jour
  sommes-nous" (voir `web/src/lib/dates.ts`) : le foyer est supposé basé en
  France. Si ce n'est pas le cas, ou si le foyer devait un jour être réparti
  sur plusieurs fuseaux, ce point serait à revoir.
- **Récurrence = intervalle en jours glissant**, comme dans l'Excel d'origine
  (pas de "tous les 1ers du mois" calendaire). Une tâche "mensuelle" est en
  réalité "tous les 28 jours".
- **Report par défaut de 7 jours**, avec des raccourcis +1/+3/+7 jours (l'Excel
  n'avait que +7 fixe).
- **Pas de mode hors-ligne** pour cette première version : l'application a
  besoin d'une connexion internet. L'installation PWA fonctionne quand même
  normalement.
- **Un seul foyer par déploiement** : ce projet est prévu pour un seul foyer
  (le vôtre). Le modèle de données supporterait plusieurs foyers, mais rien
  dans l'interface ne permet aujourd'hui d'en choisir un autre.

## Idées pour plus tard (hors MVP)

Volontairement non développées pour garder l'application simple à ce stade,
mais faciles à ajouter si le besoin se confirme à l'usage : vrai
glisser-déposer sur la vue Semaine (si le déplacement par tap s'avère trop
lent à l'usage), vue calendrier, photos et commentaires sur une tâche, mode
hors-ligne complet.
