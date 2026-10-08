// server/db/types.ts
// Domain and database entity types for REUNItool v2.5

export interface TenantContext {
  orgId: string;
  userId?: string;
  role?: 'super_admin' | 'directeur_cabinet' | 'charge_mission' | 'agent';
}

export type ReunionStatut =
  | 'BROUILLON'
  | 'EN_ATTENTE_IA'
  | 'TRAITEMENT_IA'
  | 'A_REVISER'
  | 'VALIDE'
  | 'REJETE'
  | 'ECHEC_IA';

export interface DbReunion {
  id: string;
  organisation_id: string;
  titre: string;
  date_reunion: string;
  type_canal: 'magnetophone_web' | 'extension_chrome' | 'depot_drive';
  participants: string[];
  ordre_du_jour?: string;
  statut: ReunionStatut;
  is_confidentiel: boolean;
  created_by?: string;
  external_meeting_id?: string;
  platform: string;
  capture_mode: 'audio' | 'video';
  source: string;
  processing_error?: string;
  created_at: string;
  updated_at: string;
}

export interface DbCompteRendu {
  id: string;
  reunion_id: string;
  synthese_executive?: string;
  decisions_cles: any[];
  points_discussion: any[];
  risques_alertes: any[];
  raw_transcription?: string;
  gdoc_url?: string;
  docx_storage_url?: string;
  version: number;
  valide_par?: string;
  date_validation?: string;
  updated_at: string;
}

export interface DbTacheKanban {
  id: string;
  reunion_id: string;
  organisation_id: string;
  titre: string;
  responsable_nom?: string;
  responsable_email?: string;
  echeance?: string;
  priorite: 'P1-Critique' | 'P2-Haute' | 'P3-Moyenne' | 'P4-Basse';
  statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE';
  ordre_affichage: number;
  created_at: string;
}

export interface N8nCallbackPayload {
  session_id: string;
  status: 'SUCCESS' | 'FAILED';
  data?: {
    compte_rendu?: {
      titre?: string;
      date?: string;
      synthese_executive?: string;
      decisions_cles?: string[];
      points_discussion?: { theme?: string; resume?: string }[];
      risques_alertes?: string[];
      raw_transcription?: string;
    };
    documents?: {
      gdoc_url?: string;
      docx_download_url?: string;
    };
    kanban_actions?: {
      action: string;
      responsable?: string;
      email?: string;
      echeance?: string;
      priorite?: string;
      statut?: string;
    }[];
  };
  error?: string;
}
