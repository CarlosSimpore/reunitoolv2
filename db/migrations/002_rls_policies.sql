-- 002_rls_policies.sql
-- REUNItool v2.5 Row Level Security (RLS) & Confidentiality Policies

-- 1. Helper session functions
CREATE OR REPLACE FUNCTION current_app_org_id() RETURNS UUID AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_org_id', true), '')::UUID;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION current_app_user_id() RETURNS UUID AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_id', true), '')::UUID;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION current_app_role() RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(NULLIF(current_setting('app.current_role', true), ''), 'agent');
EXCEPTION WHEN OTHERS THEN
  RETURN 'agent';
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. Enable RLS on all tenant-isolated tables
ALTER TABLE reunions ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilisateurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE taches_kanban ENABLE ROW LEVEL SECURITY;
ALTER TABLE comptes_rendus ENABLE ROW LEVEL SECURITY;
ALTER TABLE fichiers_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE compte_rendu_versions ENABLE ROW LEVEL SECURITY;

-- 3. REUNIONS Policies:
-- Strict tenant isolation + Confidentiality filter
-- Agents and charge_mission CANNOT see confidential meetings
DROP POLICY IF EXISTS reunions_tenant_isolation ON reunions;
CREATE POLICY reunions_tenant_isolation ON reunions
  USING (
    organisation_id = current_app_org_id()
    AND (
      is_confidentiel IS FALSE
      OR current_app_role() IN ('super_admin', 'directeur_cabinet')
    )
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
    AND (
      is_confidentiel IS FALSE
      OR current_app_role() IN ('super_admin', 'directeur_cabinet')
    )
  );

-- 4. UTILISATEURS Policies
DROP POLICY IF EXISTS utilisateurs_tenant_isolation ON utilisateurs;
CREATE POLICY utilisateurs_tenant_isolation ON utilisateurs
  USING (
    organisation_id = current_app_org_id()
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
    AND current_app_role() IN ('super_admin', 'directeur_cabinet')
  );

-- 5. TACHES KANBAN Policies
DROP POLICY IF EXISTS kanban_tenant_isolation ON taches_kanban;
CREATE POLICY kanban_tenant_isolation ON taches_kanban
  USING (
    organisation_id = current_app_org_id()
    AND reunion_id IN (SELECT id FROM reunions)
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
    AND reunion_id IN (SELECT id FROM reunions)
  );

-- 6. COMPTES RENDUS Policies (inherits reunion visibility)
DROP POLICY IF EXISTS comptes_rendus_tenant_isolation ON comptes_rendus;
CREATE POLICY comptes_rendus_tenant_isolation ON comptes_rendus
  USING (
    reunion_id IN (SELECT id FROM reunions)
  )
  WITH CHECK (
    reunion_id IN (SELECT id FROM reunions)
  );

-- 7. COMPTE RENDU VERSIONS Policies (inherits reunion visibility)
DROP POLICY IF EXISTS cr_versions_tenant_isolation ON compte_rendu_versions;
CREATE POLICY cr_versions_tenant_isolation ON compte_rendu_versions
  USING (
    reunion_id IN (SELECT id FROM reunions)
  )
  WITH CHECK (
    reunion_id IN (SELECT id FROM reunions)
  );

-- 8. FICHIERS SESSION Policies (inherits reunion visibility)
DROP POLICY IF EXISTS fichiers_session_tenant_isolation ON fichiers_session;
CREATE POLICY fichiers_session_tenant_isolation ON fichiers_session
  USING (
    reunion_id IN (SELECT id FROM reunions)
  )
  WITH CHECK (
    reunion_id IN (SELECT id FROM reunions)
  );
