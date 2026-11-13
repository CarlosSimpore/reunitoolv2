# Déploiement REUNItool

Pour la préparation Firebase Hosting / Cloud Run / Neon, consulter [le dossier de préparation cloud](./deployment-gcp-firebase.md). Cette cible comporte encore des blocages et ne remplace pas la procédure Compose ci-dessous.

La pile Compose publie uniquement Caddy (80/443). PostgreSQL, MinIO et l'application restent sur le réseau interne. L'API refuse de démarrer en production sans PostgreSQL migré ou avec un rôle SUPERUSER/BYPASSRLS/CREATEROLE/CREATEDB ou propriétaire de tables. Le stockage local et le contournement d'authentification sont réservés au développement.

## Configuration

Copier `.env.production.example` vers `.env.production`, permissions `600`, puis renseigner les valeurs réelles. Les exemples ne constituent pas une configuration exploitable.

- `DOMAIN_NAME` : domaine public pointant vers le serveur ; `PUBLIC_APP_URL` : URL HTTPS du même domaine.
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` : administrateur PostgreSQL réservé aux migrations et à l'exploitation.
- `POSTGRES_APP_PASSWORD` : mot de passe distinct du rôle `reunitool_app`, créé seulement lors de l'initialisation d'un nouveau volume.
- `DATABASE_URL` : `postgresql://reunitool_app:<mot-de-passe-app-encode>@postgres:5432/reunitool_db`.
- `DATABASE_ADMIN_URL` : URL de l'administrateur, uniquement transmise au service `migrate`. Encoder les caractères réservés des mots de passe dans les URL.
- `STORAGE_DRIVER=s3`, endpoint, bucket, région et identifiants du stockage ; le bucket doit exister et les identifiants permettre les opérations nécessaires. Pour MinIO interne, utiliser `http://minio:9000`. Les identifiants root MinIO de cet exemple doivent être remplacés par une politique applicative limitée au bucket dans un hébergement exploité.
- `N8N_MEETING_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `N8N_CALLBACK_SECRET` : endpoint et secrets partagés avec le workflow n8n.
- `EXTENSION_ORIGINS` : origines exactes de l'extension distribuée ; `ALLOW_DEV_AUTH_BYPASS=false`.

L'application reçoit une liste explicite de variables. Elle ne reçoit ni `POSTGRES_PASSWORD` ni `DATABASE_ADMIN_URL`. Le job de migration applique toutes les migrations, sans seed de démonstration, puis accorde les droits au rôle applicatif. Les fonctions SECURITY DEFINER servent uniquement à identifier un utilisateur ou le tenant d'un callback avant d'établir le contexte RLS ; leur propriétaire reste l'administrateur de migration.

## Première installation

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production config --quiet
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production ps -a
docker compose -f docker-compose.prod.yml --env-file .env.production logs migrate app
```

Le service `migrate` doit terminer avec le code zéro avant le démarrage de l'application. Aucun compte de démonstration n'est créé : l'inscription d'une organisation crée son administrateur. Avant utilisation, provisionner le bucket S3/MinIO et vérifier ses permissions. Le workflow n8n doit être installé et activé séparément : il ne fait pas partie de Compose.

## Mise à jour et volumes existants

Le bundle serveur est désormais dans `build/server/server.js` et le job de migration de l’image dans `build/server/migrate.js`, hors du répertoire statique `dist/`. Mettre à jour ensemble l’image et la configuration Compose ; adapter tout script externe qui utilisait l’ancien chemin `dist/`.

Sauvegarder et vérifier une restauration avant migration. Les anciens volumes initialisés avec les migrations 001–003 et un seed ne sont pas réinitialisés par Docker. Créer le rôle applicatif dans la base existante une seule fois :

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production exec postgres sh /docker-entrypoint-initdb.d/01_app_role.sh
```

Cette commande exige que `POSTGRES_APP_PASSWORD` soit déjà présent dans l'environnement du service PostgreSQL (recréer son conteneur après modification du fichier Compose, sans supprimer le volume). Si le rôle existe déjà, ne pas rejouer la création ; sa rotation relève de l'exploitation.

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production build
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm migrate
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

Le runner utilise un verrou PostgreSQL pour sérialiser les migrations concurrentes. Les migrations sont transactionnelles et suivies dans `schema_migrations`. L'application vérifie ce registre au démarrage sans exécuter de DDL. Une erreur de migration arrête la mise en service ; ne pas supprimer le registre pour contourner une erreur.

## Vérification avant ouverture

```bash
curl --fail https://votre-domaine/api/health
docker compose -f docker-compose.prod.yml --env-file .env.production exec app node -e "fetch('http://127.0.0.1:3001/api/health').then(async r => { console.log(r.status, await r.text()); process.exitCode = r.ok ? 0 : 1 })"
```

Le port 3001 n'est pas publié sur l'hôte. En production, `/api/health` retourne 503 si PostgreSQL est indisponible. Un 200 ne vérifie pas la disponibilité du bucket ou de n8n : valider une inscription, une connexion, un dépôt audio, un retraitement depuis S3 et un callback authentifié avec le workflow réel. Vérifier aussi qu'un utilisateur d'un autre tenant et un agent ne lisent pas une réunion confidentielle.

La CI exécute ces contrats PostgreSQL sur une base jetable et teste le transfert des octets S3 vers un endpoint HTTP contrôlé. Elle ne prouve ni la configuration du fournisseur S3 réel, ni les credentials/traitements du workflow n8n déployé. Caddy exige un DNS correct et des ports accessibles pour obtenir les certificats TLS.

## Livraison

La CI vérifie `develop` et les PR ; le workflow CD vérifie et produit les artefacts sur `main`. Son webhook de déploiement est optionnel et doit être configuré côté hébergeur. Le succès de compilation ou du webhook ne constitue pas une vérification de disponibilité en production. Une mise à jour Compose peut interrompre le service ; aucune absence d'interruption n'est garantie.
