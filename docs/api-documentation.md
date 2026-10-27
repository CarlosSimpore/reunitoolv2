# Spécification et Référence des API — REUNItool v2.5

> **Rédigé par :** Paige (Technical Writer 📝)  
> **Statut :** Spécification technique active  
> **Date de mise à jour :** Octobre 2026  
> **Version API :** v1 / REST monolithique modulaire (:3001)  

---

## 1. Vue d'Ensemble & Protocoles de Sécurité

L'API de **REUNItool v2.5** est exposée sur le port `3001` (ou en frontal HTTPS via le proxy inverse Caddy sur le port `443`).  
Elle implémente une étanchéité multi-tenant absolue garantie au niveau de PostgreSQL par le mécanisme **Row-Level Security (RLS)**.

### Modes d'Authentification

```mermaid
graph TD
    ClientWeb["Frontend Web (SPA React)"] -->|Cookie HttpOnly: reunitool_session| AuthFilter["Filtre d'Authentification (authenticate)"]
    ChromeExt["Extension Chrome"] -->|Header: X-Reunitool-Token| AuthFilter
    N8NWorker["Orchestrateur n8n"] -->|Header: X-Webhook-Secret| N8NCallback["Endpoint Callback n8n"]

    AuthFilter -->|Résolution Session| UserStore["Magasin de Sessions / DB"]
    UserStore -->|Injection Contexte| TenantContext["req.tenantContext { orgId, userId, role }"]
    TenantContext -->|RLS Context| PostgresDB[("PostgreSQL 17 RLS Session")]
```

1. **Client Web (SPA React)** :
   * Cookie sécurisé : `reunitool_session` (`HttpOnly`, `SameSite=Lax`, `Secure` en production).
   * Gestion d'état côté serveur avec invalidation instantanée (`/api/auth/logout` ou révocation admin).
2. **Extension Chrome** :
   * En-tête HTTP : `X-Reunitool-Token: <token>`
   * Jeton révocable obtenu par un protocole d'appairage à code éphémère (durée de validité : 5 min).
3. **Callbacks n8n** :
   * En-tête HTTP : `X-Webhook-Secret: <N8N_CALLBACK_SECRET>` ou `X-Reunitool-Callback-Secret: <N8N_CALLBACK_SECRET>`.

### Matrice des Rôles et Capacités (`requireCap`)

| Capacité (`Capability`) | Description | `super_admin` | `directeur_cabinet` | `charge_mission` | `invite` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `meeting.read` | Consultation des séances et comptes rendus | ✅ | ✅ | ✅ | ✅ (assigné) |
| `meeting.create` | Lancement de captation / Ingestion réunion | ✅ | ✅ | ✅ | ❌ |
| `meeting.edit` | Amendement du compte rendu & métadonnées | ✅ | ✅ | ✅ | ❌ |
| `kanban.update` | Déplacement et mise à jour d'actions Kanban | ✅ | ✅ | ✅ | ✅ (les siennes) |
| `attachment.add` | Ajout de pièces jointes et photos de notes | ✅ | ✅ | ✅ | ❌ |
| `attachment.remove` | Suppression de documents joints | ✅ | ✅ | ❌ | ❌ |
| `template.read` | Téléchargement / Lecture de templates DOCX | ✅ | ✅ | ✅ | ❌ |
| `template.manage` | Création / Versioning des gabarits officiels | ✅ | ✅ | ❌ | ❌ |
| `user.manage` | Gestion des utilisateurs, structures et RLS | ✅ | ✅ | ❌ | ❌ |
| `audit.read` | Consultation des journaux de traçabilité | ✅ | ✅ | ❌ | ❌ |

---

## 2. Référentiel des Endpoints

### 2.1 Santé & Diagnostic

