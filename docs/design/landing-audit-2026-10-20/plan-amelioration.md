# REUNItool · Proposition d’amélioration du parcours public

20 octobre 2026 · **Document de travail à discuter, direction non encore approuvée.**

Référence : [audit et preuves](audit.md). Périmètre : landing, connexion et inscription. Ce plan prépare la refonte ; le code du produit n’a pas été modifié.

## Intention et critères de réussite

La cible confirmée est celle des cabinets et institutions publiques. La page doit permettre à un secrétaire de séance, un directeur de cabinet ou une DSI de comprendre le résultat de REUNItool, d’en examiner un exemple, puis de choisir la bonne entrée. Le souhait d’un site « non générique et non IA » est interprété comme une exigence de personnalité, de qualité éditoriale et d’authenticité visuelle. Le rôle réel de l’IA dans la préparation des documents doit rester expliqué honnêtement.

La singularité vient du travail de séance : parole enregistrée, passage retrouvé, compte rendu corrigé, validation humaine, responsable et échéance. L’identité doit traverser les trois écrans sans transformer les formulaires en pages publicitaires.

Après refonte, un visiteur doit pouvoir dire ce que fait l’outil en parcourant les titres et une scène produit. Il doit aussi distinguer « découvrir », « créer l’espace de mon organisation » et « accéder à mon espace ». Ces hypothèses devront être vérifiées avec des personnes de la cible ; elles ne sont pas une validation commerciale acquise.

## Trois pistes visuelles

| Piste | Composition et matière | Avantage | Compromis |
|---|---|---|---|
| **A · Le dossier de séance — recommandée** | Fond papier chaud, encre vert profond, accent cuivre discret ; titrage éditorial et sans sérif lisible ; repères de séance, filets fins, vrais extraits documentaires et produit. Hero asymétrique : promesse à gauche, preuve à droite. | Relie immédiatement la marque aux comptes rendus et à la responsabilité institutionnelle. Peut fonctionner sans photo. | Demande de préparer de très bons exemples ; un simple changement de couleur ne suffit pas. |
| B · Le registre contemporain | Blanc, encre sombre, bleu profond ; typographie documentaire nette, séquences numérotées, un document grand format et des vues d’actions. | Très lisible, sobre et proche du travail administratif. | Peut paraître froid si les exemples restent abstraits. |
| C · Le travail de cabinet | Photographie documentaire authentique de préparation ou de relecture, cadrage calme ; produit et document montrés ensuite, marque très présente. | Donne une dimension humaine et un contexte local crédible. | Nécessite accès à une vraie séance, autorisations et droits ; une photo de banque d’images affaiblirait la différence recherchée. |

Pour A, explorer une palette papier `#F4F1E8`, encre `#173B32`, texte `#17211E`, accent `#A5623E`. Ce sont des candidats, pas des tokens validés : mesurer chaque couple texte/fond et prévoir des valeurs distinctes pour le sombre. Essayer Source Serif 4 pour les grands titres et Public Sans pour le texte et les commandes, sous réserve de vérifier les licences, les accents et les fichiers disponibles. Deux familles maximum, hébergées localement si retenues. Le logo actuel doit être évalué dans cette direction avant toute décision de remplacement.

## Structure proposée de la landing

### 1. En-tête

Marque, Fonctionnement, Exemple de compte rendu, Données et accès ; lien Connexion et action Créer un espace. Sur petit écran : marque, Connexion et menu accessible ; l’action principale reste dans le hero. Pas de badge de version comme élément de confiance.

### 2. Une promesse et une preuve au premier écran

Proposition de titre : **« Un compte rendu relu. Des décisions suivies. »**

Texte de travail : « Enregistrez votre séance, retrouvez les échanges et préparez un compte rendu à relire et valider. Suivez ensuite les actions, leurs responsables et leurs échéances. »

Action principale de découverte : **Voir un exemple de séance**, vers un exemple réellement consultable plus bas. Action secondaire : **Créer l’espace de mon organisation**, vers le formulaire existant repensé. La connexion reste destinée aux utilisateurs déjà équipés.

Preuve visuelle : vue réelle du compte rendu et de la transcription côte à côte, recadrée autour d’un passage et de sa décision. Un repère « Exemple de démonstration » reste visible. Sur mobile, montrer d’abord un extrait de document lisible puis le passage correspondant, plutôt qu’une capture de bureau miniaturisée.

