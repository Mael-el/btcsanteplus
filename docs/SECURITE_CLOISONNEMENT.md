# Cloisonnement : état et limites

Ces modifications sont une première réduction de risques, **pas un audit complet ni une validation pour des données de santé réelles**. Ne pas les déployer automatiquement sur la production : la migration nécessite une préparation et une confirmation explicite distincte avant toute action sur les données réelles.

## Mesures incluses

- Les API de dossier, d'export et de téléchargement de documents contrôlent l'établissement et le consentement. Les professionnels ne voient que les dossiers et ordonnances créés dans leur établissement ; le patient conserve l'accès à l'ensemble de ses données.
- Un document est accessible à un professionnel uniquement si l'autorisation inclut les documents et si son établissement est connu et correspond à celui du professionnel. Le chargement du tableau de bord respecte également ces restrictions. Un accord nominatif pour un médecin ne vaut pas accord pour le compte de l’établissement.
- La recherche par un médecin ou établissement exige le NPI complet et ne renvoie que l'identité minimale ; le NPI ne donne pas accès au dossier. L'administration conserve la recherche administrative.
- La modification clinique nécessite une autorisation de modification ; les modifications d'un compte rendu d'un autre établissement sont refusées.
- La modification d'une permission ne réactive plus implicitement la permission documents. Une décision de consentement doit être explicite et la mise à jour refuse une demande expirée, déjà traitée ou révoquée.
- La réinitialisation limite les essais par compte, indépendamment du code, de l'IP et du choix e-mail/téléphone. L'utilisation du code, le changement de mot de passe et la révocation des sessions sont transactionnels.
- Le motif et le type de rendez-vous n'étant pas des champs nécessairement administratifs, ils sont masqués sans prise en charge autorisée ; les intitulés de facture peuvent aussi contenir des motifs. Les champs libres du journal et les motifs de consentement ne sont plus exposés dans les exports administratifs. Le motif de rendez-vous n'est plus envoyé dans le tableau de bord de l'administration ni dans les rapports PDF administratifs ; dans le tableau de bord médecin/établissement il est masqué sans prise en charge autorisée. Les rendez-vous et leur identité administrative peuvent toutefois rester visibles pour l’agenda de l’établissement.

## Migration et données historiques

`0016_familiar_ghost_rider.sql` initialise à faux la vérification d’accès clinique pour tous les comptes existants : les infirmiers anciennement rattachés restent limités aux notifications jusqu’à une vérification explicite par un administrateur.

`0015_goofy_bill_hollister.sql` crée la table des prises en charge sans en créer automatiquement pour les patients existants : sans prise en charge active et autorisée, les professionnels perdent l’accès, même si des accords ou rendez-vous antérieurs existent. Cette restriction doit être explicitement anticipée avant toute mise en production.

`0014_faulty_luke_cage.sql` ajoute `medical_documents.hospital_id`, nullable, sans modifier les documents historiques. Les nouveaux documents reçoivent l'établissement du médecin au moment du dépôt. Les documents historiques sans établissement sont volontairement **invisibles aux professionnels**, mais restent accessibles au patient propriétaire. Ne pas déduire automatiquement l'établissement depuis le rattachement actuel du médecin : il a pu changer depuis l'enregistrement. Tout rattachement de documents historiques doit être vérifié au cas par cas, avec procédure approuvée et sauvegarde restaurable.

Le nouveau code nécessite ces colonnes et la nouvelle table. Un déploiement du code avant la migration peut provoquer des erreurs et une migration seule n'active pas les nouveaux contrôles ; prévoir un déploiement coordonné avec interruption/accès restreint. Ne pas utiliser une prévisualisation connectée à la base réelle. Aucun de ces changements n'a été appliqué à la production par cette session.

## Travail encore nécessaire

- Le patient peut autoriser directement un établissement depuis son compte, avec choix des documents ; l’accueil peut aussi enregistrer une prise en charge et un accord assisté pour un compte patient déjà activé : l’identité et l’accord sont attestés par le personnel, non vérifiés techniquement de manière indépendante. Les médecins et infirmiers rattachés peuvent consulter en fonction de cet accord, les infirmiers en lecture seule ; les pharmaciens et sages-femmes restent limités aux notifications. La prise en charge active et autorisée est obligatoire, même si un accord nominatif plus ancien existe.
- Décider si l'accueil peut créer un nouveau compte patient ou uniquement retrouver un compte existant ; préciser la vérification d'identité, la preuve de l'accord assisté, sa durée, la révocation et le traitement des urgences avec un expert juridique et les soignants.
- Auditer toutes les autres API, exports, informations administratives et chemins de consentement ; la limitation de la recherche par NPI ne prouve pas l'absence d'énumération. Évaluer le risque de déni de service lié au verrouillage temporaire de récupération par compte et la confiance dans les en-têtes IP du proxy.
- Renforcer l'authentification, en particulier MFA pour les comptes sensibles, et réduire l'exposition des sessions à JavaScript ; revoir la politique CSP. Vérifier les données et paramètres envoyés à tout fournisseur d'IA externe, y compris les conditions de son offre gratuite.
- Effectuer des tests de sécurité approfondis avec comptes fictifs, puis un audit indépendant et une validation juridique avant d'utiliser des données de santé réelles. Les tests actuels ne prouvent pas l'absence de toutes les failles ni la conformité réglementaire.

## Tests sur environnement isolé uniquement

Les scripts `scripts/test-admissions.mjs`, `scripts/test-hospital-isolation.mjs` et `scripts/test-password-reset-security.mjs` refusent les bases non locales ou n'étant pas nommées `sante_test`. Ils modifient et nettoient des données fictives : ne jamais les adapter pour la production. Les tests couvrent aussi l’accord direct, son expiration, la désactivation de l’établissement et les dossiers d’un médecin transféré ; les tests existants des rôles professionnels et du secrétariat restent utiles. Les interfaces n’ont pas encore été validées par un test navigateur ou un essai d’utilisabilité.
