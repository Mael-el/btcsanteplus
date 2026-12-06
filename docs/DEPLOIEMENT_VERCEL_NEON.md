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

## Mise en production, étape par étape

Suivez les étapes dans l’ordre. Les valeurs d’URL et les secrets restent dans Neon,
Vercel ou un fichier local ignoré par Git : ne les collez ni dans une conversation,
ni dans un ticket, ni dans le dépôt.

### A. Créer et préparer la base Neon

1. **Créer le projet Neon.** Dans Neon, créez un projet PostgreSQL dans une région
   proche de celle où Vercel exécutera l’application. La branche principale du
   projet sera la base de Production. Ne mettez pas de données réelles dans les
   branches Preview.

2. **Ouvrir les détails de connexion.** Dans le projet Neon, sélectionnez la
   branche de Production, puis cliquez sur **Connect**. Choisissez la base et le
   rôle proposés. Activez **Pooled connection** pour copier l’URL poolée ; elle
   servira à `DATABASE_URL`. Désactivez **Pooled connection** pour copier l’URL
   directe ; elle servira aux migrations via `MIGRATION_DATABASE_URL`. Vérifiez
   que les deux URL distantes utilisent TLS (`sslmode=verify-full`). Gardez ces URL
   secrètes.

3. **Générer les secrets de l’application** depuis une machine de confiance :

   ```bash
   openssl rand -base64 48
   openssl rand -hex 32
   ```

   La première valeur est `SESSION_SECRET` (au moins 48 caractères), la seconde
   est `DATA_ENCRYPTION_KEY` (64 caractères hexadécimaux). La clé de chiffrement
   doit rester stable et être sauvegardée dans un endroit sûr : la changer peut
   rendre les données déjà chiffrées illisibles.

4. **Appliquer les migrations** sur la branche Neon de Production avec l’URL
   directe. Depuis le dépôt sur une machine de confiance, configurez
   `MIGRATION_DATABASE_URL` sans l’ajouter au dépôt, puis exécutez :

   ```bash
   npm ci
   npm run db:migrate
   ```

   Cette étape crée le schéma sans vider la base. N’utilisez pas l’URL poolée
   pour les migrations. Si l’application contient déjà des données dans une
   autre base, exportez-les et planifiez leur migration avant le basculement :
   changer d’URL ne copie aucune donnée.

5. **Créer les rôles PostgreSQL de production.** Après les migrations, suivez
   `scripts/provision-db-roles.sql` avec le compte administrateur Neon. Remplacez
   les deux mots de passe d’exemple par des valeurs fortes et uniques ; ne
   sauvegardez jamais ces mots de passe dans le fichier suivi par Git. Vérifiez
   que `sante_app` n’a pas le droit de créer des tables ni de modifier ou
   supprimer des lignes de `audit_logs`. L’application utilisera le rôle limité
   `sante_app`; les migrations utiliseront `sante_migrator`.

6. **Préparer les comptes administrateurs.** Depuis un environnement contrôlé,
   configurez temporairement `DATABASE_URL` avec l’URL poolée du rôle
   `sante_app`, puis `SESSION_SECRET` et `DATA_ENCRYPTION_KEY`. Pour créer les
   trois comptes initiaux, renseignez aussi `ADMIN_ACCOUNTS_JSON` avec les
   identités autorisées, puis exécutez :

   ```bash
   npm run db:bootstrap:admins
   ```

   Le script ne fonctionne que sur une base sans compte. Il affiche les mots de
   passe temporaires une seule fois : remettez-les à leurs titulaires par un
   canal sûr et faites-les changer à la première connexion. N’ajoutez pas
   `ADMIN_ACCOUNTS_JSON` ni de mot de passe admin aux variables Vercel. Si vous
   choisissez plutôt un seul administrateur, utilisez `db:bootstrap` selon la
   procédure du README, et non les deux méthodes.

### B. Configurer Vercel

7. **Relier le dépôt.** Dans Vercel, créez ou ouvrez le projet, importez le dépôt
   GitHub et laissez Vercel détecter Next.js. Dans **Settings → Environments →
   Production**, choisissez `main` comme branche de production. L’application
   nécessite le runtime **Node.js**, pas Edge. Aucun `vercel.json` n’est requis.

8. **Ajouter les variables de Production.** Dans **Project → Settings →
   Environment Variables**, ajoutez les variables suivantes et cochez uniquement
   l’environnement **Production** pour les secrets de Production :

   | Variable | Valeur |
   |---|---|
   | `DATABASE_URL` | URL poolée Neon de Production, avec `sslmode=verify-full`, pour le rôle `sante_app` |
   | `SESSION_SECRET` | Secret aléatoire généré à l’étape 3 |
   | `DATA_ENCRYPTION_KEY` | Clé hexadécimale générée à l’étape 3 |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | À ajouter seulement si l’envoi d’e-mails est activé |
   | `GEMINI_API_KEY`, `GEMINI_MODEL` | Facultatifs ; activent le secours Gemini d’AYABA pour des questions générales de plateforme et l’assistant santé après accord explicite |

   **N’ajoutez pas** `MIGRATION_DATABASE_URL` aux variables runtime Vercel : elle
   donne un accès privilégié et sert uniquement aux migrations depuis un
   environnement contrôlé. N’ajoutez pas non plus de variables d’amorçage admin.

