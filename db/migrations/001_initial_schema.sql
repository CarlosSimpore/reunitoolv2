-- 001_initial_schema.sql
-- REUNItool v2.5 Canonical Database Schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ORGANISATIONS (Ministères, Directions, Entreprises)
CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom VARCHAR(255) NOT NULL,
  sigle VARCHAR(50) NOT NULL,
  secteur VARCHAR(100),
  quota_heures_mensuel INT DEFAULT 50,
  google_drive_folder_id VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. UTILISATEURS
CREATE TABLE IF NOT EXISTS utilisateurs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  role VARCHAR(50) NOT NULL, -- 'super_admin', 'directeur_cabinet', 'charge_mission', 'agent'
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. RÉUNIONS
CREATE TABLE IF NOT EXISTS reunions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE,
  titre VARCHAR(255) NOT NULL,
  date_reunion TIMESTAMP WITH TIME ZONE NOT NULL,
  type_canal VARCHAR(50) NOT NULL, -- 'magnetophone_web', 'extension_chrome', 'depot_drive'
  participants JSONB DEFAULT '[]'::jsonb,
  ordre_du_jour TEXT,
  statut VARCHAR(50) DEFAULT 'EN_ATTENTE_IA', -- 'BROUILLON', 'EN_ATTENTE_IA', 'TRAITEMENT_IA', 'A_REVISER', 'VALIDE', 'REJETE', 'ECHEC_IA'
  is_confidentiel BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES utilisateurs(id),
  external_meeting_id VARCHAR(255),
  platform VARCHAR(50) DEFAULT 'google_meet',
  capture_mode VARCHAR(20) DEFAULT 'audio',
  source VARCHAR(50) DEFAULT 'chrome_extension',
  processing_error TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. FICHIERS ATTACHÉS À LA SESSION
CREATE TABLE IF NOT EXISTS fichiers_session (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reunion_id UUID REFERENCES reunions(id) ON DELETE CASCADE,
  type_fichier VARCHAR(50) NOT NULL, -- 'audio', 'video', 'photo_notes', 'presentation_pdf'
  nom_fichier VARCHAR(255) NOT NULL,
  storage_url TEXT NOT NULL,
  taille_octets BIGINT,
  mime_type VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. COMPTES RENDUS DÉTAILLÉS
CREATE TABLE IF NOT EXISTS comptes_rendus (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reunion_id UUID REFERENCES reunions(id) ON DELETE CASCADE UNIQUE,
  synthese_executive TEXT,
  decisions_cles JSONB DEFAULT '[]'::jsonb,
  points_discussion JSONB DEFAULT '[]'::jsonb,
  risques_alertes JSONB DEFAULT '[]'::jsonb,
  raw_transcription TEXT,
  gdoc_url TEXT,
  docx_storage_url TEXT,
  version INT DEFAULT 1,
  valide_par UUID REFERENCES utilisateurs(id),
  date_validation TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. COMPTE RENDU VERSIONS (Historisation V1 / V2+)
CREATE TABLE IF NOT EXISTS compte_rendu_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  compte_rendu_id UUID REFERENCES comptes_rendus(id) ON DELETE CASCADE,
  reunion_id UUID REFERENCES reunions(id) ON DELETE CASCADE,
  version INT NOT NULL,
  synthese_executive TEXT,
  decisions_cles JSONB DEFAULT '[]'::jsonb,
  points_discussion JSONB DEFAULT '[]'::jsonb,
  risques_alertes JSONB DEFAULT '[]'::jsonb,
  modifie_par UUID REFERENCES utilisateurs(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. TÂCHES DU TABLEAU KANBAN
CREATE TABLE IF NOT EXISTS taches_kanban (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reunion_id UUID REFERENCES reunions(id) ON DELETE CASCADE,
  organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE,
  titre TEXT NOT NULL,
  responsable_nom VARCHAR(150),
  responsable_email VARCHAR(255),
  echeance DATE,
  priorite VARCHAR(20) DEFAULT 'P3-Moyenne', -- 'P1-Critique', 'P2-Haute', 'P3-Moyenne', 'P4-Basse'
  statut VARCHAR(20) DEFAULT 'A_FAIRE', -- 'A_FAIRE', 'EN_COURS', 'TERMINE'
  ordre_affichage INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
