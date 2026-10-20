# Audit de la landing REUNItool

Date : 20 octobre 2026. Cible confirmée : cabinets et institutions publiques.

## Périmètre et méthode

Audit de la landing locale et des entrées connexion/inscription. Revue de design avec `/design-review`, navigation exclusivement avec `/browse`, préparation de la direction avec `superpowers:brainstorming`. Le mandat porte sur l’audit et le début de la planification ; aucune refonte du code produit n’est effectuée. Les chemins cités sont relatifs à la racine du dépôt.

Les observations issues du code et les vérifications visuelles sont distinguées. L’installation locale est la référence examinée, pas une production publique. Le périmètre a été étendu à l’UX/UI de connexion et d’inscription à la demande de l’utilisateur pendant l’audit.

## Verdict

La base est fonctionnelle et reconnaissable entre les trois écrans, mais la landing ressemble à une fiche technique habillée en template SaaS. Elle ne donne pas à voir le travail réel d’une institution. Les formulaires sont simples dans leur intention, mais trop petits et insuffisamment accessibles ; certaines erreurs restent hors du champ de vision sur mobile.

**Design : C, avec des défauts prioritaires sur mobile et les formulaires. Singularité visuelle : D.** Ces lettres sont un jugement de revue, pas une mesure d’efficacité commerciale ni une détection de l’origine du code. La page comporte plusieurs conventions génériques observables ; cela ne prouve pas qu’elle a été générée par une IA.

Première impression : mon regard va au grand titre noir/violet, aux boutons, puis aux quatre badges techniques. Je comprends la catégorie « logiciel pour réunions institutionnelles », mais je ne vois ni à quoi ressemble REUNItool ni ce qui en sort. Le mot qui décrit le mieux l’ensemble est « technique ».

## Constats établis par le code

### F01 · Priorité haute · La valeur métier est masquée par la fiche technique

`src/components/views/LandingPageView.tsx:85-140` met en avant « intelligence souveraine », PostgreSQL, Opus, HttpOnly et S3. Le visiteur ne voit ni compte rendu, ni décision, ni suivi d’action. Reformuler autour du travail : capter une séance, relire le projet de compte rendu, le valider, suivre les engagements. Garder les détails techniques pour un niveau de lecture destiné à la DSI.

### F02 · Priorité haute · Aucune preuve visuelle propre au produit

Le composant ne contient aucune image ni capture, confirmé au rendu : zéro élément image. Le hero centré en dégradé indigo/violet et les quatre cartes à icônes colorées constituent une composition très commune. Produire une scène lisible du véritable écran compte rendu/transcription et un exemple documentaire. Les données de démonstration ne sont pas des preuves clients.

### F03 · Priorité haute · Les garanties doivent être réécrites et documentées

`LandingPageView.tsx:93,221,240,258,275,293` emploie « certifiée », « inviolable », « toute fuite » et « totale garantie de souveraineté ». Les mécanismes de contrôle présents dans le code n’établissent ni une certification ni la localisation effective du traitement et de l’hébergement. S3 et n8n sont configurables. Remplacer ces absolus par des faits vérifiables et préciser les conditions de déploiement.

`LandingPageView.tsx:131`, `LoginView.tsx:165`, `RegisterView.tsx:343` confondent HttpOnly et chiffrement. Le cookie est opaque, HttpOnly et Secure en production (`server.ts:483-491`). HttpOnly ne constitue pas un chiffrement. Préférer un bénéfice compréhensible sur la landing et une description technique exacte dans la documentation.

### F04 · Priorité moyenne · Navigation et texte inachevés

`LandingPageView.tsx:53` pointe vers `#architecture` sans cible. `:221` affiche directement des backticks et une notation LaTeX dans le JSX. Remplacer ce texte par « Relisez, corrigez, puis validez le compte rendu » et relier chaque entrée de navigation à une section réelle.

### F05 · Priorité haute · La page engage avant de rassurer

