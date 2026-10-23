# Plan de Sauvegarde et de Reprise d'Activité (PCA / PRA) — REUNItool

Ce document détaille la politique d'exploitation, de sauvegarde et de restauration de la plateforme REUNItool pour le déploiement ministériel.

---

## 1. Objectifs de Résilience (RPO / RTO)

| Indicateur | Cible Institutionnelle | Description |
| :--- | :--- | :--- |
| **RPO (Recovery Point Objective)** | < 1 heure | Perte de données maximale admissible en cas d'incident majeur. |
| **RTO (Recovery Time Objective)** | < 2 heures | Délai maximal de remise en service opérationnelle complète. |

---

## 2. Périmètre des Données

L'application REUNItool comprend deux catégories de données à protéger :
1. **Base de données relationnelle (PostgreSQL)** :
   - Schémas, comptes utilisateurs, séances, comptes rendus officiels, décisions, tâches Kanban, gabarits et journal d'audit immuable (`evenements_audit`).
2. **Stockage d'objets (S3 / MinIO ou volume chiffré)** :
   - Enregistrements audio sources (`audio/webm;codecs=opus`), pièces jointes de séance (`fichiers_session`) et modèles DOCX versionnés (`document_templates`).

---

## 3. Procédure de Sauvegarde de la Base de Données

### Sauvegarde Automatisée Quotidienne / Horaire

> [!WARNING]
> **Privilèges RLS obligatoires :** La sauvegarde doit être impérativement exécutée avec `DATABASE_ADMIN_URL` (utilisateur administrateur bénéficiant du privilège `BYPASSRLS`). Si `pg_dump` est exécuté avec `DATABASE_URL` (`reunitool_app`), l'isolation multi-tenant s'appliquera et le dump ne contiendra aucune donnée métier !

La sauvegarde est effectuée via `pg_dump` avec le format personnalisé compressé (`custom format`) et chiffrée à l'aide d'une clé GPG institutionnelle :

```bash
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DATE=$(date -u +'%Y%m%d_%H%M%SZ')
BACKUP_DIR="/var/backups/reunitool"
DB_NAME="reunitool"
BACKUP_FILE="${BACKUP_DIR}/reunitool_db_${BACKUP_DATE}.dump"

mkdir -p "${BACKUP_DIR}"

# Export complet cohérent (Administrateur avec privilège BYPASSRLS)
pg_dump \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --dbname="${DATABASE_ADMIN_URL}" \
  --file="${BACKUP_FILE}"

# Chiffrement asynchrone (clé publique d'exploitation)
gpg --batch --yes --encrypt --recipient "admin@reunitool.gouv.fr" "${BACKUP_FILE}"
rm -f "${BACKUP_FILE}"

echo "[INFO] Sauvegarde PostgreSQL terminée : ${BACKUP_FILE}.gpg"
```

---

## 4. Sauvegarde du Stockage d'Objets (MinIO / S3)

Pour les déploiements s'appuyant sur MinIO ou un bucket compatible S3 :
- **Versioning de bucket** : Activé obligatoirement (`mc version enable myminio/reunitool-data`).
- **Réplication inter-sites** : Réplication bidirectionnelle ou active-passive vers un second site ministériel via `mc mirror` ou S3 Cross-Region Replication.
- **Sauvegarde incrémentale des volumes locaux** (si mode `local`) :
  ```bash
  rsync -avz --delete /var/lib/reunitool/data/ /mnt/backup-nas/reunitool/data/
  ```

---

## 5. Politique de Rétention et Purge Audio (Conformité RGPD)

REUNItool intègre un paramètre de rétention au niveau organisation : `audio_retention_days`.
- **Règle de rétention** : Par défaut, les enregistrements audio bruts peuvent être automatiquement purgés après `N` jours (ex: 30 ou 90 jours) une fois le compte rendu officiel validé et signé.
- **Préservation des comptes rendus** : Seuls les flux audio lourds sont purgés ; la synthèse, les décisions, le texte de transcription validé et l'audit trail sont conservés conformément aux archives publiques.
- **Commande de purge programmée (Cron)** :
  ```bash
  # Exécuté chaque nuit
  npm run retention:run
  ```

> [!NOTE]
> **Périmètre Pilote vs Déploiement Cible Production** : Pour le pilote institutionnel en environnement contrôlé, les sauvegardes s'appuient sur des dumps compressés quotidiens PostgreSQL et le stockage d'objets S3/MinIO avec versioning. Les mécanismes de haute disponibilité multi-sites (Point-In-Time-Recovery WAL-G continu, réplication cross-région WORM) sont recommandés pour la cible infogérée nationale post-pilote.

---

## 6. Procédure de Restauration (Disaster Recovery Plan)

En cas de défaillance majeure de la base ou de corruption de données :

### Étape 1 : Préparation de l'environnement cible
```bash
# Arrêter les services applicatifs
systemctl stop reunitool-backend

# Créer une base de données propre
dropdb --if-exists -U postgres reunitool
createdb -U postgres -O reunitool_user reunitool
```

### Étape 2 : Déchiffrement et Restauration
```bash
# Déchiffrement de l'archive de sauvegarde
gpg --decrypt /var/backups/reunitool/reunitool_db_20261013_120000Z.dump.gpg > /tmp/restore.dump

# Restauration PostgreSQL avec pg_restore
pg_restore \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --dbname="${DATABASE_URL}" \
  /tmp/restore.dump

# Nettoyage sécurisé
shred -u /tmp/restore.dump
```

### Étape 3 : Application des Migrations et Contrôle d'Intégrité
```bash
# Vérifier l'état des migrations
npm run db:migrate

# Exécuter les tests de santé
curl -sf http://localhost:3001/api/health | jq .
```

### Étape 4 : Redémarrage et Validation UX
```bash
systemctl start reunitool-backend
```

---

## 7. Exercice Annuel de Rétablissement

Conformément aux exigences de sécurité des systèmes d'information étatiques, un exercice de restauration à blanc doit être conduit au moins une fois par an sur un environnement isolé pour valider l'intégrité des archives et le respect du RTO.

## Compatibilité avec les rôles de production

`DATABASE_URL` désigne désormais le rôle applicatif sans privilèges de migration. Pour un export complet incluant les données protégées par FORCE RLS, utiliser un compte d'exploitation autorisé (`DATABASE_ADMIN_URL`), conservé hors du conteneur applicatif. Ne pas accorder BYPASSRLS au rôle applicatif pour faciliter les sauvegardes.

Les exemples historiques ci-dessus décrivent un hébergement systemd ; avec la pile fournie, arrêter/redémarrer le service `app` via `docker compose -f docker-compose.prod.yml --env-file .env.production stop app` et `up -d app`. Restaurer dans une base distincte et vide, vérifier le dump et les objets associés, puis appliquer les migrations avec le service `migrate` avant de basculer les URL. Une restauration ne doit pas être exécutée sur la base active par défaut.

Après une restauration `--no-privileges`, rejouer le job de migration même si aucune nouvelle migration n'est appliquée : il rétablit les droits du rôle `reunitool_app`. Les fonctions d'identification SECURITY DEFINER doivent appartenir à l'administrateur de migration, jamais au rôle applicatif. Vérifier ensuite la connexion, les deux tenants et la confidentialité avec le rôle applicatif.

Les objectifs RPO/RTO indiqués sont des cibles d'exploitation, pas des garanties implémentées. Un dump quotidien ne satisfait pas un RPO inférieur à une heure. Le versioning, la réplication et un exercice de restauration doivent être configurés puis mesurés par l'exploitant. Le script de rétention historique doit être audité et exercé séparément avant programmation en production.
