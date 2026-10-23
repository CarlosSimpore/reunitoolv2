# Architecture Globale et Guide du Codebase — REUNItool v2.5

> **Rédigé par :** Paige (Technical Writer 📝)  
> **Statut :** Document de référence vivant  
> **Date de mise à jour :** Octobre 2026  
> **Cible :** Développeurs, architectes et agents IA intervenant sur le dépôt  

---

## 1. Vision et Mission du Système

**REUNItool v2.5** est une plateforme souveraine d'intelligence et de restitution de réunions conçue pour les organisations exigeantes (cabinets ministériels, directions générales).

La plateforme assure la chaîne complète de valeur :
1. **Captation Hybride** : Enregistrement de réunions physiques (Web Magnétophone avec oscilloscope audio et photos de notes) ou distancielles (Extension Chrome Dual-Stream audio/vidéo).
2. **Ingestion & Sécurité Souveraine** : API backend Node.js/Express, stockage d'objets S3/MinIO chiffré, base PostgreSQL durcie avec *Row Level Security* (RLS) multi-tenant strict.
3. **Traitement Automatisé par Orchestration n8n** : Extraction audio (FFmpeg), transcription Whisper, synthèse exécutive structurée par LLM, et analyse visuelle OCR des notes manuscrites.
4. **Restitution & Suivi Décisionnel** : Dashboard interactif React 19, éditeur de compte rendu avec gestion de versions (V1 IA → V2+ validée), génération de livrables officiels (DOCX/PDF) et suivi d'actions via tableau Kanban (P1 à P4).

---

## 2. Diagramme d'Architecture Globale

```mermaid
graph TD
    subgraph Clients["1. Clients de Captation & Restitution"]
        WebMic["Web Magnétophone (Oscilloscope + Photos)"]
        ChromeExt["Extension Chrome (Dual-Stream Tab + Mic)"]
        WebDashboard["Frontend React 19 / Vite (:3000)"]
    end

    subgraph Gateway["2. Point d'Entrée & Proxy"]
        Caddy["Proxy Inverse Caddy (TLS / HTTPS :443)"]
    end

    subgraph BackendApp["3. Serveur Applicatif REUNItool (:3001)"]
        Express["Express Server (server.ts)"]
        AuthModule["Auth & Sessions (Argon2, HttpOnly Cookies)"]
        StorageService["Service Stockage S3 / MinIO (@aws-sdk)"]
        WebhookHandler["Callback Endpoint (/api/v1/n8n/callback)"]
    end

    subgraph DataStore["4. Données Souveraines"]
        Postgres[("PostgreSQL 17/18 avec RLS")]
        S3Storage[("Stockage Objets S3")]
    end

    subgraph AIOrchestrator["5. Pipeline IA & Traitement n8n"]
        n8nWebhook["Webhook Ingestion n8n"]
        Whisper["Transcription Whisper"]
        LLM["Synthèse Exécutive LLM"]
        VisionOCR["Analyse Vision OCR (Notes manuscrites)"]
        DocGen["Générateur Documentaire (DOCX / Docs)"]
    end

    %% Flux clients vers proxy
    WebMic -->|HTTPS / Upload| Caddy
    ChromeExt -->|Pairing Token / Multipart| Caddy
    WebDashboard -->|REST API / SPA| Caddy

    %% Proxy vers Express
    Caddy -->|Proxy :3001| Express

    %% Express interne
    Express --> AuthModule
    Express --> StorageService
    Express --> WebhookHandler

    %% Stockage et base
    AuthModule -->|Vérification RLS| Postgres
    StorageService -->|Fichiers multimédias| S3Storage
    Express -->|Requêtes tenant-aware| Postgres

    %% Express vers n8n
    Express -->|POST multipart + Bearer Secret| n8nWebhook

    %% Pipeline n8n
    n8nWebhook --> Whisper
    n8nWebhook --> VisionOCR
    Whisper --> LLM
    VisionOCR --> LLM
    LLM --> DocGen

    %% Callback n8n vers Express
    DocGen -->|POST callback + X-Webhook-Secret| WebhookHandler
    WebhookHandler -->|Commit atomique compte rendu & actions| Postgres
```

---

