# Guide développeur de l’API REUNItool

**État :** guide du code présent dans ce dépôt. Les routes et formats doivent être confirmés sur l’instance déployée avant une intégration de production.  
**Base URL :** `https://<domaine-de-l-application>` (à remplacer après déploiement). En local, le serveur écoute par défaut sur `http://localhost:3001`.

Cette API permet de s’authentifier, de déposer et consulter des réunions, de modifier un compte rendu, et de recevoir les résultats produits par n8n. L’application utilise des sessions par cookie et une base multi-organisation. Le client ne doit pas fournir lui-même un identifiant d’organisation ou un rôle pour choisir son périmètre d’accès.

## Principes d’intégration

- API JSON sous `/api`, sauf les transferts de fichiers qui utilisent `multipart/form-data`.
- Pour les routes protégées, envoyer le cookie de session reçu à la connexion. Le cookie est `HttpOnly`; un client navigateur doit activer l’envoi des credentials (`credentials: "include"`).
- L’extension Chrome s’authentifie avec `X-Reunitool-Token`. Ce jeton est obtenu par le parcours d’appairage de l’extension, pas par un appel arbitraire d’un client tiers.
- Les dates doivent être transmises en ISO 8601 et les identifiants de réunion sont des UUID générés par REUNItool (`session_id`).
- Ne jamais exposer les secrets n8n dans un navigateur ou une application cliente. Le callback n8n est un endpoint serveur-à-serveur.

## Authentification

### Connexion

`POST /api/auth/login`

```http
Content-Type: application/json
```

```json
{
  "email": "utilisateur@exemple.org",
  "password": "mot-de-passe"
}
```

Réponse `200` : un cookie de session est posé dans `Set-Cookie` et le profil est renvoyé.

```json
{
  "success": true,
  "user": {
    "id": "<uuid>",
    "nom": "Dupont",
    "prenom": "Alex",
    "email": "utilisateur@exemple.org",
    "role": "directeur_cabinet",
    "organisation_id": "<uuid>"
  }
}
```

La session expire après 72 heures. Le point de terminaison applique une limite aux tentatives de connexion (`429`). Une authentification invalide renvoie `401`.

### Profil courant et déconnexion

- `GET /api/auth/me` — renvoie l’utilisateur et son organisation; nécessite une session.
- `POST /api/auth/logout` — invalide la session courante et efface le cookie.
- `POST /api/auth/change-password` — changement du mot de passe; nécessite une session.

### Inscription d’organisation

`POST /api/auth/register-org` crée une organisation et son premier utilisateur. Champs JSON obligatoires : `org_nom`, `org_sigle`, `nom`, `prenom`, `email`, `password`. `structure_nom`, `structure_sigle` et `org_secteur` sont facultatifs. Le mot de passe doit comporter au moins 12 caractères. Réponse : `201`; email déjà utilisé : `409`.

Ce parcours crée un utilisateur avec le rôle `directeur_cabinet`; il ne constitue pas une API publique de gestion générale des utilisateurs.

## Déposer une réunion

`POST /api/meetings/process` — session authentifiée, corps `multipart/form-data`. Le serveur crée la réunion, conserve les fichiers et transmet le dossier à l’URL n8n configurée côté serveur.

| Champ | Format | Notes |
|---|---|---|
| `file`, `media_file`, `audio_file` ou `recording` | fichier | Audio ou vidéo pris en charge par le validateur de média. Recommandé pour lancer la transcription. |
| `titre_reunion` ou `title` | texte | Le titre par défaut est « Séance de travail ». |
| `date_reunion` ou `started_at` | ISO 8601 | Date de la réunion; valeur courante par défaut. |
| `participants` | JSON encodé en texte | Exemple : `["A. Dupont","M. Traoré"]`. |
| `is_confidentiel` | booléen texte | `true` ou `false`. |
| `platform` | texte | Par exemple `teams`, `google_meet`, `physical`, `uploaded_audio`. |
| `source` | texte | Origine de la capture/import. |
| `type_canal` | texte | Canal de capture/import. |
| `document_template_id` | UUID | Modèle actif de la même organisation. |
| `photo_note_0`, `photo_note_1`, … | fichiers | Photos de notes éventuelles. |

