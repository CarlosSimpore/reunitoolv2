# Matrice des Rôles et Habilitations (RBAC / Capabilities) — REUNItool

Ce document décrit le modèle formel d'autorisation de REUNItool appliqué lors du déploiement ministériel.
Le système applique le principe du moindre privilège, le cloisonnement strict inter-organisations (RLS) et la vérification systématique côté serveur de chaque capacité opérationnelle.

---

## 1. Principes Fondamentaux de Sécurité

1. **Dérivation Côté Serveur** : Le rôle et l'organisation (`tenantContext`) sont exclusivement extraits de la session utilisateur sécurisée (cookie HTTP-only signé / haché) ou du jeton d'extension cryptographiquement vérifié. Aucun client ne peut déclarer ou modifier son rôle via des en-têtes HTTP.
2. **Cloisonnement RLS (Row-Level Security)** : Toutes les requêtes en base de données PostgreSQL appliquent un filtrage au niveau ligne sur `organisation_id`.
3. **Protection des Séances Confidentielles** : Seuls les rôles disposant de l'habilitation `meeting.read_confidential` ou les utilisateurs nominativement désignés comme participants peuvent accéder aux séances marquées `is_confidentiel = true`.
4. **Immuabilité de l'Audit** : Toute tentative d'accès, action sensible ou modification d'habilitation est consignée dans un journal d'audit append-only immuable (`evenements_audit`).

---

## 2. Définition des Rôles Institutionnels

Le code source (`server/db/types.ts`) définit 6 rôles institutionnels :

| Rôle | Identifiant technique | Description et Périmètre |
| :--- | :--- | :--- |
| **Super Administrateur** | `super_admin` | Administration technique, paramétrage de la rétention, supervision et gestion globale. |
| **Directeur de Cabinet** | `directeur_cabinet` | Autorité exécutive, validation finale des comptes rendus, gestion des utilisateurs du cabinet et accès confidentiel. |
| **Gestionnaire** | `gestionnaire` | Organisation des séances, rattachement des documents et gestion/versioning des gabarits. |
| **Chargé de Mission** | `charge_mission` | Enregistrement, rédaction/amendement des synthèses et suivi des recommandations. |
| **Agent** | `agent` | Consultation des dossiers autorisés, création de séances et mise à jour de l'état de ses actions assignées. |
| **Auditeur** | `auditeur` | Contrôle conformité et inspection en lecture seule stricte (sans séances confidentielles par défaut). |

---

## 3. Matrice Complète des Capacités (Capabilities)

Conforme à `ROLE_CAPABILITIES` dans `server/db/types.ts` :

| Capacité technique | Description | `super_admin` | `directeur_cabinet` | `gestionnaire` | `charge_mission` | `agent` | `auditeur` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `meeting.read` | Consulter les séances standard | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `meeting.read_confidential` | Accéder aux séances confidentielles | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `meeting.create` | Créer une séance ou téléverser de l'audio | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `meeting.edit` | Modifier métadonnées et synthèse de séance | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| `meeting.validate` | Valider et verrouiller officiellement un CR | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `attachment.add` | Ajouter des pièces jointes à une séance | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `attachment.remove` | Supprimer une pièce jointe d'une séance | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `template.read` | Consulter les modèles de documents | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `template.manage` | Téléverser et versionner des gabarits DOCX | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `template.assign` | Assigner un gabarit ministériel à une séance | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `user.manage` | Créer/désactiver des comptes, révoquer sessions | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `extension.manage` | Révoquer ou lister les jetons d'extension | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `audit.read` | Consulter le journal d'audit institutionnel | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ |
| `kanban.update` | Mettre à jour l'état et l'échéance des actions | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |

---

## 4. Révocation Immédiate et Sécurité Active

- **Désactivation d'un compte** : Lorsqu'un utilisateur est marqué `actif = false`, l'ensemble de ses sessions actives en base et ses jetons d'extension Chrome sont immédiatement révoqués.
- **Changement de rôle** : La modification du rôle entraîne la révocation des sessions pour forcer une ré-authentification et garantir l'application instantanée des nouvelles permissions.
- **Journalisation d'audit** : Les événements `user_disabled`, `role_changed`, `session_revoked`, `login_success`, `login_failed` et `password_changed` sont inscrits immédiatement dans `evenements_audit`.
