# Intégration n8n REUNItool v2.5 (Octobre 2026)

Ce document décrit le contrat d'échange bidirectionnel entre le backend **REUNItool v2.5** et **n8n**.

---

## 1. Flux Global

```text
Capture (Extension Chrome / Web Magnétophone)
             │
             ▼
REUNItool Backend (:3001)
  - Enregistre la réunion dans PostgreSQL (statut: EN_ATTENTE_IA)
  - Prépare l'ID canonique session_id (UUID)
             │
             ▼ POST multipart/form-data
n8n Webhook Intake (/webhook/reunitool-meeting)
  - Extraction audio si vidéo (FFmpeg)
  - Transcription (Whisper)
  - Analyse & Synthèse (LLM / GPT-4o)
  - Vision (Analyse des notes photo si présentes)
  - Génération Google Docs / DOCX
             │
             ▼ POST JSON (X-Webhook-Secret)
REUNItool Backend Callback (/api/v1/n8n/callback)
  - Validation du secret
  - Transaction atomique PostgreSQL :
      * Met à jour réunions (statut: A_REVISER)
      * Enregistre comptes_rendus (V1)
      * Remplit les taches_kanban
             │
             ▼
Dashboard REUNItool (Directeur de Cabinet & Agents)
```

---

## 2. Contrat Intake (REUNItool -> n8n)

### Point de terminaison
`POST {{N8N_MEETING_WEBHOOK_URL}}` (par défaut `http://localhost:5678/webhook/reunitool-meeting`)

### Authentification
En-tête HTTP :
```http
Authorization: Bearer <N8N_WEBHOOK_SECRET>
```

### Corps de la requête (`multipart/form-data`)

| Champ | Type | Description |
| :--- | :--- | :--- |
| `session_id` | `UUID` | **Identifiant unique canonique** de la réunion dans REUNItool |
| `meeting_id` | `String` | Identifiant de corrélation (égal à `session_id` ou ID plateforme) |
| `titre_reunion` | `String` | Titre de la séance de travail |
| `date_reunion` | `ISO 8601` | Date et heure de la séance |
| `is_confidentiel` | `Boolean` | `"true"` ou `"false"` (flag de confidentialité) |
| `participants` | `JSON Array` | Ex: `["Jean Dupont", "Marie Curie"]` |
| `type_canal` | `String` | `extension_chrome` \| `magnetophone_web` \| `depot_drive` |
| `capture_mode` | `String` | `audio` \| `video` |
| `mime_type` | `String` | Ex: `audio/webm;codecs=opus` ou `video/webm;codecs=vp9,opus` |
| `file` ou `media_file` | `Binary` | Fichier audio ou vidéo enregistré |
| `audio_file` | `Binary` | Alias rétro-compatible du fichier média |
| `photo_note_0`, `photo_note_1` | `Binary` | Photos de notes de séance manuscrites (optionnel) |

---

## 3. Extraction Audio Vidéo dans n8n (FFmpeg)

Si `capture_mode == 'video'`, n8n exécute un nœud **Execute Command** pour extraire la piste audio avant d'appeler Whisper :

```bash
ffmpeg -i input_recording.webm -vn -acodec libmp3lame -b:a 64k -ar 16000 output_audio.mp3
```

---

## 4. Contrat Callback (n8n -> REUNItool)

Dès que la transcription, la synthèse et la génération documentaire sont terminées, n8n effectue un appel HTTP POST vers REUNItool.

### Point de terminaison
`POST {{PUBLIC_APP_URL}}/api/v1/n8n/callback`

### Authentification
En-tête HTTP obligatoire :
```http
X-Webhook-Secret: <N8N_CALLBACK_SECRET>
```

### Schéma JSON du Payload de Succès

```json
{
  "session_id": "00000000-0000-0000-0000-000000000001",
  "status": "SUCCESS",
  "data": {
    "compte_rendu": {
      "titre": "Comité de Pilotage Décarbonation",
      "date": "2026-10-08",
      "synthese_executive": "Validation de l'allocation budgétaire et désignation des chefs de file...",
      "decisions_cles": [
        "Validation de l'allocation budgétaire de 4,5M€ pour le Q1 2027.",
        "Désignation de la DG Énergie comme pilote du comité."
      ],
      "points_discussion": [
        {
          "theme": "Co-financement des Collectivités",
          "resume": "Débat sur le pourcentage de participation des régions, fixé à 30%."
        }
      ],
      "risques_alertes": [
        "Risque de retard d'approvisionnement logistique sur les onduleurs."
      ],
      "raw_transcription": "Bonjour à toutes et à tous, nous ouvrons la séance..."
    },
    "documents": {
      "gdoc_url": "https://docs.google.com/document/d/1XyZ_AbCdEfGhIjKlMnOpQrStUvWxYz/edit",
      "docx_download_url": "https://storage.reunitool.gouv.fr/exports/CR_20261008.docx"
    },
    "kanban_actions": [
      {
        "action": "Finaliser le projet de circulaire budgétaire régionale",
        "responsable": "M. Paul Dupont",
        "email": "paul.dupont@ministere.gouv.fr",
        "echeance": "2026-10-25",
        "priorite": "P1-Critique",
        "statut": "A_FAIRE"
      },
      {
        "action": "Consolider la cartographie des points de raccordement",
        "responsable": "Mme Sophie Martin",
        "email": "sophie.martin@energie.gouv.fr",
        "echeance": "2026-11-05",
        "priorite": "P2-Haute",
        "statut": "EN_COURS"
      }
    ]
  }
}
```

### Schéma JSON du Payload en cas d'Échec

```json
{
  "session_id": "00000000-0000-0000-0000-000000000001",
  "status": "FAILED",
  "error": "Whisper audio transcription timed out after 3 retries"
}
```

---

## 5. Idempotence & Gestion des Retries

- Le endpoint `/api/v1/n8n/callback` est **idempotent**.
- Si n8n rejoue le webhook suite à un timeout réseau, REUNItool effectue une mise à jour SQL `ON CONFLICT (reunion_id) DO UPDATE` sur le compte rendu et remplace sans duplication les tâches Kanban associées.
- Les réunions mises à jour passent au statut `A_REVISER` pour relecture humaine par le directeur de cabinet ou l'agent habilité.

