import { OfficialReportLockedError } from './errors';
// server/db/repository.ts
import { Pool } from 'pg';
import crypto from 'node:crypto';
import { withTenantContext } from './pool';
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

export interface IMeetingRepository {
  createReunion(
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
  ): Promise<DbReunion>;

  getReunion(context: TenantContext, idOrExternalId: string): Promise<{
    reunion: DbReunion;
    compte_rendu?: DbCompteRendu;
    kanban: DbTacheKanban[];
    files: DbFichierSession[];
    template?: DbDocumentTemplate;
  } | null>;

  listReunions(
    context: TenantContext,
    options?: { limit?: number; offset?: number }
  ): Promise<{ list: Meeting[]; total: number }>;

  updateReunionStatus(
    context: TenantContext,
    id: string,
    statut: ReunionStatut,
    processingError?: string
  ): Promise<boolean>;

  saveN8nCallbackData(
    sessionId: string,
    payload: N8nCallbackPayload
  ): Promise<{ success: boolean; reunionId: string; orgId: string }>;

  updateCompteRendu(
    context: TenantContext,
    reunionId: string,
    updates: {
      synthese_executive?: string;
      decisions_cles?: any[];
      points_discussion?: any[];
      risques_alertes?: any[];
      lockOfficial?: boolean;
    }
  ): Promise<DbCompteRendu>;


  // Authentication & Users
  findUserByEmail(email: string): Promise<DbUtilisateur | null>;
  getUserById(id: string): Promise<DbUtilisateur | null>;
  createUser(params: {
    organisation_id: string;
    nom: string;
    prenom: string;
    email: string;
    password_hash: string;
    role: UserRole;
    structure_id?: string | null;
  }): Promise<DbUtilisateur>;
  listUsers(context: TenantContext): Promise<DbUtilisateur[]>;
  updateUserStatus(context: TenantContext, userId: string, actif: boolean): Promise<boolean>;

  // Sessions & Auth
  createSession(userId: string, tokenHash: string, expiresAt: string): Promise<DbSession>;
  getSessionWithUser(tokenHash: string): Promise<{ session: DbSession; user: DbUtilisateur; org: DbOrganisation } | null>;
  deleteSession(tokenHash: string): Promise<boolean>;
  revokeUserSessions(userId: string): Promise<boolean>;
  updateUserPassword(userId: string, passwordHash: string): Promise<boolean>;
  updateUserRole(context: TenantContext, userId: string, role: UserRole): Promise<boolean>;

  // Organisation
  getOrganisation(orgId: string): Promise<DbOrganisation | null>;
  createOrganisation(params: {
    nom: string;
    sigle: string;
    secteur?: string;
    quota_heures_mensuel?: number;
  }): Promise<DbOrganisation>;
  updateOrganisationRetention(orgId: string, days: number): Promise<boolean>;

  // Structures (Directions / Pôles)
  createStructure(
    context: TenantContext,
    params: {
      nom: string;
      sigle?: string;
      description?: string;
      parent_id?: string | null;
    }
  ): Promise<DbStructure>;
  listStructures(context: TenantContext): Promise<DbStructure[]>;
  getStructure(context: TenantContext, id: string): Promise<DbStructure | null>;
  updateStructure(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbStructure, 'nom' | 'sigle' | 'description' | 'actif'>>
  ): Promise<DbStructure | null>;
  deleteStructure(context: TenantContext, id: string): Promise<boolean>;

  updateReunion(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbReunion, 'titre' | 'document_template_id' | 'is_confidentiel' | 'ordre_du_jour' | 'statut'>>
  ): Promise<DbReunion | null>;

  // Meeting Attachments (fichiers_session)
  addFichierSession(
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
  ): Promise<DbFichierSession>;
  listFichiersSession(context: TenantContext, reunionId: string): Promise<DbFichierSession[]>;
  deleteFichierSession(context: TenantContext, reunionId: string, fileId: string): Promise<boolean>;
  getFichierSession(context: TenantContext, fileId: string): Promise<DbFichierSession | null>;
  updateFichierSession(
    context: TenantContext,
    reunionId: string,
    fileId: string,
    updates: { inclure_ia?: boolean; type_fichier?: DbFichierSession['type_fichier'] }
  ): Promise<DbFichierSession | null>;

  // Document Templates
  createTemplate(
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
  ): Promise<DbDocumentTemplate>;
  listTemplates(context: TenantContext, includeInactive?: boolean): Promise<DbDocumentTemplate[]>;
  getTemplate(context: TenantContext, templateId: string): Promise<DbDocumentTemplate | null>;
  updateTemplate(
    context: TenantContext,
    templateId: string,
    updates: Partial<Pick<DbDocumentTemplate, 'name' | 'description' | 'document_type' | 'active' | 'storage_url' | 'storage_key' | 'mime_type' | 'version'>>
  ): Promise<DbDocumentTemplate>;
  createTemplateVersion(
    context: TenantContext,
    templateId: string,
    params: { storage_url: string; storage_key?: string; mime_type?: string; version?: number }
  ): Promise<DbDocumentTemplate>;

  // Dashboard Metrics
  getDashboardMetrics(context: TenantContext): Promise<DashboardMetrics>;