## 3. Cartographie des Répertoires et Modules

| Répertoire / Fichier | Responsabilité principale | Technologies clés |
| :--- | :--- | :--- |
| [`server.ts`](file:///home/carlos-simpore/StudioProjects/reunitool/server.ts) | Point d'entrée de l'API Backend monolithique modulaire (Auth, Réunions, Templates, Fichiers, Kanban, Audit, Extension Pairing). | Express, TypeScript, Argon2, Multer, AWS SDK |
| [`src/`](file:///home/carlos-simpore/StudioProjects/reunitool/src/) | Code source du Frontend (SPA). Vues, composants d'interface, gestion de thème et client d'API. | React 19, TypeScript, TailwindCSS v4, Vite, Motion |
| ├── [`src/components/views/`](file:///home/carlos-simpore/StudioProjects/reunitool/src/components/views/) | Pages applicatives (`MeetingDetailView`, `MeetingsListView`, `MyActionsView`, `DashboardView`, `SettingsView`, etc.). | React, Lucide Icons |
| ├── [`src/components/layout/`](file:///home/carlos-simpore/StudioProjects/reunitool/src/components/layout/) | En-têtes, barres latérales, structures réutilisables. | React |
| └── [`src/services/`](file:///home/carlos-simpore/StudioProjects/reunitool/src/services/) | Couche d'appels API typés et abstractions de requêtes. | Fetch API, TypeScript |
| [`chrome-extension/`](file:///home/carlos-simpore/StudioProjects/reunitool/chrome-extension/) | Extension Manifest v3 pour captation dual-stream (audio onglet + micro / vidéo) et appairage sécurisé. | Manifest V3, WebRTC, Offscreen API |
| [`db/migrations/`](file:///home/carlos-simpore/StudioProjects/reunitool/db/migrations/) | Scripts SQL numérotés pour le schéma, les politiques RLS, l'audit et le durcissement. | PostgreSQL SQL, RLS |
| [`docs/`](file:///home/carlos-simpore/StudioProjects/reunitool/docs/) | Documentation d'exploitation, guides d'intégration n8n, sauvegardes et sécurité. | Markdown |
| [`scripts/`](file:///home/carlos-simpore/StudioProjects/reunitool/scripts/) | Outils d'automatisation : migrations (`migrate.ts`), rétention (`retention.ts`), build d'extension. | Node.js, tsx |
| [`docker-compose.yml`](file:///home/carlos-simpore/StudioProjects/reunitool/docker-compose.yml) & [`docker-compose.prod.yml`](file:///home/carlos-simpore/StudioProjects/reunitool/docker-compose.prod.yml) | Orchestration des conteneurs (App, PostgreSQL, S3/MinIO, Caddy). | Docker Compose |
| [`_bmad/`](file:///home/carlos-simpore/StudioProjects/reunitool/_bmad/) | Configuration et outillage de l'équipe d'agents IA BMAD. | BMAD Method v6.12 |

---

## 4. Cycle de Vie d'une Réunion (Séquence de Traitement)

```mermaid
sequenceDiagram
    autonumber
    actor User as Utilisateur (Organisateur)
    participant Client as Frontend / Extension Chrome
    participant API as Backend Express (:3001)
    participant DB as PostgreSQL (RLS)
    participant S3 as Stockage S3
    participant N8N as Pipeline n8n (Souverain)

    User->>Client: Démarre captation (Audio/Vidéo ou Web Magnétophone)
    User->>Client: Clôture la réunion et valide l'envoi
    Client->>API: POST /api/meetings/process (multipart: audio, métadonnées, photos)
    
    API->>DB: INSERT meeting (statut: 'processing', tenant_id)
    API->>S3: Upload fichiers bruts audio/photos
    API-->>Client: 202 Accepted (session_id, statut immédiat)

    API->>N8N: POST webhook (flux audio, secret Bearer, session_id)
    
    rect rgb(240, 248, 255)
        Note over N8N: Pipeline n8n en tâche de fond
        N8N->>N8N: FFmpeg (conversion MP3 16kHz)
        N8N->>N8N: Whisper (Transcription intégrale)
        N8N->>N8N: LLM (Synthèse, Décisions clés, Tâches P1-P4)
        N8N->>N8N: Vision (OCR et consolidation des photos de notes)
    end

    N8N->>API: POST /api/v1/n8n/callback (X-Webhook-Secret)
    API->>DB: UPDATE meeting (statut: 'ready', compte-rendu V1, tâches Kanban)
    API->>DB: INSERT audit_log (événement de restitution IA)

    User->>Client: Ouvre MeetingDetailView
    Client->>API: GET /api/meetings/:id
    API->>DB: SELECT meeting WHERE tenant_id = current_tenant (RLS)
    DB-->>API: Données meeting validées
    API-->>Client: Restitution compte-rendu & tableau Kanban
    User->>Client: Amendement manuel (V2), validation officielle et export PDF/DOCX
```

---

## 5. Modèle de Sécurité et Multi-Tenancy (RLS)

L'architecture de persistance de REUNItool repose sur une séparation stricte des données :

```mermaid
erDiagram
    ORGANISATIONS ||--o{ STRUCTURES : "possède"
    ORGANISATIONS ||--o{ USERS : "emploie"
    STRUCTURES ||--o{ USERS : "rattache"
    ORGANISATIONS ||--o{ MEETINGS : "isole par RLS"
    MEETINGS ||--o{ FILES : "contient"
    MEETINGS ||--o{ ACTIONS : "génère (Kanban)"
    MEETINGS ||--o{ AUDIT_LOGS : "trace"

    ORGANISATIONS {
        uuid id PK
        string name
        int retention_days
        timestamp created_at
    }
    MEETINGS {
        uuid id PK
        uuid organisation_id FK
        string title
        string status
        text transcript
        jsonb summary
        timestamp meeting_date
    }
    ACTIONS {
        uuid id PK
        uuid meeting_id FK
        string title
        string priority
        string status
        string assignee
    }
    FILES {
        uuid id PK
        uuid meeting_id FK
        string file_type
        string s3_key
        int file_size
    }
```

### Principes Clés de Sécurité :
* **Isolation RLS (Row Level Security)** : Chaque table métier filtre automatiquement les requêtes selon `current_setting('app.current_organisation_id')`. Aucun utilisateur ne peut accéder aux données d'une organisation tierce, même en cas de faille applicative dans la clause `WHERE`.
* **Rôles et Capacités** : Système granulaire de permissions (`meeting.read`, `meeting.edit`, `kanban.update`, `user.manage`, `template.manage`) vérifié via le middleware `requireCap()`.
* **Authentification Robuste** : Mots de passe hachés avec **Argon2id**, sessions transmises par cookies **HttpOnly**, SameSite et Secure.
* **Appairage d'Extension Sécurisé** : L'extension Chrome n'embarque aucun identifiant permanent ; elle s'authentifie par un code d'appairage à usage unique (`/api/extension/pairing-code`) générant un jeton révocable.

---

## 6. Guide de Démarrage Rapide (Onboarding Développeur)

### Prérequis
* **Node.js** : version 22+ requise
* **PostgreSQL** : version 16+ (idéalement 17 avec extension RLS activée)
* **Docker & Docker Compose** (pour l'environnement conteneurisé)

### Configuration Locale
1. Cloner le projet et copier les variables d'environnement :
   ```bash
   cp .env.example .env
   ```
2. Installer les dépendances du projet :
   ```bash
   npm install
   ```
3. Initialiser la base de données et exécuter les migrations :
   ```bash
   npm run db:migrate
   ```

### Commandes Utiles au Quotidien

| Commande | Rôle |
| :--- | :--- |
| `npm run dev` | Lance le serveur de développement Frontend Vite sur le port `3000`. |
| `npm run server` | Lance le serveur d'API Backend TypeScript avec `tsx` sur le port `3001`. |
| `npm run build:all` | Compile le frontend (`vite build`), le backend (`esbuild`) et l'extension Chrome. |
| `npm run test` | Exécute la suite de tests automatisés (`tsx --test tests/**/*.test.ts`). |
| `npm run lint` | Vérifie les types TypeScript sur l'ensemble du projet sans émettre de code. |
| `npm run retention:run` | Exécute le script de purge automatique selon les politiques de rétention. |
