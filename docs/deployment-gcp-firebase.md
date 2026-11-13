# Préparation d’un environnement REUNItool sur Google Cloud

État au 13 novembre 2026 : **préparation partielle ; ne pas déployer la chaîne complète avec cette configuration en l’état**. Aucun projet, service, base, secret ou bucket n’a été créé. La configuration Firebase actuellement sélectionnée dans l’environnement local vise un autre projet ; elle ne doit pas servir de cible implicite.

## Architecture envisagée

```text
Navigateur ── HTTPS ── Firebase Hosting ── /api/** ── Cloud Run (API)
                         │                                 │
                         └── frontend statique             ├── PostgreSQL (Neon envisagé)
                                                           ├── stockage objet privé
                                                           └── n8n ── callback authentifié
```

- Firebase Hosting sert les fichiers statiques et transmet `/api/**` à Cloud Run sous le même domaine.
- Le service Express utilise PostgreSQL, le stockage objet et n8n ; il ne reçoit jamais le compte administrateur de migration.
- Un job de migration séparé reçoit les seuls droits administratifs nécessaires. Le projet Neon et sa région restent à choisir et à tester.
- Pour les fichiers volumineux, l’architecture cible doit prévoir un dépôt direct et contrôlé vers le stockage objet, puis une notification à l’API. Ce flux n’est pas encore implémenté.
- L’emplacement de n8n reste indépendant : une VM Compute Engine est une possibilité, après examen de l’export réel du workflow et de ses dépendances.

`reunitool-api` et `europe-west1` dans [`firebase.hosting.example.json`](../firebase.hosting.example.json) sont **des exemples**, pas des ressources existantes ni une décision de localisation. Vérifier que la région répond aux exigences de l’institution et qu’elle est prise en charge pour les réécritures Hosting. Aucun `.firebaserc` ni projet par défaut n’est créé.

## Ce qui est préparé et vérifié localement

1. `npm run build:hosting` construit uniquement le frontend dans `build/hosting/`. Ce répertoire est ignoré par Git et exclu du contexte Docker. Il ne doit contenir ni `server.js`, ni `migrate.js`, ni fichier secret ou source map. Le build complet place le frontend dans `dist/` et le serveur dans `build/server/` ; le conteneur place aussi le job de migration dans `build/server/`, hors du répertoire servi par Express. `npm run build:all` contrôle cette séparation.
2. Le fichier Hosting d’exemple sert ce répertoire, route d’abord `/api/**` vers Cloud Run puis les autres chemins vers `index.html`, et prévoit les en-têtes de sécurité et le cache des fichiers Vite hachés. Le nom du service, la région et le projet doivent être explicitement choisis avant utilisation.
3. `SESSION_COOKIE_NAME=__session` active le nom de cookie transmis par Firebase Hosting ; sans ce paramètre, le nom historique `reunitool_session` est conservé. Les deux noms ne sont **pas** acceptés simultanément : lors d’un changement, les utilisateurs doivent se reconnecter. Les cookies restent HttpOnly, SameSite=Lax et Secure en production ; la déconnexion révoque la session et efface le cookie configuré.
4. Les réponses `/api` portent `Cache-Control: no-store`, y compris les erreurs. L’isolation tenant continue à provenir de la session ou d’un jeton d’extension vérifié ; aucun en-tête client d’organisation n’est fiable.
5. La configuration a été testée avec l’émulateur Hosting et un projet fictif `demo-reunitool` : frontend, repli SPA, en-têtes, cache des assets et absence de bundle serveur. **Cela ne teste pas la réécriture vers Cloud Run ni les règles du CDN en production.**
6. Les dépendances signalées lors de la préparation ont été mises à jour sans changement majeur ; `npm audit --omit=dev` ne signale plus de vulnérabilité à la date de vérification. Ce résultat dépend de l’état du registre et ne constitue pas un audit de sécurité complet.
7. La suite a été exécutée avec un PostgreSQL 18 local jetable : 82 tests réussis, dont les vérifications d’isolation et d’audit. Ce résultat ne vaut pas validation de Neon. L’image Docker Node 22 a également été construite et ses modules natifs ont été chargés localement.
8. L’application compilée a démarré localement ; les chemins `/server.js` et `/migrate.js` renvoient le frontend, pas les bundles serveur, et `/api/health` porte `Cache-Control: no-store`.

