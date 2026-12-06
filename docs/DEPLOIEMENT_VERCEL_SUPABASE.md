# Préparer BTCsanté+ sur Vercel et Supabase PostgreSQL

## Architecture actuelle

BTCsanté+ utilise `pg` et Drizzle pour communiquer directement avec PostgreSQL. Il n’utilise pas Supabase Auth, Supabase Storage, le SDK Supabase ni les clés `service_role` / `anon`. Les comptes, sessions et données de l’application sont dans son propre schéma PostgreSQL. Les API de l’application doivent rester côté serveur; une clé Supabase privilégiée ne doit jamais être exposée au navigateur.

## Choix du projet et de la chaîne de connexion

Utilisez uniquement un projet Supabase explicitement approuvé et dédié à BTCsanté+. Vérifiez son état, sa région, ses sauvegardes et son contenu avant toute migration. Ne réutilisez pas un projet contenant déjà des applications ou données sans validation et plan de sauvegarde/restauration.

Dans le tableau de bord Supabase, ouvrez **Connect** et copiez la chaîne PostgreSQL fournie par le projet :

- `DATABASE_URL` : chaîne compatible avec le runtime Vercel et `pg`. Utilisez une option poolée lorsque l’endpoint direct n’est pas joignable depuis Vercel; choisissez le mode pooler adapté et validez-le avec `pg`/Drizzle avant production.
- `MIGRATION_DATABASE_URL` : connexion directe ou mode session compatible avec les migrations Drizzle, configurée uniquement dans l’environnement d’administration/CI qui exécute les migrations. Ne l’ajoutez pas au runtime Vercel.

Les connexions distantes doivent imposer TLS (`sslmode=verify-full`). Le code accepte aussi les URL existantes en `sslmode=require`, mais `verify-full` explicite évite l’avertissement de `pg` et conserve la validation complète du certificat. Gardez le mot de passe de base dans le gestionnaire de secrets; ne le collez pas dans le dépôt, un ticket ou cette conversation. Ajoutez-le directement aux variables d’environnement Vercel ou à un fichier `.env.local` ignoré par Git.

Aucune clé Supabase `anon`, `service_role` ou Edge Functions n’est nécessaire pour cette architecture. N’ajoutez pas de variable `NEXT_PUBLIC_*` contenant un secret.

## Variables Vercel

Créer les variables dans **Project Settings → Environment Variables**, avec des valeurs distinctes entre Production et Preview. Ne branchez jamais les previews sur une base contenant des données de santé réelles.

| Variable | Production | Preview | Remarque |
|---|---:|---:|---|
| `DATABASE_URL` | Oui | Oui | URL PostgreSQL Supabase compatible avec le runtime Vercel; TLS requis. Compte/rôle applicatif à privilèges limités à valider avant ouverture. |
| `SESSION_SECRET` | Oui | Oui | Secret aléatoire d’au moins 48 caractères, différent par environnement. |
| `DATA_ENCRYPTION_KEY` | Oui | Oui | 64 caractères hexadécimaux; sauvegarde hors Vercel et valeur stable, différente en Preview. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Si l’envoi d’e-mails est activé | Facultatif | Secrets uniquement. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Facultatif | Facultatif | Clé Google AI Studio; configurer seulement après validation de l’usage et des transferts. Les symptômes ne sont transmis à Google qu’après consentement explicite. |

Ne configurez pas `MIGRATION_DATABASE_URL`, `ADMIN_ACCOUNTS_JSON` ni de mots de passe temporaires dans les environnements de build/runtime Vercel. Les migrations et l’amorçage des comptes sont des opérations séparées, lancées depuis un environnement contrôlé.

## Initialisation contrôlée

1. Vérifiez que le projet Supabase choisi est actif, dédié, sauvegardé et vide ou qu’une migration des données existantes a été approuvée. N’exécutez pas ces étapes sur un projet non confirmé.
2. Avec les secrets fournis par la console Supabase, lancer les migrations depuis une machine d’administration protégée :

   ```bash
   npm ci
   npm run db:migrate
   ```

   Utilisez `MIGRATION_DATABASE_URL` pour cette opération, pas l’identifiant applicatif limité. Examinez la migration avant application et conservez une sauvegarde restaurable.
3. Le script `scripts/provision-db-roles.sql` a été rédigé pour PostgreSQL et n’a pas été validé contre les contraintes de chaque projet Supabase. Ne l’exécutez pas en production sans l’avoir d’abord testé sur un projet isolé et vérifié les propriétaires, droits, rôles et permissions effectifs.
4. Après les migrations, définir `DATABASE_URL`, `SESSION_SECRET` et `DATA_ENCRYPTION_KEY` dans un environnement contrôlé; ajouter `ADMIN_ACCOUNTS_JSON` avec exactement les trois noms et adresses approuvés, puis exécuter `npm run db:bootstrap:admins` une seule fois. Le script refuse une base ayant déjà des comptes, génère trois mots de passe temporaires aléatoires, les affiche une seule fois et maintient les inscriptions publiques fermées.
5. Remettre chaque identifiant temporaire à son titulaire via un canal sûr. Chaque personne doit définir un mot de passe individuel avant l’utilisation normale. N’enregistrez pas les mots de passe dans Git, Vercel ou les journaux de déploiement.
6. Ne mettez jamais de données réelles dans une Preview. Vérifiez les sauvegardes, la restauration, le rôle d’exécution, l’envoi de courriels et les journaux avant d’ouvrir le service.

Le script de création des trois comptes ne remplace pas l’authentification multifacteur. **BTCsanté+ n’implémente actuellement pas de 2FA et n’est pas déclaré prêt à traiter des données de santé réelles**. La validation réglementaire, la sécurité indépendante, les procédures d’incident et la restauration doivent être traitées avant un usage clinique.


### Notifications et invitations

Les notifications push exigent la migration `0008` et les variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT`. Consultez le README avant génération et configuration des clés. La table d’abonnements est protégée par RLS ; si le serveur utilise un rôle applicatif autre que le propriétaire ou `sante_app`, accorder explicitement les droits de table et séquence et créer une politique RLS pour ce rôle seulement. Vérifier la sauvegarde et tester la migration et ces droits sur une base isolée avant toute opération en production.

L’invitation par e-mail lors de l’approbation nécessite les variables SMTP du tableau ci-dessus ; sans transport fonctionnel, l’administrateur doit transmettre les identifiants par un canal sécurisé. Un fournisseur SMTP gratuit peut imposer des quotas. Ne pas placer de mots de passe SMTP dans Git.
