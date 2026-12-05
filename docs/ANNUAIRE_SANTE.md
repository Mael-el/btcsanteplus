# Annuaire public de santé au Bénin

L'annuaire `/annuaire` présente les données importées dans `health_facility_listings`, sans les transformer en partenaires, comptes professionnels, calendriers de garde ou services réservables. L'accès est public. Les coordonnées manquantes restent vides et les activités et horaires doivent être confirmés auprès des structures. Un professionnel est enregistré séparément d'un utilisateur de la plateforme, sans création de compte ni accès médical.

## Données cartographiques fournies

`data/benin-health-osm-2025.geojson` contient l'extrait ponctuel OpenStreetMap/HOT du Bénin conservé par [KHobbs3/radio-reach, révision du 4 février 2025](https://github.com/KHobbs3/radio-reach/blob/860d84afe83b328ae9ab176e266cfb64a946257f/pre-process/ii.%20health-facilities/HDX/benin/hotosm_ben_health_facilities_points_geojson.geojson). Source : contributeurs OpenStreetMap, export HOT/HDX, [licence ODbL-1.0](https://www.openstreetmap.org/copyright). Copie versionnée le 4 février 2025 ; la date exacte du relevé est inconnue. Données anciennes et incomplètes, sans numéro de téléphone dans cet extrait. Ne pas le présenter comme registre officiel ni comme liste exhaustive.

Après vérification de la destination de la base et sauvegarde si nécessaire, import manuel facultatif :

```sh
DATABASE_URL='postgresql://…' npm run db:import:health-facilities:file -- --file=data/benin-health-osm-2025.geojson
```

L'import utilise les identifiants OSM et ne supprime pas les autres sources. Il ne crée pas de comptes ni de professionnels. La ville n'est pas déduite des coordonnées. Le script vérifie l'empreinte du fichier et refuse tout autre instantané afin d'éviter une attribution ou une date erronée. `db:import:health-facilities` est un autre import réseau qui peut supprimer les anciens lieux OSM et doit être examiné avant utilisation ; une fiche liée à un professionnel bloque sa suppression.

## Listes complémentaires

Préparer un fichier JSON à partir d'une liste que l'utilisateur a le droit de publier. Vérifier manuellement la source et la date, la permission de publication des noms, l'affectation actuelle de chaque professionnel et les numéros **professionnels publics**. Ne pas importer d'e-mail ni de téléphone personnel. Les champs absents restent `null`. L'application ne vérifie pas automatiquement les déclarations du fichier. Une source officielle ne garantit pas nécessairement qu'une affectation soit à jour. Aucun vrai fichier nominatif ne doit être committé dans le dépôt.

Structure attendue (exemples fictifs, à remplacer ; ne pas importer comme données réelles) :

```json
{
  "facilities": [{
    "sourceId": "custom:exemple-structure-1",
    "name": "Structure fictive",
    "kind": "facility",
    "category": "laboratory",
    "city": null,
    "locality": null,
    "address": null,
    "publicPhone": null,
    "openingHours": null,
    "latitude": null,
    "longitude": null,
    "sourceName": "Source fictive",
    "sourceUrl": "https://example.org/structure",
    "sourceLicense": "Autorisation de publication à vérifier",
    "sourceDate": "2025-01-01",
    "publicationAuthorized": true
  }],
  "professionals": [{
    "sourceId": "custom:exemple-professionnel-1",
    "facilitySourceId": "custom:exemple-structure-1",
    "fullName": "Personne fictive",
    "profession": "nurse",
    "specialty": null,
    "publicPhone": null,
    "sourceName": "Source fictive",
    "sourceUrl": "https://example.org/professionnel",
    "confirmedOn": "2025-01-01",
    "publicationAuthorized": true,
    "affiliationConfirmed": true
  }]
}
```

`kind` : `facility` ou `pharmacy`. Pour les laboratoires utiliser `kind: facility`, `category: laboratory`. Profession : `doctor`, `nurse`, `pharmacist`, `midwife` ou `laboratory`. Les coordonnées doivent être toutes deux présentes ou toutes deux absentes. Les sources fournies ont un identifiant stable préfixé `custom:` ; `facilitySourceId` peut aussi référencer un identifiant OSM existant tel que `node/123`. Il faut une URL HTTPS de provenance, une date non future et une autorisation explicite ; chaque professionnel exige également une affectation confirmée. La date de confirmation doit être revue périodiquement et mise à jour lors d'un changement. Le retrait ou la correction se fait par un administrateur de la base : il n'y a pas encore d'interface d'administration dédiée.

Validation sans accès à la base et sans écriture :

```sh
npm run db:import:directory -- --file=/chemin/vers/liste.json
```

Après contrôle manuel de la source, des droits de publication, de la base ciblée et de la sauvegarde, écriture explicite et transactionnelle :

```sh
ALLOW_DIRECTORY_IMPORT=yes MIGRATION_DATABASE_URL='postgresql://…' npm run db:import:directory -- --file=/chemin/vers/liste.json --apply
```

Le rôle de migration est nécessaire pour écrire les professionnels ; le rôle applicatif ne possède qu'un droit de lecture. Une erreur annule tout le lot. Réimporter un même identifiant met à jour sa fiche ; aucune ligne absente du fichier n'est supprimée. Il faut une procédure de retrait et de mise à jour régulière avant une exploitation en production.
