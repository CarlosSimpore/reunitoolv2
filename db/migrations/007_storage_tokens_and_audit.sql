-- 007_storage_tokens_and_audit.sql
-- REUNItool Production Pilot Hardening: Storage Canonical Key, Extension Tokens & Explicit Audit Immutability Trigger

-- 1. Canonical Storage Key references
ALTER TABLE fichiers_session ADD COLUMN IF NOT EXISTS storage_key TEXT;
ALTER TABLE document_templates ADD COLUMN IF NOT EXISTS storage_key TEXT;

-- Backfill storage_key from storage_url if not set
UPDATE fichiers_session SET storage_key = storage_url WHERE storage_key IS NULL;
UPDATE document_templates SET storage_key = storage_url WHERE storage_key IS NULL;

-- 2. Multi-instance PostgreSQL Token Storage for Chrome Extension
CREATE TABLE IF NOT EXISTS extension_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) UNIQUE NOT NULL,
  label VARCHAR(100) DEFAULT 'Chrome Extension',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  revoked_at TIMESTAMP WITH TIME ZONE,
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ext_tokens_hash ON extension_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_ext_tokens_user ON extension_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_ext_tokens_org ON extension_tokens(organisation_id);

-- 3. Multi-instance Pairing Codes Storage
CREATE TABLE IF NOT EXISTS pairing_codes (
  code_hash VARCHAR(64) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pairing_codes_expires ON pairing_codes(expires_at);

-- 4. Audit Trail Explicit Immutability Trigger (replaces silent DO INSTEAD NOTHING rules)
DROP RULE IF EXISTS evenements_audit_no_update ON evenements_audit;
DROP RULE IF EXISTS evenements_audit_no_delete ON evenements_audit;

CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Modification ou suppression interdite : le journal d audit (evenements_audit) est strictement immuable.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_audit_update ON evenements_audit;
CREATE TRIGGER trg_prevent_audit_update
  BEFORE UPDATE ON evenements_audit
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

DROP TRIGGER IF EXISTS trg_prevent_audit_delete ON evenements_audit;
CREATE TRIGGER trg_prevent_audit_delete
  BEFORE DELETE ON evenements_audit
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

