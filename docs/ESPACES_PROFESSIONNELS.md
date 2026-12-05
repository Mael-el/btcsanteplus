# Espaces professionnels et secrétariat

## Principes d'interface

Les accueils médecin, établissement et administration donnent la priorité aux tâches existantes : agenda, consultation, patients autorisés, gestion des ressources ou demandes à traiter. Les rubriques secondaires sont regroupées mais restent accessibles. Les listes et compteurs affichés ne portent que sur les données chargées : ce ne sont pas des tableaux de bord exhaustifs ni des indicateurs en temps réel.

Les rôles infirmier, pharmacien et sage-femme disposent d'un accueil et de notifications ; ils ne reçoivent ni dossier patient ni autorisation clinique. Cela ne prétend pas couvrir leurs activités métier réelles. L'espace secrétariat est distinct et limité (ci-dessous).

Références d'inspiration, sans revendication d'équivalence, de conformité ou de validation clinique : [NHS England Digital, démarche centrée sur l'utilisateur](https://digital.nhs.uk/blog/transformation-blog/2017/how-we-do-user-centred-design-for-citizen-facing-services---part-1/), [Bahmni, services cliniques](https://www.bahmni.org/clinical-services) et [OpenMRS, présentation du dossier patient](https://guide.openmrs.org/collecting-data/the-patient-dashboard-in-depth/). Les choix retenus privilégient les parcours propres à chaque rôle, la lisibilité, la séparation des données et les limites explicites plutôt que la multiplication des fonctions. Les tests automatisés ne remplacent pas des observations et des tests d'utilisabilité avec les professionnels et un examen de sécurité clinique avant déploiement.

## Secrétariat médical

Une demande d'accès choisit « Secrétariat médical » et indique l'établissement. L'administration doit vérifier l'identité et l'affectation ; l'approbation exige une correspondance exacte, unique et active avec un établissement du réseau. Un mot de passe temporaire est remis selon la procédure habituelle. Le compte ne crée pas d'essai payant et sa session est limitée à 12 heures.

L'agenda expose au maximum 200 rendez-vous récents ou futurs de l'établissement, avec seulement nom, NPI si disponible, médecin, date et statut, sans motif médical. Le secrétariat peut déplacer ou annuler un rendez-vous confirmé futur de son établissement. Chaque action est journalisée, et une notification interne est enregistrée pour le patient et le médecin ; un push générique est tenté si configuré. Le secrétariat ne peut ni créer un rendez-vous, ni modifier les dossiers ou consentements, ni accéder aux ordonnances ou autres données cliniques. La création reste réservée au patient dans le parcours existant avec son accord explicite. En cas de déplacement ou annulation, le consentement existant n'est ni prolongé ni révoqué automatiquement ; le patient peut gérer ses droits dans son espace.

Une contrainte empêche deux rendez-vous non annulés du même médecin à la **même heure exacte**. Elle ne connaît ni la durée des consultations, ni les absences ou disponibilités réelles : confirmer les horaires avec le médecin et le patient. Les tests se font sur une base locale isolée : `ALLOW_ISOLATED_TEST_WRITES=yes TEST_DATABASE_URL=... TEST_BASE_URL=... npm run test:secretary`.

## Avant toute migration sur une base existante

La migration `0013` ajoute une contrainte d'unicité ; elle échouera si des créneaux non annulés sont déjà en double. Faire une sauvegarde, exécuter la requête suivante en lecture seule, puis faire traiter chaque conflit par les personnes habilitées avant migration. Ne supprimer ou déplacer automatiquement aucun rendez-vous de production :

```sql
SELECT doctor_id, scheduled_at, count(*)
FROM appointments
WHERE status <> 'annulé'
GROUP BY doctor_id, scheduled_at
HAVING count(*) > 1;
```

Les migrations et cette modification ne sont pas déployées automatiquement. La vérification de la sécurité, du consentement, de la disponibilité réelle, des conditions locales et de l'organisation des secrétariats reste indispensable avant exploitation.
