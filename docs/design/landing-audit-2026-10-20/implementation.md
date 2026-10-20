# Réalisation · parcours public REUNItool

Le 20 octobre 2026, l’utilisateur a demandé la réalisation du plan et ajouté une démonstration de parcours inspirée du principe observé sur devin.ai. L’identité choisie pour cette première version est « dossier de séance » : papier, encre verte et titrage éditorial. Le mandat inclut landing, hero, connexion et inscription.

## Périmètre de la version

- Hero avec une composition documentaire en CSS, une profondeur discrète et une entrée vers le parcours. Pas de bibliothèque 3D : aucune fonction ne le nécessite.
- Démonstration locale à quatre étapes : échange → compte rendu modifiable → validation → action avec changement de statut. Données fictives explicites, sans requête métier ni faux audio.
- Connexion repensée et inscription à deux étapes avec champs facultatifs accessibles, contrat API conservé et erreurs près des champs.
- Destinations publiques `#connexion` et `#inscription` compatibles avec l’hébergement SPA actuel, rechargement et historique navigateur.
- Styles limités à `.public-site`, polices locales avec licences et thème sombre.

## Décisions d’exécution

- Les coordonnées de l’éditeur et le contact ne sont pas connus. Aucun faux contact, engagement d’hébergement ou lien juridique vide n’est inventé.
- Le simulateur est une présentation interactive simplifiée, pas l’application authentifiée ni une preuve de traitement audio.
- Les mots de passe ne sont conservés qu’en mémoire pendant les étapes du formulaire. Une navigation explicite vers un autre écran les efface ; aucun stockage de brouillon d’identifiants n’est ajouté.
- BMAD est mentionné par l’utilisateur comme outil possible. Le dépôt contient sa configuration, mais aucun skill BMAD actif n’est exposé dans le catalogue de cette session. Le travail suit le brief validé et les principes Superpowers de vérification ; aucune story ou statut de sprint BMAD n’est modifié.

## Vérification finale

- `npm run lint` : succès, TypeScript sans erreur.
- `npm run build` : succès ; bundle applicatif 482,51 Ko, 121,95 Ko gzip, CSS 112,63 Ko, 19,63 Ko gzip. Ces tailles incluent l’application existante, pas uniquement la landing.
- `npm test` : 56 tests réussis, 0 échec.
- Navigation vérifiée avec `/browse` : menu 320 px, étapes du simulateur, modification propagée, validation, changement de statut et réinitialisation. Aucune requête réseau pendant les interactions de simulation après remise à zéro du journal réseau.
- Connexion et création d’organisation testées contre une API locale avec données isolées dans `/tmp/reunitool-public-browser-test` et authentification de développement désactivée. Création 201, connexion réussie, mauvais identifiants refusés, puis déconnexion. Cela vérifie le contrat avec le backend en mode local/fallback ; ce n’est pas une validation PostgreSQL RLS ou d’un déploiement de production.
- Champs facultatifs et informations du compte conservés lors d’un retour entre les deux étapes. Mot de passe court et confirmation différente bloqués, messages visibles sur mobile et focus sur le premier champ invalide.
- Connexion/inscription restent sur le bon écran après rechargement, retour et avance du navigateur. Labels associés : 1 par champ vérifié ; champs mobiles de 53 px de hauteur et 16 px de texte.
- Landing sans débordement horizontal observé à 320, 375, 768, 1024 et 1440 px. Connexion et première étape d’inscription vérifiées à 320 px ; les deux étapes à 375 px. Modes clair et sombre inspectés sur les trois écrans.

La revue indépendante a identifié un conflit entre le lien d’évitement et le fragment de navigation. Reproduit : le clic ramenait à la landing et perdait le formulaire. Corrigé : il dirige maintenant le focus sur le formulaire sans changer le fragment ni effacer les valeurs, comportement revérifié. Le débordement d’une longue référence sans espaces dans le simulateur a aussi été corrigé et vérifié à 375 px.

Les captures et le compte rendu de livraison se trouvent dans [le dossier de réalisation](../public-redesign-2026-10-20/verification.md). Les fichiers de l’audit initial restent la référence avant refonte. Aucun test utilisateur de la cible ni audit exhaustif au lecteur d’écran n’est revendiqué.
