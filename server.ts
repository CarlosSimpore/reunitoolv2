import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './server/config';
import { JobStore, UploadSessionStore } from './server/stores';
import { TokenStore } from './server/token-store';
import {
  ALLOWED_MEDIA,
  isAllowedMime,
  normalizeMime,
  readHead,
  sniffContainer,
  containerMatchesMime,
  extensionForMime
} from './server/media';
import { forwardToN8n, HttpError } from './server/n8n';
import { isNocoDbConfigured, listNocoDbRecords, findNocoDbRecord } from './server/nocodb';
import { mapNocoDbRecordToMeeting } from './shared/nocodb-mapping';
import type { CaptureMode, Meeting } from './src/types/meeting';

const config = loadConfig();
const app = express();

const jobStore = new JobStore(config.dataDir);
const tokenStore = new TokenStore(config.dataDir);
const sessionStore = new UploadSessionStore(config.dataDir);

const tmpUploadDir = path.join(config.dataDir, 'tmp');
fs.mkdirSync(tmpUploadDir, { recursive: true });

// CORS middleware
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Reunitool-Token');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Multer diskStorage for file uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tmpUploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || `.${extensionForMime(file.mimetype)}`;
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: config.maxUploadBytes
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedMime(file.mimetype)) {
      return cb(new Error(`Type MIME non supporté : ${file.mimetype}`));
    }
    cb(null, true);
  }
});

const uploadMiddleware = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'recording', maxCount: 1 }
]);

/**
 * POST /api/meetings/process
 * Accepts multipart media (audio or video) OR JSON (transcript),
 * validates headers/tokens/MIME/magic bytes, and forwards to n8n webhook.
 */
app.post('/api/meetings/process', (req, res, next) => {
  uploadMiddleware(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `Le fichier dépasse la taille maximale autorisée (${Math.round(config.maxUploadBytes / (1024 * 1024))} Mo)`
        });
      }
      return res.status(400).json({ error: err.message || 'Erreur lors du traitement multipart' });
    }
    next();
  });
}, async (req, res) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const uploadedFile = files?.file?.[0] || files?.recording?.[0];

  try {
    // 1. Verify pairing token if provided
    const tokenHeader = req.headers['x-reunitool-token'] as string | undefined;
    if (tokenHeader) {
      const validToken = tokenStore.validate(tokenHeader);
      if (!validToken) {
        if (uploadedFile) fs.rmSync(uploadedFile.path, { force: true });
        return res.status(401).json({ error: 'Token de jumelage extension invalide ou expiré' });
      }
    }

    // 2. Validate uploaded file if present
    if (uploadedFile) {
      if (uploadedFile.size === 0) {
        fs.rmSync(uploadedFile.path, { force: true });
        return res.status(400).json({ error: 'Fichier d\'enregistrement vide' });
      }

      // Sniff magic bytes
      const head = await readHead(uploadedFile.path, 16);
      const container = sniffContainer(head);
      if (!containerMatchesMime(container, uploadedFile.mimetype)) {
        fs.rmSync(uploadedFile.path, { force: true });
        return res.status(400).json({
          error: `Le format binaire ne correspond pas au MIME déclaré (${uploadedFile.mimetype})`
        });
      }
    }

    const meetingId = req.body.meeting_id || `meet-${Date.now().toString(36)}`;
    const jobId = `job-${Date.now().toString(36)}`;
    const title = req.body.title || 'Untitled Meeting';
    const platform = req.body.platform || 'google_meet';
    const captureMode: CaptureMode =
      req.body.capture_mode === 'video' || uploadedFile?.mimetype.startsWith('video/')
        ? 'video'
        : 'audio';

    console.log(`[Reunitool Server] Processing meeting ${meetingId} (mode: ${captureMode}, platform: ${platform})`);

    // 3. Forward real multipart to n8n if configured
    if (config.n8nWebhookUrl) {
      try {
        await forwardToN8n(
          config,
          {
            event: req.body.event || (uploadedFile ? 'meeting.recording.ready' : 'meeting.transcript.ready'),
            source: req.body.source || 'chrome_extension',
            platform,
            meeting_id: meetingId,
            title,
            capture_mode: captureMode,
            mime_type: uploadedFile?.mimetype || '',
            started_at: req.body.started_at,
            ended_at: req.body.ended_at,
            confidential: String(Boolean(req.body.confidential)),
            participants: req.body.participants,
            transcription: req.body.transcription
          },
          uploadedFile
            ? {
                path: uploadedFile.path,
                mimeType: uploadedFile.mimetype,
                filename: uploadedFile.originalname || `recording.${extensionForMime(uploadedFile.mimetype)}`
              }
            : undefined
        );
      } catch (forwardErr: any) {
        if (uploadedFile) fs.rmSync(uploadedFile.path, { force: true });
        const status = forwardErr instanceof HttpError ? forwardErr.status : 502;
        const msg = forwardErr.message || 'Échec de transmission vers n8n';
        return res.status(status).json({ error: msg });
      }
    } else {
      console.warn('[Reunitool Server] n8n webhook URL not configured; queued locally');
    }

    // Clean up temporary disk file
    if (uploadedFile) {
      fs.rmSync(uploadedFile.path, { force: true });
    }

    // 4. Save to pending jobs
    jobStore.add({
      meeting_id: meetingId,
      upload_id: jobId,
      title,
      platform: platform as any,
      source: (req.body.source as any) || 'chrome_extension',
      capture_mode: captureMode,
      confidential: Boolean(req.body.confidential),
      submitted_at: new Date().toISOString()
    });

    return res.status(200).json({
      success: true,
      job_id: jobId,
      meeting_id: meetingId,
      status: 'processing',
      message: 'Transmis avec succès au pipeline'
    });
  } catch (err: any) {
    if (uploadedFile) fs.rmSync(uploadedFile.path, { force: true });
    console.error('[Reunitool Server Error]', err);
    return res.status(500).json({ error: err.message || 'Erreur interne du serveur' });
  }
});

