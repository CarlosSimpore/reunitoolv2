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

-- Default password: Password123!
-- Argon2id hash: $argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU

-- DirCab
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, password_hash, role, actif)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Diallo',
  'Mamadou',
  'dircab@sante.gouv.fr',
  '$argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU',
  'directeur_cabinet',
  TRUE
) ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Agent
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, password_hash, role, actif)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111',
  'Touré',
  'Aïssatou',
  'agent@sante.gouv.fr',
  '$argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU',
  'agent',
  TRUE
) ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Super Admin
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, password_hash, role, actif)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111',
  'Admin',
  'Système',
  'admin@reunitool.gouv.fr',
  '$argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU',
  'super_admin',
  TRUE
) ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- Charge de mission
INSERT INTO utilisateurs (id, organisation_id, nom, prenom, email, password_hash, role, actif)
VALUES (
  '55555555-5555-5555-5555-555555555555',
  '11111111-1111-1111-1111-111111111111',
  'Kaboré',
  'Paul',
  'charge.mission@sante.gouv.fr',
  '$argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU',
  'charge_mission',
  TRUE
) ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;
