import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig } from './server/config';
import { TokenStore } from './server/token-store';
import {
  ALLOWED_MEDIA,
  isAllowedMime,
  readHead,
  sniffContainer,
  containerMatchesMime,
  extensionForMime
} from './server/media';
import { forwardToN8n, HttpError, type ForwardFile } from './server/n8n';
import {
  initDatabaseRepository,
  getMeetingRepository,
  checkDatabaseHealth,
  type TenantContext
} from './server/db';
import { isNocoDbConfigured, listNocoDbRecords, findNocoDbRecord } from './server/nocodb';
import { mapNocoDbRecordToMeeting } from './shared/nocodb-mapping';
import type { CaptureMode, Meeting } from './src/types/meeting';

const config = loadConfig();
const app = express();
const tokenStore = new TokenStore(config.dataDir);

// Initialize database repository (PostgreSQL RLS with fallback)
initDatabaseRepository().catch(err => {
  console.warn('[REUNItool Database] Init warning:', err);
});

const tmpUploadDir = path.join(config.dataDir, 'tmp');
fs.mkdirSync(tmpUploadDir, { recursive: true });

// CORS middleware supporting dev origins + production configuration
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isDev = process.env.NODE_ENV !== 'production';

  let allowOrigin = '*';
  if (origin) {
    if (isDev) {
      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        origin.startsWith('chrome-extension://')
      ) {
        allowOrigin = origin;
      }
    } else {
      const allowed = new Set([process.env.PUBLIC_APP_URL, ...config.allowedExtensionOrigins].filter(Boolean));
      if (allowed.has(origin) || (origin.startsWith('chrome-extension://') && config.allowedExtensionOrigins.length === 0)) {
        allowOrigin = origin;
      }
    }
  }

  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Reunitool-Token, X-Webhook-Secret, X-Tenant-Org-Id, X-Tenant-User-Id, X-Tenant-Role');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Helper: tenant context extraction for RLS
function getTenantContext(req: express.Request): TenantContext {
  return {
    orgId: (req.headers['x-tenant-org-id'] as string) || config.defaultTenantOrgId,
    userId: (req.headers['x-tenant-user-id'] as string) || config.defaultTenantUserId,
    role: ((req.headers['x-tenant-role'] as string) || config.defaultTenantRole) as any
  };
}

// Multer diskStorage for file uploads (Audio, Video, Photo Notes)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tmpUploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || `.${extensionForMime(file.mimetype) || 'bin'}`;
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: config.maxUploadBytes
  },
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    const isImage = mime === 'image/jpeg' || mime === 'image/png';
    if (!isAllowedMime(mime) && !isImage) {
      return cb(new Error(`Type MIME non supporté : ${file.mimetype}`));
    }
    cb(null, true);
  }
});

// Admin Basic Auth middleware for pairing administration endpoints
function requireAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!config.basicAuthUser || !config.basicAuthPassword) {
    return next();
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Reunitool Admin"');
    return res.status(401).json({ error: 'Authentication required' });
  }
  const credentials = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
  const [user, pass] = credentials.split(':');
  if (user === config.basicAuthUser && pass === config.basicAuthPassword) {
    return next();
  }
  res.setHeader('WWW-Authenticate', 'Basic realm="Reunitool Admin"');
  return res.status(401).json({ error: 'Invalid credentials' });
}

/**
 * GET /api/health
 */
app.get('/api/health', async (_req, res) => {
  const dbHealthy = await checkDatabaseHealth();
  return res.json({
    server: 'ok',
    database: dbHealthy ? 'ok' : 'fallback',
    n8n_configured: Boolean(config.n8nWebhookUrl),
    callback_secret_configured: Boolean(config.n8nCallbackSecret)
  });
});

/**
 * POST /api/meetings/process
 * Accepts multipart media (audio/video from extension or Web Magnétophone) + photo notes,
 * creates canonical reunion in PostgreSQL with RLS, and forwards to n8n intake webhook.
 */
