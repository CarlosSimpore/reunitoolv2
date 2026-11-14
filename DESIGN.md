# REUNItool · Identité et interfaces

Périmètre : landing, démonstration de parcours, connexion, création d’organisation et espace connecté. Référence d’implémentation : `src/styles/public.css`, sous `.public-site`, et palette des utilitaires dans `src/index.css`. Le popup de l’extension reprend le même bleu.

## Direction

Palette corporate blanc, gris et bleu, approuvée le 13 novembre 2026 : surfaces blanches, fonds gris clair, texte gris foncé et actions bleues. La composition du dossier de séance et le titrage éditorial sont conservés. La marque doit évoquer la continuité du travail institutionnel. Les éléments visuels proviennent du vocabulaire du produit : extrait, décision, version, responsable et échéance. Pas de références clients, de certifications ou de performances inventées.

## Matière et typographie

| Rôle | Clair | Sombre |
|---|---|---|
| Fond | `#F3F4F6` | `#0B1220` |
| Surface | `#FFFFFF` | `#111827` |
| Encre et titres | `#1E3A8A` | `#BFDBFE` |
| Texte | `#1F2937` | `#E5E7EB` |
| Texte secondaire | `#4B5563` | `#9CA3AF` |
| Action principale | `#1D4ED8` | `#1D4ED8` |
| Texte sur action | `#FFFFFF` | `#FFFFFF` |
| Survol d’action | `#1E40AF` | `#1E40AF` |
| Accent et focus | `#1D4ED8` | `#93C5FD` |
| Filet | `#D1D5DB` | `#374151` |
| Fond de sélection | `#EFF6FF` | `#172554` |

Les panneaux inversés utilisent un fond bleu foncé (`#1E3A8A`, `#172554` en sombre), du texte clair et des accents bleu pâle. Les couleurs de marque sont distinctes des couleurs d’état : succès, avertissement, erreur, confidentialité et enregistrement conservent leur sens. Les classes historiques `indigo-*` sont reliées au bleu dans le thème Tailwind ; les classes `neutral-*` utilisent une gamme grise sans teinte verte.

Instrument Serif pour les grands titres, avec l’italique comme accent ; Public Sans pour le texte et les interactions. Fichiers WOFF2 locaux et licences OFL dans `public/fonts`. Le corps des champs est de 16 px sur mobile ; leur hauteur minimale est de 51 px. Les petites annotations du document illustratif ne remplacent aucune information nécessaire à l’utilisation du site.

Contrastes calculés pour ces couples de tokens : texte sur fond clair 13,34:1 ; secondaire sur fond clair 6,87:1 ; blanc sur action bleue 6,70:1 ; texte sur surface sombre 14,33:1 ; secondaire sur surface sombre 6,99:1. Un calcul de contraste des tokens ne remplace pas une vérification de l’ensemble des écrans ni une certification d’accessibilité.

## Composition

Hero asymétrique, titre ample et dossier en perspective CSS. Les ombres donnent de la profondeur au papier, pas à chaque bloc. Rythme de page : promesse → contexte de séance → parcours → aperçu de l’application → document → règles de travail → création d’espace. Le menu mobile garde la marque et la connexion accessibles à 320 px.

Le parcours public décrit les étapes sans proposer de fausses actions de validation ou de sauvegarde. La capture est issue de l’interface de l’application sur un environnement local avec des données de test ; la scène de réunion est une illustration générée. Elles ne constituent ni une référence client ni une preuve de déploiement institutionnel. Sur mobile, la capture peut défiler horizontalement.

## Formulaires et mouvement

La connexion garde deux champs. La création d’organisation comporte deux étapes, sans création avant la dernière soumission. Les champs facultatifs de structure restent accessibles. Les aides, erreurs et labels sont reliés aux champs ; les erreurs locales dirigent le focus vers le premier champ invalide. Aucun mot de passe n’est persisté pour conserver un brouillon.

Apparition sobre du dossier, changement d’étape court et retour visuel des actions. `prefers-reduced-motion` désactive animations et transitions. Le contenu reste accessible sans animation et sans 3D WebGL.

## Limites éditoriales

L’hébergement, les prestataires, la conservation, l’identité juridique et le contact doivent correspondre au déploiement réel. Cette première version n’invente pas les informations manquantes. Le rôle de l’IA dans la préparation du projet de compte rendu reste indiqué ; la relecture et la validation sont humaines.

## Espace connecté

`workspace.css` reprend les mêmes tokens au sein de `.public-site.workspace-shell`. Navigation latérale de 252 px sur ordinateur, tiroir sous 900 px et barre d’outils compacte sur téléphone. Les titres structurants gardent Instrument Serif ; tableaux, formulaires et métadonnées utilisent Public Sans. Les contenus longs du dossier passent avant les outils, qui occupent une ligne distincte. Les couleurs d’erreur et de confidentialité gardent leur sens.

Les changements métier exigent une réponse serveur acceptée avant tout message de réussite. Une liste n’est pas un dossier complet : le détail doit être chargé, avec un état d’attente, d’erreur et une possibilité de réessayer. Les versions et statuts proviennent du serveur. Le parcours de présentation public décrit les étapes sans effectuer d’action métier.
