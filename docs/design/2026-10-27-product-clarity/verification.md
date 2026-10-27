# Parcours et configuration réels — 27 octobre 2026

Demande : rendre la landing plus attirante, surtout sa simulation trop verbeuse ; supprimer les choix trompeurs de source, type de séance et gabarit ; utiliser les structures réelles ; permettre un compte rendu Word/PDF comme référence. Le compte rendu reste le résultat principal, sans ajouter de catalogue de documents sans usage validé.

## Changements

- Simulation : trois scènes Source → Décision → Action, une action primaire par scène. Le contexte reste visible, les détails et l’historique se déplient à la demande. Amendement, V2, validation, affectation, échéance et progression restent des états locaux réels.
- Accueil : retrait des réunions à venir sans fonction de programmation et du doublon Nouvelle séance. Enregistrer/Importer restent dans la barre supérieure ; les dossiers à relire et actions constituent les suites proposées.
- Import/enregistrement : aucun catalogue fixe Cabinet/CASEM/CODIR. Le choix du modèle vient des modèles actifs de l’organisation. Le compte rendu standard est disponible sans modèle personnalisé. La plateforme d’origine n’est plus demandée comme si elle ouvrait une intégration.
- Utilisateurs : structure initiale créée uniquement si renseignée ; aucune direction fictive inventée. Source active et propre à l’organisation, état vide/chargement/erreur explicite, création d’une structure proposée. Un directeur ne peut pas attribuer le rôle super administrateur.
- Modèles : import Word/PDF ou structure rédigée, nom et consignes, stockage privé, référence téléchargeable avec son vrai format. Les champs canoniques API sont affichés. Le choix est transmis lors de l’import ou de l’enregistrement.

## Preuves

`npm run lint`, `npm run build:all` et revue indépendante passent. Suite complète : 78 tests, 77 réussis, aucun échec, un test PostgreSQL ignoré faute d’URL de test dédiée. Tests ajoutés : absence de structure inventée, refus d’affectation étrangère/inactive, restrictions de rôle, téléchargement PDF fidèle, modèle actif/tenant ; test S3 étendu pour vérifier les octets du modèle et les consignes reçus sur l’intake initial et le retraitement, ainsi que le nettoyage temporaire.

Recette gstack browse : simulation V1 → amendement → V2 → validation lecture seule → responsable modifié → action terminée ; mobile375 sans débordement. Organisation de test sans structure : sélecteur désactivé et aide correcte. Modèle PDF créé dans le formulaire, confirmé puis présent dans l’import et l’enregistrement. Les données et noms visibles dans les captures sont fictifs.

## Contrat n8n à raccorder

Le transfert multipart contient désormais `template_file` (binaire Word/PDF ou structure Markdown), `template_name`, `template_mime_type` et `template_description`. Sur S3, `template_url` est une URL signée de 15 minutes ; une clé privée n’est jamais présentée comme une URL publique. Le workflow doit exploiter le fichier et les consignes pour produire la présentation retenue. Le test utilise un récepteur HTTP contrôlé : la génération réelle dans le workflow fournisseur n’a pas été exécutée. Un PDF de référence ne garantit pas une reproduction identique de sa mise en page. L’éditeur WYSIWYG et la recette complète n8n restent des lots distincts.
