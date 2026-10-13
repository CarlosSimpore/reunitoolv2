-- 005_audit_and_coherence.sql
-- REUNItool Audit Log, Attachment AI Flag & Template Versioning

-- 1. Add inclure_ia to fichiers_session (defaults to true for audio & photo_note, can be toggled)
ALTER TABLE fichiers_session ADD COLUMN IF NOT EXISTS inclure_ia BOOLEAN DEFAULT TRUE;

-- 2. Add version to document_templates
ALTER TABLE document_templates ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1;

-- 3. Audit log table (evenements_audit)
CREATE TABLE IF NOT EXISTS evenements_audit (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reunion_id UUID REFERENCES reunions(id) ON DELETE CASCADE,
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  utilisateur_id UUID REFERENCES utilisateurs(id) ON DELETE SET NULL,
  utilisateur_nom VARCHAR(255),
  type_action VARCHAR(50) NOT NULL,
  description TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_reunion_id ON evenements_audit(reunion_id);
CREATE INDEX IF NOT EXISTS idx_audit_org_id ON evenements_audit(organisation_id);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON evenements_audit(created_at DESC);

-- Enable RLS on evenements_audit
ALTER TABLE evenements_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_tenant_isolation ON evenements_audit;
CREATE POLICY audit_tenant_isolation ON evenements_audit
  USING (
    organisation_id = current_app_org_id()
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
  );
