import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import argon2 from 'argon2';
import * as cookie from 'cookie';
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
  type TenantContext,
  type DbUtilisateur,
  type Capability,
  can,
  ROLE_CAPABILITIES
} from './server/db';
import type { Meeting } from './src/types/meeting';

const config = loadConfig();
const app = express();
const tokenStore = new TokenStore(config.dataDir);

// Initialize database repository (PostgreSQL RLS with fallback)
initDatabaseRepository().catch(err => {
  console.warn('[REUNItool Database] Init warning:', err);
});

const tmpUploadDir = path.join(config.dataDir, 'tmp');
const uploadsDir = path.join(config.dataDir, 'uploads');
fs.mkdirSync(tmpUploadDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

// CORS middleware supporting credentials and modern headers
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isDev = process.env.NODE_ENV !== 'production';

  let allowOrigin = origin || '*';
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
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Reunitool-Token, X-Webhook-Secret');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Attach authenticated user and tenant context to Request interface
declare global {
  namespace Express {
    interface Request {
      user?: DbUtilisateur;
      tenantContext: TenantContext;
    }
  }
}

/**
 * Authentication Middleware
 * Strictly derives TenantContext and User from:
 *  1. Chrome Extension token (X-Reunitool-Token)
 *  2. Stateful HttpOnly session cookie (reunitool_session)
 * NEVER trusts spoofed tenant headers from the client.
 */
async function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  // 1. Chrome extension token header
  const tokenHeader = req.headers['x-reunitool-token'] as string | undefined;
  if (tokenHeader) {
    const valid = tokenStore.validate(tokenHeader);
    if (!valid) {
      return res.status(401).json({ error: 'Token de jumelage extension invalide ou expiré' });
    }
    req.tenantContext = {
      orgId: valid.orgId,
      userId: valid.userId,
      role: valid.role
    };
    return next();
  }

  // 2. Stateful Cookie Session
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookie.parseCookie(cookieHeader);
    const rawToken = cookies['reunitool_session'];
    if (rawToken) {
      const tokenHash = sha256(rawToken);
      const repo = getMeetingRepository();
      const sessionResult = await repo.getSessionWithUser(tokenHash);
      if (sessionResult) {
        req.user = sessionResult.user;
        req.tenantContext = {
          orgId: sessionResult.user.organisation_id,
          userId: sessionResult.user.id,
          role: sessionResult.user.role
        };
        return next();
      }
    }
  }

  // 3. Fallback for unit/integration tests in non-production environment
  if (process.env.NODE_ENV !== 'production') {
    req.tenantContext = {
      orgId: config.defaultTenantOrgId,
      userId: config.defaultTenantUserId,
      role: config.defaultTenantRole
    };
    return next();
  }

  return res.status(401).json({ error: 'Session non authentifiée ou expirée' });
}

function requireCap(cap: Capability) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const role = req.tenantContext?.role;
    if (!role || !can({ role }, cap)) {
      return res.status(403).json({ error: `Permission refusée : action '${cap}' non autorisée pour le rôle '${role}'` });
    }
    next();
  };
}

// Multer diskStorage for file uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tmpUploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || `.${extensionForMime(file.mimetype) || 'bin'}`;
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});

const uploadRecording = multer({
  storage,
  limits: {
    fileSize: config.maxUploadBytes
  },
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    const isImage = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
    if (!isAllowedMime(mime) && !isImage) {
      return cb(new Error(`Type MIME non supporté : ${file.mimetype}`));
    }
    cb(null, true);
  }
});

const uploadAttachment = multer({
  storage,
  limits: {
    fileSize: config.maxUploadBytes
  },
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    const isImage = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
    const isDoc = mime === 'application/pdf' ||
                  mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                  mime === 'application/msword';
    if (!isAllowedMime(mime) && !isImage && !isDoc) {
      return cb(new Error(`Type MIME non supporté : ${file.mimetype}`));
    }
    cb(null, true);
  }
});