9. **Configurer Preview séparément** si vous utilisez les déploiements Preview :
   créez d’abord une branche Neon distincte, puis ajoutez à la portée **Preview**
   son URL poolée et des valeurs `SESSION_SECRET` et `DATA_ENCRYPTION_KEY`
   différentes de Production. Ne réutilisez jamais les secrets de Production et
   n’utilisez que des données fictives en Preview.

10. **Redéployer après l’ajout des variables.** Lancez un déploiement Preview
    pour valider la configuration, puis déployez `main` en Production après
    validation du schéma et des sauvegardes. Les changements de variables
    Vercel ne s’appliquent qu’aux nouveaux déploiements.

### C. Vérifier et exploiter la production

11. **Contrôler la disponibilité.** Ouvrez `https://<votre-domaine>/api/health`.
    Une réponse HTTP 200 avec `database: "up"` confirme la connexion. Après
    connexion à un compte administrateur, vérifiez aussi
    `https://<votre-domaine>/api/health?deep=1` pour contrôler les tables
    indispensables. Une réponse 503 nécessite de vérifier les variables
    Vercel, les URL Neon, TLS et l’état des migrations ; les détails sont dans
    les journaux serveur.

12. **Faire les vérifications fonctionnelles et opérationnelles.** Testez la
    connexion admin, le changement de mot de passe temporaire, les sessions et
    les e-mails si SMTP est configuré. Configurez et testez les sauvegardes et
    la restauration. Planifiez `npm run maintenance:purge` dans un environnement
    de maintenance contrôlé : les builds Vercel ne l’exécutent pas
    automatiquement.

Les étapes Preview ne sont pas un prérequis technique au déploiement Production,
mais elles sont recommandées avant la mise en service. Les previews et
vérifications doivent utiliser uniquement des données fictives. La
documentation sécurité du projet indique que l’application ne doit pas recevoir
de données de santé réelles avant validation réglementaire, authentification
renforcée, audit indépendant, sauvegardes/restauration testées et supervision
opérationnelle.

## Variables d’environnement Vercel

Le tableau ci-dessous récapitule la séparation recommandée entre Production et
Preview. Les valeurs Preview doivent provenir d’une branche Neon distincte.

| Variable | Production | Preview | Notes |
|---|---:|---:|---|
| `DATABASE_URL` | Oui | Oui | URL **poolée** Neon (`-pooler`), avec `sslmode=verify-full`. Compte applicatif à privilèges limités en production. |
| `SESSION_SECRET` | Oui | Oui | Aléatoire, au moins 48 caractères, différent entre Production et Preview. |
| `DATA_ENCRYPTION_KEY` | Oui | Oui | 64 caractères hexadécimaux. Sauvegarder la clé de Production hors de Vercel et la conserver stable : la changer rend les données déjà chiffrées illisibles. Clé distincte en Preview. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Si l’e-mail est activé | Facultatif | Secrets SMTP pour les invitations et les codes de récupération. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Facultatif | Facultatif | Clé Google AI Studio. AYABA peut transmettre à Google les questions générales de plateforme non reconnues ; ne saisissez aucune information personnelle ou de santé. L’assistant santé ne transmet les symptômes qu’après consentement explicite. |

Ne pas ajouter `ADMIN_INITIAL_PASSWORD` ni `ADMIN_ACCOUNTS_JSON` aux variables Vercel : l’amorçage se fait une seule fois depuis un environnement contrôlé. Ne pas ajouter `MIGRATION_DATABASE_URL` au runtime Vercel ; cette URL directe et privilégiée est réservée aux migrations lancées manuellement ou par une CI protégée.

Créer les secrets dans un environnement sûr, puis saisir les valeurs directement dans Vercel :

```bash
openssl rand -base64 48
openssl rand -hex 32
```

La première valeur convient à `SESSION_SECRET`, la seconde à `DATA_ENCRYPTION_KEY`. Ne jamais partager la clé de chiffrement dans un ticket ou un dépôt.

## Développement local depuis Vercel

Copier `.env.example` vers `.env.local`, y mettre uniquement des valeurs locales/de test, puis récupérer les paramètres de développement configurés pour le projet Vercel si nécessaire :

```bash
vercel link
vercel env pull .env.local --environment=development
```

`vercel env pull` peut mettre à jour les clés déjà présentes. Ne pas exécuter cette commande avant d’avoir sauvegardé toute configuration locale qui doit être conservée.