app.post('/api/meetings/process', (req, res, next) => {
  upload.any()(req, res, err => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Erreur lors du traitement du fichier envoyé' });
    }
    next();
  });
}, async (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  const mediaFile = files.find(f => f.fieldname === 'file' || f.fieldname === 'media_file' || f.fieldname === 'audio_file' || f.fieldname === 'recording');
  const photoFiles = files.filter(f => f.fieldname.startsWith('photo_note_'));

  try {
    const isExtension = req.body.source === 'chrome_extension';
    const tokenHeader = req.headers['x-reunitool-token'] as string | undefined;

    // Security: pairing token required for Chrome Extension
    if (isExtension) {
      if (!tokenHeader) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(401).json({ error: 'Token de jumelage requis pour l\'extension Chrome (en-tête X-Reunitool-Token manquant)' });
      }
      const valid = tokenStore.validate(tokenHeader);
      if (!valid) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(401).json({ error: 'Token de jumelage extension invalide ou expiré' });
      }
    }

    // Validate media file if uploaded
    if (mediaFile) {
      if (mediaFile.size === 0) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(400).json({ error: 'Fichier d\'enregistrement vide' });
      }

      const head = await readHead(mediaFile.path, 16);
      const container = sniffContainer(head);
      if (!containerMatchesMime(container, mediaFile.mimetype)) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(400).json({
          error: `Le format binaire ne correspond pas au MIME déclaré (${mediaFile.mimetype})`
        });
      }
    }

    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();

    const title = req.body.titre_reunion || req.body.title || 'Séance de travail';
    const platform = req.body.platform || 'google_meet';
    const typeCanal = req.body.type_canal || (req.body.source === 'magnetophone_web' ? 'magnetophone_web' : 'extension_chrome');
    const captureMode: CaptureMode =
      req.body.capture_mode === 'video' || mediaFile?.mimetype.startsWith('video/')
        ? 'video'
        : 'audio';

    let participants: string[] = [];
    if (req.body.participants) {
      try {
        participants = typeof req.body.participants === 'string' ? JSON.parse(req.body.participants) : req.body.participants;
      } catch {
        participants = String(req.body.participants).split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
      }
    }

    // 1. Create canonical reunion row in database (statut = EN_ATTENTE_IA)
    const reunion = await repo.createReunion(tenantContext, {
      titre: title,
      date_reunion: req.body.date_reunion || req.body.started_at || new Date().toISOString(),
      type_canal: typeCanal as any,
      participants,
      is_confidentiel: req.body.is_confidentiel === 'true' || req.body.is_confidentiel === true,
      platform,
      capture_mode: captureMode,
      source: req.body.source || 'chrome_extension',
      external_meeting_id: req.body.meeting_id || undefined
    });

    console.log(`[REUNItool Server] Created reunion ${reunion.id} (mode: ${captureMode}, canal: ${typeCanal})`);

    // 2. Forward to n8n intake webhook if configured
    if (config.n8nWebhookUrl) {
      try {
        const forwardMediaFile: ForwardFile | undefined = mediaFile
          ? {
              path: mediaFile.path,
              mimeType: mediaFile.mimetype,
              filename: mediaFile.originalname || `recording.${extensionForMime(mediaFile.mimetype)}`
            }
          : undefined;

        const forwardPhotos: ForwardFile[] = photoFiles.map(pf => ({
          path: pf.path,
          mimeType: pf.mimetype,
          filename: pf.originalname || 'note.jpg'
        }));

        await forwardToN8n(
          config,
          {
            session_id: reunion.id, // Primary canonical UUID passed to n8n
            meeting_id: req.body.meeting_id || reunion.id,
            organisation_nom: 'Ministère de la Santé',
            titre_reunion: title,
            title,
            date_reunion: reunion.date_reunion,
            is_confidentiel: String(reunion.is_confidentiel),
            participants: JSON.stringify(participants),
            platform,
            capture_mode: captureMode,
            mime_type: mediaFile?.mimetype || '',
            source: reunion.source,
            type_canal: typeCanal
          },
          forwardMediaFile,
          forwardPhotos
        );

        // n8n accepted payload -> mark as TRAITEMENT_IA
        await repo.updateReunionStatus(tenantContext, reunion.id, 'TRAITEMENT_IA');
      } catch (forwardErr: any) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        await repo.updateReunionStatus(tenantContext, reunion.id, 'ECHEC_IA', forwardErr?.message);
        const status = forwardErr instanceof HttpError ? forwardErr.status : 502;
        return res.status(status).json({ error: forwardErr?.message || 'Échec de transmission vers n8n' });
      }
    } else {
      console.warn('[REUNItool Server] N8N_MEETING_WEBHOOK_URL not configured; queued locally in database');
    }

    // Clean up temporary files
    files.forEach(f => fs.rmSync(f.path, { force: true }));

    const returnedMeetingId = req.body.meeting_id || reunion.id;
    return res.status(200).json({
      success: true,
      meeting_id: returnedMeetingId,
      session_id: reunion.id,
      status: 'processing',
      statut: 'TRAITEMENT_IA',
      message: 'Réunion transmise avec succès au pipeline n8n'
    });
  } catch (err: any) {
    files.forEach(f => fs.rmSync(f.path, { force: true }));
    console.error('[REUNItool Server Process Error]', err);
    return res.status(500).json({ error: err?.message || 'Erreur interne du serveur' });
  }
});

