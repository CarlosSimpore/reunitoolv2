import { OfficialReportLockedError } from './errors';
// server/db/fallback-store.ts
import crypto from 'node:crypto';
import path from 'node:path';
import { JsonFile } from '../json-file';
import type { IMeetingRepository } from './repository';
import type {
  AuditEventType,
  DashboardMetrics,
  DbAuditEvent,
  DbCompteRendu,
  DbDocumentTemplate,
  DbFichierSession,
  DbOrganisation,
  DbReunion,
  DbSession,
  DbStructure,
  DbTacheKanban,
  DbUtilisateur,
  N8nCallbackPayload,
  ReunionStatut,
  TenantContext,
  UserRole
} from './types';
import type { Meeting } from '../../src/types/meeting';

interface PersistedFallbackState {
  organisations: DbOrganisation[];
  structures: DbStructure[];
  users: DbUtilisateur[];
  sessions: [string, DbSession][];
  reunions: DbReunion[];
  comptesRendus: [string, DbCompteRendu][];
  crVersions: [string, any[]][];
  kanbanTasks: DbTacheKanban[];
  templates: DbDocumentTemplate[];
  fichiers: DbFichierSession[];
  auditEvents: DbAuditEvent[];
}

export class FallbackMeetingRepository implements IMeetingRepository {
  private organisations: Map<string, DbOrganisation> = new Map();
  private structures: Map<string, DbStructure> = new Map();
  private users: Map<string, DbUtilisateur> = new Map();
  private sessions: Map<string, DbSession> = new Map(); // key = token_hash
  private reunions: Map<string, DbReunion> = new Map();
  private comptesRendus: Map<string, DbCompteRendu> = new Map(); // key = reunion_id
  private crVersions: Map<string, any[]> = new Map(); // key = reunion_id
  private kanbanTasks: Map<string, DbTacheKanban> = new Map(); // key = task_id
  private templates: Map<string, DbDocumentTemplate> = new Map(); // key = template_id
  private fichiers: Map<string, DbFichierSession> = new Map(); // key = file_id
  private auditEvents: Map<string, DbAuditEvent> = new Map(); // key = audit_id
  private readonly storeFile?: JsonFile<PersistedFallbackState>;