Exemple avec `curl` (le cookie doit avoir été obtenu à la connexion) :

```sh
curl -X POST "$BASE_URL/api/meetings/process" \
  -b cookies.txt \
  -F 'titre_reunion=Comité de pilotage' \
  -F 'date_reunion=2026-12-02T09:00:00.000Z' \
  -F 'participants=["Alex Dupont","Samira Traoré"]' \
  -F 'is_confidentiel=false' \
  -F 'file=@reunion.webm;type=audio/webm'
```

Réponse actuelle : `200` lorsque la route termine son transfert, avec le nouvel identifiant canonique. Selon la configuration ou l’état de n8n, le transfert peut renvoyer une erreur plutôt qu’une acceptation asynchrone.

```json
{
  "success": true,
  "meeting_id": "<uuid>",
  "session_id": "<uuid>",
  "status": "processing",
  "statut": "TRAITEMENT_IA",
  "message": "Réunion transmise avec succès au pipeline n8n"
}
```

Conserver `session_id` : c’est la référence à transmettre au callback n8n. Le déploiement impose une taille maximale de téléversement configurable (300 Mo par défaut dans la configuration du serveur).

`POST /api/meetings/:id/process` relance le traitement d’une réunion existante. Le compte rendu doit être non validé et un fichier audio doit être rattaché; sinon la route renvoie notamment `409` (rapport verrouillé) ou `400` (audio absent).

## Consulter réunions et résultats

- `GET /api/meetings` — liste des réunions accessibles à l’utilisateur; la réponse contient `list` et `totalRows`.
- `GET /api/meetings/:id` — détail d’une réunion, compte rendu, fichiers et actions.
- `GET /api/meetings/:id/export` — export JSON comprenant réunion, compte rendu, actions, pièces jointes et événements d’audit.
- `GET /api/meetings/:id/audit` — événements d’audit liés à une réunion.
- `GET /api/dashboard/metrics` — indicateurs du tableau de bord.
- `GET /api/kanban` — actions Kanban accessibles.

Une réunion en traitement renvoie `statut` parmi les valeurs backend, par exemple `EN_ATTENTE_IA` ou `TRAITEMENT_IA`. Après callback réussi, elle passe à `A_REVISER`; l’API expose aussi un `status` simplifié (`processing`, `completed`, `failed`).

## Contrat du callback n8n

`POST /api/v1/n8n/callback` (alias historique : `POST /api/meetings/process/callback`). En-tête requis lorsque le secret est configuré :

```http
X-Reunitool-Callback-Secret: <N8N_CALLBACK_SECRET>
Content-Type: application/json
```

En production, le serveur refuse de démarrer avec les paramètres n8n requis manquants et le callback refuse les secrets absents/invalides. Le secret se configure côté serveur; n8n doit utiliser le secret correspondant depuis son gestionnaire de credentials.

Exemple de succès :

```json
{
  "session_id": "<uuid-renvoye-par-l-ingestion>",
  "status": "SUCCESS",
  "data": {
    "compte_rendu": {
      "titre": "Comité de pilotage",
      "date": "2026-12-02",
      "synthese_executive": "Synthèse à relire par les personnes habilitées.",
      "decisions_cles": ["Décision retenue"],
      "points_discussion": [{"theme": "Budget", "resume": "Options examinées."}],
      "risques_alertes": ["Échéance à confirmer"],
      "raw_transcription": "Transcription facultative"
    },
    "documents": {
      "gdoc_url": "https://docs.google.com/document/d/...",
      "docx_download_url": "https://exemple.org/compte-rendu.docx"
    },
    "kanban_actions": [
      {
        "action": "Envoyer la version révisée",
        "responsable": "Alex Dupont",
        "email": "alex@exemple.org",
        "echeance": "2026-12-10",
        "priorite": "P2-Haute",
        "statut": "A_FAIRE"
      }
    ]
  }
}
```