/**
 * GET /api/meetings
 * Fetches real meetings from NocoDB mapped via server adapter + merges pending jobs.
 */
app.get('/api/meetings', async (_req, res) => {
  try {
    let meetings: Meeting[] = [];
    if (isNocoDbConfigured(config)) {
      try {
        const { records } = await listNocoDbRecords(config, { limit: 100, offset: 0 });
        meetings = records.map(mapNocoDbRecordToMeeting);
      } catch (nocodbErr) {
        console.warn('[Reunitool Server] NocoDB query error:', nocodbErr);
      }
    }

    // Merge pending jobs
    const pendingJobs = jobStore.list();
    const existingMeetingIds = new Set(
      meetings.map(m => m.id).concat(meetings.map(m => m.session_id || '').filter(Boolean))
    );

    for (const job of pendingJobs) {
      if (!existingMeetingIds.has(job.meeting_id)) {
        meetings.unshift({
          id: job.meeting_id,
          session_id: job.meeting_id,
          external_meeting_id: job.meeting_id,
          title: job.title,
          date: job.submitted_at.slice(0, 10),
          platform: job.platform,
          participants: [],
          summary: '',
          transcript: '',
          decisions: [],
          recommendations: [],
          confidential: job.confidential,
          status: 'processing',
          created_at: job.submitted_at,
          source: job.source,
          capture_mode: job.capture_mode,
          is_pending: true
        });
      }
    }

    return res.json({ list: meetings, totalRows: meetings.length });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/meetings/:id
 */
app.get('/api/meetings/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (isNocoDbConfigured(config)) {
      try {
        const record = await findNocoDbRecord(config, id);
        if (record) {
          return res.json(mapNocoDbRecordToMeeting(record));
        }
      } catch (nocodbErr) {
        console.warn('[Reunitool Server] NocoDB record find error:', nocodbErr);
      }
    }

    const pending = jobStore.get(id);
    if (pending) {
      return res.json({
        id: pending.meeting_id,
        session_id: pending.meeting_id,
        external_meeting_id: pending.meeting_id,
        title: pending.title,
        date: pending.submitted_at.slice(0, 10),
        platform: pending.platform,
        participants: [],
        summary: '',
        transcript: '',
        decisions: [],
        recommendations: [],
        confidential: pending.confidential,
        status: 'processing',
        created_at: pending.submitted_at,
        source: pending.source,
        capture_mode: pending.capture_mode,
        is_pending: true
      });
    }

    return res.status(404).json({ error: 'Meeting not found' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/extension/pairing-code
 * Generates a one-time 10-minute pairing code for the extension.
 */
app.post('/api/extension/pairing-code', (_req, res) => {
  const result = tokenStore.createPairingCode();
  return res.json(result);
});

/**
 * POST /api/extension/pair
 * Exchanges a pairing code for a 30-day revocable token.
 */
app.post('/api/extension/pair', (req, res) => {
  const { code, label } = req.body;
  if (!code) {
    return res.status(400).json({ error: 'Pairing code required' });
  }
  const result = tokenStore.redeemPairingCode(code, label || 'Chrome Extension');
  if (!result) {
    return res.status(401).json({ error: 'Invalid or expired pairing code' });
  }
  return res.json({
    success: true,
    token: result.token,
    user: 'Carlos Simpore',
    organization: 'Direction Générale / Acme Group'
  });
});

/**
 * GET /api/extension/tokens
 */
app.get('/api/extension/tokens', (_req, res) => {
  return res.json(tokenStore.list());
});

/**
 * DELETE /api/extension/tokens/:id
 */
app.delete('/api/extension/tokens/:id', (req, res) => {
  const ok = tokenStore.revoke(req.params.id);
  return res.json({ success: ok });
});

/**
 * PATCH /api/meetings/:id/actions/:actionId
 */
app.patch('/api/meetings/:id/actions/:actionId', (req, res) => {
  const { id, actionId } = req.params;
  const { status } = req.body;
  return res.json({ success: true, meeting_id: id, action_id: actionId, status });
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
  });
}
export { app };