#### `GET /api/health`
* **Accès :** Public
* **Description :** Vérification de l'état du serveur backend, de la connexion PostgreSQL et du stockage S3.
* **Réponse (200 OK) :**
  ```json
  {
    "status": "healthy",
    "version": "2.5.0",
    "database": "connected",
    "storage": "connected",
    "timestamp": "2026-10-23T22:00:00.000Z"
  }
  ```

---

### 2.2 Authentification & Gestion Organisation

#### `POST /api/auth/register-org`
* **Accès :** Public (provisionnement initial)
* **Payload :**
  ```json
  {
    "organisation_nom": "Ministère de la Transition Numérique",
    "admin_nom": "Alexandre Dupont",
    "admin_email": "alexandre.dupont@numerique.gouv.fr",
    "admin_mot_de_passe": "MotDePasseTresComplexe!2026"
  }
  ```
* **Réponse (201 Created) :** Crée l'organisation, provisionne l'administrateur avec le rôle `super_admin` et initialise le cookie de session.

#### `POST /api/auth/login`
* **Accès :** Public
* **Payload :**
  ```json
  {
    "email": "user@organisation.fr",
    "mot_de_passe": "mon_mot_de_passe"
  }
  ```
* **Réponse (200 OK) :** Positionne le cookie de session `reunitool_session` et retourne les informations du profil utilisateur.

#### `POST /api/auth/logout`
* **Accès :** Authentifié
* **Description :** Détruit la session active en base et efface le cookie HTTP.

#### `GET /api/auth/me`
* **Accès :** Authentifié
* **Réponse (200 OK) :**
  ```json
  {
    "user": {
      "id": "uuid-user",
      "email": "user@organisation.fr",
      "nom": "Alexandre Dupont",
      "role": "directeur_cabinet",
      "organisation_id": "uuid-org",
      "structure_id": "uuid-structure"
    },
    "organisation": {
      "id": "uuid-org",
      "nom": "Direction Générale",
      "retention_jours": 365
    }
  }
  ```

---

### 2.3 Gestion des Réunions & Traitement Hybride

#### `GET /api/meetings`
* **Accès :** Authentifié (`meeting.read`)
* **Paramètres de requête :** `limit` (défaut: 50), `offset` (défaut: 0), `status`, `search`.
* **Réponse (200 OK) :** Liste paginée des réunions accessibles au tenant actuel.

#### `GET /api/meetings/:id`
* **Accès :** Authentifié (`meeting.read`)
* **Réponse (200 OK) :** Détails complets de la séance (compte rendu V1/V2, participants, pièces jointes, actions Kanban, statut).

#### `POST /api/meetings/process` (Ingestion Directe Multipart)
* **Accès :** Authentifié (`meeting.create`)
* **Content-Type :** `multipart/form-data`
* **Champs Formulaire :**
  * `titre` *(string, requis)* : Titre de la séance
  * `date_reunion` *(ISO string, optionnel)* : Date de la séance (défaut : maintenant)
  * `is_confidentiel` *(boolean, optionnel)* : Masquer aux profils non habilités
  * `participants` *(JSON array string)* : Ex. `["M. Martin", "Mme Curie"]`
  * `type_canal` *(string)* : `extension_chrome` | `magnetophone_web` | `depot_drive` | `import_fichier`
  * `document_template_id` *(uuid, optionnel)* : Gabarit officiel à appliquer
  * `audio_file` ou `file` *(Binary, requis)* : Enregistrement brut (WebM, MP4, WAV, MP3)
  * `photo_note_0`, `photo_note_1` *(Binary, optionnels)* : Photos de notes de séance
* **Réponse (202 Accepted) :**
  ```json
  {
    "success": true,
    "session_id": "c1f7b8e0-4a8b-4b11-9a7c-d32e92c6b412",
    "statut": "TRAITEMENT_IA",
    "message": "Enregistrement reçu, transfert vers le pipeline n8n en cours"
  }
  ```