Tous les appels à l’action conduisent à la connexion ou à l’inscription. Le footer ne donne ni contact, ni identité de l’éditeur, ni accès à la confidentialité. Le formulaire d’inscription demande organisation, structure et administrateur, alors que la page promet une création « en quelques secondes ». Prévoir un exemple consultable avant l’engagement et préciser le mode d’accès. Une demande de présentation exige un canal opérationnel avant publication.

### F06 · Priorité moyenne · Lisibilité et accessibilité à vérifier au rendu

La plupart des textes des cartes sont en 12 px, certaines garanties en 11 px. Le header conserve logo et deux boutons longs sur mobile, alors que la navigation disparaît sous 768 px sans alternative. La landing n’a ni élément `main` ni lien d’évitement. Les formulaires ont des labels sans association explicite aux champs. Ces dimensions et défauts sémantiques sont confirmés dans le navigateur ; voir les constats détaillés ci-dessous.

## Vérification visuelle et comportementale

Captures inspectées en clair et sombre. Landing : 1440 × 1000, 768 × 1024, 375 × 812, 320 × 780. Connexion et inscription : 1440 × 1000 et 375 × 812 en clair ; 1440 × 1000 en sombre. Les images sont des captures pleine page : leur hauteur peut dépasser celle de la fenêtre.

| Constat | Preuve visuelle | Confirmation et action proposée |
|---|---|---|
| F01–F03 : discours technique, absence de produit visible et promesses absolues | [Landing ordinateur](screenshots/landing-desktop.png) | Un grand titre abstrait puis des badges et cartes. Remonter une preuve produit et réécrire les garanties. |
| F04 : navigation et texte inachevés | [Landing ordinateur](screenshots/landing-desktop.png) | `Architecture` n’a pas de cible ; la carte « Modèles » affiche des backticks et `\\rightarrow`. |
| F05 : engagement sans présentation ni contact | [Landing mobile](screenshots/landing-mobile.png), [inscription](screenshots/register-mobile.png) | Aucune entrée de découverte autre que les longs paragraphes ; la connexion est répétée comme alternative à l’inscription. |
| F06 : typographie trop petite | [Landing mobile](screenshots/landing-mobile.png), [connexion](screenshots/login-mobile.png) | Cartes 12 px, garanties 11 px ; formulaires 12 px. Viser 16–18 px pour le texte utile, 14 px minimum pour les aides secondaires. |
| F07 · Haute : CTA coupé à 320 px | [Landing 320 px](screenshots/landing-320.png), [tablette](screenshots/landing-tablet.png) | À 320 px, le bouton commence à x = 249 et se termine à x = 372 ; le conteneur masque le dépassement. À 375 px, les deux libellés passent sur deux lignes et serrent le logo. Réduire le header mobile à la marque, la connexion et un menu accessible. |
| F08 · Haute : champs mal nommés pour les technologies d’assistance | [Connexion](screenshots/login-desktop.png), [inscription](screenshots/register-desktop.png) | 0 label associé pour chacun des 2 champs de connexion et des 10 champs d’inscription. L’arbre d’accessibilité utilise surtout les placeholders et ne donne pas de nom utile à plusieurs champs texte. Associer `label/htmlFor/id`, ajouter les aides et états d’erreur. |
| F09 · Moyenne : commandes trop petites | [Connexion mobile](screenshots/login-mobile.png), [inscription mobile](screenshots/register-mobile.png) | Champs 34 px de haut ; boutons de soumission 36 px ; œil 16 × 16 px ; lien Accueil 16 px de haut. Prévoir champs de 48–52 px et surfaces interactives d’au moins 44 × 44 px. Le focus natif est présent sur le bouton Accueil : ne pas prétendre qu’il est totalement absent. |
| F10 · Haute : erreurs locales hors écran | [Mot de passe court](screenshots/register-short-password.png), [non-correspondance](screenshots/register-mismatch.png) | Les deux validations existent et bloquent la soumission. Mais le message global est au-dessus du formulaire : après le second envoi, son sommet est à y = −296 px, sans déplacement du focus, sans `role=alert`, sans `aria-invalid`. Mettre l’erreur au champ concerné, l’annoncer et focaliser le premier champ invalide. |
| F11 · Moyenne : formulaire lourd et deux intentions confondues | [Inscription mobile](screenshots/register-mobile.png) | 10 champs, dont 7 obligatoires ; 3 facultatifs demandés avant le compte. Page de 1265 px à 375 × 812 ; bouton situé à y = 1029 px avant erreur. La longueur seule n’est pas une faute : le défaut est de tout présenter sans expliquer le rôle de créateur d’organisation. Distinguer création initiale et accès à un espace existant ; regrouper progressivement les informations. |
| F12 · Moyenne : navigation fragile et absence d’aide d’accès | [Connexion](screenshots/login-desktop.png), [inscription](screenshots/register-desktop.png) | Landing, connexion et inscription gardent la même URL `/`. Recharger pendant l’inscription ramène à la landing ; les champs sont perdus. Aucun accès à une récupération de compte ou à un contact n’est visible. Prévoir des URLs stables et une aide réelle. Ne pas afficher « Mot de passe oublié » sans traitement effectif derrière. |

