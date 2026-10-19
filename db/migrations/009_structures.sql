-- 009_structures.sql
-- REUNItool Organizational Structures & Departments Migration

-- 1. Create structures table (directions, services, cabinets within an organization)
CREATE TABLE IF NOT EXISTS structures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  nom VARCHAR(255) NOT NULL,
  sigle VARCHAR(50),
  description TEXT,
  parent_id UUID REFERENCES structures(id) ON DELETE SET NULL,
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_structures_org ON structures(organisation_id);
CREATE INDEX IF NOT EXISTS idx_structures_parent ON structures(parent_id);

-- 2. Enable RLS on structures table
ALTER TABLE structures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS structures_tenant_isolation ON structures;
CREATE POLICY structures_tenant_isolation ON structures
  USING (
    organisation_id = current_app_org_id()
  )
  WITH CHECK (
    organisation_id = current_app_org_id()
    AND current_app_role() IN ('super_admin', 'directeur_cabinet')
  );

-- 3. Add structure_id to utilisateurs and reunions
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS structure_id UUID REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_utilisateurs_structure ON utilisateurs(structure_id);

ALTER TABLE reunions ADD COLUMN IF NOT EXISTS structure_id UUID REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_reunions_structure ON reunions(structure_id);

