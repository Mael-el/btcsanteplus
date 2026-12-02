# Préparer BTCsanté+ sur Vercel et Neon

## État actuel et persistance

L’application utilise PostgreSQL directement (`pg` + Drizzle), sans Supabase
Auth ni Supabase Storage. La dépendance Supabase inutilisée a été retirée. Ce
pilote peut se connecter à Neon ou à PostgreSQL hébergé par Supabase via une URL
PostgreSQL TLS. Pour Supabase, voir aussi
[`DEPLOIEMENT_VERCEL_SUPABASE.md`](./DEPLOIEMENT_VERCEL_SUPABASE.md). Le fichier
`.env.local` de cet espace pointe vers un PostgreSQL local : cette base n’est
pas celle de Vercel et sa persistance dépend de l’environnement local.

Pour conserver les données entre les déploiements ou les retours dans
l’application, configurez `DATABASE_URL` dans l’environnement **Production** de
Vercel avec l’URL de la base Neon de Production. Un redéploiement ne doit pas
recréer ni vider cette base. Les migrations Drizzle modifient le schéma sans
réinitialiser les données ; `db:bootstrap` crée un administrateur localement,
tandis que `db:bootstrap:admins` initialise atomiquement trois comptes autorisés
sur une base vide. Changer `DATABASE_URL` ne copie pas les données de l’ancienne
base : exportez-les et migrez-les avant le basculement si elles doivent être
conservées.

## Prérequis

- Connecter le dépôt GitHub à un projet Vercel et laisser Vercel détecter Next.js.
- Dans **Settings → Environments → Production**, définir `main` comme branche de production.
- Utiliser Node.js 22 et l’installation verrouillée `npm ci`.
- Créer un projet Neon PostgreSQL dans une région proche de la région d’exécution Vercel.
- Utiliser la base/branche Neon de production uniquement pour les déploiements de production et une branche Neon distincte pour les previews. Ne jamais copier des données de santé réelles dans les previews.

Il n’y a pas de `vercel.json` nécessaire : Vercel détecte Next.js et exécute `npm run build`. L’application utilise `pg` et doit s’exécuter dans le runtime Node.js, pas Edge.

## Variables d’environnement Vercel

Configurer les variables dans **Project Settings → Environment Variables**. Les clés et secrets de production ne doivent pas être réutilisés pour Preview.

| Variable | Production | Preview | Notes |
|---|---:|---:|---|
| `DATABASE_URL` | Oui | Oui | URL **poolée** Neon (`-pooler`), avec `sslmode=require`. Compte applicatif à privilèges limités en production. |
| `SESSION_SECRET` | Oui | Oui | Aléatoire, au moins 48 caractères, différent entre Production et Preview. |
| `DATA_ENCRYPTION_KEY` | Oui | Oui | 64 caractères hexadécimaux. Sauvegarder la clé de Production hors de Vercel et la conserver stable : la changer rend les données déjà chiffrées illisibles. Clé distincte en Preview. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Si l’e-mail est activé | Facultatif | Secrets SMTP pour les invitations et les codes de récupération. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Facultatif | Facultatif | Clé Google AI Studio, à configurer seulement si l’assistant externe est autorisé. Le texte des symptômes est transmis à Google uniquement après consentement explicite. |

Ne pas ajouter `ADMIN_INITIAL_PASSWORD` ni `ADMIN_ACCOUNTS_JSON` aux variables Vercel : l’amorçage se fait une seule fois depuis un environnement contrôlé. Ne pas ajouter `MIGRATION_DATABASE_URL` au runtime Vercel ; cette URL directe et privilégiée est réservée aux migrations lancées manuellement ou par une CI protégée.

Créer les secrets dans un environnement sûr, puis saisir les valeurs directement dans Vercel :

```bash
openssl rand -base64 48
openssl rand -hex 32
```

La première valeur convient à `SESSION_SECRET`, la seconde à `DATA_ENCRYPTION_KEY`. Ne jamais partager la clé de chiffrement dans un ticket ou un dépôt.

## Première initialisation Neon

1. Créer une branche Neon de test séparée de la branche Production et récupérer dans Neon :
   - l’URL **poolée** pour `DATABASE_URL` ;
   - l’URL **directe, non poolée** pour les opérations de schéma.
2. Vérifier que les URLs distantes contiennent `sslmode=require`.
3. Depuis une machine d’administration sécurisée, renseigner l’URL directe dans `MIGRATION_DATABASE_URL`, puis exécuter :

   ```bash
   npm ci
   npm run db:migrate
   ```

4. Appliquer le provisionnement des rôles décrit dans `scripts/provision-db-roles.sql` avec des mots de passe générés pour cette base. Ne pas ajouter de secrets dans le fichier suivi par Git. Vérifier que le compte applicatif ne peut pas créer de tables et ne peut pas modifier/supprimer `audit_logs`.
5. Utiliser l’URL poolée du rôle applicatif comme `DATABASE_URL` Vercel. Garder l’URL de migration uniquement dans l’environnement de migration contrôlé.
6. Après les migrations, initialiser les comptes sur la base de test depuis un environnement sûr, avec des valeurs locales non commitées pour `DATABASE_URL`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY` et `ADMIN_ACCOUNTS_JSON`. Exécuter `npm run db:bootstrap:admins` pour créer exactement trois comptes à partir des identités vérifiées; le script refuse les comptes dupliqués ou toute base contenant déjà un compte. Il affiche des mots de passe temporaires aléatoires une seule fois et laisse les inscriptions publiques fermées.

Pour Production, refaire ces étapes sur la branche Production Neon, avec une base, des secrets et trois identités explicitement approuvées distincts. Ne jamais amorcer Production à partir d’une Preview. Remettre chaque mot de passe temporaire à son titulaire via un canal sûr; il doit le remplacer à sa première connexion.

## Déploiement et vérification

1. Ajouter les variables runtime de test à la portée Preview, puis lancer un déploiement Preview depuis une branche de test.
2. Vérifier `https://<preview>/api/health`, puis tester l’inscription, les sessions, les migrations et l’envoi d’e-mails si SMTP est configuré.
3. Configurer les variables Production avec la base Neon de Production. Vérifier que la branche de production Vercel est `main`, puis déployer cette branche seulement après validation du schéma et des sauvegardes. Vérifier `/api/health` puis `/api/health?deep=1` avec une session authentifiée.
4. Planifier `npm run maintenance:purge` dans un environnement de maintenance contrôlé. Ce script n’est pas déclenché automatiquement par les builds Vercel.

Les previews et vérifications doivent utiliser uniquement des données fictives. La documentation sécurité du projet indique que l’application ne doit pas recevoir de données de santé réelles avant validation réglementaire, authentification renforcée, audit indépendant, sauvegardes/restauration testées et supervision opérationnelle.

## Développement local depuis Vercel

Copier `.env.example` vers `.env.local`, y mettre uniquement des valeurs locales/de test, puis récupérer les paramètres de développement configurés pour le projet Vercel si nécessaire :

```bash
vercel link
vercel env pull .env.local --environment=development
```

`vercel env pull` peut mettre à jour les clés déjà présentes. Ne pas exécuter cette commande avant d’avoir sauvegardé toute configuration locale qui doit être conservée.
