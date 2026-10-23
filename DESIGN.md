# REUNItool · Interface publique

Périmètre : landing, démonstration de parcours, connexion et création d’organisation. Le tableau de bord conserve son système actuel. Référence d’implémentation : `src/styles/public.css`, sous `.public-site`.

## Direction

Le dossier de séance : papier clair, encre verte, titrage éditorial et documents lisibles. La marque doit évoquer la continuité du travail institutionnel. Les éléments visuels proviennent du vocabulaire du produit : extrait, décision, version, responsable et échéance. Pas de références clients, de certifications ou de performances inventées.

## Matière et typographie

| Rôle | Clair | Sombre |
|---|---|---|
| Fond | `#F7F6F0` | `#17241E` |
| Surface | `#FFFEFA` | `#202E26` |
| Encre et action principale | `#173C32` | `#E1E9D7` |
| Texte | `#273B33` | `#E0E6DC` |
| Texte secondaire | `#637067` | `#ADB8AC` |
| Accent éditorial | `#986341` | `#D3AC86` |
| Filet | `#DCDED3` | `#3B4B3F` |

Instrument Serif pour les grands titres, avec l’italique comme accent ; Public Sans pour le texte et les interactions. Fichiers WOFF2 locaux et licences OFL dans `public/fonts`. Le corps des champs est de 16 px sur mobile ; leur hauteur minimale est de 51 px. Les petites annotations du document illustratif ne remplacent aucune information nécessaire à l’utilisation du site.

Les contrastes calculés sur le fond clair sont de 11,02:1 pour le texte, 4,80:1 pour le secondaire et 4,62:1 pour l’accent. Il s’agit de ces couples de tokens, pas d’une certification d’accessibilité exhaustive.

## Composition

Hero asymétrique, titre ample et dossier en perspective CSS. Les ombres donnent de la profondeur au papier, pas à chaque bloc. Rythme de page : promesse → exploration → exemple documentaire → règles de travail → création d’espace. Le menu mobile garde la marque et la connexion accessibles à 320 px.

Le simulateur présente un seul cas fictif cohérent. Il permet une modification réelle de l’état local, sans appels aux API métier. Chaque étape doit conserver son contexte et donner un prochain geste clair. L’exemple reste explicitement distinct d’un compte rendu réel.

## Formulaires et mouvement

La connexion garde deux champs. La création d’organisation comporte deux étapes, sans création avant la dernière soumission. Les champs facultatifs de structure restent accessibles. Les aides, erreurs et labels sont reliés aux champs ; les erreurs locales dirigent le focus vers le premier champ invalide. Aucun mot de passe n’est persisté pour conserver un brouillon.

Apparition sobre du dossier, changement d’étape court et retour visuel des actions. `prefers-reduced-motion` désactive animations et transitions. Le contenu reste accessible sans animation et sans 3D WebGL.

## Limites éditoriales

L’hébergement, les prestataires, la conservation, l’identité juridique et le contact doivent correspondre au déploiement réel. Cette première version n’invente pas les informations manquantes. Le rôle de l’IA dans la préparation du projet de compte rendu reste indiqué ; la relecture et la validation sont humaines.

## Espace connecté

`workspace.css` reprend les mêmes tokens au sein de `.public-site.workspace-shell`. Navigation latérale de 252 px sur ordinateur, tiroir sous 900 px et barre d’outils compacte sur téléphone. Les titres structurants gardent Instrument Serif ; tableaux, formulaires et métadonnées utilisent Public Sans. Les contenus longs du dossier passent avant les outils, qui occupent une ligne distincte. Les couleurs d’erreur et de confidentialité gardent leur sens.

Les changements métier exigent une réponse serveur acceptée avant tout message de réussite. Une liste n’est pas un dossier complet : le détail doit être chargé, avec un état d’attente, d’erreur et une possibilité de réessayer. Les versions et statuts proviennent du serveur. La simulation publique est isolée dans un reducer testable et n’appelle aucune API métier.
