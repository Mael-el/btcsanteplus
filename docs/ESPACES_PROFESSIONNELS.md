# Espaces professionnels et secrétariat

## Principes d'interface

Les accueils médecin, établissement et administration donnent la priorité aux tâches existantes : agenda, consultation, patients autorisés, gestion des ressources ou demandes à traiter. Les rubriques secondaires sont regroupées mais restent accessibles. Les listes et compteurs affichés ne portent que sur les données chargées : ce ne sont pas des tableaux de bord exhaustifs ni des indicateurs en temps réel.

Les pharmaciens et sages-femmes restent limités à la connexion et aux notifications. Un infirmier dont l'identité, la profession et l'affectation ont été explicitement vérifiées par un administrateur peut consulter en lecture seule les dossiers autorisés des patients pris en charge dans son établissement ; un infirmier sans rattachement reste limité aux notifications. Aucun de ces rôles ne prescrit ni ne modifie les données cliniques. L'espace secrétariat est distinct (ci-dessous).

Références d'inspiration, sans revendication d'équivalence, de conformité ou de validation clinique : [NHS England Digital, démarche centrée sur l'utilisateur](https://digital.nhs.uk/blog/transformation-blog/2017/how-we-do-user-centred-design-for-citizen-facing-services---part-1/), [Bahmni, services cliniques](https://www.bahmni.org/clinical-services) et [OpenMRS, présentation du dossier patient](https://guide.openmrs.org/collecting-data/the-patient-dashboard-in-depth/). Les choix retenus privilégient les parcours propres à chaque rôle, la lisibilité, la séparation des données et les limites explicites plutôt que la multiplication des fonctions. Les tests automatisés ne remplacent pas des observations et des tests d'utilisabilité avec les professionnels et un examen de sécurité clinique avant déploiement.

## Secrétariat médical

Une demande d'accès choisit « Secrétariat médical » et indique l'établissement. L'administration doit vérifier l'identité et l'affectation ; l'approbation exige une correspondance exacte, unique et active avec un établissement du réseau. Un mot de passe temporaire est remis selon la procédure habituelle. Le compte ne crée pas d'essai payant et sa session est limitée à 12 heures.

L'agenda expose au maximum 200 rendez-vous récents ou futurs de l'établissement, avec seulement nom, NPI si disponible, médecin, date et statut, sans motif médical. Le secrétariat peut déplacer ou annuler un rendez-vous confirmé futur de son établissement. Chaque action est journalisée, et une notification interne est enregistrée pour le patient et le médecin ; un push générique est tenté si configuré. Le secrétariat ne peut ni créer un rendez-vous, ni modifier les dossiers, ni accéder aux ordonnances ou autres données cliniques. Il peut enregistrer une prise en charge et attester l'accord du patient selon la procédure ci-dessous. La création reste réservée au patient dans le parcours existant avec son accord explicite. En cas de déplacement ou annulation, le consentement existant n'est ni prolongé ni révoqué automatiquement ; le patient peut gérer ses droits dans son espace.

Une contrainte empêche deux rendez-vous non annulés du même médecin à la **même heure exacte**. Elle ne connaît ni la durée des consultations, ni les absences ou disponibilités réelles : confirmer les horaires avec le médecin et le patient. Les tests se font sur une base locale isolée : `ALLOW_ISOLATED_TEST_WRITES=yes TEST_DATABASE_URL=... TEST_BASE_URL=... npm run test:secretary`.

## Accord direct du patient

Dans « Confidentialité & accès », le patient connecté peut choisir un établissement actif et confirmer explicitement une prise en charge et un accès de consultation pendant 30 jours. Il choisit séparément si les documents de cet établissement sont consultables. L'accord est révocable ; il ne donne pas de droit de modification par défaut et n'ouvre pas les données des autres établissements. Un accord nominatif médecin distinct peut accorder des permissions supplémentaires pendant sa propre durée, mais ne remplace pas une prise en charge active. La clôture ou la révocation de l'accord de prise en charge met fin à l'accès professionnel associé, même si un accord nominatif existe. Un nouvel accord de prise en charge pourra néanmoins rendre à nouveau effectifs d'autres accords encore valides : le patient doit les consulter et les révoquer séparément s'il le souhaite.

## Prise en charge et accord assisté

Le secrétariat ou un infirmier rattaché recherche un compte patient déjà activé par NPI complet. Après vérification de l'identité en personne et explication de la portée, il atteste séparément que l'identité a été vérifiée et que le patient a donné son accord explicite. L'accord autorise la consultation et les documents de cet établissement pendant 30 jours, sans modification clinique par défaut. Une notification interne est envoyée au patient ; son retrait depuis Confidentialité & accès ou la clôture de la prise en charge interrompt l'accès lié à cet établissement. Un accord nominatif antérieur ne contourne pas cette condition. Les médecins peuvent modifier uniquement si une permission distincte les y autorise ; les infirmiers restent en lecture seule. Les patients gardent l'accès à leurs propres données.

L'attestation est une déclaration du professionnel, **pas une preuve technique indépendante de l'identité ou de l'accord**. Le contrôle de l'identité, les preuves à conserver, le consentement assisté, sa durée, les urgences et les modalités d'accès pour les personnes sans compte doivent être validés par les responsables médicaux et juridiques avant utilisation réelle. Aucune création de compte n'est faite à l'accueil. Tous les comptes infirmiers existants restent sans accès clinique par défaut, même si un établissement est déjà renseigné. Un administrateur doit utiliser « Vérifier accès infirmier » dans Utilisateurs après vérification de l’identité, de la profession et de l’affectation ; ce droit peut être retiré et sa modification révoque les sessions du compte. Les accords ou rendez-vous historiques ne créent pas automatiquement une prise en charge : les accès professionnels peuvent donc être temporairement bloqués après déploiement, jusqu'à un enregistrement approprié.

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
