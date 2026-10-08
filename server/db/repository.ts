// server/db/repository.ts
import { Pool, PoolClient } from 'pg';
import crypto from 'node:crypto';
import { getDatabasePool, withTenantContext } from './pool';
import type {
  DbCompteRendu,
  DbReunion,
  DbTacheKanban,
  N8nCallbackPayload,
  ReunionStatut,
  TenantContext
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
      capture_mode?: 'audio' | 'video';
      source?: string;
      external_meeting_id?: string;
    }
  ): Promise<DbReunion>;

  getReunion(context: TenantContext, idOrExternalId: string): Promise<{
    reunion: DbReunion;
    compte_rendu?: DbCompteRendu;
    kanban: DbTacheKanban[];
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
  ): Promise<{ success: boolean; reunionId: string }>;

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

  listKanbanTasks(context: TenantContext): Promise<DbTacheKanban[]>;

  updateKanbanTaskStatus(
    context: TenantContext,
    taskId: string,
    statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  ): Promise<boolean>;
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
      capture_mode?: 'audio' | 'video';
      source?: string;
      external_meeting_id?: string;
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
      const captureMode = params.capture_mode || 'audio';
      const source = params.source || 'chrome_extension';
      const externalId = params.external_meeting_id || id;

      const query = `
        INSERT INTO reunions (
          id, organisation_id, titre, date_reunion, type_canal,
          participants, ordre_du_jour, statut, is_confidentiel,
          created_by, external_meeting_id, platform, capture_mode, source
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, 'EN_ATTENTE_IA', $8,
          $9, $10, $11, $12, $13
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
        source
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
  } | null> {
    return withTenantContext(this.pool, context, async client => {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        idOrExternalId
      );

      const queryReunion = isUuid
        ? `SELECT * FROM reunions WHERE id = $1 OR external_meeting_id = $1 LIMIT 1;`
        : `SELECT * FROM reunions WHERE external_meeting_id = $1 LIMIT 1;`;

      const rRes = await client.query(queryReunion, [idOrExternalId]);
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

      return { reunion, compte_rendu, kanban };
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
               cr.version as cr_version
        FROM reunions r
        LEFT JOIN comptes_rendus cr ON r.id = cr.reunion_id
        ORDER BY r.date_reunion DESC
        LIMIT $1 OFFSET $2;
      `;

      const res = await client.query(q, [limit, offset]);
      const countRes = await client.query(`SELECT COUNT(*) as count FROM reunions;`);
      const total = parseInt(countRes.rows[0]?.count || '0', 10);

      const meetings: Meeting[] = res.rows.map(row => {
        const decisions = Array.isArray(row.decisions_cles)
          ? row.decisions_cles.map((d: any, idx: number) => ({
              id: `dec-${idx + 1}`,
              decision: typeof d === 'string' ? d : d.decision || String(d)
            }))
          : [];

        const statusMap: Record<string, Meeting['status']> = {
          BROUILLON: 'processing',
          EN_ATTENTE_IA: 'processing',
          TRAITEMENT_IA: 'processing',
          A_REVISER: 'completed',
          VALIDE: 'completed',
          REJETE: 'failed',
          ECHEC_IA: 'failed'
        };

        return {
          id: row.external_meeting_id || row.id,
          session_id: row.id,
          external_meeting_id: row.external_meeting_id || row.id,
          title: row.titre,
          date: String(row.date_reunion).slice(0, 10),
          platform: (row.platform || 'google_meet') as any,
          participants: Array.isArray(row.participants) ? row.participants : [],
          summary: row.synthese_executive || '',
          transcript: row.raw_transcription || '',
          decisions,
          recommendations: [],
          confidential: row.is_confidentiel,
          status: statusMap[row.statut] || 'processing',
          document_url: row.gdoc_url || undefined,
          created_at: row.created_at,
          source: (row.source || 'chrome_extension') as any,
          capture_mode: row.capture_mode as any,
          error_message: row.processing_error
        };
      });

      return { list: meetings, total };
    });
  }

  async updateReunionStatus(
    context: TenantContext,
    id: string,
    statut: ReunionStatut,
    processingError?: string
  ): Promise<boolean> {
    return withTenantContext(this.pool, context, async client => {
      const res = await client.query(
        `UPDATE reunions SET statut = $1, processing_error = $2, updated_at = NOW() WHERE id = $3;`,
        [statut, processingError || null, id]
      );
      return (res.rowCount || 0) > 0;
    });
  }

  async saveN8nCallbackData(
    sessionId: string,
    payload: N8nCallbackPayload
  ): Promise<{ success: boolean; reunionId: string }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Locate reunion by ID or external_meeting_id (system context)
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId);
      const findQuery = isUuid
        ? `SELECT * FROM reunions WHERE id = $1 OR external_meeting_id = $1 LIMIT 1;`
        : `SELECT * FROM reunions WHERE external_meeting_id = $1 LIMIT 1;`;

      const rRes = await client.query(findQuery, [sessionId]);
      if (rRes.rowCount === 0) {
        await client.query('ROLLBACK');
        throw new Error(`Session ID inconnu : ${sessionId}`);
      }

      const reunion = rRes.rows[0];
      const reunionId = reunion.id;
      const orgId = reunion.organisation_id;

      if (payload.status === 'FAILED') {
        await client.query(
          `UPDATE reunions SET statut = 'ECHEC_IA', processing_error = $1, updated_at = NOW() WHERE id = $2;`,
          [payload.error || 'Erreur signalée par n8n', reunionId]
        );
        await client.query('COMMIT');
        return { success: true, reunionId };
      }

      const data = payload.data || {};
      const cr = data.compte_rendu || {};
      const docs = data.documents || {};
      const actions = data.kanban_actions || [];

      // 2. Update reunion status to A_REVISER
      await client.query(
        `UPDATE reunions SET statut = 'A_REVISER', updated_at = NOW() WHERE id = $1;`,
        [reunionId]
      );

      // 3. Upsert compte_rendu
      const crId = crypto.randomUUID();
      const decisionsJson = JSON.stringify(cr.decisions_cles || []);
      const pointsJson = JSON.stringify(cr.points_discussion || []);
      const risquesJson = JSON.stringify(cr.risques_alertes || []);

      const upsertCrQuery = `
        INSERT INTO comptes_rendus (
          id, reunion_id, synthese_executive, decisions_cles,
          points_discussion, risques_alertes, raw_transcription,
          gdoc_url, docx_storage_url, version, updated_at
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7,
          $8, $9, 1, NOW()
        )
        ON CONFLICT (reunion_id) DO UPDATE SET
          synthese_executive = EXCLUDED.synthese_executive,
          decisions_cles = EXCLUDED.decisions_cles,
          points_discussion = EXCLUDED.points_discussion,
          risques_alertes = EXCLUDED.risques_alertes,
          raw_transcription = COALESCE(EXCLUDED.raw_transcription, comptes_rendus.raw_transcription),
          gdoc_url = COALESCE(EXCLUDED.gdoc_url, comptes_rendus.gdoc_url),
          docx_storage_url = COALESCE(EXCLUDED.docx_storage_url, comptes_rendus.docx_storage_url),
          updated_at = NOW()
        RETURNING id;
      `;

      const crResult = await client.query(upsertCrQuery, [
        crId,
        reunionId,
        cr.synthese_executive || null,
        decisionsJson,
        pointsJson,
        risquesJson,
        cr.raw_transcription || null,
        docs.gdoc_url || null,
        docs.docx_download_url || null
      ]);

      const effectiveCrId = crResult.rows[0]?.id || crId;

      // 4. Archive initial V1 in compte_rendu_versions (idempotent: avoid duplicate V1)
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
            cr.synthese_executive || null,
            decisionsJson,
            pointsJson,
            risquesJson
          ]
        );
      }

      // 5. Replace kanban tasks for this reunion cleanly (idempotence)
      await client.query(`DELETE FROM taches_kanban WHERE reunion_id = $1;`, [reunionId]);

      for (let i = 0; i < actions.length; i++) {
        const action = actions[i];
        const taskId = crypto.randomUUID();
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
            action.action,
            action.responsable || null,
            action.email || null,
            action.echeance || null,
            prio,
            taskStatut,
            i
          ]
        );
      }

      await client.query('COMMIT');
      return { success: true, reunionId };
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
      const crRes = await client.query(
        `SELECT * FROM comptes_rendus WHERE reunion_id = $1 LIMIT 1;`,
        [reunionId]
      );
      if (crRes.rowCount === 0) {
        throw new Error('Compte rendu introuvable');
      }

      const cr = crRes.rows[0];
      const nextVersion = (cr.version || 1) + 1;
      const synthese = updates.synthese_executive ?? cr.synthese_executive;
      const decisions = updates.decisions_cles
        ? JSON.stringify(updates.decisions_cles)
        : cr.decisions_cles;
      const points = updates.points_discussion
        ? JSON.stringify(updates.points_discussion)
        : cr.points_discussion;
      const risques = updates.risques_alertes
        ? JSON.stringify(updates.risques_alertes)
        : cr.risques_alertes;

      // Update CR row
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
        decisions,
        points,
        risques,
        nextVersion,
        context.userId || null,
        reunionId
      ]);

      // Archive new version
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
          decisions,
          points,
          risques,
          context.userId || null
        ]
      );

      // If locking official version: update reunion status to VALIDE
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
}
