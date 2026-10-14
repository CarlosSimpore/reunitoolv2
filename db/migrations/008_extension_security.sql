-- 008_extension_security.sql
-- Hardening Extension Tokens & Pairing Codes indexes and consistency checks

-- 1. Index on pairing_codes for atomic lookup and deletion
CREATE INDEX IF NOT EXISTS idx_pairing_codes_lookup ON pairing_codes(code_hash, expires_at);

-- 2. Index on extension_tokens for active token validation
CREATE INDEX IF NOT EXISTS idx_extension_tokens_validation ON extension_tokens(token_hash, expires_at, revoked_at);

-- 3. Force Row Level Security on all tenant tables (including table owner)
ALTER TABLE reunions FORCE ROW LEVEL SECURITY;
ALTER TABLE utilisateurs FORCE ROW LEVEL SECURITY;
ALTER TABLE taches_kanban FORCE ROW LEVEL SECURITY;
ALTER TABLE comptes_rendus FORCE ROW LEVEL SECURITY;
ALTER TABLE fichiers_session FORCE ROW LEVEL SECURITY;
ALTER TABLE compte_rendu_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE document_templates FORCE ROW LEVEL SECURITY;