### 3. Le parcours d’une séance

Trois séquences qui forment un récit, avec des proportions différentes :

1. **Conservez les échanges.** Enregistrement physique ou réunion à distance ; vue réelle de capture et de notes si vérifiée.
2. **Relisez avant de valider.** Transcription, projet de compte rendu, correction et validation humaine ; montrer les états réellement disponibles.
3. **Retrouvez les décisions et leur suivi.** Une décision reliée à une action, un responsable, une échéance et un état. Utiliser une ligne de suivi lisible, pas trois cartes décoratives.

L’IA peut être nommée dans la deuxième séquence : elle aide à préparer la transcription et le projet ; la responsabilité de la relecture et de la validation reste humaine. Ne pas laisser croire que le document est automatiquement certifié ou juridiquement officiel.

### 4. Un livrable que l’on peut examiner

Un exemple cohérent de compte rendu : objet, participants de démonstration, décisions et actions. Une ouverture accessible en HTML et, si le véritable export est vérifié, un document téléchargeable. Le contenu doit correspondre à la scène produit précédente. Aucun chiffre d’efficacité ni témoignage issu des données fictives.

### 5. Les réponses attendues avant le déploiement

Expliquer en français simple qui peut accéder aux réunions, qui valide, où sont hébergés et traités les fichiers, quelles dépendances existent et comment la conservation est configurée. Séparer les protections du produit des engagements du déploiement effectivement vendu. Les détails PostgreSQL/n8n/S3 peuvent se trouver dans une documentation DSI liée et maintenue.

FAQ courte : utilisation en présentiel et à distance, relecture, accès des collaborateurs, formats disponibles, déploiement. Répondre seulement sur les capacités vérifiées. Si un point dépend de la configuration ou du périmètre du pilote, le dire à l’endroit concerné.

### 6. Fin de page et confiance

Action claire vers la création d’un espace ; identité de l’éditeur, contact réel, confidentialité et conditions applicables. Un CTA « Demander une présentation » est une option pertinente pour la cible, mais ne doit être publié qu’avec un destinataire et un traitement effectifs. Il ne remplace pas silencieusement l’inscription existante.

## Images et actifs à préparer

| Actif | Rôle et source | Traitement et condition de publication |
|---|---|---|
| Vue compte rendu + transcription | Premier ancrage visuel ; écran réel `MeetingDetailView` | Préparer une séance de démonstration cohérente, recadrer pour lire le contenu, indiquer son caractère fictif ; pas de faux écran de fonctionnalité future. |
| Exemple documentaire | Rendre tangible le résultat | Produire depuis une fonction d’export vérifiée ou présenter explicitement un exemple HTML ; nettoyer noms, institutions, signatures, logos, statistiques et affirmations fictives. |
| Action suivie | Montrer le lien décision → exécution | Vue réelle de suivi avec une action et un responsable de démonstration ; même exemple que le compte rendu. |
| Capture en séance | Expliquer le présentiel | Enregistreur et prise de notes réels ; un extrait fixe peut suffire. Une vidéo n’est utile que si elle explique un geste. |
| Photo documentaire — option | Situer le travail d’un secrétariat ou d’un cabinet | Photo réelle, droits et autorisations établis, contexte exact ; ne pas suggérer qu’une institution est cliente sans accord. Privilégier préparation, documents et gestes de travail plutôt qu’une photo de dirigeants posant. |
| Aperçu de partage | Lien partagé identifiable | Composition avec marque et extrait produit, métadonnées OG/Twitter complètes ; aucune fausse référence officielle. |

Les données de `src/services/demo-data.ts` sont un matériau de simulation, pas un témoignage. Elles contiennent notamment des chiffres de gain et des affirmations de conformité qui doivent être retirés des supports publics. Le dépôt ne fournit pas encore de photothèque ou d’images de marque réutilisables.

Prévoir AVIF/WebP avec dimensions et variantes adaptées, texte alternatif utile et absence de texte critique uniquement dans l’image. Charger le visuel principal avec une priorité adaptée et les suivants à la demande. Budget initial proposé : premier visuel ≤ 250 Ko, images hors premier écran ≤ 150 Ko chacune ; contrôler la qualité lisible plutôt que tenir ce budget au prix d’un écran flou. Une capture produit peut rester en PNG si nécessaire.