/**
 * Public Health Endpoint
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

/* ========================================================================== */
/* AUTHENTICATION ENDPOINTS                                                   */
/* ========================================================================== */

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis' });
  }

  try {
    const repo = getMeetingRepository();
    const user = await repo.findUserByEmail(email);
    if (!user || !user.actif || !user.password_hash) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const validPassword = await argon2.verify(user.password_hash, password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 3600 * 1000).toISOString();

    await repo.createSession(user.id, tokenHash, expiresAt);

    const isSecure = process.env.NODE_ENV === 'production';
    const cookieSerialized = cookie.stringifySetCookie({
      name: 'reunitool_session',
      value: rawToken,
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 72 * 3600
    });

    res.setHeader('Set-Cookie', cookieSerialized);

    return res.json({
      success: true,
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        organisation_id: user.organisation_id
      }
    });
  } catch (err: any) {
    console.error('[REUNItool Auth Login Error]', err);
    return res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookie.parseCookie(cookieHeader);
    const rawToken = cookies['reunitool_session'];
    if (rawToken) {
      const tokenHash = sha256(rawToken);
      const repo = getMeetingRepository();
      await repo.deleteSession(tokenHash).catch(() => {});
    }
  }

  const cookieSerialized = cookie.stringifySetCookie({
    name: 'reunitool_session',
    value: '',
    httpOnly: true,
    path: '/',
    maxAge: 0
  });
  res.setHeader('Set-Cookie', cookieSerialized);

  return res.json({ success: true, message: 'Déconnecté' });
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const user = req.user || (await repo.getUserById(req.tenantContext.userId));
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        organisation_id: user.organisation_id
      },
      tenant: req.tenantContext,
      capabilities: ROLE_CAPABILITIES[user.role] || []
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* USERS ADMINISTRATION                                                       */
/* ========================================================================== */