/**
 * POST /api/v1/n8n/callback
 * Secure bidirectional callback from n8n to REUNItool (Module 3 §5.2).
 * Verifies shared secret, performs idempotent atomic transaction in PostgreSQL.
 */
app.post('/api/v1/n8n/callback', async (req, res) => {
  const secretHeader = req.headers['x-webhook-secret'] as string | undefined;

  if (config.n8nCallbackSecret) {
    if (!secretHeader || secretHeader !== config.n8nCallbackSecret) {
      return res.status(401).json({ error: 'Secret de callback webhook invalide ou manquant' });
    }
  }

  const { session_id, status } = req.body;
  if (!session_id) {
    return res.status(400).json({ error: 'session_id requis dans le corps du callback' });
  }

  try {
    const repo = getMeetingRepository();
    const result = await repo.saveN8nCallbackData(session_id, req.body);

    console.log(`[REUNItool Callback] Successfully processed callback for session ${session_id} (status: ${status})`);
    return res.json({
      success: true,
      session_id,
      reunion_id: result.reunionId,
      message: 'Compte rendu et tâches Kanban enregistrés en base'
    });
  } catch (err: any) {
    console.error(`[REUNItool Callback Error]`, err);
    if (err?.message?.includes('inconnu')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: err?.message || 'Erreur lors du traitement du callback' });
  }
});

/**
 * GET /api/meetings
 * Lists meetings for the current tenant organization (RLS filtered).
 */