## Connexion : une entrée de travail claire

Titre : **« Accéder à votre espace »**. Une phrase suffit pour préciser l’usage de l’adresse professionnelle. Garder deux champs, labels visibles, remplissage automatique adapté et gestionnaire de mots de passe compatible. Prévoir un `h1`, un `main`, des champs de 48–52 px, texte 16 px, un bouton clair et un œil avec cible tactile de 44 px et nom explicite.

Sur ordinateur, explorer une composition avec un volet de marque discret et le formulaire principal. Le volet peut montrer un petit extrait documentaire ; il ne doit ni voler l’attention ni reproduire le hero de la landing. Sur mobile, formulaire en largeur utile avec marges de 20–24 px, sans carte très rembourrée qui réduit les champs.

Lien retour vers l’accueil et entrée distincte **« Votre organisation n’a pas encore d’espace ? »**. Pour une personne déjà rattachée à une organisation, expliquer qu’elle utilise les identifiants remis par son administrateur, selon le mécanisme effectivement disponible. Le code examiné ne montre pas de parcours public complet d’invitation ou de récupération de compte : ne pas inventer ces fonctionnalités dans les maquettes finales.

États à concevoir : vide, focus, mot de passe visible, saisie invalide, requête en cours, identifiants refusés, indisponibilité réseau, succès. L’erreur globale doit être annoncée et rester compréhensible ; une erreur de format doit être liée au champ. Ne pas bloquer le collage du mot de passe. Après authentification, conserver la navigation réellement prévue par le produit.

## Inscription : clarifier qui crée l’organisation

Titre : **« Créer l’espace de votre organisation »**. Préciser que cette opération concerne son premier administrateur. Une personne qui veut accéder à une organisation déjà créée doit être orientée vers la connexion et une aide administrateur réelle, pas vers la création d’un doublon.

Proposition : deux étapes dans un même formulaire, avec récapitulatif et retour conservant les valeurs :

1. **Votre organisation** : nom officiel et sigle obligatoires. Les champs secteur, direction et sigle de structure restent accessibles dans un bloc facultatif « Préciser la structure ». Les déplier si l’utilisateur en a besoin ; conserver leur envoi actuel quand ils sont renseignés.
2. **Votre compte administrateur** : prénom, nom, email, mot de passe et confirmation. Expliquer les 12 caractères avant la saisie. Le dernier bouton dit **« Créer l’espace »**, avec une phrase indiquant qu’une connexion suit la création réussie.

Ne pas supprimer d’information requise par l’API. Conserver le payload `/api/auth/register-org` et les validations serveur ; ne pas envoyer de requête de création à la première étape. Conserver les valeurs en mémoire entre les étapes et après une erreur ; ne jamais persister le mot de passe dans le navigateur. Les champs facultatifs ne doivent pas devenir inaccessibles en l’absence d’une autre interface de configuration.

Sur une erreur locale, afficher un message près du champ, `aria-invalid` et `aria-describedby`, annoncer le problème puis placer le focus sur le premier champ invalide. Pour une erreur serveur, conserver les valeurs et présenter un message utile sans révéler de détails sensibles. Le partage du contrôle de visibilité entre les deux mots de passe doit être explicite ou remplacé par deux commandes accessibles.

États à maqueter : étapes 1 et 2, facultatifs ouverts, retour, email invalide, mot de passe court, confirmation différente, conflit retourné par le serveur, réseau indisponible, soumission et succès. Les cas serveur exigent un environnement de test avant toute revendication de validation complète.

## Navigation et cohérence transversale

Prévoir des destinations stables pour accueil, connexion et inscription, avec rechargement et retour navigateur cohérents. Choisir le mécanisme selon le déploiement : routes avec réécriture serveur vérifiée ou autre solution explicite. Mettre à jour le titre de page et le focus lors des transitions. Le passage entre écrans ne doit pas perdre sans explication un formulaire déjà saisi.

Partager marque, boutons, champs, messages et espacements entre les trois écrans ; garder les styles de cette zone publique isolés pour éviter une régression dans le tableau de bord. Pas de refonte du tableau de bord incluse par défaut.