app.get('/api/users', authenticate, requireCap('user.manage'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const users = await repo.listUsers(req.tenantContext);
    return res.json({ users });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/users', authenticate, requireCap('user.manage'), async (req, res) => {
  const { nom, prenom, email, password, role } = req.body;
  if (!nom || !prenom || !email || !password || !role) {
    return res.status(400).json({ error: 'Tous les champs sont requis' });
  }

  try {
    const repo = getMeetingRepository();
    const existing = await repo.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé' });
    }

    const passwordHash = await argon2.hash(password);
    const created = await repo.createUser({
      organisation_id: req.tenantContext.orgId,
      nom,
      prenom,
      email,
      password_hash: passwordHash,
      role
    });

    return res.status(201).json({
      user: {
        id: created.id,
        nom: created.nom,
        prenom: created.prenom,
        email: created.email,
        role: created.role,
        actif: created.actif
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/users/:id/status', authenticate, requireCap('user.manage'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const ok = await repo.updateUserStatus(req.tenantContext, req.params.id, Boolean(req.body.actif));
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* DOCUMENT TEMPLATES                                                         */
/* ========================================================================== */

app.get('/api/templates', authenticate, requireCap('template.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const templates = await repo.listTemplates(req.tenantContext);
    return res.json({ templates });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/templates', authenticate, requireCap('template.manage'), async (req, res) => {
  const { name, description, document_type, storage_url, mime_type, active } = req.body;
  if (!name || !storage_url) {
    return res.status(400).json({ error: 'Nom et URL de stockage requis' });
  }

  try {
    const repo = getMeetingRepository();
    const template = await repo.createTemplate(req.tenantContext, {
      name,
      description,
      document_type: document_type || 'REUNION_STANDARD',
      storage_url,
      mime_type: mime_type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      active
    });
    return res.status(201).json({ template });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/templates/:id', authenticate, requireCap('template.manage'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const updated = await repo.updateTemplate(req.tenantContext, req.params.id, req.body);
    return res.json({ template: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* MEETING ATTACHMENTS (STRICTLY REUNION-SCOPED)                              */
/* ========================================================================== */

app.post('/api/meetings/:id/files', authenticate, requireCap('attachment.add'), (req, res, next) => {
  uploadAttachment.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.message || 'Erreur upload fichier' });
    next();
  });
}, async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Fichier requis' });

  try {
    const repo = getMeetingRepository();
    const meeting = await repo.getReunion(req.tenantContext, req.params.id);
    if (!meeting) {
      fs.rmSync(file.path, { force: true });
      return res.status(404).json({ error: 'Réunion introuvable' });
    }

    // Move file to permanent uploads directory
    const destName = `${req.params.id}_${Date.now()}_${path.basename(file.originalname)}`;
    const destPath = path.join(uploadsDir, destName);
    fs.copyFileSync(file.path, destPath);
    fs.rmSync(file.path, { force: true });

    const storageUrl = `/uploads/${destName}`;
    const typeFichier = (req.body.type_fichier || (file.mimetype.startsWith('image/') ? 'photo_note' : 'document_reference')) as any;

    const attachment = await repo.addFichierSession(req.tenantContext, {
      reunion_id: meeting.reunion.id,
      type_fichier: typeFichier,
      nom_fichier: file.originalname,
      storage_url: storageUrl,
      taille_octets: file.size,
      mime_type: file.mimetype,
      inclure_ia: req.body.inclure_ia !== 'false' && req.body.inclure_ia !== false
    });

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: meeting.reunion.id,
      type_action: 'attachment_added',
      description: `Pièce jointe "${file.originalname}" ajoutée`,
      details: { filename: file.originalname, type: typeFichier, size: file.size }
    }).catch(() => {});

    return res.status(201).json({ attachment });
  } catch (err: any) {
    if (file) fs.rmSync(file.path, { force: true });
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/meetings/:id/files', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const files = await repo.listFichiersSession(req.tenantContext, req.params.id);
    return res.json({ files });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/meetings/:id/files/:fileId', authenticate, requireCap('attachment.add'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const updated = await repo.updateFichierSession(req.tenantContext, req.params.id, req.params.fileId, {
      inclure_ia: typeof req.body.inclure_ia === 'boolean' ? req.body.inclure_ia : undefined,
      type_fichier: req.body.type_fichier
    });
    if (!updated) {
      return res.status(404).json({ error: 'Fichier introuvable' });
    }
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: req.params.id,
      type_action: 'attachment_updated',
      description: `Pièce jointe "${updated.nom_fichier}" mise à jour (inclure dans l'IA: ${updated.inclure_ia ? 'Oui' : 'Non'})`,
      details: { file_id: updated.id, inclure_ia: updated.inclure_ia, type_fichier: updated.type_fichier }
    }).catch(() => {});
    return res.json({ success: true, file: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.delete('/api/meetings/:id/files/:fileId', authenticate, requireCap('attachment.remove'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const ok = await repo.deleteFichierSession(req.tenantContext, req.params.id, req.params.fileId);
    if (ok) {
      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: req.params.id,
        type_action: 'attachment_deleted',
        description: 'Pièce jointe supprimée',
        details: { file_id: req.params.fileId }
      }).catch(() => {});
    }
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* MEETING RECORDING & PROCESSING                                             */
/* ========================================================================== */

/**
 * POST /api/meetings/process
 * Accepts audio recording from Web recorder or Chrome Extension, creates canonical meeting,
 * links files, and forwards to n8n webhook.
 */
app.post('/api/meetings/process', authenticate, (req, res, next) => {
  uploadRecording.any()(req, res, err => {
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

    const tenantContext = req.tenantContext;
    const repo = getMeetingRepository();

    const title = req.body.titre_reunion || req.body.title || 'Séance de travail';
    const platform = req.body.platform || 'google_meet';
    const typeCanal = req.body.type_canal || (req.body.source === 'magnetophone_web' ? 'magnetophone_web' : 'extension_chrome');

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
      ordre_du_jour: req.body.ordre_du_jour,
      is_confidentiel: req.body.is_confidentiel === 'true' || req.body.is_confidentiel === true || req.body.confidential === true || req.body.confidential === 'true',
      platform,
      capture_mode: 'audio',
      source: req.body.source || 'chrome_extension',
      external_meeting_id: req.body.meeting_id || undefined,
      document_template_id: req.body.document_template_id || undefined
    });

    console.log(`[REUNItool Server] Created reunion ${reunion.id} (canal: ${typeCanal})`);

    await repo.addAuditEvent(tenantContext, {
      reunion_id: reunion.id,
      type_action: 'meeting_created',
      description: `Séance "${reunion.titre}" créée via ${typeCanal}`,
      details: { platform, source: reunion.source }
    }).catch(() => {});

    // 2. Persist media file as attachment if provided
    if (mediaFile) {
      const destName = `${reunion.id}_audio_${path.basename(mediaFile.originalname || 'recording.webm')}`;
      const destPath = path.join(uploadsDir, destName);
      fs.copyFileSync(mediaFile.path, destPath);

      await repo.addFichierSession(tenantContext, {
        reunion_id: reunion.id,
        type_fichier: 'audio',
        nom_fichier: mediaFile.originalname || 'recording.webm',
        storage_url: `/uploads/${destName}`,
        taille_octets: mediaFile.size,
        mime_type: mediaFile.mimetype,
        inclure_ia: true
      }).catch(e => console.warn('[REUNItool File Add Warning]', e));

      await repo.addAuditEvent(tenantContext, {
        reunion_id: reunion.id,
        type_action: 'audio_added',
        description: `Enregistrement audio téléversé (${(mediaFile.size / 1024 / 1024).toFixed(1)} Mo)`,
        details: { mime: mediaFile.mimetype, size: mediaFile.size }
      }).catch(() => {});
    }

    // 3. Forward to n8n intake webhook if configured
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
            session_id: reunion.id,
            meeting_id: req.body.meeting_id || reunion.id,
            organisation_nom: 'Ministère de la Santé',
            titre_reunion: title,
            title,
            date_reunion: reunion.date_reunion,
            is_confidentiel: String(reunion.is_confidentiel),
            participants: JSON.stringify(participants),
            platform,
            capture_mode: 'audio',
            mime_type: mediaFile?.mimetype || '',
            source: reunion.source,
            type_canal: typeCanal
          },
          forwardMediaFile,
          forwardPhotos
        );

        await repo.updateReunionStatus(tenantContext, reunion.id, 'TRAITEMENT_IA');

        await repo.addAuditEvent(tenantContext, {
          reunion_id: reunion.id,
          type_action: 'processing_started',
          description: 'Transmission au pipeline n8n effectuée avec succès',
          details: { platform, source: reunion.source }
        }).catch(() => {});
      } catch (forwardErr: any) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        await repo.updateReunionStatus(tenantContext, reunion.id, 'ECHEC_IA', forwardErr?.message);
        const status = forwardErr instanceof HttpError ? forwardErr.status : 502;
        return res.status(status).json({ error: forwardErr?.message || 'Échec de transmission vers n8n' });
      }
    } else {
      console.warn('[REUNItool Server] N8N_MEETING_WEBHOOK_URL not configured; queued locally in database');
    }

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
 * POST /api/meetings/:id/process
 * Triggers n8n processing for an existing meeting, verifying audio existence and collecting files.
 */
app.post('/api/meetings/:id/process', authenticate, requireCap('meeting.create'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const details = await repo.getReunion(req.tenantContext, req.params.id);
    if (!details) {
      return res.status(404).json({ error: 'Réunion introuvable' });
    }

    const { reunion, files, template } = details;
    const audioAttachment = files.find(f => f.type_fichier === 'audio');

    // Strict validation: audio is required to launch AI processing
    if (!audioAttachment) {
      return res.status(400).json({
        error: 'Aucun enregistrement audio rattaché à cette réunion. Enregistrez ou déposez un fichier audio avant de lancer le traitement.'
      });
    }

    if (config.n8nWebhookUrl) {
      let forwardMediaFile: ForwardFile | undefined;
      if (audioAttachment.storage_url) {
        const localPath = path.join(config.dataDir, audioAttachment.storage_url.replace(/^\/+/, ''));
        if (fs.existsSync(localPath)) {
          forwardMediaFile = {
            path: localPath,
            mimeType: audioAttachment.mime_type || 'audio/webm',
            filename: audioAttachment.nom_fichier
          };
        }
      }

      // Only forward photo notes / attachments marked with inclure_ia !== false
      const eligiblePhotos: ForwardFile[] = files
        .filter(f => f.type_fichier === 'photo_note' && f.inclure_ia !== false)
        .map(f => {
          const p = path.join(config.dataDir, f.storage_url.replace(/^\/+/, ''));
          return {
            path: p,
            mimeType: f.mime_type || 'image/jpeg',
            filename: f.nom_fichier
          };
        })
        .filter(f => fs.existsSync(f.path));

      await forwardToN8n(
        config,
        {
          session_id: reunion.id,
          meeting_id: reunion.external_meeting_id || reunion.id,
          titre_reunion: reunion.titre,
          title: reunion.titre,
          date_reunion: reunion.date_reunion,
          is_confidentiel: String(reunion.is_confidentiel),
          participants: JSON.stringify(reunion.participants),
          platform: reunion.platform,
          capture_mode: 'audio',
          template_name: template?.name,
          template_url: template?.storage_url,
          source: reunion.source,
          type_canal: reunion.type_canal
        },
        forwardMediaFile,
        eligiblePhotos
      );

      await repo.updateReunionStatus(req.tenantContext, reunion.id, 'TRAITEMENT_IA');

      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: reunion.id,
        type_action: 'processing_started',
        description: 'Traitement IA initié par l\'utilisateur',
        details: { audio_file: audioAttachment.nom_fichier, template: template?.name }
      }).catch(() => {});
    }

    return res.json({
      success: true,
      session_id: reunion.id,
      statut: 'TRAITEMENT_IA',
      message: 'Traitement n8n initié'
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* n8n BIDIRECTIONAL CALLBACK                                                */
/* ========================================================================== */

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

    await repo.addAuditEvent({ orgId: '', userId: '', role: 'super_admin' }, {
      reunion_id: result.reunionId,
      type_action: 'ai_result_received',
      description: status === 'SUCCESS' ? 'Compte rendu structuré et actions reçus de l\'IA' : 'Échec du traitement IA',
      details: { status }
    }).catch(() => {});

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

/* ========================================================================== */
/* MEETINGS READ & UPDATE                                                     */
/* ========================================================================== */

app.get('/api/meetings', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const result = await repo.listReunions(req.tenantContext);
    return res.json({ list: result.list, totalRows: result.total });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/meetings/:id', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const details = await repo.getReunion(req.tenantContext, req.params.id);

    if (details) {
      const { reunion, compte_rendu, kanban, files, template } = details;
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
        capture_mode: 'audio',
        document_template_id: reunion.document_template_id,
        error_message: reunion.processing_error
      };

      return res.json({
        ...meeting,
        statut: reunion.statut,
        ordre_du_jour: reunion.ordre_du_jour,
        organizer: reunion.created_by,
        files: files || [],
        template: template || null
      });
    }

    return res.status(404).json({ error: 'Réunion introuvable' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/meetings/:id', authenticate, requireCap('meeting.edit'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const updated = await repo.updateReunion(req.tenantContext, req.params.id, {
      titre: req.body.title || req.body.titre,
      document_template_id: req.body.document_template_id,
      is_confidentiel: req.body.confidential !== undefined ? req.body.confidential : req.body.is_confidentiel,
      ordre_du_jour: req.body.ordre_du_jour,
      statut: req.body.statut
    });
    if (!updated) {
      return res.status(404).json({ error: 'Réunion introuvable' });
    }
    if (req.body.document_template_id) {
      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: updated.id,
        type_action: 'template_changed',
        description: 'Modèle de document modifié pour cette réunion',
        details: { template_id: req.body.document_template_id }
      }).catch(() => {});
    }
    return res.json({ success: true, meeting: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/meetings/:id/compte-rendu', authenticate, requireCap('meeting.edit'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const updatedCr = await repo.updateCompteRendu(req.tenantContext, req.params.id, {
      synthese_executive: req.body.synthese_executive,
      decisions_cles: req.body.decisions_cles,
      points_discussion: req.body.points_discussion,
      risques_alertes: req.body.risques_alertes,
      lockOfficial: Boolean(req.body.lockOfficial)
    });

    const isValidation = Boolean(req.body.lockOfficial);
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: req.params.id,
      type_action: isValidation ? 'cr_validated' : 'cr_edited',
      description: isValidation
        ? `Compte rendu validé officiellement (version ${updatedCr.version})`
        : `Compte rendu mis à jour (version ${updatedCr.version})`,
      details: { version: updatedCr.version, lockOfficial: isValidation }
    }).catch(() => {});

    return res.json({ success: true, compte_rendu: updatedCr });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/meetings/:id/actions/:actionId', authenticate, requireCap('kanban.update'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const updated = await repo.updateKanbanTask(req.tenantContext, req.params.actionId, {
      statut: req.body.statut,
      titre: req.body.titre || req.body.recommendation,
      responsable_nom: req.body.responsable_nom || req.body.responsible,
      echeance: req.body.echeance || req.body.due_date,
      priorite: req.body.priorite || req.body.priority
    });
    if (!updated) {
      return res.status(404).json({ error: 'Action introuvable' });
    }
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: req.params.id,
      type_action: 'action_updated',
      description: `Action "${updated.titre}" mise à jour (${updated.statut})`,
      details: { action_id: updated.id, statut: updated.statut }
    }).catch(() => {});
    return res.json({ success: true, action: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/meetings/:id/audit', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const events = await repo.listAuditEvents(req.tenantContext, req.params.id);
    return res.json({ events });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/audit', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const events = await repo.listGlobalAuditEvents(req.tenantContext, limit);
    return res.json({ events });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* KANBAN                                                                     */
/* ========================================================================== */

app.get('/api/kanban', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const tasks = await repo.listKanbanTasks(req.tenantContext);
    return res.json({ list: tasks });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/kanban/:taskId', authenticate, requireCap('kanban.update'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const ok = await repo.updateKanbanTaskStatus(req.tenantContext, req.params.taskId, req.body.statut);
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* CHROME EXTENSION PAIRING                                                   */
/* ========================================================================== */

app.post('/api/extension/pairing-code', authenticate, (req, res) => {
  const result = tokenStore.createPairingCode({
    orgId: req.tenantContext.orgId,
    userId: req.tenantContext.userId,
    role: req.tenantContext.role
  });
  return res.json(result);
});

app.post('/api/extension/pair', (req, res) => {
  const { code, label } = req.body;
  if (!code) return res.status(400).json({ error: 'Code de jumelage requis' });
  const result = tokenStore.redeemPairingCode(code, label || 'Chrome Extension');
  if (!result) return res.status(401).json({ error: 'Code de jumelage invalide ou expiré' });
  return res.json({ success: true, token: result.token });
});

app.get('/api/extension/tokens', authenticate, (_req, res) => {
  return res.json(tokenStore.list());
});

app.delete('/api/extension/tokens/:id', authenticate, (req, res) => {
  const ok = tokenStore.revoke(req.params.id);
  return res.json({ success: ok });
});

// Static files for uploaded meeting attachments
app.use('/uploads', express.static(uploadsDir));

// Production static frontend serving
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

if (process.env.NODE_ENV !== 'test') {
  const serverPort = config.port || 3001;
  app.listen(serverPort, '0.0.0.0', () => {
    console.log(`Reunitool server running on http://0.0.0.0:${serverPort}`);
    console.log(`n8n intake: ${config.n8nWebhookUrl ? 'configured' : 'missing'}`);
    console.log(`n8n callback: ${config.n8nCallbackSecret ? 'secured with secret' : 'open'}`);
    console.log(`Database: ${config.databaseUrl ? 'PostgreSQL' : 'in-memory / local fallback'}`);
  });
}

export { app };
