-- 003_indexes.sql
-- Performance indexes for REUNItool v2.5

CREATE INDEX IF NOT EXISTS idx_reunions_organisation_id ON reunions(organisation_id);
CREATE INDEX IF NOT EXISTS idx_reunions_external_meeting_id ON reunions(external_meeting_id);
CREATE INDEX IF NOT EXISTS idx_reunions_statut ON reunions(statut);
CREATE INDEX IF NOT EXISTS idx_reunions_date_reunion ON reunions(date_reunion DESC);
CREATE INDEX IF NOT EXISTS idx_reunions_created_by ON reunions(created_by);

CREATE INDEX IF NOT EXISTS idx_utilisateurs_organisation_id ON utilisateurs(organisation_id);
CREATE INDEX IF NOT EXISTS idx_utilisateurs_email ON utilisateurs(email);

CREATE INDEX IF NOT EXISTS idx_fichiers_session_reunion_id ON fichiers_session(reunion_id);
CREATE INDEX IF NOT EXISTS idx_comptes_rendus_reunion_id ON comptes_rendus(reunion_id);
CREATE INDEX IF NOT EXISTS idx_cr_versions_reunion_id ON compte_rendu_versions(reunion_id);

CREATE INDEX IF NOT EXISTS idx_taches_kanban_reunion_id ON taches_kanban(reunion_id);
CREATE INDEX IF NOT EXISTS idx_taches_kanban_org_statut ON taches_kanban(organisation_id, statut);
