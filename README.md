# Reunitool — Meeting Intelligence Platform & Chrome Capture Extension

> **Philosophie V1 :** *"Capture → n8n traite → Reunitool présente"*

Reunitool est une plateforme SaaS B2B accompagnée d'une extension Chrome Manifest V3 permettant d'enregistrer des réunions (Google Meet, Zoom Web, Teams Web), d'acheminer automatiquement le flux audio chiffré vers un workflow **n8n existant**, et de consulter la transcription, la synthèse exécutive, les décisions actées, les recommandations et le compte rendu Google Docs directement dans une interface épurée.

---

## 1. Architecture

```text
┌─────────────────┐       ┌───────────────────────┐       ┌─────────────────┐
│ Chrome Extension│ ───►  │ Reunitool Web Proxy   │ ───►  │ Workflow n8n    │
│ (tabCapture/V3) │       │ (/api/meetings/process│       │ (Whisper, IA,   │
└─────────────────┘       └───────────────────────┘       │ Google Docs)    │
                                      ▲                   └────────┬────────┘
                                      │                            │
                                      │                            ▼
┌─────────────────┐       ┌──────────┴────────────┐       ┌─────────────────┐
│ Reunitool Web   │ ◄───► │ NocoDB Read Proxy     │ ◄──── │ Base NocoDB     │
│ Dashboard App   │       │ (/api/meetings)       │       │ (m_meetings)    │
└─────────────────┘       └───────────────────────┘       └─────────────────┘
```

**Sécurité Absolue :**
- Aucun token NocoDB, secret n8n ou clé d'API n'est présent dans le bundle JavaScript client ou le manifest Chrome.
- Tous les flux transitent par les routes serveur `/api/*` configurées via variables d'environnement.

---

## 2. Démarrage de l'Application Web

### Prérequis
- Node.js 18+
- npm ou pnpm

### Installation
```bash
npm install
```

### Lancement en développement
```bash
npm run dev
```
L'application est accessible sur `http://localhost:3000`.

### Build de production
```bash
npm run build
npm start
```

---

## 3. Configuration des Variables d'Environnement (.env)

Copiez le fichier d'exemple :
```bash
cp .env.example .env
```

Renseignez vos accès :
```env
# URL de votre webhook n8n de capture
N8N_MEETING_WEBHOOK_URL=https://n8n.votredomaine.com/webhook/reunitool-meeting

# Secret d'authentification Bearer transmis à n8n
N8N_WEBHOOK_SECRET=votre_secret_webhook_n8n

# URL de lecture NocoDB
NOCODB_API_URL=https://nocodb.votredomaine.com/api/v2/tables/m_meetings/records

# Token API NocoDB (côté serveur uniquement)
NOCODB_API_TOKEN=votre_token_nocodb_ici

# URL publique de l'application
PUBLIC_APP_URL=https://reunitool.votredomaine.com
```

---

## 4. Extension Chrome Manifest V3 (`/chrome-extension`)

L'extension Chrome est autonome et compatible avec Google Chrome Manifest V3.

### Caractéristiques
- **Permissions minimales :** `tabCapture`, `activeTab`, `storage`, `offscreen`.
- **Consentement explicite :** Aucun enregistrement automatique non désiré.
- **Préservation de l'écoute :** Réachemine le flux capturé vers `AudioContext.destination` pour que l'utilisateur entende normalement la réunion pendant la capture.
- **Format léger :** Capture audio `audio/webm;codecs=opus` à 64 kbps (sans vidéo pour respecter la vie privée et économiser 90% de bande passante).
- **Persistance :** Stockage des segments en IndexedDB (`recording-store.ts`) pour parer aux fermetures accidentelles du popup.

### Installation dans Chrome
1. Ouvrez Google Chrome et accédez à `chrome://extensions/`.
2. Activez le **Mode développeur** (en haut à droite).
3. Cliquez sur **Charger l'extension non empaquetée** (*Load unpacked*).
4. Sélectionnez le dossier `/chrome-extension`.
5. Épinglez l'icône Reunitool dans votre barre d'outils.

### Test sur Google Meet
1. Rejoignez une réunion sur `https://meet.google.com/`.
2. L'icône Reunitool affiche un badge de détection.
3. Cliquez sur l'extension, puis sur **Start recording**.
4. Discutez normalement : le flux audio de l'onglet est capturé.
5. Cliquez sur **Stop recording** : l'audio est téléversé vers Reunitool et n8n.
6. Retrouvez votre synthèse et Google Doc dans le dashboard !

---

## 5. Contrat d'Interface Webhook n8n

### Événement Enregistrement Audio
```json
POST /api/meetings/process
Content-Type: multipart/form-data

event: "meeting.recording.ready"
source: "reunitool" | "chrome_extension"
platform: "google_meet" | "zoom" | "teams" | "uploaded_audio"
meeting_id: "meet-xyz"
title: "CODIR Hebdomadaire"
organizer_email: "carlossimpore47@gmail.com"
started_at: "2026-10-05T09:00:00Z"
ended_at: "2026-10-05T09:45:00Z"
recording: [Fichier binaire audio/webm opus]
```

### Événement Transcription Brute
```json
POST /api/meetings/process
Content-Type: application/json

{
  "event": "meeting.transcript.ready",
  "source": "reunitool",
  "platform": "google_meet",
  "meeting_id": "meet-xyz",
  "title": "Atelier technique",
  "transcription": "[00:01:00] Carlos: ..."
}
```

---

## 6. Mappage des Données NocoDB

Le modèle Reunitool unifie les colonnes NocoDB existantes :

| Champ NocoDB | Propriété Reunitool | Description |
|---|---|---|
| `Titre` | `title` | Nom de la séance |
| `Date_Seance` | `date` | Date de tenue |
| `Canal` | `channel` | Direction / Squad |
| `Plateforme` | `platform` | Meet, Zoom, Teams, Upload |
| `External_Meeting_Id` | `external_meeting_id` | Identifiant de corrélation externe |
| `Participants` | `participants` | Liste nominative des participants |
| `Synthese` | `summary` / `executive_summary` | Synthèse rédigée par n8n |
| `Decisions` | `decisions` | Tableau thématique des décisions |
| `recommandations` | `recommendations` | Actions avec responsables et échéances |
| `Amendements` | `amendments` | Registre des amendements (CASEM) |
| `statut` | `status` | `uploading`, `analyzing`, `completed`, `failed` |
| `lien_docs` | `document_url` | Lien Google Docs modifiable |
| `Is_Confidentiel` | `confidential` | Restriction d'accès |
