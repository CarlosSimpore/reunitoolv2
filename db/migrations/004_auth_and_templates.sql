-- 004_auth_and_templates.sql
-- REUNItool Authentication, Multi-tenant Sessions & Document Templates Migration

-- 1. Add password_hash to utilisateurs
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- 2. Sessions table for stateful server-managed sessions
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) UNIQUE NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_used_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- 3. Add created_by to fichiers_session
ALTER TABLE fichiers_session ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES utilisateurs(id);

-- 4. Document Templates table (Organisation-scoped document templates)
CREATE TABLE IF NOT EXISTS document_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  document_type VARCHAR(50) NOT NULL DEFAULT 'REUNION_STANDARD',
  storage_url TEXT NOT NULL,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES utilisateurs(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_templates_org ON document_templates(organisation_id);

-- Enable RLS on document_templates
ALTER TABLE document_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doc_templates_tenant_isolation ON document_templates;
CREATE POLICY doc_templates_tenant_isolation ON document_templates
  USING (
    organisation_id = current_app_org_id()
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
    AND current_app_role() IN ('super_admin', 'directeur_cabinet')
  );

-- 5. Add document_template_id to reunions
ALTER TABLE reunions ADD COLUMN IF NOT EXISTS document_template_id UUID REFERENCES document_templates(id);
