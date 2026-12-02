# Analyse du codebase — BTCsanté+ Bénin

**Date de l'analyse** : 15 novembre 2026  
**Répertoire** : `/home/aizen/Documents/sa-arena-62d1201a-sa`  
**Langue du projet** : français (UI, messages d'erreur, contraintes de base, documentation)

---

## 1. Présentation générale

**BTCsanté+ Bénin** est une plateforme numérique de coordination des soins qui relie patients, médecins, établissements de santé et administrateurs autour d'un dossier médical unique.

- **Framework** : Next.js 16.4.4 (App Router)
- **UI** : React 19.2.6
- **Styling** : Tailwind CSS 4.1.17
- **Langage** : TypeScript 5.9.3
- **Base de données** : PostgreSQL via Drizzle ORM 0.45.2
- **Hachage de mots de passe** : bcryptjs 3.0.3
- **Validation** : Zod 4.6.7
- **Emails** : nodemailer (+ googleapis optionnel)
- **PDF** : pdf-lib 1.17.7
- **QR codes** : qrcode.react
- **Icônes** : lucide-react

**Principe fondamental (README)** : Aucun mode démonstration, aucun compte de démonstration, aucune donnée fictive. La base est vide à l'exception d'un unique compte administrateur. Les données de santé réelles ne doivent pas être intégrées avant validation APDP / loi 2017-20, audit de sécurité indépendant, etc.

---

## 2. Arborescence des sources

```
src/
├── app/                 # Next.js App Router (pages + API routes)
│   ├── espace/          # Espace patient connecté (shell serveur)
│   ├── actualites/      # Actualités
│   ├── connexion/       # Page de connexion
│   ├── inscription/     # Inscription patient publique
│   ├── mot-de-passe-oublie/
│   ├── reinitialiser/
│   ├── confidentialite/ # Centre de confidentialité / droits
│   ├── contact/
│   ├── api/             # Routes API
│   ├── layout.tsx       # Layout racine (thème, raccourcis AYABA)
│   ├── globals.css      # Variables CSS + thème sombre
│   └── page.tsx         # Page d'accueil publique
├── components/          # Composants React
│   ├── dashboard-app.tsx   # Shell de l'espace connecté
│   ├── admin-pages.tsx     # Pages administrateur
│   ├── doctor-pages.tsx    # Pages médecin
│   ├── hospital-pages.tsx  # Pages établissement
│   ├── patient-pages.tsx   # Pages patient
│   ├── ayaba-assistant.tsx # Widget AYABA (assistant)
│   ├── shared.tsx          # Primitives UI partagées
│   ├── auth-forms.tsx      # Formulaires d'authentification
│   ├── auth-modal.tsx
│   ├── theme-toggle.tsx    # Sélecteur de thème clair/sombre/système
│   ├── site-shortcuts.tsx  # Raccourcis publics (AYABA, thème)
│   └── ... (searchable-select, skeleton, welcome-screen, identity-search, news-page, privacy-center, public-landing, public-shortcuts)
├── db/
│   ├── index.ts        # Pool Drizzle/pg (TLS forcé en distant)
│   └── schema.ts       # Schéma complet (21 tables)
└── lib/
    ├── auth.ts         # Gestion des sessions (cookie + header x-sante-session)
    ├── security.ts     # Vérification same-origin (CSRF), rate limiting
    ├── consents.ts     # Logique d'autorisation par consentement de soins
    ├── passwords.ts    # Vérification de force des mots de passe (anti-dictionnaire)
    ├── crypto.ts       # Chiffrement AES-256-GCM (documents médicaux)
    ├── mailer.ts       # Emails transactionnels (reset, invitation, alerte sécurité)
    ├── ayaba-knowledge.ts # Base de connaissances locale d'AYABA (pas d'IA externe)
    ├── clinical.ts     # Vérificateur d'interactions médicamenteuses
    ├── password-reset.ts # Codes à usage unique (30 min)
    ├── session-client.js # Jeton de session côté client (sessionStorage fallback)
    └── types.ts        # Types TypeScript partagés (vues utilisateur, hôpital, etc.)
```

---

## 3. Routes API (`src/app/api/`)

| Route | Méthode | Objet | Auth requise |
|-------|---------|-------|--------------|
| `api/auth` | POST | Point d'entrée unifié : login, register, logout, logoutAll, changePassword, completePasswordChange, requestPasswordReset, resetPassword, requestAccess, me, config, demo | Session ou public (selon action) |
| `api/actions` | POST | Point d'entrée unifié pour toutes les mutations (RDV, paiements, dossiers, prescriptions, utilisateurs, hôpitaux, stocks, etc.) | Session obligatoire + contrôle de rôle |
| `api/ayaba` | POST | Assistant AYABA (Q&A) | Optionnel (sujets publics sans session) |
| `api/export` | GET | Export PDF (dossier, ordonnance, rapport) | Session + consentement de soins |
| `api/documents/[id]` | GET | Téléchargement de document médical chiffré | Session + consentement |
| `api/patient/[id]` | GET | Données d'un patient | Session + consentement |
| `api/privacy/export` | — | Export RGPD (droits des patients) | Session |
| `api/health` | GET | Health check | — |
| `api/identity/search` | — | Recherche patient par NPI (professionnels) | Session + rôle |
| `api/bootstrap` | GET | Données de bootstrap pour le shell espace | Session |
| `api/assistant` | — | Point d'entrée assistant auxiliaire | — |

Toutes les routes sont `export const dynamic = "force-dynamic"`.

---

## 4. Schéma de base de données (21 tables — `src/db/schema.ts`)

### Table `users` (utilisateurs)
Rôles : `patient`, `doctor`, `hospital`, `admin`.
Champs principaux : `full_name`, `email` (unique, lowercase), `phone` (unique), `password_hash`, `role`, `npi` (unique, format `SP-AAAA-XXXXXX`), `blood_group`, `birth_date`, `city` (défaut Cotonou), `hospital_id` (FK), `is_active`, `must_change_password`, `privacy_accepted_at`, `password_changed_at`, `created_at`.
Contraintes : rôle dans la liste, email en minuscules, groupe sanguin valide, un médecin ou un établissement doit avoir un `hospital_id`.

### Table `hospitals`
`name`, `short_name`, `city`, `address`, `phone`, `type`, `latitude`, `longitude`, `beds_total`, `beds_occupied`, `is_active`.
Contraintes : lits occupés ≤ lits totaux, coordonnées géographiques valides.

### Table `doctors`
Lien user ↔ hôpital, `specialty`, `license_number` (unique), `status` (`actif`/`suspendu`/`inactif`), `years_experience`.

### Table `appointments`
`patient_id`, `doctor_id`, `hospital_id`, `scheduled_at`, `reason`, `type`, `status` (`confirmé`/`terminé`/`annulé`), `created_at`.

### Table `medical_records`
`patient_id`, `doctor_id`, `hospital_id`, `category`, `title`, `description`, `details`, `updated_by_user_id` (qui a modifié), `updated_at`, `revision` (numéro de révision), `recorded_at`.

### Table `prescriptions`
`patient_id`, `doctor_id`, `hospital_id`, `diagnosis`, `medications` (JSONB array), `notes`, `created_at`.

### Table `payments`
`patient_id`, `hospital_id`, `appointment_id`, `title`, `amount` (FCFA), `provider`, `status` (`en attente`/`payé`/`annulé`/`remboursé`), `reference`, `created_at`.

### Table `notifications`
`user_id`, `title`, `message`, `category`, `is_read`, `created_at`.

### Table `blood_donations`
`patient_id`, `hospital_id`, `status` (`planifié`/`effectué`/`annulé`), `donated_at`.

### Table `stock_items`
Stock hospitalier : `hospital_id`, `name`, `category`, `quantity`, `min_quantity`, `unit`, `price`, `expiry_date`.

### Table `hospital_services`
`hospital_id`, `name`, `beds_total`, `beds_occupied`, `equipment`.

### Table `access_requests`
Demandes d'accès professionnel (médecin/établissement) en attente de validation admin.

### Table `audit_logs`
Journal d'audit append-only : `user_id` (nullable, conservé après suppression de compte), `action`, `resource`, `details`, `created_at`.

### Table `pharmacies`
Annuaire des pharmacies (nom, ville, adresse, téléphone, coordonnées, horaires).

### Table `health_facility_listings`
Listings importés d'OpenStreetMap (HOT/HDX Bénin) avec attribution de la source (licence ODbL, date de snapshot, URL source).

### Table `purchase_orders`
Commandes fournisseur des établissements.

### Table `blood_stocks`
Stocks de sang par groupe sanguin et hôpital.

### Table `medical_documents`
Documents médicaux : `patient_id`, `doctor_id`, `title`, `category`, `file_name`, `mime_type`, `data` (chiffré), `created_at`.

### Table `platform_settings`
Clé/valeur de configuration (ex. `registrations_open`).

### Table `sessions`
Jeton de session haché (SHA-256), `user_id`, `expires_at`, `revoked_at`.

### Table `care_consents`
Consentements de soins : `patient_id`, `doctor_id`, `hospital_id`, `purpose`, `source`, `can_view`, `can_modify`, `can_view_documents` (droits indépendants), `status`, `expires_at`, `revoked_at`.

### Table `rate_limits`
Limitation de débit par clé (IP + identité).

### Table `privacy_requests`
Demandes RGPD : accès, rectification, effacement, opposition.

### Table `password_resets`
Codes de réinitialisation à usage unique (30 min), `requested_via` (`auto` ou `admin`).

---

### Historique des migrations (`drizzle/`)
1. `0000_initial.sql` — schéma de base complet
2. `0001_password_resets.sql` — table des réinitialisations de mot de passe
3. `0002_health_facility_listings.sql` — listings OSM
4. `0003_remove_two_factor_authentication.sql` — suppression de la 2FA
5. `0004_short_banshee.sql` — migration mineure

---

## 5. Authentification et sessions (`src/lib/auth.ts`)

### Architecture des sessions
- Les sessions sont des lignes en base (`sessions` table) avec token haché (SHA-256), date d'expiration et révocation.
- **TTL** : 12 heures pour les rôles privilégiés (doctor, hospital, admin), 7 jours pour les patients.
- Cookie `sante_session` : `httpOnly`, `SameSite=strict` en production. En développement, adaptation au contexte iframe (prévisualisation Arena) : `SameSite=none; Secure` sous HTTPS, `SameSite=lax` en HTTP simple.
- **Header `x-sante-session`** : canal alternatif pour les iframes cross-origin où le navigateur bloque les cookies tiers. Le token est aléatoire (32 octets), haché en base, révocable et à durée limitée. Ce header est de nature CORS (non simple), donc non forgable par un site tiers.
- `getSessionUser()` valide : hash du token, non-révocation, non-expiration, `is_active`, et `must_change_password`.

### Jeton signé pour changement de mot de passe initial
`createSignedToken` / `verifySignedToken` (HMAC-SHA256, comparaison à temps constant `timingSafeEqual`), TTL 5 minutes, purpose `"password-change"`.

### Actions auth (`api/auth/route.ts`)
- `register` — inscription patient (nécessite `registrations_open = true` dans `platform_settings`)
- `login` — connexion email/téléphone + mot de passe
- `logout` / `logoutAll` — déconnexion simple ou globale
- `changePassword` — changement authentifié
- `completePasswordChange` — activation du compte après mot de passe temporaire
- `requestPasswordReset` / `resetPassword` — parcours oublié de mot de passe (code 30 min)
- `requestAccess` — demande d'accès professionnel (en attente admin)
- `me` — utilisateur courant
- `config` — configuration publique (inscriptions ouvertes ?)
- `demo` — toujours refusé (403, mode démo désactivé)

Toutes les mutations sont protégées par `sameOrigin()` (CSRF) et par des limites de débit par action.

---

## 6. Modèle d'autorisation

### Contrôle basé sur les rôles
Chaque action dans `api/actions/route.ts` vérifie `user.role` contre les rôles autorisés :
- **Patient uniquement** : `bookAppointment`, `rescheduleAppointment`, `cancelAppointment`, `planDonation`, `updateProfile`
- **Médecin uniquement** : `saveConsultation`
- **Hôpital ou admin** : `recordPayment`, `addStock`, `adjustStock`, `addService`, `updateService`, `createOrder`, `updateOrder`, `updateBloodStock`, `requestDoctor`, `createInvoice`
- **Admin uniquement** : `reviewAccess`, `issuePasswordReset`, `toggleUser`, `setDoctorStatus`, `updateHospital`, `toggleHospital`, `deleteAccount`, `sendNotification`, `createHospital`, `createUser`

### Consentements de soins (`consents.ts`)
Un professionnel ne peut consulter ou modifier le dossier d'un patient que si celui-ci lui a accordé un consentement actif, non expiré, non révoqué :
- `can_view` et `can_modify` sont **deux droits indépendants**
- Le patient peut révoquer à tout moment (effet immédiat)
- Le consentement peut exister avec un statut `en attente` (demande professionnelle, pas encore accordée)
- Le serveur re-vérifie le consentement à **chaque écriture**

### Scopage hospitalier et médical
- Les actions d'hôpital vérifient `payment.hospitalId === user.hospitalId` etc.
- Un docteur ne peut modifier que ses propres rendez-vous (`updateAppointment` vérifie `doctor.id === appointment.doctorId`)

### Contraintes admin
- Un admin ne peut pas supprimer son propre compte
- Un admin ne peut pas supprimer un compte portant des données cliniques ou financières (doit désactiver)
- Les logs d'audit sont détachés (`userId → NULL`) plutôt que supprimés lors de la suppression d'un compte

---

## 7. Fonctionnalités par rôle

### Patient (auto-inscription)
- Inscription : nom, email, téléphone, mot de passe (≥12 car., lettres et chiffres, anti-dictionnaire, confirmation), groupe sanguin, date de naissance, ville, consentement RGPD obligatoire (loi 2017-20)
- Rôle strictement forcé à `patient`, NPI généré automatiquement (`SP-YYYY-XXXXXX`)
- Tableau de bord : prochain RDV, rappels, métriques, carte d'identité BTCsanté+ avec QR code téléchargeable
- Profil : modification de email/téléphone (unicité en base), ville, groupe sanguin, date de naissance
- Rendez-vous : prise de RDV (choix établissement + praticien, nécessite consentement explicite), reprogrammation, annulation, détection de conflit de créneau
- Dossier médical : observations, antécédents, vaccinations, constantes
- Ordonnances : détail complet avec téléchargement PDF officiel
- Résultats d'examens : fichiers chiffrés en base, téléchargement direct
- Historique & suivi médical : chronologie unifiée
- Notifications : alertes RDV et sécurité
- Paramètres & sécurité : changement de mot de passe, déconnexion des autres appareils, déconnexion globale, accessibilité (grande police, synthèse vocale), mode hors ligne

### Médecin
- Enregistre consultations (diagnostic, constantes, notes) → crée `medical_records` (nouvelle révision) et `prescriptions`
- Vérificateur d'interactions médicamenteuses (`checkInteractions`), à reconnaître explicitement avant validation
- Agenda : confirmer, terminer, annuler des rendez-vous
- Recherche patient par NPI, demande d'accès au dossier (patient doit approuver)

### Établissement (compte hôpital)
- Crée des factures/paiements (enregistre les paiements réellement encaissés avec moyen de paiement et référence)
- Gestion du stock (ajout/ajustement), services et lits, bons de commande, stocks de sang
- Demande de création de compte médecin pour son établissement

### Administrateur
- Crée hôpitaux et comptes liés (mot de passe temporaire généré, affichage unique, envoi email possible)
- Crée tout rôle utilisateur ; valide/refuse les demandes d'accès professionnelles
- Active/désactive comptes et établissements ; suspend médecins (révoque les sessions)
- Supprime comptes (refusé si données cliniques/financières)
- Notifications en diffusion par audience (tous/patients/médecins/établissements)
- Émet des codes de réinitialisation pour tout utilisateur
- Consulte le journal d'audit (lecture seule)

---

## 8. AYABA — Assistant de plateforme

- Bouton flottant sur **toutes les pages** (y compris publiques, avant création de compte), page complète dans l'espace connecté
- **Base de connaissances locale uniquement** (`src/lib/ayaba-knowledge.ts`) — aucun appel à un modèle externe, aucune donnée de santé envoyée à un tiers
- Sujets filtrés par rôle (patient / doctor / hospital / admin) + sujets publics pour les visiteurs
- Moteur de correspondance par mots-clés et phrases exactes avec scoring ; réponse honnête ("je ne sais pas") quand aucun sujet ne correspond
- Les questions posées ne sont **pas journalisées** ; seul l'existence d'une correspondance est auditée ("Sujet reconnu : X" ou "Aucune correspondance")
- Limite : 120 questions/heure par compte, 60/heure en public
- Urgence : renvoie vers le 112 (SAMU) ; ne pose pas de diagnostic

---

## 9. Sécurité

| Contrôle | Implémentation |
|----------|----------------|
| **CSP** | `default-src 'self'`, `frame-ancestors 'none'` (prod) / `'self' https://*.e2b.app` (dev iframe), `object-src 'none'`, `connect-src 'self'` |
| **Headers de sécurité** | `X-Frame-Options: DENY` (prod), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (caméra, micro, géolocalisation, paiement désactivés), `Strict-Transport-Security` |
| **CSRF** | `sameOrigin()` sur toutes les mutations (vérifie Origin, sec-fetch-site, correspondance hôte/protocole) — ne repose pas sur SameSite |
| **Sessions** | En base, révocables, tokens hachés, TTL, `httpOnly` + header CORS-safe alternatif |
| **Rate limiting** | Par IP + identité, fenêtre glissante, limites distinctes par action (login 8/15min, register 5/heure, reset 4/heure, etc.) |
| **Mots de passe** | bcrypt (coût 12), ≥12 caractères, anti-dictionnaire (email/nom), doit différer de l'actuel, changement forcé pour les mots de passe temporaires |
| **Anti-énumération** | Réponses génériques pour login et reset de mot de passe (pas de divulgation d'existence de compte) |
| **Audit** | Toutes les actions sensibles journalisées ; append-only ; survient à la suppression de compte (détachement, pas suppression) |
| **Chiffrement** | AES-256-GCM pour les documents médicaux (`DATA_ENCRYPTION_KEY`, 64 hex) |
| **TLS** | Connexions distantes à PostgreSQL exigent `sslmode=require` avec vérification de certificat |
| **Intégrité** | Contraintes CHECK sur tous les champs critiques ; clés étrangères `ON DELETE no action` |
| **Aucun mode démo** | `action: "demo"` retourne 403 ; aucune donnée mock |

---

## 10. Scripts (`scripts/`)

| Script | Objet |
|--------|-------|
| `bootstrap-admin.mjs` | Crée le compte administrateur unique (refuse si base non vide). Exige `SESSION_SECRET` (48+ car.) et `DATA_ENCRYPTION_KEY` (64 hex). Initialise `platform_settings` (`registrations_open: true`, etc.) |
| `import-health-facilities.mjs` | Importe les établissements de santé OSM du Bénin (export HOT/HDX). Ré-exécutable, préserve l'ID OSM, la source, la licence ODbL, la date de snapshot |
| `import-health-facilities-file.mjs` | Import depuis un fichier local |
| `import-hospitals-osm.mjs` | Importe les hôpitaux/cliniques béninois cartographiés dans OSM dans la table `hospitals` |
| `maintenance-purge.mjs` | Purge nocturne des sessions expirées, codes de reset, compteurs de limitation, notifications lues anciennes. Ne touche jamais aux données médicales ni à l'audit (`--dry-run` disponible) |
| `security-smoke.mjs` | Tests de fumée : accès anonyme 401, inscription consentement/password/email refusés, démo désactivée, login invalide 401, actions 401 sans session, en-têtes de sécurité présents |
| `test-admin-auth.mjs` / `test-patient-flow.mjs` | Scripts de test de flux |
| `provision-db-roles.sql` | Rôles PostgreSQL production : `sante_migrator` (propriétaire du schéma) et `sante_app` (DML seulement, audit en ajout seul) |

---

## 11. Déploiement et documentation

- `docs/DEPLOIEMENT_VERCEL_NEON.md` — guide Vercel + Neon
- `docs/SECURITE_ET_DEPLOIEMENT.md` — sécurité et déploiement
- `docs/CONSERVATION_DES_DONNEES.md` — politique de conservation des données
- `docs/charte-graphique.svg` — charte graphique
- `Dockerfile` — conteneurisation
- `public/theme-bootstrap.js` — script anti-flash de thème (exécuté avant le premier rendu)
- `public/sw.js` — service worker

---

## 12. Variables d'environnement principales (`.env.example`)

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | URL PostgreSQL du rôle applicatif (sans droits DDL) |
| `MIGRATION_DATABASE_URL` | URL avec privilèges de migration (utilisé uniquement par `db:migrate`/`db:generate`) |
| `SESSION_SECRET` | Secret de session (≥48 caractères) |
| `DATA_ENCRYPTION_KEY` | Clé AES-256-GCM (64 caractères hexadécimaux) |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_INITIAL_PASSWORD`, `ADMIN_SUPPORT_EMAIL` | Amorçage du compte admin |
| `SMTP_HOST/PORT/SECURE/USER/PASSWORD/FROM` | Emails transactionnels (optionnel ; sans SMTP, remise manuelle par l'admin) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optionnel ; Gemini est utilisé uniquement après consentement explicite |
| `TEST_BASE_URL` | Cible des tests de fumée |

---

## 13. Commandes de vérification

```bash
npm run typecheck   # TypeScript (tsc --noEmit)
npm run lint        # ESLint
npm run build       # Build de production Next.js
node scripts/security-smoke.mjs   # Tests de fumée sécurité
npm run dev         # Serveur de développement (port 3000)
```

---

## 14. Décisions de conception notables

1. **IA externe sur consentement** : l'assistant santé conserve son analyse locale et peut appeler Gemini via Google AI Studio uniquement après consentement explicite. Le texte des symptômes est alors transmis à Google.
2. **Pas de paiement en ligne** : l'action `payBill` retourne `503`. Les hôpitaux enregistrent les paiements réellement encaissés. C'est un choix de conception délibéré pour un contexte de santé.
3. **Journal d'audit append-only** : `audit_logs.userId` est nullable et mis à `NULL` lors de la suppression d'un compte plutôt qu'en cascade, préservant la trace.
4. **Consentement d'abord pour l'accès clinique** : un médecin ne peut ouvrir un dossier ni écrire un dossier sans consentement actif accordé par le patient.
5. **Authentification consciente des iframes** : double canal cookie + header `x-sante-session` pour supporter les prévisualisations cross-origin (Arena) sans affaiblir la sécurité.
6. **Langue française** partout (UI, contraintes DB, messages d'erreur) ; `lang="fr"` sur la page racine.
7. **Données d'établissements explicitement non vérifiées** : source OSM communautaire, marquées non garanties, avec attribution ODbL.

---

*Fin de l'analyse.*