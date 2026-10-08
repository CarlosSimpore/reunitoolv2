// server/db/fallback-store.ts
import crypto from 'node:crypto';
import type { IMeetingRepository } from './repository';
import type {
  DbCompteRendu,
  DbReunion,
  DbTacheKanban,
  N8nCallbackPayload,
  ReunionStatut,
  TenantContext
} from './types';
import type { Meeting } from '../../src/types/meeting';

export class FallbackMeetingRepository implements IMeetingRepository {
  private reunions: Map<string, DbReunion> = new Map();
  private comptesRendus: Map<string, DbCompteRendu> = new Map(); // key = reunion_id
  private crVersions: Map<string, any[]> = new Map(); // key = reunion_id
  private kanbanTasks: Map<string, DbTacheKanban> = new Map(); // key = task_id

  constructor() {
    this.seedDefaultData();
  }

  private seedDefaultData() {
    const defaultOrg = '11111111-1111-1111-1111-111111111111';
    const sampleReunionId = '8c78d91e-1bc2-4b31-b526-d1c25df0d9d3';
    this.reunions.set(sampleReunionId, {
      id: sampleReunionId,
      organisation_id: defaultOrg,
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
      organisation_id: defaultOrg,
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
      organisation_id: defaultOrg,
      titre: 'Lancer l\'appel d\'offres logistique pour les onduleurs',
      responsable_nom: 'Mme Sophie Martin',
      responsable_email: 'sophie.martin@ministere.gouv.fr',
      echeance: '2026-11-10',
      priorite: 'P2-Haute',
      statut: 'A_FAIRE',
      ordre_affichage: 1,
      created_at: new Date().toISOString()
    });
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
      capture_mode?: 'audio' | 'video';
      source?: string;
      external_meeting_id?: string;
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
      capture_mode: params.capture_mode || 'audio',
      source: params.source || 'chrome_extension',
      created_at: now,
      updated_at: now
    };
    this.reunions.set(id, reunion);
    return reunion;
  }

  async getReunion(
    context: TenantContext,
    idOrExternalId: string
  ): Promise<{
    reunion: DbReunion;
    compte_rendu?: DbCompteRendu;
    kanban: DbTacheKanban[];
  } | null> {
    let reunion: DbReunion | undefined;
    for (const r of this.reunions.values()) {
      if (r.id === idOrExternalId || r.external_meeting_id === idOrExternalId) {
        reunion = r;
        break;
      }
    }
    if (!reunion) return null;

    // Tenant check
    if (reunion.organisation_id !== context.orgId) return null;

    // Confidentiality check
    if (reunion.is_confidentiel && !['super_admin', 'directeur_cabinet'].includes(context.role || '')) {
      return null;
    }

    const compte_rendu = this.comptesRendus.get(reunion.id);
    const kanban = Array.from(this.kanbanTasks.values()).filter(k => k.reunion_id === reunion!.id);
    return { reunion, compte_rendu, kanban };
  }

  async listReunions(
    context: TenantContext,
    _options?: { limit?: number; offset?: number }
  ): Promise<{ list: Meeting[]; total: number }> {
    const visible: Meeting[] = [];

    for (const r of this.reunions.values()) {
      if (r.organisation_id !== context.orgId) continue;
      if (r.is_confidentiel && !['super_admin', 'directeur_cabinet'].includes(context.role || '')) {
        continue;
      }

      const cr = this.comptesRendus.get(r.id);
      const decisions = (cr?.decisions_cles || []).map((d: any, idx: number) => ({
        id: `dec-${idx + 1}`,
        decision: typeof d === 'string' ? d : d.decision || String(d)
      }));

      const statusMap: Record<string, Meeting['status']> = {
        BROUILLON: 'processing',
        EN_ATTENTE_IA: 'processing',
        TRAITEMENT_IA: 'processing',
        A_REVISER: 'completed',
        VALIDE: 'completed',
        REJETE: 'failed',
        ECHEC_IA: 'failed'
      };

      visible.push({
        id: r.external_meeting_id || r.id,
        session_id: r.id,
        external_meeting_id: r.external_meeting_id || r.id,
        title: r.titre,
        date: String(r.date_reunion).slice(0, 10),
        platform: (r.platform || 'google_meet') as any,
        participants: r.participants || [],
        summary: cr?.synthese_executive || '',
        transcript: cr?.raw_transcription || '',
        decisions,
        recommendations: [],
        confidential: r.is_confidentiel,
        status: statusMap[r.statut] || 'processing',
        document_url: cr?.gdoc_url || undefined,
        created_at: r.created_at,
        source: (r.source || 'chrome_extension') as any,
        capture_mode: r.capture_mode as any,
        error_message: r.processing_error
      });
    }

    visible.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { list: visible, total: visible.length };
  }

  async updateReunionStatus(
    _context: TenantContext,
    id: string,
    statut: ReunionStatut,
    processingError?: string
  ): Promise<boolean> {
    const r = this.reunions.get(id);
    if (!r) return false;
    r.statut = statut;
    r.processing_error = processingError;
    r.updated_at = new Date().toISOString();
    return true;
  }

  async saveN8nCallbackData(
    sessionId: string,
    payload: N8nCallbackPayload
  ): Promise<{ success: boolean; reunionId: string }> {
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

    const reunionId = reunion.id;

    if (payload.status === 'FAILED') {
      reunion.statut = 'ECHEC_IA';
      reunion.processing_error = payload.error || 'Erreur n8n';
      reunion.updated_at = new Date().toISOString();
      return { success: true, reunionId };
    }

    reunion.statut = 'A_REVISER';
    reunion.updated_at = new Date().toISOString();

    const data = payload.data || {};
    const crData = (payload as any).compte_rendu || data.compte_rendu || {};
    const docs = (payload as any).documents || data.documents || {
      gdoc_url: (payload as any).compte_rendu?.gdoc_url,
      docx_download_url: (payload as any).compte_rendu?.docx_storage_url
    };
    const rawActions = (payload as any).taches_kanban || data.kanban_actions || [];

    const existingCr = this.comptesRendus.get(reunionId);
    const crId = existingCr ? existingCr.id : crypto.randomUUID();

    const newCr: DbCompteRendu = {
      id: crId,
      reunion_id: reunionId,
      synthese_executive: crData.synthese_executive || '',
      decisions_cles: crData.decisions_cles || [],
      points_discussion: crData.points_discussion || [],
      risques_alertes: crData.risques_alertes || [],
      raw_transcription: crData.raw_transcription || existingCr?.raw_transcription,
      gdoc_url: docs.gdoc_url || existingCr?.gdoc_url,
      docx_storage_url: docs.docx_download_url || existingCr?.docx_storage_url,
      version: 1,
      updated_at: new Date().toISOString()
    };
    this.comptesRendus.set(reunionId, newCr);

    // Initial version
    const versions = this.crVersions.get(reunionId) || [];
    if (!versions.some(v => v.version === 1)) {
      versions.push({
        id: crypto.randomUUID(),
        compte_rendu_id: crId,
        reunion_id: reunionId,
        version: 1,
        synthese_executive: newCr.synthese_executive,
        decisions_cles: newCr.decisions_cles,
        points_discussion: newCr.points_discussion,
        risques_alertes: newCr.risques_alertes,
        created_at: new Date().toISOString()
      });
      this.crVersions.set(reunionId, versions);
    }

    // Replace kanban tasks for idempotence
    for (const [key, t] of Array.from(this.kanbanTasks.entries())) {
      if (t.reunion_id === reunionId) {
        this.kanbanTasks.delete(key);
      }
    }

    rawActions.forEach((act: any, idx: number) => {
      const taskId = crypto.randomUUID();
      this.kanbanTasks.set(taskId, {
        id: taskId,
        reunion_id: reunionId,
        organisation_id: reunion!.organisation_id,
        titre: act.titre || act.action || 'Action à réaliser',
        responsable_nom: act.responsable_nom || act.responsable,
        responsable_email: act.responsable_email || act.email,
        echeance: act.echeance,
        priorite: (act.priorite || 'P3-Moyenne') as any,
        statut: (act.statut || 'A_FAIRE') as any,
        ordre_affichage: typeof act.ordre_affichage === 'number' ? act.ordre_affichage : idx,
        created_at: new Date().toISOString()
      });
    });

    return { success: true, reunionId };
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
    let cr = this.comptesRendus.get(reunionId);
    if (!cr) {
      cr = {
        id: crypto.randomUUID(),
        reunion_id: reunionId,
        synthese_executive: '',
        decisions_cles: [],
        points_discussion: [],
        risques_alertes: [],
        version: 1,
        updated_at: new Date().toISOString()
      };
      this.comptesRendus.set(reunionId, cr);
    }

    const nextVer = cr.version + 1;
    cr.synthese_executive = updates.synthese_executive ?? cr.synthese_executive;
    if (updates.decisions_cles) cr.decisions_cles = updates.decisions_cles;
    if (updates.points_discussion) cr.points_discussion = updates.points_discussion;
    if (updates.risques_alertes) cr.risques_alertes = updates.risques_alertes;
    cr.version = nextVer;
    cr.valide_par = context.userId;
    if (updates.lockOfficial) cr.date_validation = new Date().toISOString();
    cr.updated_at = new Date().toISOString();

    const versions = this.crVersions.get(reunionId) || [];
    versions.push({
      id: crypto.randomUUID(),
      compte_rendu_id: cr.id,
      reunion_id: reunionId,
      version: nextVer,
      synthese_executive: cr.synthese_executive,
      decisions_cles: cr.decisions_cles,
      points_discussion: cr.points_discussion,
      risques_alertes: cr.risques_alertes,
      modifie_par: context.userId,
      created_at: new Date().toISOString()
    });
    this.crVersions.set(reunionId, versions);

    if (updates.lockOfficial) {
      const r = this.reunions.get(reunionId);
      if (r) {
        r.statut = 'VALIDE';
        r.updated_at = new Date().toISOString();
      }
    }

    return cr;
  }

  async listKanbanTasks(context: TenantContext): Promise<DbTacheKanban[]> {
    return Array.from(this.kanbanTasks.values()).filter(
      k => k.organisation_id === context.orgId
    );
  }

  async updateKanbanTaskStatus(
    _context: TenantContext,
    taskId: string,
    statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  ): Promise<boolean> {
    const task = this.kanbanTasks.get(taskId);
    if (!task) return false;
    task.statut = statut;
    return true;
  }
}
