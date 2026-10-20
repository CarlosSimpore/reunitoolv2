# REUNItool · Première version du parcours public

20 octobre 2026. Réalisation locale autorisée après l’audit. [Direction et décisions](../landing-audit-2026-10-20/implementation.md), [système public](../../../DESIGN.md).

## À examiner

- [Hero ordinateur](screenshots/hero-desktop.png) et [hero à 320 px](screenshots/hero-320.png).
- [Landing entière](screenshots/landing-desktop.png) et [version mobile](screenshots/landing-mobile.png).
- [Connexion ordinateur](screenshots/login-desktop.png) et [mobile](screenshots/login-mobile.png).
- [Inscription ordinateur](screenshots/register-desktop.png), [étape organisation mobile](screenshots/register-mobile-step1.png), [étape compte mobile](screenshots/register-mobile-step2.png) et [erreurs locales](screenshots/register-mobile-errors.png).
- [Hero sombre](screenshots/hero-dark.png), [connexion sombre](screenshots/login-dark.png), [inscription sombre](screenshots/register-dark.png).
- [Démonstration : compte rendu modifiable](screenshots/demo-document.png).

Le parcours interactif est dans la page : passage de transcription → compte rendu éditable → validation → suivi de l’action. Les données sont fictives et les changements restent en mémoire dans le navigateur. Une réinitialisation rétablit l’exemple. Aucun audio, aucune transcription réelle ni compte rendu authentique n’est prétendu dans ce simulateur.

## Preuves fonctionnelles

| Vérification | Résultat observé |
|---|---|
| TypeScript | `npm run lint`, code 0 |
| Build client | `npm run build`, code 0 |
| Tests existants | 56 réussis, 0 échec |
| Création via formulaire | HTTP 201, accès au tableau de bord avec l’organisation de test |
| Connexion via formulaire | Mauvais identifiants refusés avec message annoncé et focalisé ; identifiants du compte de test acceptés |
| Contrat de création | Informations obligatoires et facultatives envoyées au même endpoint ; aucune création à l’étape 1 |
| Validation locale | Mot de passe court et confirmation différente refusés ; premier champ invalide focalisé, messages proches des champs |
| Navigation | `#connexion` et `#inscription` conservés au rechargement ; retour/avance fonctionnels |
| Lien d’évitement | Formulaire conservé, fragment inchangé, focus sur `auth-content` |
| Simulateur | Modification conservée dans la validation et l’action ; statut terminé, réouverture et remise à zéro disponibles |
| Isolation du simulateur | Journal réseau vide pendant le parcours testé |
| Texte sans espaces | À 375 px : largeur du bloc 307 px et largeur scroll 307 px, sans débordement après correction |
| Responsive | Pas de débordement horizontal observé sur la landing aux cinq largeurs testées ; header fonctionnel à 320 px |

L’API de test utilise le stockage local/fallback dans `/tmp` et aucune base PostgreSQL de production. Les pages compilées sont également vérifiées via le serveur Express local. Les captures sont des états de cette première version ; les données saisies pour les contrôles d’erreur sont fictives.

## Ce qui reste avant publication

Renseigner l’identité de l’éditeur, son contact et les informations applicables au déploiement retenu. Vérifier les parcours sur les navigateurs et appareils de la cible, faire une passe lecteur d’écran et mesurer les Core Web Vitals sur l’hébergement réel. La localisation de traitement et d’hébergement ne se déduit pas des mécanismes de contrôle d’accès présents dans le code.
