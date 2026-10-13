-- 006_hardening.sql
-- REUNItool Production Pilot Hardening: Retention Policy & Audit Immutability

-- 1. Add audio_retention_days to organisations (null = indefinite retention)
ALTER TABLE organisations ADD COLUMN IF NOT EXISTS audio_retention_days INTEGER DEFAULT NULL;

-- 2. Audit Trail Immutability: Block UPDATE and DELETE on evenements_audit
-- This guarantees at the database level that no application user or service can modify past audit records.
CREATE OR REPLACE RULE evenements_audit_no_update AS ON UPDATE TO evenements_audit DO INSTEAD NOTHING;
CREATE OR REPLACE RULE evenements_audit_no_delete AS ON DELETE TO evenements_audit DO INSTEAD NOTHING;

-- 3. Document Template Versioning Index
CREATE INDEX IF NOT EXISTS idx_templates_org_version ON document_templates(organisation_id, version);
