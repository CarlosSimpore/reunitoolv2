# Spécification & Guide de mise à jour du Workflow n8n — REUNItool

Ce document décrit les ajustements à apporter à votre workflow n8n existant pour prendre en charge le flux réel de réunions avec support **Audio Only**.

---

## 1. Contrat d'Entrée Webhook

### Route & Méthode
- **Méthode** : `POST`
- **Chemin** : `/webhook/reunitool-meeting` (ou l'URL renseignée dans `N8N_MEETING_WEBHOOK_URL`)
- **Format** : `multipart/form-data`
- **Sécurité** : En-tête `Authorization: Bearer <N8N_WEBHOOK_SECRET>` (injecté côté serveur REUNItool, jamais exposé au navigateur).

### Paramètres Multipart reçus :
| Champ | Type | Description |
|---|---|---|
| `file` | Binaire | Fichier audio (WebM Opus, WAV, MP3) |
| `capture_mode` | Texte | `'audio'` |
| `platform` | Texte | `'google_meet'`, `'zoom'`, `'teams'`, `'uploaded_audio'` |
| `meeting_id` | Texte | Identifiant unique de session REUNItool (ex: UUID) |
| `session_id` | Texte | Identifiant canonique de session |
| `title` | Texte | Titre de la réunion |
| `date_reunion` | Texte (ISO) | Horodatage de début |
| `mime_type` | Texte | `audio/webm;codecs=opus`, etc. |
| `is_confidentiel` | Booléen | `'true'` ou `'false'` |
| `participants` | JSON string | Liste des participants si détectés |

---

## 2. Architecture du Workflow n8n

```text
                  +---------------------------+
                  |  n8n Webhook Node         |
                  |  POST /reunitool-meeting  |
                  +-------------+-------------+
                                |
                                v
                  +-------------+-------------+
                  | Whisper Node              |
                  | (OpenAI / Local Whisper)  |
                  +-------------+-------------+
                                |
                                v
                  +-------------+-------------+
                  | Normalisation & AI LLM    |
                  | (Synthèse, Décisions,     |
                  |  Recommandations)         |
                  +-------------+-------------+
                                |
                                v
                  +-------------+-------------+
                  | Google Docs / DOCX Node   |
                  | (Génération du CR)        |
                  +-------------+-------------+
                                |
                                v
                  +---------------------------+
                  | Callback HTTP Node        |
                  | POST /api/v1/n8n/callback |
                  | X-Reunitool-Callback-Secret
                  +---------------------------+
```

---

## 3. Configuration Détaillée du Callback

Le nœud final envoie le compte rendu structuré et les actions à REUNItool :
- **URL** : `{{ $env.PUBLIC_APP_URL }}/api/v1/n8n/callback`
- **Header** : `X-Reunitool-Callback-Secret: {{ $env.N8N_CALLBACK_SECRET }}`
- **Body JSON** :
  - `session_id` : l'identifiant session reçu au départ
  - `status` : `"SUCCESS"` ou `"FAILED"`
  - `data.compte_rendu.synthese_executive`
  - `data.compte_rendu.decisions_cles` (tableau)
  - `data.kanban_actions` (tableau de tâches)
  - `data.documents.gdoc_url` (lien du document généré)

2. **Prochaine Étape (Chunked Streaming Upload)** :
   - Pour les réunions audio longues (> 3 heures, > 100 Mo) :
   - Possibilité d'utiliser l'upload chunké pour éviter toute coupure réseau transitoire.

