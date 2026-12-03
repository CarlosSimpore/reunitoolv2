# REUNItool v2.5 — Plateforme Sécurisée d'Intelligence de Réunions

> **Référence Technique :** Aligné sur le *Cahier des Charges REUNItool v2.5 (Octobre 2026)*  
> **Philosophie cible :** *"Capture Hybride (Audio / Vidéo / Magnétophone Web) → Orchestration n8n → Base Souveraine PostgreSQL RLS → Restitution & Kanban"*

REUNItool est une solution d'intelligence de séances conçue pour les cabinets ministériels, directions générales et organisations exigeantes. Elle permet la captation de réunions (physiques via Web Magnétophone ou distancielles via Extension Chrome Dual-Stream), le traitement IA par un pipeline n8n souverain, et la gestion des comptes rendus officiels avec traçabilité multi-tenant et tableau Kanban interactif.

> **Documentation développeur de l’API :** voir [`docs/api-guide-developpeur.md`](docs/api-guide-developpeur.md) pour les routes, l’authentification, les formats d’échange et le callback n8n. Ce guide décrit le code du dépôt; les URLs et le workflow doivent être confirmés au déploiement.

---

## 1. Architecture Globale (v2.5)

```text
       ┌────────────────────────┐         ┌────────────────────────┐
       │   Web Magnétophone     │         │   Extension Chrome     │
       │  (Oscilloscope Audio   │         │ (Dual-Stream Tab + Mic │
       │   + Notes Photos)      │         │   Audio / Audio+Vidéo) │
       └───────────┬────────────┘         └───────────┬────────────┘
                   │                                  │
                   └────────────────┬─────────────────┘
                                    │ POST multipart/form-data
                                    ▼
       ┌───────────────────────────────────────────────────────────┐
       │                 REUNItool Backend API (:3001)             │
       │   - Ingestion sécurisée & validation binaire des flux     │
       │   - Génération UUID session_id                            │
       │   - PostgreSQL 17/18 avec Row Level Security (RLS)        │
       │   - Confidentialité stricte DirCab / SuperAdmin           │
       └────────────────────────────┬──────────────────────────────┘
                                    │ POST multipart (Bearer Secret)
                                    ▼
       ┌───────────────────────────────────────────────────────────┐
       │                    Pipeline n8n                           │
       │   - Extraction audio FFmpeg si vidéo (MP3 64k / 16kHz)    │
       │   - Transcription audio Whisper                           │
       │   - Analyse & Synthèse exécutive par LLM                  │
       │   - Analyse Vision des notes de séance manuscrites        │
       │   - Génération documentaire (Google Docs & DOCX)          │
       └────────────────────────────┬──────────────────────────────┘
                                    │ POST callback (X-Webhook-Secret)
                                    ▼
       ┌───────────────────────────────────────────────────────────┐
       │                 REUNItool Callback Endpoint               │
       │                  (/api/v1/n8n/callback)                   │
       │   - Mise à jour atomique et idempotente                   │
       │   - Enregistrement Compte Rendu (V1 IA)                   │
       │   - Peuplement des Tâches Kanban (P1 à P4)                │
       └────────────────────────────┬──────────────────────────────┘
                                    │
                                    ▼
       ┌───────────────────────────────────────────────────────────┐
       │               Frontend Dashboard REUNItool                │
       │   - Éditeur de Compte Rendu & Amendements (V2+)           │
       │   - Validation officielle & Export / Impression PDF       │
       │   - Tableau Kanban interactif (À faire, En cours, Fait)   │
       │   - Thèmes Clair / Sombre                                 │
       └───────────────────────────────────────────────────────────┘
```

---

## 2. Nouveautés Majeures de la v2.5

1. **Base de données souveraine PostgreSQL avec Row Level Security (RLS) :**
   - Remplacement de NocoDB par PostgreSQL en tant que **source de vérité canonique**.
   - Isolation stricte multi-tenant par organisation (`app.current_org_id`, `app.current_user_id`, `app.current_role`).
   - Verrouillage cryptographique des réunions confidentielles (`is_confidentiel = TRUE`), accessibles exclusivement au `directeur_cabinet` et au `super_admin`.
   - Mode fallback in-memory automatique sans interruption de service si PostgreSQL n'est pas configuré.

2. **Web Magnétophone Intégré (Module 1) :**
   - Enregistrement direct dans le navigateur via l'API Web Audio.
   - Oscilloscope dynamique temps-réel via `AnalyserNode`.
   - Pause / Reprise et sauvegarde sécurisée des segments toutes les 30s en IndexedDB (anti-crash).
   - Ajout de notes manuscrites sous forme de photos (glisser-déposer, aperçu, rotation 90°, suppression).