#### `PATCH /api/meetings/:id/compte-rendu` (Amendement & Verrouillage)
* **Accès :** Authentifié (`meeting.edit`)
* **Payload :**
  ```json
  {
    "synthese_executive": "Version révisée par le cabinet...",
    "decisions_cles": ["Décision 1 validée", "Budget alloué : 50k€"],
    "points_discussion": [
      { "theme": "Budget", "resume": "Accord unanime sur la ventilation" }
    ],
    "risques_alertes": ["Délai de livraison tendu"],
    "lockOfficial": true
  }
  ```
* **Comportement :** Si `lockOfficial: true`, la séance passe au statut `VALIDE`. Tout callback ultérieur ou tentative d'écrasement déclenchera une erreur HTTP `409 Conflict` (`OfficialReportLockedError`).

---

### 2.4 Intégration n8n (Contrat Webhook & Callback)

```mermaid
sequenceDiagram
    autonumber
    participant REUNI as Backend REUNItool
    participant N8N as Pipeline n8n
    
    Note over REUNI: Après réception du fichier audio
    REUNI->>N8N: POST {{N8N_WEBHOOK_URL}} (multipart)<br/>Authorization: Bearer <SECRET>
    Note over N8N: Extraction Whisper, LLM, OCR, DOCX
    N8N-->>REUNI: 200 OK (Prise en compte)
    
    Note over N8N: Une fois le traitement terminé
    N8N->>REUNI: POST /api/v1/n8n/callback<br/>X-Webhook-Secret: <SECRET>
    alt Succès
        REUNI-->>N8N: 200 OK { success: true, message: "..." }
    else Rapport déjà verrouillé par DirCab
        REUNI-->>N8N: 409 Conflict { error: "Compte rendu officiel verrouillé", code: "REPORT_LOCKED" }
    end
```

#### Callback n8n : `POST /api/v1/n8n/callback`
* **Accès :** Sécurisé par `X-Webhook-Secret` ou `X-Reunitool-Callback-Secret`.
* **Payload en cas de SUCCÈS :**
  ```json
  {
    "session_id": "c1f7b8e0-4a8b-4b11-9a7c-d32e92c6b412",
    "status": "SUCCESS",
    "data": {
      "compte_rendu": {
        "titre": "Comité de Direction Stratégique",
        "date": "2026-10-23T14:00:00.000Z",
        "synthese_executive": "La séance a permis de cadrer le déploiement v2.5...",
        "decisions_cles": [
          "Validation du calendrier de déploiement en production au 1er novembre.",
          "Attribution de l'enveloppe budgétaire pour l'infrastructure souveraine."
        ],
        "points_discussion": [
          {
            "theme": "Sécurité & RLS",
            "resume": "Présentation des résultats des tests de pénétration RLS."
          }
        ],
        "risques_alertes": [
          "Disponibilité des équipes ministérielles lors de la phase de bascule."
        ],
        "raw_transcription": "Texte intégral de la transcription Whisper..."
      },
      "documents": {
        "gdoc_url": "https://docs.google.com/document/d/xxxx",
        "docx_download_url": "https://storage.reunitool.fr/exports/cr-c1f7b8e0.docx"
      },
      "kanban_actions": [
        {
          "action": "Finaliser la configuration du Caddyfile en pré-production",
          "responsable": "Marie Curie",
          "email": "marie.curie@organisation.fr",
          "echeance": "2026-10-28",
          "priorite": "P1-Critique",
          "statut": "A_FAIRE"
        },
        {
          "action": "Préparer la note de synthèse pour le Secrétariat Général",
          "responsable": "Jean Dupont",
          "email": "jean.dupont@organisation.fr",
          "echeance": "2026-10-30",
          "priorite": "P2-Haute",
          "statut": "A_FAIRE"
        }
      ]
    }
  }
  ```

* **Payload en cas d'ÉCHEC :**
  ```json
  {
    "session_id": "c1f7b8e0-4a8b-4b11-9a7c-d32e92c6b412",
    "status": "FAILED",
    "error": "Échec de transcription Whisper : fichier audio inaudible ou corrompu"
  }
  ```