La motion doit servir la compréhension : apparition sobre du document, surlignage du passage lié à une décision, retour visuel d’un changement d’étape. Préférer un petit nombre de gestes courts ; aucune animation n’est obligatoire pour accéder à une information. Fournir une version réduite pour `prefers-reduced-motion` et éviter les vidéos en lecture automatique.

## Séquence de travail proposée

| Lot | Travail et dépendances | Résultat vérifiable |
|---|---|---|
| 1 · Assainir les fondamentaux | Corriger lien mort, syntaxe visible, promesses et header mobile ; relier labels, agrandir cibles et rendre erreurs locales accessibles. | Captures avant/après aux mêmes dimensions et reproduction corrigée du mot de passe invalide. Ce lot peut précéder la décision graphique. |
| 2 · Préparer les preuves | Nettoyer un cas de démonstration ; vérifier les capacités montrées ; produire captures et exemple documentaire. Recueillir identité éditeur, contact et faits de déploiement. | Un dossier d’actifs avec source, droits, statut fictif/réel et fonction illustrée pour chaque élément. |
| 3 · Explorer la direction | Décliner A et B sur le même hero, une connexion et les deux étapes d’inscription ; C seulement si une photo authentique est disponible. | Comparaison visuelle ordinateur/mobile. Choix utilisateur sur des maquettes concrètes avant intégration de la refonte. |
| 4 · Fixer le système | Retenir couleurs, polices, grille, espacements, cibles, états, sombre et motion. Préciser le routage. | `DESIGN.md` limité au périmètre public et maquettes approuvées. Revue technique si le routage ou le parcours change. |
| 5 · Intégrer | Landing puis composants de formulaire, connexion et inscription progressive, destinations stables et métadonnées. | Interface réelle avec CTA qui aboutissent et contrat d’authentification conservé. |
| 6 · Vérifier avec preuves | Build/typecheck, tests ciblés utiles, navigation clavier, lecteur d’écran, formulaires, états API, captures responsive et performance de production. | Tableau des critères ci-dessous renseigné avec résultats, limites et captures. |

## Critères de réception de la future refonte

- À 320, 375, 768, 1024 et 1440 px : aucune action coupée ou inaccessible, texte utile lisible et exemple produit compréhensible.
- Un titre et un exemple expliquent le résultat métier ; les détails d’implémentation ont un niveau de lecture dédié.
- Chaque promesse publiée a une preuve ou une condition précise ; aucune certification, référence client ou localisation n’est inventée.
- Chaque lien mène à une destination réelle ; contact, documents et exemples existent avant activation des CTA associés.
- Connexion et inscription : champs nommés, ordre clavier logique, focus visible, aides et erreurs reliées, remplissage automatique, gestion des mots de passe et surfaces tactiles vérifiés.
- La validation de mot de passe court et différent est visible immédiatement sur mobile ; les valeurs utiles sont conservées après erreur.
- L’inscription ne crée l’organisation qu’à la soumission finale et conserve les informations attendues par le backend.
- Les modes clair/sombre et la réduction de mouvement sont vérifiés ; les contrastes de texte normal atteignent 4,5:1 et les grands textes 3:1.
- Les URLs, le rechargement et le retour navigateur correspondent à l’écran affiché ; les mots de passe ne sont pas stockés pour restaurer un brouillon.
- Les mesures LCP/CLS et le chargement des images sont relevés sur un build de production avec un profil mobile documenté. Objectifs proposés : LCP ≤ 2,5 s, CLS ≤ 0,1 ; aucune promesse de score avant mesure.
- Une courte revue par des utilisateurs de la cible vérifie la compréhension du produit et des rôles de création/accès. Les résultats restent distincts des constats techniques.

## Décisions encore à confirmer

La cible institutionnelle est confirmée. La piste A est recommandée, mais aucune palette, police, maquette ou formulation de titre n’est encore approuvée. Le contact réel, l’identité de l’éditeur et les conditions d’hébergement/traitement doivent être fournis ou vérifiés avant leur publication. Le mode commercial « inscription directe » versus « présentation accompagnée » reste à préciser ; la proposition maintient pour l’instant la création d’espace disponible.

Une récupération de mot de passe, des invitations, le SSO et une modification des permissions demanderaient une conception et une validation technique propres. Ils ne sont pas ajoutés comme simples liens visuels. La prochaine étape est une comparaison de maquettes des trois écrans à partir de ce brief et du cas de démonstration préparé.