### Ce qui fonctionne et doit être conservé

- La marque et les styles restent reconnaissables entre landing, connexion et inscription.
- La connexion n’exige que deux champs et permet effectivement d’afficher/masquer le mot de passe.
- Les retours internes vers l’accueil et le passage connexion → inscription fonctionnent.
- La validation locale bloque un mot de passe de moins de 12 caractères et une confirmation différente.
- Les modes clair et sombre sont rendus sur les trois écrans ; aucun défaut de superposition majeur n’a été constaté aux dimensions inspectées, hormis le header à 320 px. Le thème sombre ne définit pas `color-scheme: dark`, à harmoniser lors de la refonte.

### Limites de vérification

L’API locale n’était pas démarrée : la requête initiale `/api/auth/me` renvoie 502 via le proxy Vite, puis la landing s’affiche. C’est une limite de l’environnement de cet audit, pas un défaut de production démontré. Aucun compte n’a été créé et aucune authentification valide n’a été envoyée. Les erreurs d’identifiants, le succès d’inscription, la délivrance d’invitations et la récupération de compte ne sont pas validés de bout en bout.

Un relevé `browse perf` donne 1437 ms pour le chargement local à froid observé, dont 55 ms de TTFB. Cela n’est ni un résultat mobile en production ni une mesure de LCP/CLS ; aucune note de performance réelle n’est attribuée. Les contrastes n’ont pas fait l’objet d’une mesure exhaustive. Les captures montrent une réassurance très pâle et minuscule en clair ; les rapports de contraste devront être calculés sur la direction retenue.

## Corrections rapides à préparer

1. Retirer/réparer le lien Architecture et nettoyer la syntaxe de spécification visible.
2. Remplacer les promesses absolues et corriger « chiffrées HttpOnly » dans les trois écrans.
3. Réparer le header 320 px et rendre ses actions tactiles lisibles.
4. Relier chaque label à son champ et agrandir les commandes de formulaire.
5. Rendre les erreurs locales visibles au bon endroit, annoncées et focalisées.

Ces corrections sont prioritaires même si l’exploration graphique se poursuit. Elles sont planifiées, pas appliquées dans ce mandat d’audit.

## Avis indépendant

Un second agent a revu les sources en lecture seule et confirme F01 à F06. Une revue externe Codex supplémentaire a été refusée par le contrôle automatique pour risque de divulgation de code privé ; elle n’a pas été relancée et ne constitue pas une preuve. Aucune validation multi-modèle n’est revendiquée.

## Suite

Voir [le plan d’amélioration](plan-amelioration.md) pour les directions, le contenu, les actifs visuels et la séquence de travail. Les captures constituent la référence avant refonte ; aucun score après correction n’est annoncé.
