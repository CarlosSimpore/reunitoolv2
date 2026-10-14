-- 008_extension_security.sql
-- Hardening Extension Tokens & Pairing Codes indexes and consistency checks

-- 1. Index on pairing_codes for atomic lookup and deletion
CREATE INDEX IF NOT EXISTS idx_pairing_codes_lookup ON pairing_codes(code_hash, expires_at);

-- 2. Index on extension_tokens for active token validation
CREATE INDEX IF NOT EXISTS idx_extension_tokens_validation ON extension_tokens(token_hash, expires_at, revoked_at);
