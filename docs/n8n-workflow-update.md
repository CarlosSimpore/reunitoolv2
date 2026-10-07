# Spécification & Guide de mise à jour du Workflow n8n — Reunitool

Ce document décrit les ajustements à apporter à votre workflow n8n existant pour prendre en charge le flux réel de réunions avec support **Audio Only** et **Audio + Video**.

---

## 1. Contrat d'Entrée Webhook

### Route & Méthode
- **Méthode** : `POST`
- **Chemin** : `/reunitool-meeting` (ou l'URL renseignée dans `N8N_MEETING_WEBHOOK_URL`)
- **Format** : `multipart/form-data`
- **Sécurité** : En-tête `Authorization: Bearer <N8N_WEBHOOK_SECRET>` (injecté côté serveur Reunitool Proxy, jamais exposé au navigateur).

### Paramètres Multipart reçus :
| Champ | Type | Description |
|---|---|---|
| `file` | Binaire | Fichier média (WebM Opus ou WebM VP8/VP9) |
| `capture_mode` | Texte | `'audio'` ou `'video'` |
| `platform` | Texte | `'google_meet'`, `'zoom'`, `'teams'`, `'uploaded_audio'` |
| `meeting_id` | Texte | Identifiant unique de session Reunitool (ex: `meet-m3k8...`) |
| `title` | Texte | Titre de la réunion |
| `started_at` | Texte (ISO) | Horodatage de début |
| `ended_at` | Texte (ISO) | Horodatage de fin |
| `mime_type` | Texte | `audio/webm;codecs=opus`, `video/webm;codecs=vp9,opus`, etc. |
| `confidential` | Booléen | `'true'` ou `'false'` |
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
                  |  Switch Node              |
                  |  Condition: capture_mode  |
                  +------+--------------+-----+
                         |              |
        capture_mode == 'audio'   capture_mode == 'video'
                         |              |
                         |              v
                         |      +-----------------------------------------+
                         |      | Execute Command Node (FFmpeg)           |
                         |      | ffmpeg -i input.webm -vn -c:a libopus   |
                         |      |        audio.opus                       |
                         |      +-------------------+---------------------+
                         |                          |
                         +--------------+-----------+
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
                          | NocoDB Node (Upsert)      |
                          | session_id = meeting_id   |
                          +-------------+-------------+
                                        |
                                        v
                          +-------------+-------------+
                          | Google Docs Node          |
                          | (Génération du CR)        |
                          +---------------------------+
```

---

## 3. Configuration Détaillée des Nœuds n8n

### A. Nœud Switch (MIME / capture_mode)
- **Mode** : Rules
- **Rule 1** : `{{ $json.body.capture_mode }} equals 'video'` ou `{{ $binary.file.mimeType }} starts with 'video/'` -> Sortie Video
- **Default / Rule 2** : Sortie Audio

### B. Nœud d'extraction audio FFmpeg (pour les vidéos)
Dans le conteneur n8n (avec FFmpeg installé) :
```bash
ffmpeg -i {{ $binary.file.fileName }} -vn -c:a libopus -b:a 64k audio.opus
```
*Note : Si n8n s'exécute sans accès shell local, utiliser un nœud HTTP Request vers un micro-worker FFmpeg ou extraire via l'API OpenAI Whisper qui accepte aussi directement les fichiers vidéo WebM jusqu'à 25 Mo.*

### C. Nœud NocoDB (Persistance)
Pour permettre à Reunitool de retrouver immédiatement la réunion :
- Écrire `meeting_id` dans la colonne `session_id`.
- Écrire la synthèse dans `Synthese`.
- Écrire la transcription dans `Transcription`.
- Écrire les décisions dans `Decisions` (format JSON).
- Écrire les actions dans `recommandations` (format JSON).
- Écrire le lien du document Google Docs dans `lien_docs`.
- Passer `statut` à `completed` (ou `ready`).

---

## 4. Stratégie Vidéo MVP vs Prochaine Étape Chunk Upload

1. **MVP Actuel** :
   - Vidéo limitée à **15 minutes maximum** pour garantir la stabilité de l'upload direct (environ 90 Mo à 800 kbps).
   - Multer avec `diskStorage` reçoit le flux sans saturer la RAM.
   - n8n reçoit le fichier WebM complet en multipart.

2. **Prochaine Étape (Chunked Streaming Upload)** :
   - Pour les réunions vidéo longues (> 1 heure, 500–800 Mo) :
   - Utiliser les sessions chunkées (`/api/meetings/upload/session/init` + `/api/meetings/upload/session/:id/chunk`)
   - Éviter d'accumuler de gros blobs en mémoire navigateur.

