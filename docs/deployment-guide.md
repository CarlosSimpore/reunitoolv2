# Guide de Déploiement en Production · REUNItool

Ce document décrit l'architecture d'hébergement, les prérequis d'infrastructure et les étapes détaillées pour déployer **REUNItool** en environnement de production souverain.

---

## 1. Architecture d'Hébergement

Le déploiement en production repose sur une pile conteneurisée orchestrée avec **Docker Compose** et protégée par un reverse proxy avec TLS automatique (**Caddy**) :

```
                          Internet (HTTPS - Port 443)
                                      │
                                      ▼
                        ┌──────────────────────────┐
                        │   Caddy Reverse Proxy    │
                        │ (Let's Encrypt / HSTS)   │
                        └─────────────┬────────────┘
                                      │ (Réseau interne Docker)
                                      ▼
                        ┌──────────────────────────┐
                        │   REUNItool App (Node)   │
                        │ (API Express + Vite SPA) │
                        └───────┬──────────┬───────┘
                                │          │
                   PostgreSQL 17│          │S3 API
                                ▼          ▼
                     ┌───────────────┐ ┌───────────────┐
                     │  PostgreSQL   │ │  MinIO / S3   │
                     │  (RLS Actif)  │ │(Audio & Docs) │
                     └───────────────┘ └───────────────┘
                                ▲
                                │ Webhook & Callbacks sécurisés
                     ┌──────────┴──────────┐
                     │ n8n Pipeline Engine │
                     │  (Whisper & Gemini) │
                     └─────────────────────┘
```

---

## 2. Prérequis Serveur (VPS / Dédié)

### Spécifications Minimales Recommandées
* **OS :** Ubuntu 24.04 LTS ou Debian 12
* **Processeur :** 2 à 4 vCPU
* **Mémoire RAM :** 4 Go minimum (8 Go recommandés si n8n ou MinIO tournent sur la même machine)
* **Stockage :** 80 Go SSD NVMe minimum (pour les enregistrements audio et la base de données)
* **Nom de Domaine :** Un nom de domaine pointant vers l'IP du serveur (ex: `reunitool.ministere.gouv.fr`)

### Configuration Pare-feu (UFW)
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP (Let's Encrypt challenge)
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

---

## 3. Installation des Dépendances Système

Sur le serveur hôte :
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ca-certificates gnupg

# Installation de Docker et du plugin Docker Compose
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

---

## 4. Déploiement de l'Application

### Étape 1 : Cloner le Répertoire
```bash
git clone https://github.com/Louiscarlos2508/reunitoolv2.git /opt/reunitool
cd /opt/reunitool
```

### Étape 2 : Configurer l'Environnement de Production
Copiez le modèle d'environnement et renseignez les valeurs de production :
```bash
cp .env.production.example .env.production
chmod 600 .env.production
nano .env.production
```

**Variables critiques à vérifier :**
* `DOMAIN_NAME` : Votre domaine exact (ex: `reunitool.ministere.gouv.fr`)
* `PUBLIC_APP_URL` : Doit débuter par `https://`
* `POSTGRES_PASSWORD` : Mot de passe fort (généré avec `openssl rand -base64 32`)
* `STORAGE_ACCESS_KEY` & `STORAGE_SECRET_KEY` : Clés d'accès S3 ou MinIO
* `N8N_WEBHOOK_SECRET` & `N8N_CALLBACK_SECRET` : Secrets partagés avec le serveur n8n
* `EXTENSION_ORIGINS` : Identifiant officiel de l'extension Chrome déployée
* `ALLOW_DEV_AUTH_BYPASS=false` : Impératif en production

### Étape 3 : Démarrer la Pile Conteneurisée
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

### Étape 4 : Vérifier l'État des Services
```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f app
```

L'API de santé est accessible localement via :
```bash
curl http://localhost:3001/api/health
```

---

## 5. Stratégie de Sauvegarde PostgreSQL

Un cron de sauvegarde quotidienne de la base de données doit être configuré :
```bash
sudo mkdir -p /var/backups/reunitool
```

Ajouter dans `crontab -e` :
```cron
0 2 * * * docker exec reunitool-postgres pg_dump -U reunitool reunitool_db | gzip > /var/backups/reunitool/reunitool_$(date +\%Y\%m\%d_\%H\%M\%S).sql.gz
0 3 * * * find /var/backups/reunitool -type f -mtime +30 -delete
```

---

## 6. Automatisation CI/CD (Mise à Jour lors d'un Merge sur `main`)

Le workflow GitHub Actions [`.github/workflows/cd-production.yml`](../.github/workflows/cd-production.yml) est déclenché à chaque merge d'une Pull Request sur la branche `main`.

Pour lier le déploiement automatique à votre serveur :
1. Créez un webhook sécurisé sur votre serveur (ou utilisez un runner GitHub auto-hébergé, ou un outil comme [webhook](https://github.com/adnanh/webhook)).
2. Dans GitHub, accédez à **Settings $\rightarrow$ Secrets and variables $\rightarrow$ Actions**.
3. Ajoutez le secret :
   * `PROD_DEPLOY_WEBHOOK_URL` : URL HTTPS du webhook qui exécute `git pull && docker compose -f docker-compose.prod.yml up -d --build`.

Dès qu'une PR est fusionnée sur `main`, la CI compile et vérifie le code, puis appelle votre webhook pour déployer la nouvelle version sans interruption de service.