Vérifications reproductibles sans déploiement :

```bash
npm run lint
npm test
npm run build:hosting
npm run build:all
docker compose -f docker-compose.prod.yml --env-file .env.production.example config --quiet
firebase emulators:exec --only hosting --project demo-reunitool --config firebase.hosting.example.json 'npm run test:hosting:static'
```

Inspecter les fichiers produits avant toute publication. L’émulateur doit être lancé avec un identifiant `demo-…` explicite et le fichier de configuration d’exemple ; ne pas utiliser le projet actif par défaut. Le contrôle de l’émulateur reste local et ne teste pas le routage dynamique vers Cloud Run. Si le port local 5000 est indisponible, choisir un autre port d’émulateur et passer son URL locale avec `HOSTING_EMULATOR_URL`.

## Blocages avant un pilote fonctionnel

### 1. Migrations et isolation Neon

Le job actuel dans [`scripts/migrate.ts`](../scripts/migrate.ts) exige `rolsuper=true`. Neon indique ne pas fournir l’accès au superutilisateur PostgreSQL classique ; son rôle d’administration `neon_superuser` possède notamment des privilèges étendus, dont `BYPASSRLS` selon l’ancienneté du projet. **La compatibilité de REUNItool avec Neon n’est donc pas démontrée.**

À faire sur une branche et une base Neon jetables : concevoir un rôle d’administration compatible, vérifier réellement ses droits effectifs et la propriété des fonctions `SECURITY DEFINER`, exécuter toutes les migrations sur une connexion directe, puis tester les fonctions de connexion et de callback sous `FORCE ROW LEVEL SECURITY`. Vérifier deux organisations, les réunions confidentielles, les droits de l’agent et l’immutabilité de l’audit avec un rôle applicatif non propriétaire, sans `SUPERUSER`, `BYPASSRLS`, `CREATEROLE` ou `CREATEDB`. Ne pas supprimer le contrôle existant sans cette preuve.

Le verrou de migration est un verrou consultatif **de session** : utiliser une connexion directe pour le job, et non supposer qu’un pooler en mode transaction la conserve. Tester séparément le pool applicatif avec les transactions et les `set_config(..., true)` de RLS.

### 2. Imports et traitements longs

Aujourd’hui l’API reçoit les fichiers multipart, les écrit temporairement, charge certains contenus en mémoire, puis attend la réponse du webhook n8n. La limite applicative par défaut est de 300 Mo et le timeout n8n est de dix minutes. Firebase Hosting impose un timeout de 60 secondes pour la réécriture vers Cloud Run ; Cloud Run impose une limite de 32 MiB aux requêtes HTTP/1. Le système actuel ne satisfait donc pas le parcours de gros fichiers sur cette architecture.

À concevoir et tester avant activation : initialisation authentifiée et autorisée par organisation, dépôt direct privé avec durée et permissions limitées, vérification serveur de l’objet et de sa taille/type/contenu avant traitement, protection contre le remplacement et les références inter-tenant, création ou finalisation idempotente du dossier, reprise et nettoyage des dépôts incomplets. Le traitement doit être déclenché de façon durable avec accusé rapide ; les retries et callbacks doivent rester idempotents, y compris après validation officielle. Prévoir limites de ressources, expiration et observation des erreurs. Une URL signée seule ne prouve pas le contenu ni l’autorisation métier.

### 3. Stockage, sécurité et exploitation