  // Kanban Tasks
  listKanbanTasks(context: TenantContext): Promise<DbTacheKanban[]>;
  updateKanbanTaskStatus(
    context: TenantContext,
    taskId: string,
    statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  ): Promise<boolean>;
  updateKanbanTask(
    context: TenantContext,
    taskId: string,
    updates: Partial<Pick<DbTacheKanban, 'statut' | 'titre' | 'responsable_nom' | 'echeance' | 'priorite'>>
  ): Promise<DbTacheKanban | null>;

  // Audit Events
  addAuditEvent(
    context: TenantContext,
    event: {
      reunion_id?: string | null;
      type_action: AuditEventType;
      description: string;
      utilisateur_nom?: string;
      details?: Record<string, any>;
    }
  ): Promise<DbAuditEvent>;
  listAuditEvents(context: TenantContext, reunionId: string): Promise<DbAuditEvent[]>;
  listGlobalAuditEvents(context: TenantContext, limit?: number): Promise<DbAuditEvent[]>;
}

export class PostgresMeetingRepository implements IMeetingRepository {
  constructor(private pool: Pool) {}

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
    return withTenantContext(this.pool, context, async client => {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const dateReunion = params.date_reunion || now;
      const typeCanal = params.type_canal || 'extension_chrome';
      const participants = JSON.stringify(params.participants || []);
      const isConfidentiel = Boolean(params.is_confidentiel);
      const platform = params.platform || 'google_meet';
      const captureMode = 'audio';
      const source = params.source || 'chrome_extension';
      const externalId = params.external_meeting_id || id;
      const templateId = params.document_template_id || null;

      const query = `
        INSERT INTO reunions (
          id, organisation_id, titre, date_reunion, type_canal,
          participants, ordre_du_jour, statut, is_confidentiel,
          created_by, external_meeting_id, platform, capture_mode, source,
          document_template_id
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, 'EN_ATTENTE_IA', $8,
          $9, $10, $11, $12, $13,
          $14
        ) RETURNING *;
      `;

      const values = [
        id,
        context.orgId,
        params.titre,
        dateReunion,
        typeCanal,
        participants,
        params.ordre_du_jour || null,
        isConfidentiel,
        context.userId || null,
        externalId,
        platform,
        captureMode,
        source,
        templateId
      ];

      const res = await client.query(query, values);
      return res.rows[0];
    });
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
    return withTenantContext(this.pool, context, async client => {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        idOrExternalId
      );

      const queryReunion = isUuid
        ? `SELECT * FROM reunions WHERE (id = $1::uuid OR external_meeting_id = $1::text) AND organisation_id = $2 LIMIT 1;`
        : `SELECT * FROM reunions WHERE external_meeting_id = $1::text AND organisation_id = $2 LIMIT 1;`;

      const rRes = await client.query(queryReunion, [idOrExternalId, context.orgId]);
      if (rRes.rowCount === 0) return null;
      const reunion: DbReunion = rRes.rows[0];

      const crRes = await client.query(
        `SELECT * FROM comptes_rendus WHERE reunion_id = $1 LIMIT 1;`,
        [reunion.id]
      );
      const compte_rendu = crRes.rows[0] || undefined;

      const kRes = await client.query(
        `SELECT * FROM taches_kanban WHERE reunion_id = $1 ORDER BY ordre_affichage ASC, created_at ASC;`,
        [reunion.id]
      );
      const kanban = kRes.rows;

      const fRes = await client.query(
        `SELECT * FROM fichiers_session WHERE reunion_id = $1 ORDER BY created_at ASC;`,
        [reunion.id]
      );
      const files: DbFichierSession[] = fRes.rows;

      let template: DbDocumentTemplate | undefined;
      if (reunion.document_template_id) {
        const tRes = await client.query(
          `SELECT * FROM document_templates WHERE id = $1 LIMIT 1;`,
          [reunion.document_template_id]
        );
        template = tRes.rows[0] || undefined;
      }

      return { reunion, compte_rendu, kanban, files, template };
    });
  }

  async listReunions(
    context: TenantContext,
    options: { limit?: number; offset?: number } = {}
  ): Promise<{ list: Meeting[]; total: number }> {
    return withTenantContext(this.pool, context, async client => {
      const limit = options.limit || 50;
      const offset = options.offset || 0;

      const q = `
        SELECT r.*,
               cr.synthese_executive,
               cr.decisions_cles,
               cr.points_discussion,
               cr.risques_alertes,
               cr.raw_transcription,
               cr.gdoc_url,
               cr.docx_storage_url,
               cr.version as cr_version,
               COALESCE(tasks.items, '[]'::jsonb) as kanban_items
        FROM reunions r
        LEFT JOIN comptes_rendus cr ON r.id = cr.reunion_id
        LEFT JOIN LATERAL (
          SELECT jsonb_agg(jsonb_build_object(
            'id', k.id, 'recommendation', k.titre, 'responsible', k.responsable_nom,
            'due_date', k.echeance, 'priority', k.priorite,
            'status', CASE WHEN k.statut = 'TERMINE' THEN 'done' ELSE 'todo' END
          ) ORDER BY k.ordre_affichage, k.id) as items
          FROM taches_kanban k WHERE k.reunion_id = r.id
        ) tasks ON TRUE
        ORDER BY r.date_reunion DESC
        LIMIT $1 OFFSET $2;
      `;

      const res = await client.query(q, [limit, offset]);
      const countRes = await client.query(`SELECT COUNT(*) FROM reunions;`);
      const total = parseInt(countRes.rows[0]?.count || '0', 10);

      const statusMap: Record<string, Meeting['status']> = {
        BROUILLON: 'processing',
        EN_ATTENTE_IA: 'processing',
        TRAITEMENT_IA: 'processing',
        A_REVISER: 'completed',
        VALIDE: 'completed',
        REJETE: 'failed',
        ECHEC_IA: 'failed'
      };

      const list: Meeting[] = res.rows.map(row => {
        let decisions: any[] = [];
        if (Array.isArray(row.decisions_cles)) {
          decisions = row.decisions_cles.map((d: any, idx: number) => ({
            id: `dec-${idx + 1}`,
            decision: typeof d === 'string' ? d : d.decision || String(d)
          }));
        }

        return {
          id: row.id,
          session_id: row.id,
          external_meeting_id: row.external_meeting_id || row.id,
          title: row.titre,
          date: new Date(row.date_reunion).toISOString().slice(0, 10),
          platform: row.platform as any,
          participants: Array.isArray(row.participants)
            ? row.participants
            : typeof row.participants === 'string'
            ? JSON.parse(row.participants)
            : [],
          summary: row.synthese_executive || '',
          transcript: row.raw_transcription || '',
          decisions,
          recommendations: row.kanban_items,
          statut: row.statut,
          ordre_du_jour: row.ordre_du_jour,
          document_template_id: row.document_template_id,
          compte_rendu_version: row.cr_version,
          confidential: row.is_confidentiel,
          status: statusMap[row.statut] || 'processing',
          document_url: row.gdoc_url || row.docx_storage_url,
          created_at: row.created_at,
          source: row.source as any,
          capture_mode: 'audio',
          error_message: row.processing_error
        };
      });

      return { list, total };
    });
  }

  async updateReunionStatus(
    context: TenantContext,
    id: string,
    statut: ReunionStatut,
    processingError?: string
  ): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const q = `
        UPDATE reunions
        SET statut = $1,
            processing_error = $2,
            updated_at = NOW()
        WHERE id = $3;
      `;
      const res = await client.query(q, [statut, processingError || null, id]);
      return (res.rowCount || 0) > 0;
    });
  }

  async updateReunion(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbReunion, 'titre' | 'document_template_id' | 'is_confidentiel' | 'ordre_du_jour' | 'statut'>>
  ): Promise<DbReunion | null> {
    return withTenantContext(this.pool, context, async client => {
      const rRes = await client.query(`SELECT * FROM reunions WHERE id = $1 LIMIT 1;`, [id]);
      if (rRes.rowCount === 0) return null;
      const current = rRes.rows[0];
      const titre = updates.titre ?? current.titre;
      const templateId = updates.document_template_id !== undefined ? updates.document_template_id : current.document_template_id;
      const isConf = updates.is_confidentiel !== undefined ? updates.is_confidentiel : current.is_confidentiel;
      const odj = updates.ordre_du_jour !== undefined ? updates.ordre_du_jour : current.ordre_du_jour;
      const statut = updates.statut ?? current.statut;

      const res = await client.query(
        `UPDATE reunions
         SET titre = $1, document_template_id = $2, is_confidentiel = $3, ordre_du_jour = $4, statut = $5, updated_at = NOW()
         WHERE id = $6
         RETURNING *;`,
        [titre, templateId, isConf, odj, statut, id]
      );
      return res.rows[0];
    });
  }

  async saveN8nCallbackData(
    sessionId: string,
    payload: N8nCallbackPayload
  ): Promise<{ success: boolean; reunionId: string; orgId: string }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Resolve only the callback target before establishing its transaction-local tenant.
      const rRes = await client.query('SELECT * FROM callback_meeting_context($1)', [sessionId]);
      if (rRes.rowCount === 0) throw new Error(`Session ID inconnu : ${sessionId}`);
      const reunionId = rRes.rows[0].id;
      const orgId = rRes.rows[0].organisation_id;
      await client.query(`SELECT set_config('app.current_org_id', $1, true), set_config('app.current_role', 'directeur_cabinet', true)`, [orgId]);
      const target = await client.query('SELECT statut FROM reunions WHERE id = $1 FOR UPDATE', [reunionId]);
      const existing = await client.query('SELECT date_validation FROM comptes_rendus WHERE reunion_id = $1', [reunionId]);
      if (target.rows[0]?.statut === 'VALIDE' || existing.rows[0]?.date_validation) throw new OfficialReportLockedError();

      if (payload.status === 'FAILED') {
        await client.query(
          `UPDATE reunions SET statut = 'ECHEC_IA', processing_error = $1, updated_at = NOW() WHERE id = $2;`,
          [payload.error || 'Échec du traitement n8n', reunionId]
        );
        await client.query('COMMIT');
        return { success: false, reunionId, orgId };
      }

      await client.query(
        `UPDATE reunions SET statut = 'A_REVISER', processing_error = NULL, updated_at = NOW() WHERE id = $1;`,
        [reunionId]
      );

      const crData = (payload as any).compte_rendu || payload.data?.compte_rendu || {};
      const docData = (payload as any).documents || payload.data?.documents || {};
      const actions = (payload as any).taches_kanban || payload.data?.kanban_actions || [];

      const decisionsJson = JSON.stringify(crData.decisions_cles || []);
      const pointsJson = JSON.stringify(crData.points_discussion || []);
      const risquesJson = JSON.stringify(crData.risques_alertes || []);
      const gdocUrl = crData.gdoc_url || docData.gdoc_url || null;
      const docxUrl = crData.docx_storage_url || docData.docx_download_url || null;

      const crRes = await client.query(
        `SELECT id, version FROM comptes_rendus WHERE reunion_id = $1 LIMIT 1;`,
        [reunionId]
      );

      let effectiveCrId = '';
      if (crRes.rowCount === 0) {
        const insertCr = `
          INSERT INTO comptes_rendus (
            id, reunion_id, synthese_executive, decisions_cles,
            points_discussion, risques_alertes, raw_transcription,
            gdoc_url, docx_storage_url, version
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)
          RETURNING id;
        `;
        effectiveCrId = crypto.randomUUID();
        await client.query(insertCr, [
          effectiveCrId,
          reunionId,
          crData.synthese_executive || null,
          decisionsJson,
          pointsJson,
          risquesJson,
          crData.raw_transcription || null,
          gdocUrl,
          docxUrl
        ]);
      } else {
        effectiveCrId = crRes.rows[0].id;
        const updateCr = `
          UPDATE comptes_rendus
          SET synthese_executive = $1,
              decisions_cles = $2,
              points_discussion = $3,
              risques_alertes = $4,
              raw_transcription = $5,
              gdoc_url = $6,
              docx_storage_url = $7,
              updated_at = NOW()
          WHERE id = $8;
        `;
        await client.query(updateCr, [
          crData.synthese_executive || null,
          decisionsJson,
          pointsJson,
          risquesJson,
          crData.raw_transcription || null,
          gdocUrl,
          docxUrl,
          effectiveCrId
        ]);
      }

      const checkV1 = await client.query(
        `SELECT id FROM compte_rendu_versions WHERE reunion_id = $1 AND version = 1;`,
        [reunionId]
      );
      if (checkV1.rowCount === 0) {
        await client.query(
          `INSERT INTO compte_rendu_versions (
            id, compte_rendu_id, reunion_id, version,
            synthese_executive, decisions_cles, points_discussion, risques_alertes
          ) VALUES ($1, $2, $3, 1, $4, $5, $6, $7);`,
          [
            crypto.randomUUID(),
            effectiveCrId,
            reunionId,
            crData.synthese_executive || null,
            decisionsJson,
            pointsJson,
            risquesJson
          ]
        );
      }

      await client.query(`DELETE FROM taches_kanban WHERE reunion_id = $1;`, [reunionId]);

      for (let i = 0; i < actions.length; i++) {
        const action = actions[i];
        const taskId = crypto.randomUUID();
        const actionTitle = action.titre || action.action || 'Action';
        const prio = (action.priorite || 'P3-Moyenne') as any;
        const taskStatut = (action.statut || 'A_FAIRE') as any;

        await client.query(
          `INSERT INTO taches_kanban (
            id, reunion_id, organisation_id, titre,
            responsable_nom, responsable_email, echeance,
            priorite, statut, ordre_affichage
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);`,
          [
            taskId,
            reunionId,
            orgId,
            actionTitle,
            action.responsable_nom || action.responsable || null,
            action.responsable_email || action.email || null,
            action.echeance || null,
            prio,
            taskStatut,
            i
          ]
        );
      }

      await client.query('COMMIT');
      return { success: true, reunionId, orgId };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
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
    return withTenantContext(this.pool, context, async client => {
      const rCheck = await client.query(
        `SELECT id, statut FROM reunions WHERE id = $1 AND organisation_id = $2 FOR UPDATE;`,
        [reunionId, context.orgId]
      );
      if (rCheck.rowCount === 0) {
        throw new Error('Réunion introuvable');
      }

      const crRes = await client.query(
        `SELECT * FROM comptes_rendus WHERE reunion_id = $1 LIMIT 1;`,
        [reunionId]
      );

      if (rCheck.rows[0].statut === 'VALIDE' || crRes.rows[0]?.date_validation) throw new OfficialReportLockedError();

      const decisions = updates.decisions_cles
        ? JSON.stringify(updates.decisions_cles)
        : JSON.stringify([]);
      const points = updates.points_discussion
        ? JSON.stringify(updates.points_discussion)
        : JSON.stringify([]);
      const risques = updates.risques_alertes
        ? JSON.stringify(updates.risques_alertes)
        : JSON.stringify([]);

      if (crRes.rowCount === 0) {
        const insertQ = `
          INSERT INTO comptes_rendus (
            id, reunion_id, synthese_executive, decisions_cles,
            points_discussion, risques_alertes, version, valide_par,
            date_validation, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, 2, $7, ${updates.lockOfficial ? 'NOW()' : 'NULL'}, NOW())
          RETURNING *;
        `;
        const res = await client.query(insertQ, [
          crypto.randomUUID(),
          reunionId,
          updates.synthese_executive || null,
          decisions,
          points,
          risques,
          context.userId || null
        ]);

        if (updates.lockOfficial) {
          await client.query(`UPDATE reunions SET statut = 'VALIDE', updated_at = NOW() WHERE id = $1;`, [reunionId]);
        }
        return res.rows[0];
      }

      const cr = crRes.rows[0];
      const nextVersion = (cr.version || 1) + 1;
      const toJsonString = (val: any) => {
        if (val === undefined || val === null) return '[]';
        if (typeof val === 'string') return val;
        return JSON.stringify(val);
      };

      const synthese = updates.synthese_executive ?? cr.synthese_executive;
      const decJson = toJsonString(updates.decisions_cles ?? cr.decisions_cles);
      const ptsJson = toJsonString(updates.points_discussion ?? cr.points_discussion);
      const rsqJson = toJsonString(updates.risques_alertes ?? cr.risques_alertes);

      const updateQ = `
        UPDATE comptes_rendus
        SET synthese_executive = $1,
            decisions_cles = $2,
            points_discussion = $3,
            risques_alertes = $4,
            version = $5,
            valide_par = $6,
            date_validation = ${updates.lockOfficial ? 'NOW()' : 'date_validation'},
            updated_at = NOW()
        WHERE reunion_id = $7
        RETURNING *;
      `;

      const updatedRes = await client.query(updateQ, [
        synthese,
        decJson,
        ptsJson,
        rsqJson,
        nextVersion,
        context.userId || null,
        reunionId
      ]);

      await client.query(
        `INSERT INTO compte_rendu_versions (
          id, compte_rendu_id, reunion_id, version,
          synthese_executive, decisions_cles, points_discussion, risques_alertes, modifie_par
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);`,
        [
          crypto.randomUUID(),
          cr.id,
          reunionId,
          nextVersion,
          synthese,
          decJson,
          ptsJson,
          rsqJson,
          context.userId || null
        ]
      );

      if (updates.lockOfficial) {
        await client.query(`UPDATE reunions SET statut = 'VALIDE', updated_at = NOW() WHERE id = $1;`, [
          reunionId
        ]);
      }

      return updatedRes.rows[0];
    });
  }

  async listKanbanTasks(context: TenantContext): Promise<DbTacheKanban[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM taches_kanban ORDER BY ordre_affichage ASC, created_at ASC;`
      );
      return res.rows;
    });
  }

  async updateKanbanTaskStatus(
    context: TenantContext,
    taskId: string,
    statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  ): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `UPDATE taches_kanban SET statut = $1 WHERE id = $2;`,
        [statut, taskId]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  async updateKanbanTask(
    context: TenantContext,
    taskId: string,
    updates: Partial<Pick<DbTacheKanban, 'statut' | 'titre' | 'responsable_nom' | 'echeance' | 'priorite'>>
  ): Promise<DbTacheKanban | null> {
    return withTenantContext(this.pool, context, async client => {
      const tRes = await client.query(`SELECT * FROM taches_kanban WHERE id = $1 LIMIT 1;`, [taskId]);
      if (tRes.rowCount === 0) return null;
      const current = tRes.rows[0];
      const statut = updates.statut ?? current.statut;
      const titre = updates.titre ?? current.titre;
      const resp = updates.responsable_nom !== undefined ? updates.responsable_nom : current.responsable_nom;
      const ech = updates.echeance !== undefined ? updates.echeance : current.echeance;
      const prio = updates.priorite ?? current.priorite;

      const res = await client.query(
        `UPDATE taches_kanban
         SET statut = $1, titre = $2, responsable_nom = $3, echeance = $4, priorite = $5
         WHERE id = $6
         RETURNING *;`,
        [statut, titre, resp, ech, prio, taskId]
      );
      return res.rows[0];
    });
  }

  // Authentication & Users
  async findUserByEmail(email: string): Promise<DbUtilisateur | null> {
    const res = await this.pool.query(
      `SELECT * FROM auth_user_by_email($1);`,
      [email.trim()]
    );
    return res.rows[0] || null;
  }

  async getUserById(id: string): Promise<DbUtilisateur | null> {
    const res = await this.pool.query(
      `SELECT * FROM auth_user_by_id($1::uuid);`,
      [id]
    );
    return res.rows[0] || null;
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
    return withTenantContext(this.pool, { orgId: params.organisation_id, userId: '', role: 'directeur_cabinet' }, async client => {
      const res = await client.query(
        `INSERT INTO utilisateurs (
          id, organisation_id, structure_id, nom, prenom, email, password_hash, role, actif
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
        RETURNING *;`,
        [
          id,
          params.organisation_id,
          params.structure_id || null,
          params.nom,
          params.prenom,
          params.email.toLowerCase().trim(),
          params.password_hash,
          params.role
        ]
      );
      return res.rows[0];
    });
  }

  async listUsers(context: TenantContext): Promise<DbUtilisateur[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT u.id, u.organisation_id, u.structure_id, u.nom, u.prenom, u.email, u.role, u.actif, u.created_at,
                s.nom as structure_nom, s.sigle as structure_sigle
         FROM utilisateurs u
         LEFT JOIN structures s ON u.structure_id = s.id
         ORDER BY u.nom ASC, u.prenom ASC;`
      );
      return res.rows;
    });
  }

  async updateUserStatus(context: TenantContext, userId: string, actif: boolean): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `UPDATE utilisateurs SET actif = $1 WHERE id = $2;`,
        [actif, userId]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  // Sessions
  async createSession(userId: string, tokenHash: string, expiresAt: string): Promise<DbSession> {
    const id = crypto.randomUUID();
    const res = await this.pool.query(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING *;`,
      [id, userId, tokenHash, expiresAt]
    );
    return res.rows[0];
  }

  async getSessionWithUser(tokenHash: string): Promise<{ session: DbSession; user: DbUtilisateur; org: DbOrganisation } | null> {
    const identity = await this.pool.query('SELECT * FROM auth_user_for_session($1)', [tokenHash]);
    if (!identity.rowCount) return null;
    const user = identity.rows[0];
    return withTenantContext(this.pool, { orgId: user.organisation_id, userId: user.id, role: user.role }, async client => {
      const q = `
        SELECT s.*,
               u.id as user_id, u.organisation_id, u.structure_id, u.nom, u.prenom, u.email, u.role, u.actif, u.created_at as user_created_at,
               str.nom as structure_nom, str.sigle as structure_sigle,
               o.id as org_id, o.nom as org_nom, o.sigle as org_sigle, o.secteur as org_secteur, o.quota_heures_mensuel, o.created_at as org_created_at
        FROM sessions s
        JOIN utilisateurs u ON s.user_id = u.id
        JOIN organisations o ON u.organisation_id = o.id
        LEFT JOIN structures str ON u.structure_id = str.id
        WHERE s.token_hash = $1
          AND s.expires_at > NOW()
          AND u.actif IS TRUE
        LIMIT 1;
      `;
      const res = await client.query(q, [tokenHash]);
      if (res.rowCount === 0) return null;

      const row = res.rows[0];
      // Update usage in the same tenant-scoped transaction
      await client.query(`UPDATE sessions SET last_used_at = NOW() WHERE id = $1;`, [row.id]);

      return {
        session: {
          id: row.id,
          user_id: row.user_id,
          token_hash: row.token_hash,
          expires_at: row.expires_at,
          created_at: row.created_at,
          last_used_at: row.last_used_at
        },
        user: {
          id: row.user_id,
          organisation_id: row.organisation_id,
          nom: row.nom,
          prenom: row.prenom,
          email: row.email,
          role: row.role,
          actif: row.actif,
          created_at: row.user_created_at
        },
        org: {
          id: row.org_id,
          nom: row.org_nom,
          sigle: row.org_sigle,
          secteur: row.org_secteur,
          quota_heures_mensuel: row.quota_heures_mensuel,
          created_at: row.org_created_at
        }
      };
    });
  }

  async deleteSession(tokenHash: string): Promise<boolean> {
    const res = await this.pool.query(`DELETE FROM sessions WHERE token_hash = $1;`, [tokenHash]);
    return (res.rowCount || 0) > 0;
  }

  async revokeUserSessions(userId: string): Promise<boolean> {
    const res = await this.pool.query(`DELETE FROM sessions WHERE user_id = $1;`, [userId]);
    return (res.rowCount || 0) > 0;
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<boolean> {
    const user = await this.getUserById(userId);
    if (!user) return false;
    return withTenantContext(this.pool, { orgId: user.organisation_id, userId: user.id, role: 'directeur_cabinet' }, async client => {
      const res = await client.query('UPDATE utilisateurs SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, userId]);
      return (res.rowCount || 0) > 0;
    });
  }

  async updateUserRole(context: TenantContext, userId: string, role: UserRole): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `UPDATE utilisateurs SET role = $1, updated_at = NOW() WHERE id = $2;`,
        [role, userId]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  async getOrganisation(orgId: string): Promise<DbOrganisation | null> {
    const res = await this.pool.query(`SELECT * FROM organisations WHERE id = $1 LIMIT 1;`, [orgId]);
    return res.rows[0] || null;
  }

  async createOrganisation(params: {
    nom: string;
    sigle: string;
    secteur?: string;
    quota_heures_mensuel?: number;
  }): Promise<DbOrganisation> {
    const id = crypto.randomUUID();
    const res = await this.pool.query(
      `INSERT INTO organisations (id, nom, sigle, secteur, quota_heures_mensuel)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *;`,
      [
        id,
        params.nom.trim(),
        params.sigle.trim().toUpperCase(),
        params.secteur?.trim() || null,
        params.quota_heures_mensuel || 50
      ]
    );
    return res.rows[0];
  }

  async updateOrganisationRetention(orgId: string, days: number): Promise<boolean> {
    const res = await this.pool.query(
      `UPDATE organisations SET audio_retention_days = $1 WHERE id = $2;`,
      [days, orgId]
    );
    return (res.rowCount || 0) > 0;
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
    return withTenantContext(this.pool, context, async client => {
      const id = crypto.randomUUID();
      const res = await client.query(
        `INSERT INTO structures (id, organisation_id, nom, sigle, description, parent_id, actif)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         RETURNING *;`,
        [
          id,
          context.orgId,
          params.nom.trim(),
          params.sigle?.trim().toUpperCase() || null,
          params.description?.trim() || null,
          params.parent_id || null
        ]
      );
      return res.rows[0];
    });
  }

  async listStructures(context: TenantContext): Promise<DbStructure[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM structures
         WHERE organisation_id = $1
         ORDER BY nom ASC;`,
        [context.orgId]
      );
      return res.rows;
    });
  }

  async getStructure(context: TenantContext, id: string): Promise<DbStructure | null> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM structures WHERE id = $1 AND organisation_id = $2 LIMIT 1;`,
        [id, context.orgId]
      );
      return res.rows[0] || null;
    });
  }

  async updateStructure(
    context: TenantContext,
    id: string,
    updates: Partial<Pick<DbStructure, 'nom' | 'sigle' | 'description' | 'actif'>>
  ): Promise<DbStructure | null> {
    return withTenantContext(this.pool, context, async client => {
      const current = await this.getStructure(context, id);
      if (!current) return null;
      const nom = updates.nom !== undefined ? updates.nom.trim() : current.nom;
      const sigle = updates.sigle !== undefined ? updates.sigle.trim().toUpperCase() : current.sigle;
      const description = updates.description !== undefined ? updates.description : current.description;
      const actif = updates.actif !== undefined ? updates.actif : current.actif;

      const res = await client.query(
        `UPDATE structures
         SET nom = $1, sigle = $2, description = $3, actif = $4
         WHERE id = $5 AND organisation_id = $6
         RETURNING *;`,
        [nom, sigle, description, actif, id, context.orgId]
      );
      return res.rows[0] || null;
    });
  }

  async deleteStructure(context: TenantContext, id: string): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `DELETE FROM structures WHERE id = $1 AND organisation_id = $2;`,
        [id, context.orgId]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  // Meeting Attachments
  async addFichierSession(
    context: TenantContext,
    params: {
      reunion_id: string;
      type_fichier: 'audio' | 'photo_note' | 'document_reference' | 'agenda' | 'presentation' | 'template_source';
      nom_fichier: string;
      storage_url: string;
      storage_key?: string;
      taille_octets?: number;
      mime_type?: string;
      inclure_ia?: boolean;
    }
  ): Promise<DbFichierSession> {
    return withTenantContext(this.pool, context, async client => {
      const id = crypto.randomUUID();
      const inclureIa = params.inclure_ia !== false;
      const storageKey = params.storage_key || params.storage_url;
      const res = await client.query(
        `INSERT INTO fichiers_session (
          id, reunion_id, type_fichier, nom_fichier, storage_url, storage_key, taille_octets, mime_type, inclure_ia, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *;`,
        [
          id,
          params.reunion_id,
          params.type_fichier,
          params.nom_fichier,
          params.storage_url,
          storageKey,
          params.taille_octets || null,
          params.mime_type || null,
          inclureIa,
          context.userId || null
        ]
      );
      return res.rows[0];
    });
  }

  async listFichiersSession(context: TenantContext, reunionId: string): Promise<DbFichierSession[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM fichiers_session WHERE reunion_id = $1 ORDER BY created_at ASC;`,
        [reunionId]
      );
      return res.rows;
    });
  }

  async deleteFichierSession(context: TenantContext, reunionId: string, fileId: string): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `DELETE FROM fichiers_session WHERE id = $1 AND reunion_id = $2;`,
        [fileId, reunionId]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  async getFichierSession(context: TenantContext, fileId: string): Promise<DbFichierSession | null> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT f.* FROM fichiers_session f
         JOIN reunions r ON f.reunion_id = r.id
         WHERE f.id = $1 AND r.organisation_id = $2
         LIMIT 1;`,
        [fileId, context.orgId]
      );
      return res.rows[0] || null;
    });
  }

  async updateFichierSession(
    context: TenantContext,
    reunionId: string,
    fileId: string,
    updates: { inclure_ia?: boolean; type_fichier?: DbFichierSession['type_fichier'] }
  ): Promise<DbFichierSession | null> {
    return withTenantContext(this.pool, context, async client => {
      const fRes = await client.query(
        `SELECT * FROM fichiers_session WHERE id = $1 AND reunion_id = $2;`,
        [fileId, reunionId]
      );
      if (fRes.rowCount === 0) return null;
      const current = fRes.rows[0];
      const inclure = updates.inclure_ia !== undefined ? updates.inclure_ia : current.inclure_ia;
      const typeFichier = updates.type_fichier !== undefined ? updates.type_fichier : current.type_fichier;
      const res = await client.query(
        `UPDATE fichiers_session SET inclure_ia = $1, type_fichier = $2 WHERE id = $3 AND reunion_id = $4 RETURNING *;`,
        [inclure, typeFichier, fileId, reunionId]
      );
      return res.rows[0];
    });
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
    return withTenantContext(this.pool, context, async client => {
      const id = crypto.randomUUID();
      const storageKey = params.storage_key || params.storage_url;
      const res = await client.query(
        `INSERT INTO document_templates (
          id, organisation_id, name, description, document_type, storage_url, storage_key, mime_type, active, version, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *;`,
        [
          id,
          context.orgId,
          params.name,
          params.description || null,
          params.document_type || 'REUNION_STANDARD',
          params.storage_url,
          storageKey,
          params.mime_type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          params.active !== false,
          params.version || 1,
          context.userId || null
        ]
      );
      return res.rows[0];
    });
  }

  async listTemplates(context: TenantContext, includeInactive = false): Promise<DbDocumentTemplate[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM document_templates WHERE ($1::boolean OR active = TRUE) ORDER BY created_at DESC;`,
        [includeInactive]
      );
      return res.rows;
    });
  }

  async getTemplate(context: TenantContext, templateId: string): Promise<DbDocumentTemplate | null> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT * FROM document_templates WHERE id = $1 LIMIT 1;`,
        [templateId]
      );
      return res.rows[0] || null;
    });
  }

  async updateTemplate(
    context: TenantContext,
    templateId: string,
    updates: Partial<Pick<DbDocumentTemplate, 'name' | 'description' | 'document_type' | 'active' | 'storage_url' | 'storage_key' | 'mime_type' | 'version'>>
  ): Promise<DbDocumentTemplate> {
    return withTenantContext(this.pool, context, async client => {
      const current = await this.getTemplate(context, templateId);
      if (!current) throw new Error('Template introuvable');

      const name = updates.name ?? current.name;
      const desc = updates.description !== undefined ? updates.description : current.description;
      const type = updates.document_type ?? current.document_type;
      const active = updates.active ?? current.active;
      const storageUrl = updates.storage_url ?? current.storage_url;
      const storageKey = updates.storage_key ?? current.storage_key ?? storageUrl;
      const mimeType = updates.mime_type ?? current.mime_type;
      const version = updates.version ?? current.version;

      const res = await client.query(
        `UPDATE document_templates
         SET name = $1, description = $2, document_type = $3, active = $4,
             storage_url = $5, storage_key = $6, mime_type = $7, version = $8, updated_at = NOW()
         WHERE id = $9
         RETURNING *;`,
        [name, desc, type, active, storageUrl, storageKey, mimeType, version, templateId]
      );
      return res.rows[0];
    });
  }

  async createTemplateVersion(
    context: TenantContext,
    templateId: string,
    params: { storage_url: string; storage_key?: string; mime_type?: string; version?: number }
  ): Promise<DbDocumentTemplate> {
    return withTenantContext(this.pool, context, async client => {
      const current = await this.getTemplate(context, templateId);
      if (!current) throw new Error('Template introuvable');
      const nextVersion = params.version !== undefined ? params.version : (current.version || 1) + 1;
      const mime = params.mime_type || current.mime_type;
      const storageKey = params.storage_key || params.storage_url;

      const res = await client.query(
        `UPDATE document_templates
         SET storage_url = $1, storage_key = $2, mime_type = $3, version = $4, updated_at = NOW()
         WHERE id = $5
         RETURNING *;`,
        [params.storage_url, storageKey, mime, nextVersion, templateId]
      );
      return res.rows[0];
    });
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
    return withTenantContext(this.pool, context, async client => {
      const id = crypto.randomUUID();
      const res = await client.query(
        `INSERT INTO evenements_audit (
          id, organisation_id, reunion_id, utilisateur_id, utilisateur_nom, type_action, description, details
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *;`,
        [
          id,
          context.orgId,
          event.reunion_id || null,
          context.userId || null,
          event.utilisateur_nom || null,
          event.type_action,
          event.description,
          JSON.stringify(event.details || {})
        ]
      );
      return res.rows[0];
    });
  }

  async listAuditEvents(context: TenantContext, reunionId: string): Promise<DbAuditEvent[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT ea.*, u.nom as utilisateur_nom, u.prenom as utilisateur_prenom, u.email as utilisateur_email
         FROM evenements_audit ea
         LEFT JOIN utilisateurs u ON ea.utilisateur_id = u.id
         WHERE ea.reunion_id = $1
         ORDER BY ea.created_at DESC;`,
        [reunionId]
      );
      return res.rows;
    });
  }

  async listGlobalAuditEvents(context: TenantContext, limit = 50): Promise<DbAuditEvent[]> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `SELECT ea.*, u.nom as utilisateur_nom, u.prenom as utilisateur_prenom, u.email as utilisateur_email, r.titre as reunion_titre
         FROM evenements_audit ea
         LEFT JOIN utilisateurs u ON ea.utilisateur_id = u.id
         LEFT JOIN reunions r ON ea.reunion_id = r.id
         ORDER BY ea.created_at DESC
         LIMIT $1;`,
        [limit]
      );
      return res.rows;
    });
  }

  async getDashboardMetrics(context: TenantContext): Promise<DashboardMetrics> {
    return withTenantContext(this.pool, context, async client => {
      const monthRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM reunions
         WHERE organisation_id = $1
           AND date_trunc('month', date_reunion) = date_trunc('month', CURRENT_TIMESTAMP);`,
        [context.orgId]
      );
      const reviewRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM reunions
         WHERE organisation_id = $1 AND statut = 'A_REVISER';`,
        [context.orgId]
      );
      const overdueRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM taches_kanban
         WHERE organisation_id = $1
           AND statut != 'TERMINE'
           AND echeance IS NOT NULL
           AND echeance < CURRENT_DATE;`,
        [context.orgId]
      );
      const validRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM reunions
         WHERE organisation_id = $1 AND statut = 'VALIDE';`,
        [context.orgId]
      );

      return {
        meetings_this_month: monthRes.rows[0]?.count || 0,
        to_review: reviewRes.rows[0]?.count || 0,
        overdue_actions: overdueRes.rows[0]?.count || 0,
        validated_reports: validRes.rows[0]?.count || 0
      };
    });
  }
}

