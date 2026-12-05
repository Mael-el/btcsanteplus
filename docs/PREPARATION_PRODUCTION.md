# Préparation de la mise en production

État de la vérification du 5 décembre 2026 : les changements de cette branche ne sont pas déployés. Les essais ont utilisé une base isolée et des données fictives. Ce document n'autorise aucune opération sur les données réelles.

## Points bloquants

- Le projet Supabase `sante-plus` a été indiqué comme base du site. Une lecture de sa base `postgres`, effectuée avec le rôle `postgres`, ne montre cependant aucune table dans le schéma `public`, ni table de migrations Drizzle ; l'historique des migrations Supabase est également vide. La correspondance avec le `DATABASE_URL` réellement utilisé par Vercel n'est donc **pas démontrée**. Ne pas initialiser ou migrer ce projet pour « réparer » la situation. Le contrôle public `/api/health` confirme une connexion à une base, mais sa vérification ordinaire ne contrôle pas les tables ni l'identité de cette base.
- Identifier de façon sûre le fournisseur, le projet, la base et le rôle associés à la variable de production Vercel. Ne jamais transmettre ni enregistrer d'URL de connexion complète, mot de passe ou clé. Si la variable sensible ne peut pas être visualisée, utiliser les informations de l'opérateur ou du tableau de bord du fournisseur.
- Confirmer qu'une sauvegarde récente et restaurable existe, puis tester sa restauration dans un environnement isolé. Vérifier le rôle de migration, le journal Drizzle et les différences éventuelles de schéma. Préparer un retour arrière du code compatible avec le schéma après migration.
- Vérifier les éventuels doublons de rendez-vous actifs avant la migration `0013` ; les faire traiter par les personnes habilitées, jamais automatiquement. Voir `ESPACES_PROFESSIONNELS.md`. Les migrations `0008` à `0013` ajoutent les abonnements push, rôles professionnels, annuaire et contraintes : leur ordre, les données existantes, les droits et les politiques RLS doivent être vérifiés avant exécution.
- AYABA utilise le guide local sans conversation IA externe. L'assistant santé distinct peut utiliser Gemini si configuré et après consentement : examiner les conditions du fournisseur, la confidentialité et les coûts avant son activation.
- Les variables VAPID et SMTP n'étaient pas présentes dans la liste des variables de production lors de la vérification. Sans configuration et tests réels distincts, ne pas promettre les push ni les e-mails d'identifiants.
- Vercel affiche Node 26.x dans les paramètres, mais les journaux de l'aperçu indiquent que le champ `engines` du projet impose Node 22.x pour cette construction. Valider le runtime du déploiement de production. L'aperçu Vercel a échoué car `DATABASE_URL` n'est pas configurée pour Preview ; ne pas y connecter la base de production. Utiliser une base isolée si un aperçu complet est nécessaire.
- Avant tout usage de données de santé réelles : revue juridique et APDP, audit de sécurité indépendant, MFA des comptes sensibles, contrôle de la protection des sessions et des mécanismes de récupération, supervision et plan de reprise. Les tests automatisés ne constituent pas une validation de sécurité ou clinique.

## Séquence proposée, après identification de la bonne base

1. En lecture seule, comparer le journal Drizzle, le schéma et les préconditions des migrations, notamment les doublons de créneaux. Aucun identifiant patient n'est nécessaire pour compter les conflits.
2. Vérifier la sauvegarde et sa restauration sur une base isolée ; répéter les migrations et tests sur une copie autorisée et anonymisée, ou des données fictives.
3. Examiner les écarts, organiser une fenêtre et un plan de retour arrière ; demander une **confirmation explicite** avant toute migration, import ou autre modification des données réelles.
4. Configurer et tester séparément les services externes nécessaires, sans publier de secrets ; faire valider la sécurité et la conformité.
5. Après approbation de la publication, créer une PR depuis la branche actuelle et suivre la CI, puis déployer selon le mécanisme Vercel effectivement configuré. Vérifier la disponibilité et les parcours sans créer de données réelles non autorisées. Ne pas activer l'assistant santé externe tant que ses conditions ne sont pas satisfaites.