Le fournisseur actuel utilise le SDK AWS S3 avec des identifiants explicites. Cloud Storage expose une API XML interopérable et des clés HMAC, mais **la compatibilité du code exact n’a pas été testée** : dépôt, lecture, suppression, URL signées, taille et erreurs doivent être vérifiés avec le bucket réellement choisi. Un adaptateur natif Google Cloud Storage est une autre option. Le stockage doit être privé et les fichiers temporaires de Cloud Run sont éphémères et comptent dans la mémoire de l’instance.

Prévoir deux identités d’exécution distinctes pour l’API et les migrations, des secrets conservés dans Secret Manager, les permissions minimales du stockage, la rotation et des versions de secrets explicites. Vérifier `PUBLIC_APP_URL`, l’origine exacte de l’extension, la politique CORS, le proxy et les noms de domaine HTTPS. Les limites de connexion et de jumelage actuelles sont en mémoire **par instance** ; elles ne constituent pas une protection partagée lorsque Cloud Run crée plusieurs instances. Concevoir une protection distribuée ou en bordure, puis la tester. Dimensionner le nombre maximal d’instances avec le pool PostgreSQL actuel de 10 connexions par instance.

Configurer et tester sauvegarde, restauration, rétention, alertes et exploitation. Les objectifs du document PCA/PRA sont des cibles, pas des garanties observées. Vérifier où transitent et sont traités les fichiers, y compris par les fournisseurs d’IA, avant des données sensibles.

### 4. Workflow n8n

Le dépôt décrit les contrats d’entrée et de callback, mais ne contient pas l’export du workflow réellement exploité. Identifier les nœuds, credentials, besoins FFmpeg/Whisper, durée des étapes, fichiers temporaires, mode de réponse du webhook et hébergement actuel. Installer et sécuriser séparément le workflow ; l’application en mode production exige déjà son URL et les secrets d’entrée et de callback. Une VM Google Cloud avec persistance et sauvegardes est une option à évaluer, sans création à ce stade.

## Recette préalable à toute ouverture

- [ ] Projet et facturation choisis explicitement ; aucun projet tiers sélectionné par défaut.
- [ ] Tests complets, typecheck, build Hosting et image conteneur validés sur la révision à livrer.
- [ ] Migrations et RLS prouvées sur la base cible, y compris rôles, fonctions d’identité, deux tenants et audit immuable.
- [ ] Authentification, déconnexion et renouvellement de session vérifiés **à travers le vrai domaine Firebase**, avec `__session`, HTTPS et `no-store`.
- [ ] Upload petit et volumineux, interruption/reprise, limites, permissions, stockage, récupération et nettoyage vérifiés avec le fournisseur réel.
- [ ] Pipeline n8n réel testé de bout en bout : capture/import → traitement → callback → relecture → validation → action ; rejouement sûr et rapport validé verrouillé.
- [ ] Extension distribuée et appairage réels testés avec une origine exacte.
- [ ] Sauvegarde et restauration effectivement exercées, alertes et responsables d’exploitation définis.
- [ ] Contrôle d’accès par rôle et par organisation, confidentialité, logs sans secrets, quotas et limites multi-instance vérifiés.

## Références officielles

- [Firebase Hosting et Cloud Run : réécritures et timeout](https://firebase.google.com/docs/hosting/cloud-run).
- [Firebase Hosting : cookies et cache](https://firebase.google.com/docs/hosting/manage-cache#using_cookies).
- [Configuration Hosting et priorité des règles](https://firebase.google.com/docs/hosting/full-config).
- [Limites Cloud Run](https://docs.cloud.google.com/run/quotas) et [système de fichiers du conteneur](https://docs.cloud.google.com/run/docs/container-contract#filesystem).
- [Neon : rôles PostgreSQL](https://neon.com/docs/manage/roles) et [pooling](https://neon.com/docs/connect/connection-pooling).
- [Interopérabilité Cloud Storage et S3](https://docs.cloud.google.com/storage/docs/aws-simple-migration).
- [Secrets pour les jobs Cloud Run](https://docs.cloud.google.com/run/docs/configuring/jobs/secrets).
