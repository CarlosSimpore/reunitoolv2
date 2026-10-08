-- db/seed.sql
-- Seed data for REUNItool v2.5 development

INSERT INTO organisations (id, nom, sigle, secteur, quota_heures_mensuel, google_drive_folder_id)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Ministère de la Santé et de l''Hygiène Publique',
  'MSHP',
  'Santé publique',
  50,
  '1drive-folder-mshp-official'
) ON CONFLICT (id) DO NOTHING;

-- DirCab
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, role, actif)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Diallo',
  'Mamadou',
  'dircab@sante.gouv.fr',
  'directeur_cabinet',
  TRUE
) ON CONFLICT (id) DO NOTHING;

-- Agent
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, role, actif)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111',
  'Touré',
  'Aïssatou',
  'agent@sante.gouv.fr',
  'agent',
  TRUE
) ON CONFLICT (id) DO NOTHING;

-- Super Admin
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, role, actif)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111',
  'Admin',
  'Système',
  'admin@reunitool.gouv.fr',
  'super_admin',
  TRUE
) ON CONFLICT (id) DO NOTHING;
