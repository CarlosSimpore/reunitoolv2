# REUNItool · Parcours produit et préparation de production

20 octobre 2026. Autorisation utilisateur : améliorer hero et simulation, auditer puis professionnaliser la plateforme connectée, traiter le backend nécessaire, créer des commits et pousser le travail. Pas de déploiement réel inclus.

## Lots et preuves attendues

- [x] Lot 1 : identité publique, authentification publique, première démonstration ; build, typecheck, 56 tests et captures. Commit `6af131b`.
- [x] Audit workspace : état vide et jeux fictifs séparés, écrans principaux et mobile375. Sidebar256 laisse119px au contenu ; faux nombres de pages, fausses validations et mutations non confirmées identifiés.
- [ ] Lot 2 : hero plus actif et démonstration en espace de travail, relecture source/document, version enregistrée, validation explicite, tâches assignables et historique local. Tests d’état et contrôles navigateur, sans appels métier.
- [ ] Lot 3 : identité unifiée dans l’espace connecté, navigation mobile accessible, hiérarchie et lisibilité, retours de sauvegarde honnêtes. Tests de régression et captures desktop/mobile/clair/sombre.
- [ ] Lot 4 : backend failclosed, rôles PostgreSQL réellement soumis à RLS, chemins d’authentification et callbacks compatibles, image et configuration de production vérifiées. Tests sur PostgreSQL jetable quand possible.
- [ ] Revue indépendante, checks complets, commits cohérents et push vérifié. Rapporter séparément tout blocage de l’hébergement, des secrets, du stockage ou du pipeline n8n.

## Contraintes

Aucune certification ni preuve d’hébergement inventée. Les démonstrations restent fictives. Aucune donnée réelle ou fichier secret n’est ajouté à Git. Le serveur de test utilise des données dans /tmp ; le mode visuel rempli utilise VITE_DATA_MODE=demo sur un port distinct. Aucun état BMAD existant n’est modifié. Les changements sont attribués par fichiers pour éviter les collisions entre les lots frontend et backend.

## État du push

Le lot initial `6af131b` a été poussé sur `origin/develop` après vérification du dépôt privé `Louiscarlos2508/reunitoolv2`, des droits ADMIN du propriétaire connecté et de la branche suivie. Les lots suivants sont soumis aux vérifications et à la revue indépendante avant leur commit/push.