Le serveur accepte aussi les champs `compte_rendu`, `documents` et `taches_kanban` directement à la racine, pour compatibilité. Préférer le format `data` ci-dessus. Les champs réellement persistés pour le compte rendu sont la synthèse, les décisions, les points, les risques, la transcription et les liens de documents. Les actions sont remplacées lors de la réception d’un nouveau résultat.

Exemple d’échec :

```json
{
  "session_id": "<uuid>",
  "status": "FAILED",
  "error": "La transcription a échoué"
}
```

Le statut d’échec est enregistré comme `ECHEC_IA`. Un rapport officiel déjà validé est verrouillé : les mutations/callbacks correspondants répondent `409` avec le code `REPORT_LOCKED`. Un identifiant de session inconnu répond `404`; secret invalide `401`; corps sans `session_id` `400`.

## Modifier et valider un compte rendu

`PATCH /api/meetings/:id/compte-rendu` — session authentifiée, permission `meeting.edit`.

```json
{
  "synthese_executive": "Synthèse corrigée",
  "decisions_cles": ["Décision 1"],
  "points_discussion": [{"theme": "Calendrier", "resume": "Échéance ajustée."}],
  "risques_alertes": [],
  "lockOfficial": false
}
```

Mettre `lockOfficial` à `true` pour valider officiellement le rapport. Cette validation verrouille le compte rendu contre les modifications ultérieures, y compris les callbacks n8n; l’API répond `409` en cas de tentative de modification.

Autres opérations de gestion : `PATCH /api/meetings/:id` (métadonnées), `PATCH /api/meetings/:id/actions/:actionId` et `PATCH /api/kanban/:taskId` (actions). Les permissions dépendent du rôle attribué par l’organisation.

## Endpoints complémentaires

| Méthode et chemin | Objet |
|---|---|
| `GET /api/health` | Diagnostic public du serveur, de la base et de la configuration n8n. |
| `GET /api/organisations/current` | Organisation associée à la session. |
| `GET /api/structures`, `POST /api/structures`, `PATCH /api/structures/:id`, `DELETE /api/structures/:id` | Structures de l’organisation. |
| `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/status`, `PATCH /api/users/:id/role`, `POST /api/users/:id/revoke-sessions` | Gestion des utilisateurs autorisée. |
| `GET /api/templates`, `POST /api/templates`, `POST /api/templates/:id/versions`, `PATCH /api/templates/:id`, `GET /api/templates/:id/download` | Modèles de documents. |
| `POST /api/meetings/:id/files`, `GET /api/meetings/:id/files`, `GET /api/meetings/:id/files/:fileId/download`, `PATCH /api/meetings/:id/files/:fileId`, `DELETE /api/meetings/:id/files/:fileId` | Pièces jointes de réunion. |
| `GET /api/audit` | Journal global, selon permission. |
| `/api/extension/*` | Appairage et gestion des jetons de l’extension Chrome. |

Les routes administratives et fichiers exigent une session ainsi que les capacités propres au rôle.

## Réponses d’erreur et exploitation

Les erreurs sont généralement des objets JSON avec un champ `error`. Codes courants : `400` requête invalide, `401` non authentifié/secret incorrect, `403` accès refusé, `404` ressource inconnue, `409` conflit ou rapport verrouillé, `413` fichier trop volumineux, `429` limite de connexion, `500` erreur interne, `502` refus/indisponibilité amont n8n, `504` délai n8n dépassé, `503` service indisponible.

L’endpoint `/api/health` renvoie notamment `server`, `database`, `n8n_configured` et `callback_secret_configured`; il ne vérifie pas que le workflow n8n réel termine correctement une réunion.

## Configuration attendue au déploiement

Les variables serveur incluent `PUBLIC_APP_URL`, `N8N_MEETING_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `N8N_CALLBACK_SECRET` et `N8N_TIMEOUT_MS`. L’URL d’entrée exacte dépendra du workflow n8n effectivement installé. La version exportée dans ce dépôt n’est pas nécessairement le workflow de production; confirmer son chemin d’entrée, son authentification et son payload de callback sur le serveur avant la mise en ligne.

Le client externe ne doit appeler que l’URL publique HTTPS une fois le déploiement vérifié. Le mode local ou le fallback sans PostgreSQL ne constitue pas une instance de production.
