// server/db/types.ts
// Domain and database entity types for REUNItool multi-tenant PostgreSQL

export type UserRole = 'super_admin' | 'directeur_cabinet' | 'gestionnaire' | 'charge_mission' | 'auditeur' | 'agent';

export interface TenantContext {
  orgId: string;
  userId: string;
  role: UserRole;
}

export type Capability =
  | 'meeting.create'
  | 'meeting.read'
  | 'meeting.read_confidential'
  | 'meeting.edit'
  | 'meeting.validate'
  | 'attachment.add'
  | 'attachment.remove'
  | 'template.read'
  | 'template.manage'
  | 'template.assign'
  | 'user.manage'
  | 'extension.manage'
  | 'audit.read'
  | 'kanban.update';

export const ROLE_CAPABILITIES: Record<UserRole, readonly Capability[]> = {
  agent: [
    'meeting.create',
    'meeting.read',
    'attachment.add',
    'attachment.remove',
    'template.read',
    'template.assign',
    'kanban.update'
  ],
  auditeur: [
    'meeting.read',
    'template.read',
    'audit.read'
  ],
  charge_mission: [
    'meeting.create',
    'meeting.read',
    'meeting.edit',
    'attachment.add',
    'attachment.remove',
    'template.read',
    'template.assign',
    'kanban.update'
  ],
  gestionnaire: [
    'meeting.create',
    'meeting.read',
    'meeting.edit',
    'attachment.add',
    'attachment.remove',
    'template.read',
    'template.manage',
    'template.assign',
    'kanban.update'
  ],
  directeur_cabinet: [
    'meeting.create',
    'meeting.read',
    'meeting.read_confidential',
    'meeting.edit',
    'meeting.validate',
    'attachment.add',
    'attachment.remove',
    'template.read',
    'template.manage',
    'template.assign',
    'user.manage',
    'extension.manage',
    'audit.read',
    'kanban.update'
  ],
  super_admin: [
    'meeting.create',
    'meeting.read',
    'meeting.read_confidential',
    'meeting.edit',
    'meeting.validate',
    'attachment.add',
    'attachment.remove',
    'template.read',
    'template.manage',
    'template.assign',
    'user.manage',
    'extension.manage',
    'audit.read',
    'kanban.update'
  ]
};

export function can(user: { role: UserRole }, capability: Capability): boolean {
  const list = ROLE_CAPABILITIES[user.role] || [];
  return list.includes(capability);
}

export interface DbOrganisation {
  id: string;
  nom: string;
  sigle: string;
  secteur?: string;
  quota_heures_mensuel: number;
  google_drive_folder_id?: string;
  audio_retention_days?: number | null;
  created_at: string;
}

export interface DbStructure {
  id: string;
  organisation_id: string;
  nom: string;
  sigle?: string;
  description?: string;
  parent_id?: string | null;
  actif: boolean;
  created_at: string;
}

export interface DbUtilisateur {
  id: string;
  organisation_id: string;
  structure_id?: string | null;
  structure_nom?: string;
  nom: string;
  prenom: string;
  email: string;
  password_hash?: string;
  role: UserRole;
  actif: boolean;
  created_at: string;
}

export interface DbSession {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  created_at: string;
  last_used_at?: string;
}

export interface DbDocumentTemplate {
  id: string;
  organisation_id: string;
  name: string;
  description?: string;
  document_type: string;
  storage_url: string;
  storage_key?: string;
  mime_type: string;
  active: boolean;
  version: number;
  nom?: string;
  type_reunion?: string;
  contenu_markdown?: string;
  est_defaut?: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export type ReunionStatut =
  | 'BROUILLON'
  | 'EN_ATTENTE_IA'
  | 'TRAITEMENT_IA'
  | 'A_REVISER'
  | 'EN_VALIDATION'
  | 'VALIDE'
  | 'ARCHIVE'
  | 'REJETE'
  | 'ECHEC_IA';

export interface DbReunion {
  id: string;
  organisation_id: string;
  titre: string;
  date_reunion: string;
  type_canal: 'magnetophone_web' | 'extension_chrome' | 'depot_drive' | 'import_fichier';
  participants: string[];
  ordre_du_jour?: string;
  statut: ReunionStatut;
  is_confidentiel: boolean;
  created_by?: string;
  external_meeting_id?: string;
  platform: string;
  capture_mode: 'audio';
  source: string;
  document_template_id?: string;
  structure_id?: string | null;
  processing_error?: string;
  created_at: string;
  updated_at: string;
}

export interface DbFichierSession {
  id: string;
  reunion_id: string;
  type_fichier: 'audio_source' | 'audio' | 'photo_note' | 'document_reference' | 'agenda' | 'presentation' | 'template_source';
  nom_fichier: string;
  storage_url: string;
  storage_key?: string;
  taille_octets?: number;
  mime_type?: string;
  inclure_ia?: boolean;
  created_by?: string;
  created_at: string;
}

export interface DashboardMetrics {
  meetings_this_month: number;
  to_review: number;
  overdue_actions: number;
  validated_reports: number;
}

export type AuditEventType =
  | 'meeting_created'
  | 'audio_added'
  | 'attachment_added'
  | 'attachment_deleted'
  | 'attachment_updated'
  | 'processing_started'
  | 'ai_result_received'
  | 'cr_edited'
  | 'cr_validated'
  | 'template_changed'
  | 'action_updated'
  | 'document_downloaded'
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'session_revoked'
  | 'password_changed'
  | 'user_created'
  | 'user_disabled'
  | 'role_changed'
  | 'retention_changed'
  | 'retention_purge'
  | 'extension_pairing_created'
  | 'extension_paired'
  | 'extension_token_revoked'
  | 'extension_pairing_failed';

export interface DbAuditEvent {
  id: string;
  reunion_id?: string;
  organisation_id: string;
  utilisateur_id?: string;
  utilisateur_nom?: string;
  type_action: AuditEventType;
  description: string;
  details?: Record<string, any>;
  created_at: string;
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