app.get('/api/meetings', async (req, res) => {
  try {
    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();
    const result = await repo.listReunions(tenantContext);
    return res.json({ list: result.list, totalRows: result.total });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/**
 * GET /api/meetings/:id
 */
app.get('/api/meetings/:id', async (req, res) => {
  try {
    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();
    const details = await repo.getReunion(tenantContext, req.params.id);

    if (details) {
      const { reunion, compte_rendu, kanban } = details;
      const decisions = Array.isArray(compte_rendu?.decisions_cles)
        ? compte_rendu.decisions_cles.map((d: any, idx: number) => ({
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

      const meeting: Meeting = {
        id: reunion.id,
        session_id: reunion.id,
        external_meeting_id: reunion.external_meeting_id || reunion.id,
        title: reunion.titre,
        date: String(reunion.date_reunion).slice(0, 10),
        platform: reunion.platform as any,
        participants: reunion.participants,
        summary: compte_rendu?.synthese_executive || '',
        transcript: compte_rendu?.raw_transcription || '',
        decisions,
        recommendations: kanban.map(k => ({
          id: k.id,
          recommendation: k.titre,
          responsible: k.responsable_nom,
          due_date: k.echeance,
          priority: k.priorite,
          status: k.statut === 'TERMINE' ? 'done' : 'todo'
        })),
        confidential: reunion.is_confidentiel,
        status: statusMap[reunion.statut] || 'processing',
        document_url: compte_rendu?.gdoc_url,
        created_at: reunion.created_at,
        source: reunion.source as any,
        capture_mode: reunion.capture_mode as any,
        error_message: reunion.processing_error
      };

      return res.json(meeting);
    }

    return res.status(404).json({ error: 'Réunion introuvable' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/**
 * PATCH /api/meetings/:id/compte-rendu
 * Updates or amends Compte Rendu (Module 4 §6.1).
 * Supports saving amendments (V2+) or locking official version.
 */
app.patch('/api/meetings/:id/compte-rendu', async (req, res) => {
  try {
    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();
    const updatedCr = await repo.updateCompteRendu(tenantContext, req.params.id, {
      synthese_executive: req.body.synthese_executive,
      decisions_cles: req.body.decisions_cles,
      points_discussion: req.body.points_discussion,
      risques_alertes: req.body.risques_alertes,
      lockOfficial: Boolean(req.body.lockOfficial)
    });

    return res.json({ success: true, compte_rendu: updatedCr });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/**
 * GET /api/kanban
 * Retrieves all Kanban tasks for current organization.
 */
app.get('/api/kanban', async (req, res) => {
  try {
    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();
    const tasks = await repo.listKanbanTasks(tenantContext);
    return res.json({ list: tasks });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/**
 * PATCH /api/kanban/:taskId
 * Updates Kanban task status (A_FAIRE / EN_COURS / TERMINE).
 */
app.patch('/api/kanban/:taskId', async (req, res) => {
  try {
    const tenantContext = getTenantContext(req);
    const repo = getMeetingRepository();
    const ok = await repo.updateKanbanTaskStatus(tenantContext, req.params.taskId, req.body.statut);
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/**
 * Pairing Endpoints for Chrome Extension
 */
app.post('/api/extension/pairing-code', requireAdminAuth, (_req, res) => {
  const result = tokenStore.createPairingCode();
  return res.json(result);
});

app.post('/api/extension/pair', (req, res) => {
  const { code, label } = req.body;
  if (!code) return res.status(400).json({ error: 'Pairing code required' });
  const result = tokenStore.redeemPairingCode(code, label || 'Chrome Extension');
  if (!result) return res.status(401).json({ error: 'Invalid or expired pairing code' });
  return res.json({ success: true, token: result.token });
});

app.get('/api/extension/tokens', requireAdminAuth, (_req, res) => {
  return res.json(tokenStore.list());
});

app.delete('/api/extension/tokens/:id', requireAdminAuth, (req, res) => {
  const ok = tokenStore.revoke(req.params.id);
  return res.json({ success: ok });
});

// Production static file serving
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const isDirectExecution = process.argv[1] && (
  process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js')
);

if (isDirectExecution && process.env.NODE_ENV !== 'test') {
  const serverPort = config.port || 3001;
  app.listen(serverPort, () => {
    console.log(`Reunitool server running on port ${serverPort}`);
    console.log(`n8n intake: ${config.n8nWebhookUrl ? 'configured' : 'missing'}`);
    console.log(`n8n callback: ${config.n8nCallbackSecret ? 'secured with secret' : 'open'}`);
    console.log(`Database: ${config.databaseUrl ? 'PostgreSQL' : 'in-memory / local fallback'}`);
  });
}

export { app };