3. **Extension Chrome Dual-Stream Audio (Module 2) :**
   - Capture simultanée de l'audio de la réunion distante (`chrome.tabCapture`) et du micro de l'utilisateur (`navigator.mediaDevices.getUserMedia`).
   - Mixage Web Audio sans écho (le micro n'est pas renvoyé dans les haut-parleurs).
   - Choix du mode : **Audio seul** (défaut, ultra-léger) ou **Audio + Vidéo** (plafonnée à 15 min max en MVP).
   - Validation des permissions du microphone avant démarrage de séance.

4. **Contrat n8n Bidirectionnel Sécurisé (Module 3) :**
   - Intake sécurisé `POST /webhook/reunitool-meeting` avec authentification Bearer.
   - Callback sécurisé `POST /api/v1/n8n/callback` avec en-tête `X-Webhook-Secret`.
   - Transaction atomique et idempotente (`ON CONFLICT (reunion_id) DO UPDATE`).

5. **Restitution & Pilotage Cabinet (Module 4) :**
   - Éditeur de Compte Rendu permettant les amendements manuels avec incrémentation de version (`V1 · Synthèse IA` → `V2+ · Version amendée`).
   - Bouton de validation officielle verrouillant la version finale.
   - Tableau Kanban interactif avec 3 colonnes (`À FAIRE`, `EN COURS`, `TERMINÉ`), priorités ministérielles (`P1-Critique`, `P2-Haute`, `P3-Moyenne`, `P4-Basse`), et mise en évidence des retards.

---

## 3. Démarrage Rapide

### Prérequis
- Node.js 18+
- Docker & Docker Compose (pour PostgreSQL local)
- Navigateur Google Chrome (pour l'extension)

### 1. Cloner et installer les dépendances
```bash
git clone https://github.com/Louiscarlos2508/reunitoolv2.git
cd reunitoolv2
npm install
```

### 2. Démarrer PostgreSQL (Optionnel mais recommandé)
```bash
docker compose up -d postgres
```
Les migrations SQL (`db/migrations/`) et le jeu de données initial (`db/seed.sql`) s'exécutent automatiquement au premier lancement.

### 3. Configurer l'environnement
Copiez `.env.example` vers `.env` et adaptez les variables :
```bash
cp .env.example .env
```

Variables principales :
```env
PORT=3001
PUBLIC_APP_URL=http://localhost:5173
DATABASE_URL=postgresql://reunitool:reunitool_secret_dev@localhost:5432/reunitool_db
N8N_MEETING_WEBHOOK_URL=http://localhost:5678/webhook/reunitool-meeting
N8N_WEBHOOK_SECRET=votre_secret_n8n
N8N_CALLBACK_SECRET=super_secret_callback_token_2026
```

### 4. Lancer les services en local

Dans deux terminaux distincts :

```bash
# Terminal 1 : Backend Express API
npm run server

# Terminal 2 : Frontend Vite (React)
npm run dev
```

L'application est disponible sur `http://localhost:5173` et l'API sur `http://localhost:3001`.

---

## 4. Extension Chrome Manifest V3

### Compiler l'extension
```bash
npm run build:extension
```
Cette commande compile le TypeScript (`offscreen/`, `popup/`, `background/`) directement dans `/chrome-extension/dist/`.

### Charger dans Chrome
1. Rendez-vous sur `chrome://extensions/`.
2. Activez le **Mode développeur** (en haut à droite).
3. Cliquez sur **Charger l'extension non empaquetée** (*Load unpacked*).
4. Sélectionnez le dossier racine `/chrome-extension`.

---

## 5. Exécution des Tests Automatisés

Le projet comprend une suite complète de tests sans dépendances externes :

```bash
npm test
```

Vérifications couvertes :
- Validation binaire MIME et signatures WebM audio/vidéo (`media-mime.test.ts`).
- Proxy multipart, création de séance et isolation (`multipart-proxy.test.ts`).
- Contrat de callback n8n, validation de secret et idempotence (`n8n-callback.test.ts`).
- Cycle de vie des amendements du Compte Rendu (V1 → V2+) et verrouillage officiel.
- Déplacement des tâches Kanban et synchronisation API.
- Mapping des flux sans invention de métadonnées.

---

## 6. Documentation Complémentaire

- [Architecture Globale & Onboarding](docs/codebase-overview.md) : vision système, cartographie des modules et cycle de vie d'une séance.
- [Spécification des API](docs/api-documentation.md) : référentiel des routes, protocoles d'authentification et formats de requêtes/réponses.
- [Rôles et Habilitations (RBAC)](docs/roles-and-capabilities.md) : matrice formelle des 6 rôles institutionnels et capacités associées.
- [Guide d'intégration n8n v2.5](docs/n8n-v2.5-integration.md) : contrats d'API, extraction FFmpeg et exemples de charges utiles.
- [Guide de Déploiement](docs/deployment-guide.md) : exploitation, configuration sécurisée Docker Compose et proxy inverse Caddy.
- [Plan de Sauvegarde & PRA](docs/backup-and-recovery.md) : procédures de sauvegarde chiffrée PostgreSQL et stockage d'objets S3.
- [Instructions Agents IA](AGENTS.md) : conventions, politiques RLS et garde-fous pour les assistants de développement.
- [Migrations & Schéma SQL](db/migrations/) : DDL complet et politiques PostgreSQL Row Level Security.