---

### 2.5 Tableau Kanban & Actions Décisionnelles

#### `GET /api/kanban`
* **Accès :** Authentifié (`meeting.read`)
* **Description :** Retourne l'ensemble des tâches extraites pour l'organisation connectée, filtrées par politique RLS.

#### `PATCH /api/kanban/:taskId`
* **Accès :** Authentifié (`kanban.update`)
* **Payload :**
  ```json
  {
    "statut": "EN_COURS",
    "priorite": "P1-Critique",
    "responsable_nom": "Marie Curie",
    "echeance": "2026-10-29"
  }
  ```

---

### 2.6 Appairage de l'Extension Chrome

#### `POST /api/extension/pairing-code`
* **Accès :** Authentifié (depuis le Dashboard Web)
* **Description :** Génère un code à 6 chiffres valable 5 minutes affiché à l'écran de l'utilisateur.
* **Réponse :** `{ "code": "849201", "expires_in": 300 }`

#### `POST /api/extension/pair`
* **Accès :** Public (depuis la popup de l'extension Chrome)
* **Payload :**
  ```json
  {
    "code": "849201",
    "client_name": "Chrome sur MacOS - Poste Alexandre"
  }
  ```
* **Réponse (200 OK) :**
  ```json
  {
    "token": "rt_ext_9f83ab293e8471b02...",
    "organisation_id": "uuid-org",
    "user_id": "uuid-user"
  }
  ```

---

### 2.7 Gestion des Erreurs et Codes HTTP

| Code HTTP | Signification | Contexte d'émission typique |
| :--- | :--- | :--- |
| **`200 OK`** | Succès | Consultation, modification réussie. |
| **`201 Created`** | Ressource créée | Création d'organisation, utilisateur, gabarit. |
| **`202 Accepted`** | Pris en compte | Traitement audio asynchrone envoyé à n8n. |
| **`400 Bad Request`** | Paramètre invalide | Fichier manquant, UUID malformé, payload invalide. |
| **`401 Unauthorized`** | Non authentifié | Cookie absent, token d'extension expiré ou secret n8n erroné. |
| **`403 Forbidden`** | Droits insuffisants | Capacité manquante pour le rôle de l'utilisateur (`requireCap`). |
| **`404 Not Found`** | Introuvable | Réunion inexistante ou masquée par l'isolation RLS. |
| **`409 Conflict`** | Conflit / Verrou | Compte rendu officiel déjà validé (`OfficialReportLockedError`). |
| **`500 Server Error`** | Erreur interne | Échec de connexion base ou incident non intercepté. |

### Modèles de comptes rendus et organisation (27 octobre 2026)

- L’inscription sans `structure_nom` retourne `structure: null` et `user.structure_id: null`. Aucune direction par défaut n’est créée. Une structure explicitement renseignée reste créée avec l’administrateur initial.
- `POST /api/users` refuse les rôles inconnus (400), l’attribution de `super_admin` par un directeur (403), ainsi qu’un `structure_id` étranger, invalide ou inactif (400).
- `POST /api/templates` accepte un multipart avec `nom`, `document_type`, `description` et un `file` Word/PDF facultatif. Sans fichier, `contenu_markdown` sert de structure. Les noms canoniques retournés sont `name`, `document_type`, `description`, `mime_type`, `version` et `active`.
- `document_template_id` sur `/api/meetings/process` doit référencer un modèle actif de l’organisation authentifiée. Les imports de fichiers utilisent le canal `import_fichier` ; les plateformes connues ne sont pas inférées depuis le fichier.
- Intake n8n : `template_file` contient la référence binaire, `template_description` les consignes, avec `template_name` et `template_mime_type`. `template_url` n’est fourni que lorsqu’une URL S3 signée est disponible (15 min). Le workflow doit lire ces champs pour appliquer la référence. Les anciennes parties audio/photos et le callback sont conservés.