  constructor() {
    this.seedDefaultData();
    const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT);
    const isProd = process.env.NODE_ENV === 'production';
    if (!isTest && !isProd) {
      const dataDir = path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
      this.storeFile = new JsonFile<PersistedFallbackState>(
        path.join(dataDir, 'local-store.json'),
        {
          organisations: [],
          structures: [],
          users: [],
          sessions: [],
          reunions: [],
          comptesRendus: [],
          crVersions: [],
          kanbanTasks: [],
          templates: [],
          fichiers: [],
          auditEvents: []
        }
      );
      this.loadFromDisk();
    }
  }

  private loadFromDisk() {
    if (!this.storeFile) return;
    const state = this.storeFile.read();
    for (const o of state.organisations || []) this.organisations.set(o.id, o);
    for (const s of state.structures || []) this.structures.set(s.id, s);
    for (const u of state.users || []) this.users.set(u.id, u);
    for (const [k, v] of state.sessions || []) this.sessions.set(k, v);
    for (const r of state.reunions || []) this.reunions.set(r.id, r);
    for (const [k, v] of state.comptesRendus || []) this.comptesRendus.set(k, v);
    for (const [k, v] of state.crVersions || []) this.crVersions.set(k, v);
    for (const t of state.kanbanTasks || []) this.kanbanTasks.set(t.id, t);
    for (const tpl of state.templates || []) this.templates.set(tpl.id, tpl);
    for (const f of state.fichiers || []) this.fichiers.set(f.id, f);
    for (const a of state.auditEvents || []) this.auditEvents.set(a.id, a);
  }

  private persist() {
    if (!this.storeFile) return;
    try {
      this.storeFile.write({
        organisations: Array.from(this.organisations.values()),
        structures: Array.from(this.structures.values()),
        users: Array.from(this.users.values()),
        sessions: Array.from(this.sessions.entries()),
        reunions: Array.from(this.reunions.values()),
        comptesRendus: Array.from(this.comptesRendus.entries()),
        crVersions: Array.from(this.crVersions.entries()),
        kanbanTasks: Array.from(this.kanbanTasks.values()),
        templates: Array.from(this.templates.values()),
        fichiers: Array.from(this.fichiers.values()),
        auditEvents: Array.from(this.auditEvents.values())
      });
    } catch (err) {
      console.warn('[FallbackMeetingRepository] Persist warning:', err);
    }
  }

  private seedDefaultData() {
    const defaultOrg: DbOrganisation = {
      id: '11111111-1111-1111-1111-111111111111',
      nom: 'Ministère de la Santé et de l\'Hygiène Publique',
      sigle: 'MSHP',
      secteur: 'Santé publique',
      quota_heures_mensuel: 50,
      google_drive_folder_id: '1drive-folder-mshp-official',
      created_at: '2026-10-01T08:00:00Z'
    };
    this.organisations.set(defaultOrg.id, defaultOrg);

    const defaultStructure: DbStructure = {
      id: '33333333-3333-3333-3333-333333333333',
      organisation_id: defaultOrg.id,
      nom: 'Cabinet du Ministre',
      sigle: 'CAB',
      description: 'Cabinet ministériel et coordination exécutive',
      parent_id: null,
      actif: true,
      created_at: '2026-10-01T08:00:00Z'
    };
    this.structures.set(defaultStructure.id, defaultStructure);

    // Hash for 'Password123!'
    const seedHash = '$argon2id$v=19$m=65536,p=4,t=3$GaGaKMeEt3jLerI56K/M5g$sbd+a3IlRjphJfBymoHtF752j5qYGjE4MDWpSoShruU';

    const seedUsers: DbUtilisateur[] = [
      {
        id: '22222222-2222-2222-2222-222222222222',
        organisation_id: defaultOrg.id,
        structure_id: defaultStructure.id,
        structure_nom: defaultStructure.nom,
        nom: 'Diallo',
        prenom: 'Mamadou',
        email: 'dircab@sante.gouv.fr',
        password_hash: seedHash,
        role: 'directeur_cabinet',
        actif: true,
        created_at: '2026-10-01T08:00:00Z'
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        organisation_id: defaultOrg.id,
        nom: 'Touré',
        prenom: 'Aïssatou',
        email: 'agent@sante.gouv.fr',
        password_hash: seedHash,
        role: 'agent',
        actif: true,
        created_at: '2026-10-01T08:00:00Z'
      },
      {
        id: '44444444-4444-4444-4444-444444444444',
        organisation_id: defaultOrg.id,
        nom: 'Admin',
        prenom: 'Système',
        email: 'admin@reunitool.gouv.fr',
        password_hash: seedHash,
        role: 'super_admin',
        actif: true,
        created_at: '2026-10-01T08:00:00Z'
      },
      {
        id: '55555555-5555-5555-5555-555555555555',
        organisation_id: defaultOrg.id,
        nom: 'Kaboré',
        prenom: 'Paul',
        email: 'charge.mission@sante.gouv.fr',
        password_hash: seedHash,
        role: 'charge_mission',
        actif: true,
        created_at: '2026-10-01T08:00:00Z'
      }
    ];

    for (const u of seedUsers) {
      this.users.set(u.id, u);
    }

    // Default template
    const defaultTemplateId = '77777777-7777-7777-7777-777777777777';
    this.templates.set(defaultTemplateId, {
      id: defaultTemplateId,
      organisation_id: defaultOrg.id,
      name: 'Modèle Officiel Compte Rendu Ministériel (MSHP)',
      description: 'Format standard avec synthèse executive, décisions et tableau d\'action.',
      document_type: 'REUNION_STANDARD',
      storage_url: 'https://storage.reunitool.gouv.fr/templates/modele_cr_standard.docx',
      mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      active: true,
      version: 1,
      created_by: seedUsers[0].id,
      created_at: '2026-10-01T08:00:00Z',
      updated_at: '2026-10-01T08:00:00Z'
    });

    const sampleReunionId = '8c78d91e-1bc2-4b31-b526-d1c25df0d9d3';
    this.reunions.set(sampleReunionId, {
      id: sampleReunionId,
      organisation_id: defaultOrg.id,
      titre: 'Comité de Pilotage Décarbonation et Transition Énergétique',
      date_reunion: '2026-10-06T14:30:00Z',
      type_canal: 'extension_chrome',
      participants: ['Dr. Diallo (DG)', 'Mme Touré (DAF)'],
      statut: 'VALIDE',
      is_confidentiel: false,
      external_meeting_id: 'meet-sample-initial',
      platform: 'google_meet',
      capture_mode: 'audio',
      source: 'chrome_extension',
      document_template_id: defaultTemplateId,
      created_at: '2026-10-06T14:30:00Z',
      updated_at: '2026-10-06T15:00:00Z'
    });

    this.comptesRendus.set(sampleReunionId, {
      id: crypto.randomUUID(),
      reunion_id: sampleReunionId,
      synthese_executive:
        'Le Comité a validé à l\'unanimité les arbitrages budgétaires pour l\'accélération du déploiement solaire dans les régions pilotes. Des réserves ont toutefois été émises concernant les délais d\'approvisionnement.',
      decisions_cles: [
        'Validation de l\'allocation budgétaire de 4,5M€ pour le Q1 2027.',
        'Désignation de la Direction Générale de l\'Énergie comme chef de file du comité de suivi.'
      ],
      points_discussion: [
        {
          theme: 'Co-financement des Collectivités',
          resume: 'Débat animé sur le pourcentage de participation des régions, fixé finalement à 30%.'
        }
      ],
      risques_alertes: [
        'Risque de goulet d\'étranglement logistique identifié sur l\'onduleur au premier semestre.'
      ],
      raw_transcription: 'Transcription intégrale de la séance...',
      gdoc_url: 'https://docs.google.com/document/d/1XyZ_AbCdEfGhIjKlMnOpQrStUvWxYz/edit',
      docx_storage_url:
        'https://storage.reunitool.gouv.fr/exports/CR_Decarbonation_20261006.docx',
      version: 1,
      updated_at: '2026-10-06T15:00:00Z'
    });

    const task1Id = crypto.randomUUID();
    this.kanbanTasks.set(task1Id, {
      id: task1Id,
      reunion_id: sampleReunionId,
      organisation_id: defaultOrg.id,
      titre: 'Finaliser le projet de circulaire budgétaire régionale',
      responsable_nom: 'M. Paul Dupont',
      responsable_email: 'paul.dupont@ministere.gouv.fr',
      echeance: '2026-10-25',
      priorite: 'P1-Critique',
      statut: 'A_FAIRE',
      ordre_affichage: 0,
      created_at: new Date().toISOString()
    });

    const task2Id = crypto.randomUUID();
    this.kanbanTasks.set(task2Id, {
      id: task2Id,
      reunion_id: sampleReunionId,
      organisation_id: defaultOrg.id,
      titre: 'Lancer l\'appel d\'offres logistique pour les onduleurs',
      responsable_nom: 'Mme Sophie Martin',
      responsable_email: 'sophie.martin@ministere.gouv.fr',
      echeance: '2026-11-10',
      priorite: 'P2-Haute',
      statut: 'A_FAIRE',
      ordre_affichage: 1,
      created_at: new Date().toISOString()
    });

    const sampleFileId = crypto.randomUUID();
    this.fichiers.set(sampleFileId, {
      id: sampleFileId,
      reunion_id: sampleReunionId,
      type_fichier: 'document_reference',
      nom_fichier: 'Ordre_du_jour_Decarbonation.pdf',
      storage_url: 'https://storage.reunitool.gouv.fr/files/odj_sample.pdf',
      taille_octets: 154200,
      mime_type: 'application/pdf',
      inclure_ia: true,
      created_by: seedUsers[0].id,
      created_at: '2026-10-06T14:30:00Z'
    });

    const seedAudits: DbAuditEvent[] = [
      {
        id: crypto.randomUUID(),
        organisation_id: defaultOrg.id,
        reunion_id: sampleReunionId,
        utilisateur_id: seedUsers[0].id,
        utilisateur_nom: `${seedUsers[0].prenom} ${seedUsers[0].nom}`,
        type_action: 'meeting_created',
        description: 'Séance créée et initialisée depuis l\'Extension Chrome',
        details: { platform: 'google_meet', source: 'chrome_extension' },
        created_at: '2026-10-06T14:30:00Z'
      },
      {
        id: crypto.randomUUID(),
        organisation_id: defaultOrg.id,
        reunion_id: sampleReunionId,
        utilisateur_id: seedUsers[0].id,
        utilisateur_nom: `${seedUsers[0].prenom} ${seedUsers[0].nom}`,
        type_action: 'audio_added',
        description: 'Enregistrement audio téléversé (audio/webm, 14.2 Mo)',
        details: { mime: 'audio/webm', format: 'opus' },
        created_at: '2026-10-06T14:35:00Z'
      },
      {
        id: crypto.randomUUID(),
        organisation_id: defaultOrg.id,
        reunion_id: sampleReunionId,
        type_action: 'ai_result_received',
        description: 'Traitement finalisé : compte rendu structuré et 2 actions créées',
        details: { engine: 'n8n_pipeline' },
        created_at: '2026-10-06T14:40:00Z'
      },
      {
        id: crypto.randomUUID(),
        organisation_id: defaultOrg.id,
        reunion_id: sampleReunionId,
        utilisateur_id: seedUsers[0].id,
        utilisateur_nom: `${seedUsers[0].prenom} ${seedUsers[0].nom}`,
        type_action: 'cr_validated',
        description: 'Compte rendu validé officiellement et archivé',
        details: { version: 1 },
        created_at: '2026-10-06T15:00:00Z'
      }
    ];
    for (const a of seedAudits) {
      this.auditEvents.set(a.id, a);
    }
  }

  async createReunion(
    context: TenantContext,
    params: {
      titre: string;
      date_reunion?: string;
      type_canal?: 'magnetophone_web' | 'extension_chrome' | 'depot_drive';
      participants?: string[];
      ordre_du_jour?: string;
      is_confidentiel?: boolean;
      platform?: string;
      capture_mode?: 'audio';
      source?: string;
      external_meeting_id?: string;
      document_template_id?: string;
    }
  ): Promise<DbReunion> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const reunion: DbReunion = {
      id,
      organisation_id: context.orgId,
      titre: params.titre,
      date_reunion: params.date_reunion || now,
      type_canal: params.type_canal || 'extension_chrome',
      participants: params.participants || [],
      ordre_du_jour: params.ordre_du_jour,
      statut: 'EN_ATTENTE_IA',
      is_confidentiel: Boolean(params.is_confidentiel),
      created_by: context.userId,
      external_meeting_id: params.external_meeting_id || id,
      platform: params.platform || 'google_meet',
      capture_mode: 'audio',
      source: params.source || 'chrome_extension',
      document_template_id: params.document_template_id,
      created_at: now,
      updated_at: now
    };
    this.reunions.set(id, reunion);
    this.persist();
    return reunion;
  }

  async getReunion(
    context: TenantContext,
    idOrExternalId: string
  ): Promise<{
    reunion: DbReunion;
    compte_rendu?: DbCompteRendu;
    kanban: DbTacheKanban[];
    files: DbFichierSession[];
    template?: DbDocumentTemplate;
  } | null> {
    let reunion: DbReunion | undefined;
    for (const r of this.reunions.values()) {
      if (r.id === idOrExternalId || r.external_meeting_id === idOrExternalId) {
        if (r.organisation_id === context.orgId) {
          if (r.is_confidentiel && !['super_admin', 'directeur_cabinet'].includes(context.role)) {
            return null; // RLS Confidentiality Filter
          }
          reunion = r;
          break;
        }
      }
    }
    if (!reunion) return null;

    const cr = this.comptesRendus.get(reunion.id);
    const kanban = Array.from(this.kanbanTasks.values())
      .filter(k => k.reunion_id === reunion!.id && k.organisation_id === context.orgId)
      .sort((a, b) => a.ordre_affichage - b.ordre_affichage);

    const files = Array.from(this.fichiers.values())
      .filter(f => f.reunion_id === reunion!.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    const template = reunion.document_template_id
      ? this.templates.get(reunion.document_template_id)
      : undefined;

    return { reunion, compte_rendu: cr, kanban, files, template };
  }

  async listReunions(
    context: TenantContext,
    options: { limit?: number; offset?: number } = {}
  ): Promise<{ list: Meeting[]; total: number }> {
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    const filtered = Array.from(this.reunions.values())
      .filter(r => {
        if (r.organisation_id !== context.orgId) return false;
        if (r.is_confidentiel && !['super_admin', 'directeur_cabinet'].includes(context.role)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date_reunion.localeCompare(a.date_reunion));

    const total = filtered.length;
    const paged = filtered.slice(offset, offset + limit);

    const statusMap: Record<string, Meeting['status']> = {
      BROUILLON: 'processing',
      EN_ATTENTE_IA: 'processing',
      TRAITEMENT_IA: 'processing',
      A_REVISER: 'completed',
      VALIDE: 'completed',
      REJETE: 'failed',
      ECHEC_IA: 'failed'
    };

    const list: Meeting[] = paged.map(r => {
      const cr = this.comptesRendus.get(r.id);
      let decisions: any[] = [];
      if (Array.isArray(cr?.decisions_cles)) {
        decisions = cr!.decisions_cles.map((d: any, idx: number) => ({
          id: `dec-${idx + 1}`,
          decision: typeof d === 'string' ? d : d.decision || String(d)
        }));
      }

      return {
        id: r.id,
        session_id: r.id,
        external_meeting_id: r.external_meeting_id || r.id,
        title: r.titre,
        date: r.date_reunion.slice(0, 10),
        platform: r.platform as any,
        participants: r.participants,
        summary: cr?.synthese_executive || '',
        transcript: cr?.raw_transcription || '',
        decisions,
        recommendations: Array.from(this.kanbanTasks.values()).filter(k => k.reunion_id === r.id)
          .sort((a, b) => (a.ordre_affichage || 0) - (b.ordre_affichage || 0))
          .map(k => ({
            id: k.id, recommendation: k.titre, responsible: k.responsable_nom,
            due_date: k.echeance, priority: k.priorite, status: k.statut === 'TERMINE' ? 'done' as const : 'todo' as const
          })),
        statut: r.statut,
        ordre_du_jour: r.ordre_du_jour,
        document_template_id: r.document_template_id,
        compte_rendu_version: cr?.version,
        confidential: r.is_confidentiel,
        status: statusMap[r.statut] || 'processing',
        document_url: cr?.gdoc_url || cr?.docx_storage_url,
        created_at: r.created_at,
        source: r.source as any,
        capture_mode: 'audio',
        error_message: r.processing_error
      };
    });

    return { list, total };
  }

  async updateReunionStatus(
    _context: TenantContext,
    id: string,
    statut: ReunionStatut,
    processingError?: string
  ): Promise<boolean> {
    const reunion = this.reunions.get(id);
    if (!reunion) return false;
    reunion.statut = statut;
    reunion.processing_error = processingError;
    reunion.updated_at = new Date().toISOString();
    this.persist();
    return true;
  }

  async updateReunion(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbReunion, 'titre' | 'document_template_id' | 'is_confidentiel' | 'ordre_du_jour' | 'statut'>>
  ): Promise<DbReunion | null> {
    const reunion = this.reunions.get(id);
    if (!reunion || reunion.organisation_id !== context.orgId) return null;
    if (updates.titre !== undefined) reunion.titre = updates.titre;
    if (updates.document_template_id !== undefined) reunion.document_template_id = updates.document_template_id;
    if (updates.is_confidentiel !== undefined) reunion.is_confidentiel = updates.is_confidentiel;
    if (updates.ordre_du_jour !== undefined) reunion.ordre_du_jour = updates.ordre_du_jour;
    if (updates.statut !== undefined) reunion.statut = updates.statut;
    reunion.updated_at = new Date().toISOString();
    this.persist();
    return reunion;
  }

  async saveN8nCallbackData(
    sessionId: string,
    payload: N8nCallbackPayload
  ): Promise<{ success: boolean; reunionId: string; orgId: string }> {
    let reunion: DbReunion | undefined;
    for (const r of this.reunions.values()) {
      if (r.id === sessionId || r.external_meeting_id === sessionId) {
        reunion = r;
        break;
      }
    }

    if (!reunion) {
      throw new Error(`Session ID inconnu : ${sessionId}`);
    }

    if (reunion.statut === 'VALIDE' || this.comptesRendus.get(reunion.id)?.date_validation) throw new OfficialReportLockedError();

    if (payload.status === 'FAILED') {
      reunion.statut = 'ECHEC_IA';
      reunion.processing_error = payload.error || 'Échec du traitement n8n';
      reunion.updated_at = new Date().toISOString();
      this.persist();
      return { success: false, reunionId: reunion.id, orgId: reunion.organisation_id };
    }

    reunion.statut = 'A_REVISER';
    reunion.processing_error = undefined;
    reunion.updated_at = new Date().toISOString();

    const crData = (payload as any).compte_rendu || payload.data?.compte_rendu || {};
    const docData = (payload as any).documents || payload.data?.documents || {};
    const actions = (payload as any).taches_kanban || payload.data?.kanban_actions || [];

    const existingCr = this.comptesRendus.get(reunion.id);
    const crId = existingCr?.id || crypto.randomUUID();
    const updatedCr: DbCompteRendu = {
      id: crId,
      reunion_id: reunion.id,
      synthese_executive: crData.synthese_executive,
      decisions_cles: crData.decisions_cles || [],
      points_discussion: crData.points_discussion || [],
      risques_alertes: crData.risques_alertes || [],
      raw_transcription: crData.raw_transcription,
      gdoc_url: crData.gdoc_url || docData.gdoc_url,
      docx_storage_url: crData.docx_storage_url || docData.docx_download_url,
      version: 1,
      updated_at: new Date().toISOString()
    };
    this.comptesRendus.set(reunion.id, updatedCr);

    let versions = this.crVersions.get(reunion.id) || [];
    if (!versions.some(v => v.version === 1)) {
      versions.push({
        id: crypto.randomUUID(),
        compte_rendu_id: crId,
        reunion_id: reunion.id,
        version: 1,
        synthese_executive: crData.synthese_executive,
        decisions_cles: crData.decisions_cles,
        points_discussion: crData.points_discussion,
        risques_alertes: crData.risques_alertes,
        created_at: new Date().toISOString()
      });
      this.crVersions.set(reunion.id, versions);
    }

    for (const [taskId, task] of this.kanbanTasks.entries()) {
      if (task.reunion_id === reunion.id) {
        this.kanbanTasks.delete(taskId);
      }
    }

    actions.forEach((act: any, idx: number) => {
      const taskId = crypto.randomUUID();
      this.kanbanTasks.set(taskId, {
        id: taskId,
        reunion_id: reunion!.id,
        organisation_id: reunion!.organisation_id,
        titre: act.titre || act.action || 'Action',
        responsable_nom: act.responsable_nom || act.responsable,
        responsable_email: act.responsable_email || act.email,
        echeance: act.echeance,
        priorite: (act.priorite || 'P3-Moyenne') as any,
        statut: (act.statut || 'A_FAIRE') as any,
        ordre_affichage: idx,
        created_at: new Date().toISOString()
      });
    });

    this.persist();
    return { success: true, reunionId: reunion.id, orgId: reunion.organisation_id };
  }

  async updateCompteRendu(
    context: TenantContext,
    reunionId: string,
    updates: {
      synthese_executive?: string;
      decisions_cles?: any[];
      points_discussion?: any[];
      risques_alertes?: any[];
      lockOfficial?: boolean;
    }
  ): Promise<DbCompteRendu> {
    const details = await this.getReunion(context, reunionId);
    if (!details || details.reunion.id !== reunionId) throw new Error('Réunion introuvable');
    if (details.reunion.statut === 'VALIDE' || details.compte_rendu?.date_validation) throw new OfficialReportLockedError();
    let cr = this.comptesRendus.get(reunionId);
    if (!cr) {
      cr = {
        id: crypto.randomUUID(),
        reunion_id: reunionId,
        synthese_executive: updates.synthese_executive || '',
        decisions_cles: updates.decisions_cles || [],
        points_discussion: updates.points_discussion || [],
        risques_alertes: updates.risques_alertes || [],
        version: 2,
        valide_par: context.userId,
        date_validation: updates.lockOfficial ? new Date().toISOString() : undefined,
        updated_at: new Date().toISOString()
      };
      this.comptesRendus.set(reunionId, cr);
      if (updates.lockOfficial) {
        const reunion = this.reunions.get(reunionId);
        if (reunion) {
          reunion.statut = 'VALIDE';
          reunion.updated_at = new Date().toISOString();
        }
      }
      this.persist();
      return cr;
    }

    const nextVersion = (cr.version || 1) + 1;
    cr.synthese_executive = updates.synthese_executive ?? cr.synthese_executive;
    if (updates.decisions_cles) cr.decisions_cles = updates.decisions_cles;
    if (updates.points_discussion) cr.points_discussion = updates.points_discussion;
    if (updates.risques_alertes) cr.risques_alertes = updates.risques_alertes;
    cr.version = nextVersion;
    cr.valide_par = context.userId;
    if (updates.lockOfficial) {
      cr.date_validation = new Date().toISOString();
      const reunion = this.reunions.get(reunionId);
      if (reunion) {
        reunion.statut = 'VALIDE';
        reunion.updated_at = new Date().toISOString();
      }
    }
    cr.updated_at = new Date().toISOString();

    let versions = this.crVersions.get(reunionId) || [];
    versions.push({
      id: crypto.randomUUID(),
      compte_rendu_id: cr.id,
      reunion_id: reunionId,
      version: nextVersion,
      synthese_executive: cr.synthese_executive,
      decisions_cles: cr.decisions_cles,
      points_discussion: cr.points_discussion,
      risques_alertes: cr.risques_alertes,
      modifie_par: context.userId,
      created_at: new Date().toISOString()
    });
    this.crVersions.set(reunionId, versions);

    this.persist();
    return cr;
  }

  async listKanbanTasks(context: TenantContext): Promise<DbTacheKanban[]> {
    return Array.from(this.kanbanTasks.values())
      .filter(k => k.organisation_id === context.orgId)
      .sort((a, b) => a.ordre_affichage - b.ordre_affichage);
  }

  async updateKanbanTaskStatus(
    _context: TenantContext,
    taskId: string,
    statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  ): Promise<boolean> {
    const task = this.kanbanTasks.get(taskId);
    if (!task) return false;
    task.statut = statut;
    this.persist();
    return true;
  }

  async updateKanbanTask(
    context: TenantContext,
    taskId: string,
    updates: Partial<Pick<DbTacheKanban, 'statut' | 'titre' | 'responsable_nom' | 'echeance' | 'priorite'>>
  ): Promise<DbTacheKanban | null> {
    const task = this.kanbanTasks.get(taskId);
    if (!task || task.organisation_id !== context.orgId) return null;
    if (updates.statut !== undefined) task.statut = updates.statut;
    if (updates.titre !== undefined) task.titre = updates.titre;
    if (updates.responsable_nom !== undefined) task.responsable_nom = updates.responsable_nom;
    if (updates.echeance !== undefined) task.echeance = updates.echeance;
    if (updates.priorite !== undefined) task.priorite = updates.priorite;
    this.persist();
    return task;
  }

  // Authentication & Users
  async findUserByEmail(email: string): Promise<DbUtilisateur | null> {
    const needle = email.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase().trim() === needle) {
        return u;
      }
    }
    return null;
  }

  async getUserById(id: string): Promise<DbUtilisateur | null> {
    return this.users.get(id) || null;
  }

  async createUser(params: {
    organisation_id: string;
    nom: string;
    prenom: string;
    email: string;
    password_hash: string;
    role: UserRole;
    structure_id?: string | null;
  }): Promise<DbUtilisateur> {
    const id = crypto.randomUUID();
    let structureNom: string | undefined = undefined;
    if (params.structure_id) {
      const s = this.structures.get(params.structure_id);
      if (s) structureNom = s.nom;
    }
    const user: DbUtilisateur = {
      id,
      organisation_id: params.organisation_id,
      structure_id: params.structure_id || null,
      structure_nom: structureNom,
      nom: params.nom,
      prenom: params.prenom,
      email: params.email.toLowerCase().trim(),
      password_hash: params.password_hash,
      role: params.role,
      actif: true,
      created_at: new Date().toISOString()
    };
    this.users.set(id, user);
    this.persist();
    return user;
  }

  async listUsers(context: TenantContext): Promise<DbUtilisateur[]> {
    return Array.from(this.users.values())
      .filter(u => u.organisation_id === context.orgId)
      .map(u => {
        if (u.structure_id && !u.structure_nom) {
          const s = this.structures.get(u.structure_id);
          if (s) return { ...u, structure_nom: s.nom };
        }
        return u;
      })
      .sort((a, b) => a.nom.localeCompare(b.nom));
  }

  async updateUserStatus(context: TenantContext, userId: string, actif: boolean): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user || user.organisation_id !== context.orgId) return false;
    user.actif = actif;
    this.persist();
    return true;
  }

  // Sessions
  async createSession(userId: string, tokenHash: string, expiresAt: string): Promise<DbSession> {
    const id = crypto.randomUUID();
    const session: DbSession = {
      id,
      user_id: userId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_at: new Date().toISOString()
    };
    this.sessions.set(tokenHash, session);
    this.persist();
    return session;
  }

  async getSessionWithUser(tokenHash: string): Promise<{ session: DbSession; user: DbUtilisateur; org: DbOrganisation } | null> {
    const session = this.sessions.get(tokenHash);
    if (!session) return null;
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      this.sessions.delete(tokenHash);
      this.persist();
      return null;
    }

    const user = this.users.get(session.user_id);
    if (!user || !user.actif) return null;

    const org = this.organisations.get(user.organisation_id);
    if (!org) return null;

    if (user.structure_id && !user.structure_nom) {
      const s = this.structures.get(user.structure_id);
      if (s) user.structure_nom = s.nom;
    }

    session.last_used_at = new Date().toISOString();
    return { session, user, org };
  }

  async deleteSession(tokenHash: string): Promise<boolean> {
    const deleted = this.sessions.delete(tokenHash);
    if (deleted) this.persist();
    return deleted;
  }

  async revokeUserSessions(userId: string): Promise<boolean> {
    let deleted = false;
    for (const [hash, session] of this.sessions.entries()) {
      if (session.user_id === userId) {
        this.sessions.delete(hash);
        deleted = true;
      }
    }
    if (deleted) this.persist();
    return deleted;
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;
    user.password_hash = passwordHash;
    this.persist();
    return true;
  }

  async updateUserRole(context: TenantContext, userId: string, role: UserRole): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user || user.organisation_id !== context.orgId) return false;
    user.role = role;
    this.persist();
    return true;
  }

  // Organisation
  async getOrganisation(orgId: string): Promise<DbOrganisation | null> {
    return this.organisations.get(orgId) || null;
  }

  async createOrganisation(params: {
    nom: string;
    sigle: string;
    secteur?: string;
    quota_heures_mensuel?: number;
  }): Promise<DbOrganisation> {
    const id = crypto.randomUUID();
    const org: DbOrganisation = {
      id,
      nom: params.nom.trim(),
      sigle: params.sigle.trim().toUpperCase(),
      secteur: params.secteur?.trim() || 'Administration publique',
      quota_heures_mensuel: params.quota_heures_mensuel || 50,
      created_at: new Date().toISOString()
    };
    this.organisations.set(id, org);
    this.persist();
    return org;
  }

  async updateOrganisationRetention(orgId: string, days: number): Promise<boolean> {
    const org = this.organisations.get(orgId);
    if (!org) return false;
    org.audio_retention_days = days;
    this.persist();
    return true;
  }

  // Structures (Directions / Pôles)
  async createStructure(
    context: TenantContext,
    params: {
      nom: string;
      sigle?: string;
      description?: string;
      parent_id?: string | null;
    }
  ): Promise<DbStructure> {
    const id = crypto.randomUUID();
    const structure: DbStructure = {
      id,
      organisation_id: context.orgId,
      nom: params.nom.trim(),
      sigle: params.sigle?.trim().toUpperCase(),
      description: params.description?.trim(),
      parent_id: params.parent_id || null,
      actif: true,
      created_at: new Date().toISOString()
    };
    this.structures.set(id, structure);
    this.persist();
    return structure;
  }

  async listStructures(context: TenantContext): Promise<DbStructure[]> {
    return Array.from(this.structures.values())
      .filter(s => s.organisation_id === context.orgId)
      .sort((a, b) => a.nom.localeCompare(b.nom));
  }

  async getStructure(context: TenantContext, id: string): Promise<DbStructure | null> {
    const s = this.structures.get(id);
    if (!s || s.organisation_id !== context.orgId) return null;
    return s;
  }

  async updateStructure(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbStructure, 'nom' | 'sigle' | 'description' | 'actif'>>
  ): Promise<DbStructure | null> {
    const s = this.structures.get(id);
    if (!s || s.organisation_id !== context.orgId) return null;
    if (updates.nom !== undefined) s.nom = updates.nom.trim();
    if (updates.sigle !== undefined) s.sigle = updates.sigle.trim().toUpperCase();
    if (updates.description !== undefined) s.description = updates.description;
    if (updates.actif !== undefined) s.actif = updates.actif;
    this.persist();
    return s;
  }

  async deleteStructure(context: TenantContext, id: string): Promise<boolean> {
    const s = this.structures.get(id);
    if (!s || s.organisation_id !== context.orgId) return false;
    const deleted = this.structures.delete(id);
    if (deleted) this.persist();
    return deleted;
  }

  // Meeting Attachments
  async addFichierSession(
    context: TenantContext,
    params: {
      reunion_id: string;
      type_fichier: DbFichierSession['type_fichier'];
      nom_fichier: string;
      storage_url: string;
      storage_key?: string;
      taille_octets?: number;
      mime_type?: string;
      inclure_ia?: boolean;
    }
  ): Promise<DbFichierSession> {
    const reunion = this.reunions.get(params.reunion_id);
    if (!reunion || reunion.organisation_id !== context.orgId) {
      throw new Error('Réunion introuvable ou inaccessible pour cet attachement');
    }

    const id = crypto.randomUUID();
    const file: DbFichierSession = {
      id,
      reunion_id: params.reunion_id,
      type_fichier: params.type_fichier,
      nom_fichier: params.nom_fichier,
      storage_url: params.storage_url,
      storage_key: params.storage_key || params.storage_url,
      taille_octets: params.taille_octets,
      mime_type: params.mime_type,
      inclure_ia: params.inclure_ia !== false,
      created_by: context.userId,
      created_at: new Date().toISOString()
    };
    this.fichiers.set(id, file);
    this.persist();
    return file;
  }

  async listFichiersSession(context: TenantContext, reunionId: string): Promise<DbFichierSession[]> {
    const reunion = this.reunions.get(reunionId);
    if (!reunion || reunion.organisation_id !== context.orgId) {
      return [];
    }
    return Array.from(this.fichiers.values())
      .filter(f => f.reunion_id === reunionId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async deleteFichierSession(context: TenantContext, reunionId: string, fileId: string): Promise<boolean> {
    const file = this.fichiers.get(fileId);
    if (!file || file.reunion_id !== reunionId) return false;
    const reunion = this.reunions.get(reunionId);
    if (!reunion || reunion.organisation_id !== context.orgId) return false;
    const deleted = this.fichiers.delete(fileId);
    if (deleted) this.persist();
    return deleted;
  }

  async getFichierSession(context: TenantContext, fileId: string): Promise<DbFichierSession | null> {
    const file = this.fichiers.get(fileId);
    if (!file) return null;
    const reunion = this.reunions.get(file.reunion_id);
    if (!reunion || reunion.organisation_id !== context.orgId) return null;
    return file;
  }

  async updateFichierSession(
    context: TenantContext,
    reunionId: string,
    fileId: string,
    updates: { inclure_ia?: boolean; type_fichier?: DbFichierSession['type_fichier'] }
  ): Promise<DbFichierSession | null> {
    const file = this.fichiers.get(fileId);
    if (!file || file.reunion_id !== reunionId) return null;
    const reunion = this.reunions.get(reunionId);
    if (!reunion || reunion.organisation_id !== context.orgId) return null;
    if (updates.inclure_ia !== undefined) file.inclure_ia = updates.inclure_ia;
    if (updates.type_fichier !== undefined) file.type_fichier = updates.type_fichier;
    this.persist();
    return file;
  }

  // Document Templates
  async createTemplate(
    context: TenantContext,
    params: {
      name: string;
      description?: string;
      document_type: string;
      storage_url: string;
      storage_key?: string;
      mime_type: string;
      active?: boolean;
      version?: number;
    }
  ): Promise<DbDocumentTemplate> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const template: DbDocumentTemplate = {
      id,
      organisation_id: context.orgId,
      name: params.name,
      description: params.description,
      document_type: params.document_type || 'REUNION_STANDARD',
      storage_url: params.storage_url,
      storage_key: params.storage_key || params.storage_url,
      mime_type: params.mime_type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      active: params.active !== false,
      version: params.version || 1,
      created_by: context.userId,
      created_at: now,
      updated_at: now
    };
    this.templates.set(id, template);
    this.persist();
    return template;
  }

  async listTemplates(context: TenantContext, includeInactive = false): Promise<DbDocumentTemplate[]> {
    return Array.from(this.templates.values())
      .filter(t => t.organisation_id === context.orgId && (includeInactive || t.active))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async getTemplate(context: TenantContext, templateId: string): Promise<DbDocumentTemplate | null> {
    const t = this.templates.get(templateId);
    if (!t || t.organisation_id !== context.orgId) return null;
    return t;
  }

  async updateTemplate(
    context: TenantContext,
    templateId: string,
    updates: Partial<Pick<DbDocumentTemplate, 'name' | 'description' | 'document_type' | 'active' | 'storage_url' | 'storage_key' | 'mime_type' | 'version'>>
  ): Promise<DbDocumentTemplate> {
    const t = this.templates.get(templateId);
    if (!t || t.organisation_id !== context.orgId) throw new Error('Template introuvable');
    if (updates.name !== undefined) t.name = updates.name;
    if (updates.description !== undefined) t.description = updates.description;
    if (updates.document_type !== undefined) t.document_type = updates.document_type;
    if (updates.active !== undefined) t.active = updates.active;
    if (updates.storage_url !== undefined) t.storage_url = updates.storage_url;
    if (updates.storage_key !== undefined) t.storage_key = updates.storage_key;
    if (updates.mime_type !== undefined) t.mime_type = updates.mime_type;
    if (updates.version !== undefined) t.version = updates.version;
    t.updated_at = new Date().toISOString();
    this.persist();
    return t;
  }

  async createTemplateVersion(
    context: TenantContext,
    templateId: string,
    params: { storage_url: string; storage_key?: string; mime_type?: string; version?: number }
  ): Promise<DbDocumentTemplate> {
    const t = this.templates.get(templateId);
    if (!t || t.organisation_id !== context.orgId) throw new Error('Template introuvable');
    const nextVersion = params.version !== undefined ? params.version : (t.version || 1) + 1;
    t.storage_url = params.storage_url;
    t.storage_key = params.storage_key || params.storage_url;
    if (params.mime_type) t.mime_type = params.mime_type;
    t.version = nextVersion;
    t.updated_at = new Date().toISOString();
    this.persist();
    return t;
  }

  async getDashboardMetrics(context: TenantContext): Promise<DashboardMetrics> {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const todayStr = now.toISOString().split('T')[0];

    const orgReunions = Array.from(this.reunions.values()).filter(r => r.organisation_id === context.orgId);

    const meetingsThisMonth = orgReunions.filter(r => {
      const d = new Date(r.date_reunion);
      return !isNaN(d.getTime()) && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }).length;

    const toReview = orgReunions.filter(r => r.statut === 'A_REVISER').length;

    const overdueActions = Array.from(this.kanbanTasks.values()).filter(t =>
      t.organisation_id === context.orgId &&
      t.statut !== 'TERMINE' &&
      t.echeance &&
      t.echeance < todayStr
    ).length;

    const validatedReports = orgReunions.filter(r => r.statut === 'VALIDE').length;

    return {
      meetings_this_month: meetingsThisMonth,
      to_review: toReview,
      overdue_actions: overdueActions,
      validated_reports: validatedReports
    };
  }

  // Audit Events
  async addAuditEvent(
    context: TenantContext,
    event: {
      reunion_id?: string | null;
      type_action: AuditEventType;
      description: string;
      utilisateur_nom?: string;
      details?: Record<string, any>;
    }
  ): Promise<DbAuditEvent> {
    const id = crypto.randomUUID();
    const user = context.userId ? this.users.get(context.userId) : undefined;
    const userName = event.utilisateur_nom || (user ? `${user.prenom} ${user.nom}` : undefined);
    const audit: DbAuditEvent = {
      id,
      organisation_id: context.orgId,
      reunion_id: event.reunion_id || undefined,
      utilisateur_id: context.userId || undefined,
      utilisateur_nom: userName,
      type_action: event.type_action,
      description: event.description,
      details: event.details || {},
      created_at: new Date().toISOString()
    };
    this.auditEvents.set(id, audit);
    this.persist();
    return audit;
  }

  async listAuditEvents(context: TenantContext, reunionId: string): Promise<DbAuditEvent[]> {
    const reunion = this.reunions.get(reunionId);
    if (!reunion || reunion.organisation_id !== context.orgId) return [];
    return Array.from(this.auditEvents.values())
      .filter(a => a.reunion_id === reunionId && a.organisation_id === context.orgId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async listGlobalAuditEvents(context: TenantContext, limit = 50): Promise<DbAuditEvent[]> {
    return Array.from(this.auditEvents.values())
      .filter(a => a.organisation_id === context.orgId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }
}
