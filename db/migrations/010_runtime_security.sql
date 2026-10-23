REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- Bootstrap identity before a tenant is known, without granting BYPASSRLS to the app.
-- These narrow functions must be owned by the separate migration administrator.
CREATE OR REPLACE FUNCTION auth_user_by_email(identifier TEXT)
RETURNS SETOF utilisateurs LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT * FROM public.utilisateurs WHERE lower(email) = lower(trim(identifier)) LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION auth_user_by_id(identifier UUID)
RETURNS SETOF utilisateurs LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT * FROM public.utilisateurs WHERE id = identifier LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION auth_user_for_session(token TEXT)
RETURNS SETOF utilisateurs LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT u.* FROM public.utilisateurs u JOIN public.sessions s ON s.user_id = u.id
  WHERE s.token_hash = token AND s.expires_at > now() AND u.actif IS TRUE LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION callback_meeting_context(identifier TEXT)
RETURNS TABLE(id UUID, organisation_id UUID) LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT r.id, r.organisation_id FROM public.reunions r
  WHERE r.id::text = identifier LIMIT 1;
$$;
REVOKE ALL ON FUNCTION auth_user_by_email(TEXT), auth_user_by_id(UUID), auth_user_for_session(TEXT), callback_meeting_context(TEXT) FROM PUBLIC;

ALTER TABLE structures FORCE ROW LEVEL SECURITY;
ALTER TABLE evenements_audit FORCE ROW LEVEL SECURITY;

-- TRUNCATE does not fire row DELETE triggers. Protect it independently, even if granted.
CREATE TRIGGER trg_prevent_audit_truncate
  BEFORE TRUNCATE ON evenements_audit
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_mutation();

-- Password/role updates already maintain this timestamp in the repository.
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();
