# BTCsanté+ Bénin

Application de coordination des soins : patients, médecins, établissements et administration.

**Aucun mode démonstration, aucun compte de démonstration et aucune donnée fictive ne sont livrés.** Après les migrations, la base reste vide jusqu’à l’initialisation des comptes administrateurs et des paramètres techniques, puis à l’import facultatif du répertoire cartographique public.

Les **patients créent eux-mêmes leur compte** depuis la page publique (identifiant BTCsanté+ et QR code générés automatiquement). Les comptes **médecin** et **établissement** restent créés ou validés par l’administration.

## Démarrage

```bash
npm ci
cp .env.example .env.local
# Renseignez DATABASE_URL, SESSION_SECRET, DATA_ENCRYPTION_KEY et le compte administrateur.
npm run db:migrate
npm run db:bootstrap
npm run db:import:health-facilities
npm run dev -- --hostname 0.0.0.0 --port 3000
```

- `db:migrate` applique les migrations versionnées de `drizzle/`.
- `db:bootstrap` crée **un seul** administrateur si la base est vide, avec mot de passe temporaire et changement obligatoire à la première connexion. Il refuse de s’exécuter sur une base déjà peuplée.
- `db:bootstrap:admins` crée atomiquement **exactement trois** administrateurs sur une base vide, à partir de `ADMIN_ACCOUNTS_JSON`; il garde les inscriptions publiques fermées et impose un mot de passe personnel à chaque première connexion. Il refuse toute base qui contient déjà un compte.
- `/annuaire` est le répertoire public des lieux et professionnels explicitement publiables ; voir [la documentation des sources et imports](docs/ANNUAIRE_SANTE.md). Les fiches ne créent pas de comptes ni de droits médicaux.
- `db:import:health-facilities` importe les hôpitaux, centres et pharmacies cartographiés dans [OpenStreetMap via l’export HOT/HDX du Bénin](https://data.humdata.org/dataset/hotosm_ben_health_facilities). L’import est répétable et conserve l’identifiant OSM, la source, la date du relevé et la licence ODbL.
- `db:import:hospitals -- --file=…` enregistre les hôpitaux et cliniques béninois réellement cartographiés dans OpenStreetMap dans la table `hospitals`, donc dans les sélecteurs d’établissement. Les intitulés génériques, les services internes et les doublons sont écartés ; aucune donnée n’est inventée (adresse et téléphone restent explicitement « non renseignés »).
- `scripts/provision-db-roles.sql` crée les rôles PostgreSQL de production : `sante_migrator` (propriétaire du schéma) et `sante_app` (DML seulement, journal d’audit en ajout seul). À exécuter une fois avec un superutilisateur, après les migrations.
- `maintenance:purge` supprime les données techniques expirées (sessions, codes de réinitialisation, compteurs de limitation, notifications lues anciennes). Ne touche jamais aux données médicales ni au journal d’audit. `-- --dry-run` pour simuler. À planifier chaque nuit.
- Ne lancez jamais `db:bootstrap` pour « réinitialiser » une base réelle. Les migrations sont la source de vérité du schéma.

Le répertoire OSM est communautaire et incomplet : la présence d’un lieu ne garantit ni son activité, ni ses horaires ou ses services. Les données sont présentées comme non vérifiées et attribuées à [OpenStreetMap](https://www.openstreetmap.org/copyright). Aucune pharmacie de garde n’est affichée sans calendrier daté et vérifiable ; l’export de lieux ne constitue pas un registre officiel. La licence ODbL s’applique aux données importées.

## Variables principales

Voir `.env.example`. Pour la mise en production, consulter les guides [Vercel + Neon](docs/DEPLOIEMENT_VERCEL_NEON.md) ou [Vercel + Supabase PostgreSQL](docs/DEPLOIEMENT_VERCEL_SUPABASE.md).

- `DATABASE_URL` : rôle applicatif PostgreSQL, sans droits DDL.
- `MIGRATION_DATABASE_URL` : rôle autorisé à appliquer les migrations, utilisé uniquement par `db:migrate`/`db:generate`.
- `SESSION_SECRET` : secret de session, au moins 48 caractères.
- `DATA_ENCRYPTION_KEY` : clé AES-256-GCM, 64 caractères hexadécimaux.
- `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_INITIAL_PASSWORD`, `ADMIN_SUPPORT_EMAIL` : amorçage historique d’un administrateur via `db:bootstrap`.
- `ADMIN_ACCOUNTS_JSON` : trois objets `{ "fullName", "email" }` pour `db:bootstrap:admins`; ne pas enregistrer de mots de passe dans cette variable.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` : envoi des emails transactionnels (codes de réinitialisation, invitations de compte, alertes de sécurité). Facultatif : sans `SMTP_HOST`, l’administration remet les codes elle-même et rien ne casse.
- `GEMINI_API_KEY`, `GEMINI_MODEL` : clé et modèle Google AI Studio, facultatifs. Gemini complète les questions générales de plateforme non reconnues par AYABA ; les questions médicales restent dans l’assistant santé séparé et les symptômes ne sont transmis qu’après consentement explicite. Sans clé, AYABA utilise sa base de connaissances et l’assistant santé conserve son analyse locale.
- Accès professionnel : les médecins et établissements déposent une demande depuis la page publique. Après vérification, l’administration crée le compte, transmet des identifiants temporaires et déclenche un essai gratuit de 30 jours. À expiration, l’espace professionnel et ses API sont bloqués jusqu’au renouvellement.
- Abonnements professionnels : le paiement se fait sans API ni débit automatique : l’utilisateur transfère depuis Celtiis, MTN MoMo ou Moov Money, puis saisit sa référence sur `/abonnement/paiement`. L’administration vérifie le transfert et valide manuellement 30 jours d’abonnement. Les patients n’ont pas d’abonnement payant.

Les secrets et `.env.local` ne doivent jamais être ajoutés à Git. En production, utilisez un gestionnaire de secrets et une base PostgreSQL administrée avec sauvegardes, chiffrement au repos et supervision.

## Première connexion administrateur

1. Connectez-vous avec l’email et le mot de passe temporaires fournis par `db:bootstrap`.
2. Définissez un mot de passe définitif d’au moins 12 caractères.

Le mot de passe temporaire n’est affiché qu’une seule fois. Conservez-le dans un canal sûr jusqu’à la première connexion, puis détruisez-le.

Les connexions professionnelles et administrateur reposent actuellement sur le mot de passe seul ; cette configuration est moins sûre qu’une authentification multifacteur et ne doit pas être considérée comme adaptée à la production de données de santé.

## Système complet d’inscription, d’authentification et espace patient

### 1. Inscription et accès dédiés
- **/inscription** : page dédiée d'inscription patient avec validation en direct du nom, prénom, email, téléphone (unicité contrôlée en base), mot de passe (≥12 caractères, lettres et chiffres obligatoires, vérification anti-dictionnaire, confirmation identique). Consentement obligatoire à la politique de confidentialité (loi 2017-20). Rôle serveur **strictement forcé à `patient`**.
- **/connexion** : page dédiée de connexion (email/téléphone + mot de passe) et changement obligatoire du mot de passe temporaire à la première connexion.
- **/mot-de-passe-oublie & /reinitialiser** : parcours de réinitialisation sécurisé sans divulgation d'existence de compte. Émission d'un code à usage unique valable 30 minutes, soit généré à la demande, soit remis par l'administration dans le panneau Utilisateurs après vérification d'identité.
- **/espace** : route protégée au niveau serveur. Toute requête sans session valide est redirigée vers `/connexion`.

### 2. Fonctionnalités réelles de l’espace patient
- **Tableau de bord** : vue synthétique (prochain RDV, rappels de soins, métriques, carte d'identité BTCsanté+ avec QR code téléchargeable).
- **Profil personnel** : consultation et modification effective des coordonnées (nom, email unique, téléphone unique, ville, groupe sanguin, date de naissance) avec persistance en base PostgreSQL.
- **Mes rendez-vous** : prise de rendez-vous en ligne avec choix d'établissement et praticien disponible, calendrier des consultations programmées, **reprogrammation / déplacement** avec vérification de créneau, et **annulation**.
- **Dossier médical** : consultation sécurisée des observations cliniques, antécédents, vaccinations et constantes.
- **Mes ordonnances** : détail complet des prescriptions (médicaments, posologies, durée, médecin prescripteur) avec **téléchargement officiel en PDF** (`/api/export?type=prescription&id=...`).
- **Résultats d’examens** : consultation et téléchargement direct des fichiers d'analyses et comptes-rendus chiffrés en base (`/api/documents/[id]`).
- **Historique & Suivi médical** : chronologie unifiée retraçant l'ensemble des événements (soins, RDV, ordonnances délivrées, consentements de soins et événements de sécurité).
- **Notifications** : alertes de rendez-vous et sécurité, avec marquage individuel ou global.
- **Paramètres & Sécurité** : changement de mot de passe sécurisé, déconnexion des autres appareils, déconnexion globale, accessibilité (grande police, synthèse vocale) et installation sur écran d’accueil.
- **Déconnexion** : fermeture propre de session avec révocation du jeton en base.

### 3. AYABA — assistante de la plateforme

Un bouton flottant **AYABA** est présent sur toutes les pages — y compris le site public, avant même la création d’un compte — et une entrée de menu ouvre la page complète dans l’espace connecté.

AYABA répond aux questions sur le fonctionnement de la plateforme à partir d'une base de connaissances locale (`src/lib/ayaba-knowledge.ts`), sans appel à un modèle externe. Elle ne consulte pas les dossiers personnels et ne pose pas de diagnostic médical. En cas d'urgence, appelez le 112.

La question n'est pas enregistrée dans le journal d'audit : seul le sujet reconnu y figure pour les utilisateurs connectés. Les demandes sont soumises à une limite d'utilisation.

### Installation sur mobile (PWA)

Depuis le site en HTTPS, utilisez « Installer l’application » lorsque le navigateur le propose. Sur iPhone ou iPad, ouvrez le site dans Safari, puis choisissez **Partager → Sur l’écran d’accueil**. L’installation dépend du navigateur et de ses critères ; aucune application de magasin n’est nécessaire.

Une connexion reste nécessaire pour consulter les dossiers et utiliser la plateforme. Hors ligne, seule une page d’information statique est disponible après la première visite ; les pages personnelles, documents et réponses des API ne sont pas mis en cache par le service worker. Les anciennes versions de son cache sont supprimées à la mise à jour.

### 4. Mode sombre

Le sélecteur de thème est accessible partout : dans la barre supérieure de l’espace connecté, et en bas à droite du site public. Trois choix : **Clair**, **Sombre** ou **Système**. Le choix est mémorisé dans le navigateur (et non sur le compte), appliqué avant le premier rendu pour éviter tout flash, et suit le réglage du système quand l’option « Système » est retenue. Toutes les couleurs de structure passent par les variables CSS définies en tête de `src/app/globals.css` ; le thème sombre les redéfinit sous `html[data-theme="dark"]`.

### Médecins et établissements — création par l’administration

Depuis l’espace administrateur :

1. **Établissements** : créez d’abord les établissements réels.
2. **Utilisateurs** : créez les comptes médecin ou établissement. Un mot de passe temporaire est généré et affiché une seule fois.
3. Remettez les identifiants par un canal sûr. Les médecins et comptes établissement doivent changer leur mot de passe temporaire à la première connexion.

Une personne peut aussi déposer une demande d’accès professionnel depuis la page publique ; elle n’obtient aucun droit avant validation par un administrateur.

## Paiements

Aucun paiement en ligne simulé n’est livré. Les patients voient les modalités de règlement de l’établissement. Les établissements enregistrent les paiements réellement encaissés, avec moyen de paiement et référence ; l’action est auditée.

## Vérifications

```bash
npm run typecheck
npm run lint
npm run build
node scripts/security-smoke.mjs
```

`security-smoke.mjs` vérifie les accès anonymes, l’ouverture contrôlée de l’inscription patient, le refus des inscriptions sans consentement ou avec un mot de passe faible, le refus du mode démonstration et les en-têtes de sécurité. Il ne crée aucun compte.

## Limites avant production réelle

Cette application ne doit pas recevoir de données de santé réelles avant : validation APDP / loi 2017-20, vérification d’identité et des habilitations, intégration d’un prestataire de paiement réel, gestion de clés managée, sauvegardes testées, supervision, tests de charge et audit de sécurité indépendant.

## Notifications dans l’application et Web Push

Les notifications enregistrées restent consultables dans l’espace connecté. La liste est actualisée toutes les 30 secondes tant que l’application est visible. Les alertes push sont facultatives : après installation, un bouton demande l’autorisation du navigateur ; l’utilisateur peut aussi les activer ou les désactiver depuis l’accueil ou la cloche de notifications. Sur iPhone/iPad, installer d’abord l’application sur l’écran d’accueil. Les navigateurs peuvent refuser une demande de permission non déclenchée par un clic.

Une installation sans compte ne reçoit que les annonces publiques explicitement diffusées par l’administration. Après connexion, l’appareil est associé au compte et peut recevoir des alertes même après déconnexion, jusqu’à désactivation sur cet appareil ou association à un autre compte. Sur un appareil partagé, désactivez les notifications avant de le céder. Une alerte personnelle ne contient ni nom ni contenu médical et renvoie vers l’espace connecté ; les détails nécessitent une session. L’administration ne doit jamais inclure de données privées dans une annonce publique, visible sur l’écran de tout appareil abonné.

Pour activer Web Push :

1. Générer une paire avec `npx web-push generate-vapid-keys`. Configurer `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT` (`mailto:` ou URL HTTPS) dans le gestionnaire de secrets de l’environnement concerné. Ne pas exposer la clé privée ni la mettre dans Git. Garder les clés stables : leur remplacement impose une réinscription des appareils.
2. Appliquer les migrations sur une base sauvegardée et validée. Prévoir des clés et une base isolées pour Preview ; ne pas utiliser la base de production dans les aperçus.
3. Redéployer et tester le consentement et la réception sur les navigateurs et appareils ciblés. Sans ces variables, le bouton push est masqué et les notifications dans l’application continuent de fonctionner.

La livraison push passe par les services des navigateurs et nécessite Internet. Elle est **sans garantie** : appareil hors ligne trop longtemps, permission révoquée, service indisponible ou limitation du fournisseur peuvent empêcher une livraison. L’application tente l’envoi après la réponse qui crée la notification, dans la limite de durée du serveur, et ne propose pas encore de file de reprise en cas d’échec. Les annonces vers de nombreux appareils peuvent donc être incomplètes. Les abonnements invalides sont supprimés quand le fournisseur renvoie 404 ou 410. Ne pas utiliser ces alertes pour des urgences médicales.

### Demandes des professionnels

Les médecins, établissements, infirmiers, pharmaciens et sages-femmes peuvent demander un accès avec e-mail et téléphone obligatoires. Après vérification et approbation, l’invitation est envoyée si le transport SMTP fonctionne ; sinon les identifiants temporaires sont présentés à l’administration pour transmission sécurisée. Un changement de mot de passe est obligatoire à la première connexion.

Les comptes pharmacien et sage-femme restent limités à la connexion et aux notifications. Un infirmier dont l’affectation à un établissement actif a été vérifiée peut effectuer l’accueil et consulter en lecture seule les dossiers autorisés de patients pris en charge dans cet établissement. Sans rattachement, il reste limité aux notifications. Le secrétariat effectue l’accueil sans consulter les dossiers médicaux. Ces rôles ne disposent pas d’essai d’abonnement. Les comptes médecins et établissements exigent un établissement déjà créé sur la plateforme. Le nouveau parcours n’est pas validé pour des données réelles sans audit et validation juridique ; voir [ses limites et prérequis](docs/SECURITE_CLOISONNEMENT.md).

Les espaces professionnels et le rôle de secrétariat sont décrits dans [la documentation dédiée](docs/ESPACES_PROFESSIONNELS.md), notamment les permissions et la vérification des créneaux avant migration.
