# Palette corporate — plan d’implémentation

**Objectif :** appliquer la palette blanc, gris et bleu proposée puis autorisée par l’utilisateur.

**Architecture :** conserver les composants et comportements existants ; partager les couleurs via les tokens publics et le thème Tailwind. Séparer la couleur des textes de celle des fonds d’action pour garder des boutons lisibles en sombre.

**Stack :** CSS, Tailwind v4, React ; styles HTML du popup de l’extension.

**Référence :** [DESIGN.md](../../../DESIGN.md).

## Contraintes

- Conserver typographie, structure, textes et comportement métier.
- Couvrir pages publiques, démonstration, espace connecté et accents du popup.
- Préserver les couleurs fonctionnelles des statuts et des erreurs.
- Ne pas modifier l’hébergement, PostgreSQL ni n8n.

## Étapes

- [x] Définir les tokens clair/sombre et relier les utilitaires indigo/neutres à la palette corporate.
- [x] Remplacer les couleurs vertes/crème fixes des illustrations et panneaux par les tokens ; harmoniser le popup et actualiser la référence design.
- [x] Vérifier les contrastes, les pages publiques et l’espace connecté dans les deux thèmes et sur mobile.
- [x] Exécuter les tests existants, le typecheck et le build ; inspecter le diff final.

## Points de contrôle

Boutons blancs sur bleu en sombre ; illustrations lisibles dans les deux thèmes ; menus et modales avec les mêmes bleus ; maintien des couleurs d’état ; absence de modification métier.

## Vérification du 13 novembre 2026

- `npm run lint` et `npm run build:all` : succès.
- `npm test` : 77 réussis, aucun échec, un test PostgreSQL réel ignoré faute de base configurée.
- Contrôle gstack : accueil public, simulation, connexion, inscription et espace connecté ; thèmes clair/sombre ; mobile 375 × 812. Aucun débordement horizontal sur les vues mobiles contrôlées.
- Contrastes des tokens consignés dans la référence design ; blanc sur bleu d’action : 6,70:1.
- `git diff --check` : succès. Aucun déploiement effectué.
