import express from 'express';
import dotenv from 'dotenv';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import argon2 from 'argon2';
import * as cookie from 'cookie';
import { loadConfig, validateProductionConfig } from './server/config';

if (process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
  dotenv.config();
}
import { TokenStore } from './server/token-store';
import { createStorageProvider } from './server/storage';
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
  type UserRole,
  type Capability,
  can,
  ROLE_CAPABILITIES,
  OfficialReportLockedError
} from './server/db';
import type { Meeting } from './src/types/meeting';

const config = loadConfig();
const app = express();
const sessionCookieName = config.sessionCookieName || 'reunitool_session';
// Caddy is the single trusted hop; the app port is internal in production Compose.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
const tokenStore = new TokenStore(config.dataDir);
const storageProvider = createStorageProvider(config);

const ministryDefaultTemplates = [
  {
    name: 'Compte rendu de réunion — canevas ministériel',
    document_type: 'REUNION_STANDARD',
    description: `# Compte rendu de réunion ou mémorandum

## En-tête institutionnel
Ministère : [nom du ministère]
Secrétariat général : [nom]
Direction / structure : [nom]

## Informations générales
- Date et horaires : [date, heure de début et de fin]
- Lieu : [lieu ou lien de visioconférence]
- Objet : [objet de la réunion]
- Présidence : [nom et fonction]
- Rédaction : [nom et fonction]

## Participants
Lister les participants et leurs structures. Préciser la représentation du ministère et joindre la liste de présence en annexe si nécessaire.

## Ordre du jour
1. [Point à examiner]
2. [Point à examiner]
3. Divers

## Informations générales, situation ou contexte
Présenter le contexte, les informations communiquées et les objectifs de la séance.

## Principaux échanges
Résumer les interventions et les points examinés en suivant l’ordre du jour.

## Principales conclusions et décisions
- [Conclusion ou décision, avec son contexte]

## Recommandations et actions
| Action attendue | Responsable | Échéance |
| --- | --- | --- |
| [Action] | [Nom ou structure] | [Date] |

## Clôture
Heure de clôture : [heure]. Prochaine séance : [date ou à préciser].

Fait à [ville], le [date]

Nom, prénom et signature du participant : [à compléter]`
  },
  {
    name: 'Rapport de session ministérielle — format CASEM',
    document_type: 'CASEM_SOLENNEL',
    description: `# Rapport de session ministérielle

## Page de garde
Ministère : [nom]
Session : [numéro et année]
Thème : [thème de la session]
Date et lieu : [date et lieu]

## Introduction
Rappeler la date, le lieu, la présidence, le thème, les objectifs et les participants. Annoncer les principales parties du rapport.

## Cérémonie d’ouverture
Résumer le mot d’ouverture, les objectifs de la session et les orientations données.

## Communications et présentations
Pour chaque présentation, préciser le thème, l’intervenant, les constats, les difficultés et les pistes proposées.

## Échanges
Présenter les questions et observations des participants, les réponses apportées et les points renvoyés à une concertation ultérieure.

## Décisions et recommandations
| N° | Décision ou recommandation | Responsable | Échéance / suivi |
| --- | --- | --- | --- |
| 1 | [Texte] | [Structure] | [Date ou modalité] |

## Cérémonie de clôture
Résumer les orientations finales et indiquer l’heure de clôture.

## Annexes
Joindre, selon le besoin, le programme, la liste de présence, les présentations, les discours et les documents de référence.`
  },
  {
    name: 'Rapport de collecte et de validation des amendements',
    document_type: 'RAPPORT_AMENDEMENTS',
    description: `# Rapport des amendements recueillis

## Informations sur les sessions
- Sujet / plateforme concernée : [nom]
- Sessions de présentation : [dates, lieux et nombre]
- Présidence et rapporteur : [noms et fonctions]
- Participants et structures représentées : [liste ou annexe]

## Contexte et objectifs
Présenter le document ou le service examiné, les objectifs des sessions et la méthode de collecte des observations.

## Synthèse des amendements
| N° | Partie ou fonctionnalité | Observation / difficulté | Amendement proposé | Décision | Justification / suite |
| --- | --- | --- | --- | --- | --- |
| 1 | [Section] | [Constat] | [Proposition] | [Retenu / rejeté / à étudier] | [Motif, responsable ou échéance] |

## Points retenus
Regrouper les amendements validés et préciser leur ordre de priorité et les responsables de leur mise en œuvre.

## Points à approfondir
Lister les propositions différées, les compléments attendus et la prochaine étape de validation.

## Conclusion
Résumer les suites convenues et les modalités de restitution aux participants.

Fait à [ville], le [date]
Présidence : [nom et signature]
Rapporteur : [nom et signature]

Annexes : feuilles de présence, supports présentés et contributions écrites.`
  }
];
const templateProvisioningByOrg = new Map<string, Promise<void>>();

async function ensureMinistryDefaultTemplates(context: TenantContext): Promise<void> {
  const existingProvision = templateProvisioningByOrg.get(context.orgId);
  if (existingProvision) return existingProvision;

  const provision = (async () => {
    const repo = getMeetingRepository();
    const existing = await repo.listTemplates(context, true);
    for (const definition of ministryDefaultTemplates) {
      if (existing.some(template => template.name === definition.name)) continue;
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${definition.document_type.toLowerCase()}_ministeriel.md`,
        content: Buffer.from(definition.description, 'utf8'),
        mimeType: 'text/markdown'
      });
      try {
        await repo.createTemplate(context, {
          ...definition,
          storage_url: saved.storageUrl,
          storage_key: saved.key,
          mime_type: 'text/markdown',
          active: true,
          version: 1
        });
      } catch (error) {
        await storageProvider.delete(saved.key).catch(() => { });
        throw error;
      }
    }
  })();

  templateProvisioningByOrg.set(context.orgId, provision);
  try {
    await provision;
  } finally {
    if (templateProvisioningByOrg.get(context.orgId) === provision) {
      templateProvisioningByOrg.delete(context.orgId);
    }
  }
}

// Tests may mount app directly; normal startup awaits database readiness before listening.
if (process.env.NODE_ENV === 'test') {
  void initDatabaseRepository().catch(err => console.warn('[REUNItool Database] Init failed:', err));
}

const tmpUploadDir = path.join(config.dataDir, 'tmp');
const uploadsDir = path.join(config.dataDir, 'uploads');
fs.mkdirSync(tmpUploadDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

// In-memory rate limiting for login attempts (5 attempts / 15 minutes per IP + normalized email)
interface LoginAttempt {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, LoginAttempt>();

function checkLoginRateLimit(ip: string, email: string): boolean {
  const key = `${ip}:${email.toLowerCase().trim()}`;
  const now = Date.now();
  const record = loginAttempts.get(key);
  if (!record || now > record.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (record.count >= 5) {
    return false;
  }
  record.count += 1;
  return true;
}

function resetLoginRateLimit(ip: string, email: string) {
  const key = `${ip}:${email.toLowerCase().trim()}`;
  loginAttempts.delete(key);
}

// In-memory rate limiting for extension pairing redemption (10 attempts / 15 minutes per IP)
const pairingAttempts = new Map<string, LoginAttempt>();

function checkPairingRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = pairingAttempts.get(ip);
  if (!record || now > record.resetAt) {
    pairingAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (record.count >= 10) {
    return false;
  }
  record.count += 1;
  return true;
}

function resetPairingRateLimit(ip: string) {
  pairingAttempts.delete(ip);
}

// Security headers middleware
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), interest-cohort=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; media-src 'self' blob: https:; connect-src 'self' ws: wss: https:; frame-ancestors 'none';"
  );
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// API responses can contain tenant data, including authentication errors and downloads.
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Strict CORS middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isDev = process.env.NODE_ENV !== 'production';

  let allowOrigin: string | null = null;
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
      const allowed = new Set(
        [config.publicAppUrl, ...config.allowedExtensionOrigins].filter(Boolean)
      );
      if (allowed.has(origin)) {
        allowOrigin = origin;
      }
    }
  }

  if (allowOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Reunitool-Token, X-Webhook-Secret');
  }

  if (req.method === 'OPTIONS') {
    if (origin && !allowOrigin && !isDev) {
      return res.status(403).json({ error: 'Origine CORS non autorisée' });
    }
    return res.sendStatus(204);
  }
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
 *  2. Stateful HttpOnly session cookie (name selected by the deployment)
 * NEVER trusts spoofed tenant headers from the client.
 */
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  void resolveAuthentication(req, res, next).catch(err => {
    console.error('[REUNItool Authentication Service Failure]', err);
    if (!res.headersSent) res.status(503).json({ error: 'Service temporairement indisponible' });
  });
}

async function resolveAuthentication(req: express.Request, res: express.Response, next: express.NextFunction) {
  // 1. Chrome extension token header
  const tokenHeader = req.headers['x-reunitool-token'] as string | undefined;
  if (tokenHeader) {
    const valid = await tokenStore.validate(tokenHeader);
    if (!valid) {
      return res.status(401).json({ error: 'Token de jumelage extension invalide ou expiré' });
    }
    const repo = getMeetingRepository();
    const user = await repo.getUserById(valid.userId);
    if (!user || user.actif !== true) {
      return res.status(401).json({ error: 'Compte désactivé ou utilisateur introuvable' });
    }
    // Strict tenant consistency: token org must match user org
    if (valid.orgId && valid.orgId !== user.organisation_id) {
      await repo.addAuditEvent({ orgId: user.organisation_id, userId: user.id, role: user.role }, {
        reunion_id: null,
        type_action: 'extension_pairing_failed',
        description: 'Échec d\'authentification extension : incohérence de rattachement organisationnel',
        details: { token_org: valid.orgId, user_org: user.organisation_id }
      }).catch(() => { });
      return res.status(401).json({ error: 'Incohérence de rattachement organisationnel' });
    }

    req.user = user;
    req.tenantContext = {
      orgId: user.organisation_id,
      userId: user.id,
      role: user.role
    };
    return next();
  }

  // 2. Stateful Cookie Session
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookie.parseCookie(cookieHeader);
    const rawToken = cookies[sessionCookieName];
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

  // 3. Dev bypass ONLY if explicitly allowed via ALLOW_DEV_AUTH_BYPASS=true and not in production
  const allowDevBypass = process.env.ALLOW_DEV_AUTH_BYPASS !== undefined
    ? process.env.ALLOW_DEV_AUTH_BYPASS === 'true'
    : config.allowDevAuthBypass === true;
  if (process.env.NODE_ENV !== 'production' && allowDevBypass) {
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

/** Materialise a private reference only for the authenticated tenant's chosen template. */
async function storedTemplateFile(template: { storage_key?: string; storage_url: string; name: string; mime_type?: string }, directory: string): Promise<ForwardFile> {
  const stream = await storageProvider.getStream(template.storage_key || template.storage_url);
  if (!stream) throw new HttpError(404, 'TEMPLATE_FILE_NOT_FOUND', 'La référence du modèle est introuvable.');
  const localPath = path.join(directory, crypto.randomUUID());
  await pipeline(stream, fs.createWriteStream(localPath));
  const mimeType = template.mime_type || 'application/octet-stream';
  const ext = mimeType === 'application/pdf' ? 'pdf' : mimeType === 'text/markdown' ? 'md' : mimeType === 'application/msword' ? 'doc' : 'docx';
  return { path: localPath, mimeType, filename: `${template.name}.${ext}` };
}

/**
 * Public Health Endpoint
 */
app.get('/api/health', async (_req, res) => {
  const dbHealthy = await checkDatabaseHealth();
  const unavailable = process.env.NODE_ENV === 'production' && !dbHealthy;
  return res.status(unavailable ? 503 : 200).json({
    server: unavailable ? 'unavailable' : 'ok',
    database: dbHealthy ? 'ok' : unavailable ? 'unavailable' : 'fallback',
    n8n_configured: Boolean(config.n8nWebhookUrl),
    callback_secret_configured: Boolean(config.n8nCallbackSecret)
  });
});

/* ========================================================================== */
/* AUTHENTICATION & REGISTRATION ENDPOINTS                                    */
/* ========================================================================== */

app.post('/api/auth/register-org', async (req, res) => {
  const {
    org_nom,
    org_sigle,
    org_secteur,
    structure_nom,
    structure_sigle,
    nom,
    prenom,
    email,
    password
  } = req.body;

  if (!org_nom || !org_sigle || !nom || !prenom || !email || !password) {
    return res.status(400).json({ error: 'Tous les champs obligatoires doivent être renseignés' });
  }

  if (typeof password !== 'string' || password.length < 12) {
    return res.status(400).json({ error: 'Le mot de passe doit comporter au moins 12 caractères' });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Format d\'adresse email invalide' });
  }

  try {
    const repo = getMeetingRepository();
    const existing = await repo.findUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'Un compte avec cette adresse email existe déjà' });
    }

    // 1. Create Organisation
    const org = await repo.createOrganisation({
      nom: String(org_nom).trim(),
      sigle: String(org_sigle).trim().toUpperCase(),
      secteur: org_secteur ? String(org_secteur).trim() : 'Administration publique'
    });

    // A structure is optional; an institution must define its own organisation chart.
    const structName = structure_nom?.trim();
    const structSigle = structure_sigle?.trim() || undefined;
    const tempContext: TenantContext = {
      orgId: org.id,
      userId: '',
      role: 'directeur_cabinet'
    };
    const structure = structName ? await repo.createStructure(tempContext, {
      nom: structName,
      sigle: structSigle,
      description: 'Structure renseignée à l’inscription'
    }) : null;

    // 3. Hash password and create initial administrator
    const passwordHash = await argon2.hash(password);
    const user = await repo.createUser({
      organisation_id: org.id,
      structure_id: structure?.id || null,
      nom: String(nom).trim(),
      prenom: String(prenom).trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      role: 'directeur_cabinet'
    });

    await ensureMinistryDefaultTemplates({ orgId: org.id, userId: user.id, role: user.role })
      .catch(error => console.warn('[REUNItool Templates] Default models will be provisioned on first access:', error));

    // 4. Create Session and authenticate immediately
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    await repo.createSession(user.id, tokenHash, expiresAt);

    await repo.addAuditEvent({ orgId: org.id, userId: user.id, role: user.role }, {
      reunion_id: null,
      type_action: 'user_created',
      description: `Organisation ${org.nom} (${org.sigle}) inscrite avec l'administrateur ${user.prenom} ${user.nom}`,
      details: { org_id: org.id, user_id: user.id }
    }).catch(() => { });

    const isSecure = process.env.NODE_ENV === 'production';
    const cookieSerialized = cookie.stringifySetCookie({
      name: sessionCookieName,
      value: rawToken,
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 72 * 3600
    });
    res.setHeader('Set-Cookie', cookieSerialized);

    return res.status(201).json({
      success: true,
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        organisation_id: org.id,
        organisation_nom: org.nom,
        organisation_sigle: org.sigle,
        structure_id: structure?.id || null,
        structure_nom: structure?.nom || null
      },
      organisation: org,
      structure
    });
  } catch (err: any) {
    console.error('[REUNItool Register Org Error]', err);
    return res.status(500).json({ error: 'Erreur lors de la création de l\'organisation' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis' });
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkLoginRateLimit(clientIp, email)) {
    return res.status(429).json({ error: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.' });
  }

  try {
    const repo = getMeetingRepository();
    const user = await repo.findUserByEmail(email);
    if (!user || !user.actif || !user.password_hash) {
      await repo.addAuditEvent({ orgId: config.defaultTenantOrgId, userId: '', role: 'agent' }, {
        reunion_id: null,
        type_action: 'login_failed',
        description: `Échec de connexion : identifiants invalides pour ${email}`,
        details: { ip: clientIp, email }
      }).catch(() => { });
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const validPassword = await argon2.verify(user.password_hash, password);
    if (!validPassword) {
      await repo.addAuditEvent({ orgId: user.organisation_id, userId: user.id, role: user.role }, {
        reunion_id: null,
        type_action: 'login_failed',
        description: `Échec de connexion : mot de passe incorrect pour ${email}`,
        utilisateur_nom: `${user.prenom} ${user.nom}`,
        details: { ip: clientIp, email }
      }).catch(() => { });
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    resetLoginRateLimit(clientIp, email);

    const organisation = await repo.getOrganisation(user.organisation_id);

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 3600 * 1000).toISOString();

    await repo.createSession(user.id, tokenHash, expiresAt);

    await repo.addAuditEvent({ orgId: user.organisation_id, userId: user.id, role: user.role }, {
      reunion_id: null,
      type_action: 'login_success',
      description: `Connexion réussie pour ${user.prenom} ${user.nom}`,
      utilisateur_nom: `${user.prenom} ${user.nom}`,
      details: { ip: clientIp }
    }).catch(() => { });

    const isSecure = process.env.NODE_ENV === 'production';
    const cookieSerialized = cookie.stringifySetCookie({
      name: sessionCookieName,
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
        organisation_id: user.organisation_id,
        organisation_nom: organisation?.nom,
        organisation_sigle: organisation?.sigle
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
    const rawToken = cookies[sessionCookieName];
    if (rawToken) {
      const tokenHash = sha256(rawToken);
      const repo = getMeetingRepository();
      const sessionResult = await repo.getSessionWithUser(tokenHash).catch(() => null);
      if (sessionResult) {
        await repo.addAuditEvent(
          { orgId: sessionResult.user.organisation_id, userId: sessionResult.user.id, role: sessionResult.user.role },
          {
            reunion_id: null,
            type_action: 'logout',
            description: `Déconnexion de ${sessionResult.user.prenom} ${sessionResult.user.nom}`,
            utilisateur_nom: `${sessionResult.user.prenom} ${sessionResult.user.nom}`
          }
        ).catch(() => { });
      }
      await repo.deleteSession(tokenHash).catch(() => { });
    }
  }

  const cookieSerialized = cookie.stringifySetCookie({
    name: sessionCookieName,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  res.setHeader('Set-Cookie', cookieSerialized);

  return res.json({ success: true, message: 'Déconnecté' });
});

app.post('/api/auth/change-password', authenticate, async (req, res) => {
  const { old_password, new_password } = req.body;
  if (!new_password || typeof new_password !== 'string' || new_password.length < 12) {
    return res.status(400).json({ error: 'Le nouveau mot de passe doit comporter au moins 12 caractères' });
  }

  try {
    const repo = getMeetingRepository();
    const user = req.user || (await repo.getUserById(req.tenantContext.userId || ''));
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });

    if (user.password_hash) {
      if (!old_password) {
        return res.status(400).json({ error: 'Ancien mot de passe requis' });
      }
      const valid = await argon2.verify(user.password_hash, old_password);
      if (!valid) {
        return res.status(401).json({ error: 'Ancien mot de passe incorrect' });
      }
    }

    const newHash = await argon2.hash(new_password);
    await repo.updateUserPassword(user.id, newHash);
    await repo.revokeUserSessions(user.id);

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'password_changed',
      description: `Mot de passe modifié pour ${user.prenom} ${user.nom}`,
      utilisateur_nom: `${user.prenom} ${user.nom}`,
      details: { user_id: user.id }
    }).catch(() => { });

    return res.json({ success: true, message: 'Mot de passe mis à jour avec succès' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const user = req.user || (await repo.getUserById(req.tenantContext.userId));
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }
    const org = await repo.getOrganisation(user.organisation_id);

    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        organisation_id: user.organisation_id,
        organisation_nom: org?.nom,
        organisation_sigle: org?.sigle,
        structure_id: user.structure_id,
        structure_nom: user.structure_nom
      },
      tenant: req.tenantContext,
      capabilities: ROLE_CAPABILITIES[user.role] || []
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

/* ========================================================================== */
/* STRUCTURES & DEPARTMENTS MANAGEMENT                                        */
/* ========================================================================== */

app.get('/api/structures', authenticate, async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const structures = await repo.listStructures(req.tenantContext);
    return res.json({ structures });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/structures', authenticate, requireCap('user.manage'), async (req, res) => {
  const { nom, sigle, description, parent_id } = req.body;
  if (!nom || typeof nom !== 'string' || !nom.trim()) {
    return res.status(400).json({ error: 'Le nom de la structure est requis' });
  }

  try {
    const repo = getMeetingRepository();
    const structure = await repo.createStructure(req.tenantContext, {
      nom: nom.trim(),
      sigle: sigle ? String(sigle).trim().toUpperCase() : undefined,
      description: description ? String(description).trim() : undefined,
      parent_id: parent_id || null
    });
    return res.status(201).json({ structure });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/structures/:id', authenticate, requireCap('user.manage'), async (req, res) => {
  const { id } = req.params;
  const { nom, sigle, description, actif } = req.body;

  try {
    const repo = getMeetingRepository();
    const updated = await repo.updateStructure(req.tenantContext, id, {
      nom,
      sigle,
      description,
      actif
    });
    if (!updated) {
      return res.status(404).json({ error: 'Structure introuvable' });
    }
    return res.json({ structure: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.delete('/api/structures/:id', authenticate, requireCap('user.manage'), async (req, res) => {
  const { id } = req.params;
  try {
    const repo = getMeetingRepository();
    const ok = await repo.deleteStructure(req.tenantContext, id);
    if (!ok) {
      return res.status(404).json({ error: 'Structure introuvable' });
    }
    return res.json({ success: true });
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
  const { nom, prenom, email, password, role, structure_id } = req.body;
  if (!nom || !prenom || !email || !password || !role) {
    return res.status(400).json({ error: 'Tous les champs sont requis' });
  }
  if (!['agent', 'charge_mission', 'directeur_cabinet', 'super_admin'].includes(role)) {
    return res.status(400).json({ error: 'Le rôle sélectionné est invalide.' });
  }
  if (role === 'super_admin' && req.tenantContext.role !== 'super_admin') {
    return res.status(403).json({ error: 'Seul un super administrateur peut attribuer ce rôle.' });
  }

  try {
    const repo = getMeetingRepository();
    if (structure_id) {
      if (typeof structure_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(structure_id)) {
        return res.status(400).json({ error: 'Sélectionnez une structure de votre organisation.' });
      }
      const structure = await repo.getStructure(req.tenantContext, structure_id);
      if (!structure || !structure.actif) return res.status(400).json({ error: 'Cette structure est indisponible pour votre organisation.' });
    }
    const existing = await repo.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé' });
    }

    const passwordHash = await argon2.hash(password);
    const created = await repo.createUser({
      organisation_id: req.tenantContext.orgId,
      structure_id: structure_id || null,
      nom,
      prenom,
      email,
      password_hash: passwordHash,
      role
    });

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'user_created',
      description: `Utilisateur ${prenom} ${nom} (${email}) créé avec rôle ${role}`,
      details: { created_user_id: created.id, role, structure_id }
    }).catch(() => { });

    return res.status(201).json({
      user: {
        id: created.id,
        nom: created.nom,
        prenom: created.prenom,
        email: created.email,
        role: created.role,
        actif: created.actif,
        structure_id: created.structure_id,
        structure_nom: created.structure_nom
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/users/:id/status', authenticate, requireCap('user.manage'), async (req, res) => {
  const { id } = req.params;
  const actif = Boolean(req.body.actif);
  try {
    const repo = getMeetingRepository();
    const ok = await repo.updateUserStatus(req.tenantContext, id, actif);
    if (!ok) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    if (!actif) {
      // Disabling user immediately revokes all active sessions & extension tokens
      await repo.revokeUserSessions(id);
      tokenStore.revokeTokensForUser(id);
      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: null,
        type_action: 'user_disabled',
        description: `Compte utilisateur ${id} désactivé et sessions révoquées`,
        details: { target_user_id: id }
      }).catch(() => { });
    }

    return res.json({ success: ok, actif });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/users/:id/revoke-sessions', authenticate, requireCap('user.manage'), async (req, res) => {
  const { id } = req.params;
  try {
    const repo = getMeetingRepository();
    await repo.revokeUserSessions(id);
    tokenStore.revokeTokensForUser(id);
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'session_revoked',
      description: `Toutes les sessions de l'utilisateur ${id} ont été révoquées`,
      details: { target_user_id: id }
    }).catch(() => { });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/users/:id/role', authenticate, requireCap('user.manage'), async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  if (!role || !ROLE_CAPABILITIES[role as UserRole]) {
    return res.status(400).json({ error: 'Rôle invalide' });
  }

  try {
    const repo = getMeetingRepository();
    const ok = await repo.updateUserRole(req.tenantContext, id, role as UserRole);
    if (!ok) return res.status(404).json({ error: 'Utilisateur introuvable' });

    // Revoke sessions & extension tokens to apply new role permissions immediately
    await repo.revokeUserSessions(id);
    tokenStore.revokeTokensForUser(id);

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'role_changed',
      description: `Rôle de l'utilisateur ${id} mis à jour : ${role}`,
      details: { target_user_id: id, new_role: role }
    }).catch(() => { });

    return res.json({ success: true, role });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/organisations/current', authenticate, async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const org = await repo.getOrganisation(req.tenantContext.orgId);
    if (!org) return res.status(404).json({ error: 'Organisation introuvable' });
    return res.json({ organisation: org });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/organisations/current/retention', authenticate, requireCap('user.manage'), async (req, res) => {
  const { audio_retention_days } = req.body;
  if (typeof audio_retention_days !== 'number' || audio_retention_days < 1) {
    return res.status(400).json({ error: 'La durée de rétention en jours doit être un entier positif' });
  }
  try {
    const repo = getMeetingRepository();
    const ok = await repo.updateOrganisationRetention(req.tenantContext.orgId, audio_retention_days);
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'retention_changed',
      description: `Durée de rétention audio mise à jour : ${audio_retention_days} jours`,
      details: { audio_retention_days }
    }).catch(() => { });
    return res.json({ success: ok, audio_retention_days });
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
    if (can(req.tenantContext, 'template.manage')) {
      await ensureMinistryDefaultTemplates(req.tenantContext);
    }
    const includeInactive = req.query.include_inactive === 'true';
    if (includeInactive && !can(req.tenantContext, 'template.manage')) {
      return res.status(403).json({ error: 'Permission refusée : gestion des modèles requise' });
    }
    const templates = (await repo.listTemplates(req.tenantContext, includeInactive)).map(template => ({
      ...template,
      is_default: ministryDefaultTemplates.some(definition => definition.name === template.name)
    }));
    return res.json({ templates });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/templates', authenticate, requireCap('template.manage'), (req, res, next) => {
  uploadAttachment.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.message || 'Erreur upload fichier' });
    next();
  });
}, async (req, res) => {
  const name = req.body.nom || req.body.name;
  if (req.file && !['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(req.file.mimetype.toLowerCase())) {
    fs.rmSync(req.file.path, { force: true });
    return res.status(400).json({ error: 'Importez un document Word ou PDF comme référence.' });
  }
  if (!name) {
    if (req.file) fs.rmSync(req.file.path, { force: true });
    return res.status(400).json({ error: 'Le nom du gabarit est requis' });
  }

  try {
    let createdKey: string | null = null;
    let storageUrl = req.body.storage_url;
    let mimeType = req.file?.mimetype || req.body.mime_type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (req.file) {
      const content = fs.readFileSync(req.file.path);
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${Date.now()}_${path.basename(req.file.originalname)}`,
        content,
        mimeType
      });
      fs.rmSync(req.file.path, { force: true });
      storageUrl = saved.storageUrl;
      createdKey = saved.key;
    } else if (req.body.file_base64) {
      const content = Buffer.from(req.body.file_base64, 'base64');
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${Date.now()}_template.docx`,
        content,
        mimeType
      });
      storageUrl = saved.storageUrl;
      createdKey = saved.key;
    } else if (!storageUrl) {
      // Auto-generate a starter template artifact in server storage so no client spoofing is allowed
      const starterContent = Buffer.from(req.body.contenu_markdown || `# ${name}\n\nModèle officiel ministériel.`);
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${Date.now()}_starter_template.md`,
        content: starterContent,
        mimeType: 'text/markdown'
      });
      storageUrl = saved.storageUrl;
      createdKey = saved.key;
      mimeType = 'text/markdown';
    }

    const repo = getMeetingRepository();
    let template;
    try {
      template = await repo.createTemplate(req.tenantContext, {
        name,
        description: req.body.description || req.body.contenu_markdown,
        document_type: req.body.document_type || req.body.type_reunion || 'REUNION_STANDARD',
        storage_url: storageUrl,
        storage_key: createdKey || storageUrl,
        mime_type: mimeType,
        active: req.body.active !== undefined ? Boolean(req.body.active) : true,
        version: 1
      });
    } catch (dbErr) {
      if (createdKey) {
        await storageProvider.delete(createdKey).catch(() => { });
      }
      throw dbErr;
    }

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'template_changed',
      description: `Modèle de document "${name}" (v1) créé avec succès`,
      details: { template_id: template.id, storage_url: storageUrl, storage_key: createdKey || storageUrl }
    }).catch(() => { });

    return res.status(201).json({ template });
  } catch (err: any) {
    if (req.file) fs.rmSync(req.file.path, { force: true });
    return res.status(500).json({ error: err?.message });
  }
});

app.post('/api/templates/:id/versions', authenticate, requireCap('template.manage'), (req, res, next) => {
  uploadAttachment.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.message || 'Erreur upload fichier' });
    next();
  });
}, async (req, res) => {
  const file = req.file;
  if (!file && !req.body.file_base64) {
    return res.status(400).json({ error: 'Fichier DOCX requis pour créer une nouvelle version' });
  }
  if (file && !['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.mimetype.toLowerCase())) {
    fs.rmSync(file.path, { force: true });
    return res.status(400).json({ error: 'Importez un document Word ou PDF comme référence.' });
  }
  let savedKey: string | null = null;
  try {
    const repo = getMeetingRepository();
    const current = await repo.getTemplate(req.tenantContext, req.params.id);
    if (!current) {
      if (file) fs.rmSync(file.path, { force: true });
      return res.status(404).json({ error: 'Modèle introuvable' });
    }
    if (!current.active) {
      if (file) fs.rmSync(file.path, { force: true });
      return res.status(409).json({ error: 'Ce modèle est désactivé et ne peut plus être modifié.' });
    }
    const content = file ? fs.readFileSync(file.path) : Buffer.from(req.body.file_base64, 'base64');
    const saved = await storageProvider.save({
      directory: 'templates',
      filename: `${Date.now()}_${file ? path.basename(file.originalname) : 'template.docx'}`,
      content,
      mimeType: file ? file.mimetype : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    if (file) fs.rmSync(file.path, { force: true });
    savedKey = saved.key;

    let updated;
    try {
      updated = await repo.createTemplateVersion(req.tenantContext, req.params.id, {
        storage_url: saved.storageUrl,
        storage_key: saved.key,
        mime_type: file?.mimetype
      });
    } catch (dbErr) {
      if (savedKey) {
        await storageProvider.delete(savedKey).catch(() => { });
      }
      throw dbErr;
    }

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'template_changed',
      description: `Nouvelle version v${updated.version} téléversée pour le modèle "${updated.name}"`,
      details: { template_id: updated.id, version: updated.version, storage_url: saved.storageUrl, storage_key: saved.key }
    }).catch(() => { });

    return res.status(201).json({ template: updated });
  } catch (err: any) {
    if (file) fs.rmSync(file.path, { force: true });
    return res.status(500).json({ error: err?.message });
  }
});

app.patch('/api/templates/:id', authenticate, requireCap('template.manage'), (req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  uploadAttachment.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.message || 'Erreur upload fichier' });
    next();
  });
}, async (req, res) => {
  const file = req.file;
  let savedReferenceKey: string | null = null;
  try {
    const repo = getMeetingRepository();
    const updates: { name?: string; description?: string; document_type?: string; active?: boolean; storage_url?: string; storage_key?: string; mime_type?: string; version?: number } = {};
    if (req.body.name !== undefined || req.body.nom !== undefined) {
      const name = req.body.name ?? req.body.nom;
      if (typeof name !== 'string' || !name.trim()) {
        if (file) fs.rmSync(file.path, { force: true });
        return res.status(400).json({ error: 'Le nom du modèle est requis' });
      }
      updates.name = name.trim();
    }
    if (req.body.description !== undefined || req.body.contenu_markdown !== undefined) {
      const description = req.body.description ?? req.body.contenu_markdown;
      if (typeof description !== 'string') {
        if (file) fs.rmSync(file.path, { force: true });
        return res.status(400).json({ error: 'Les consignes du modèle doivent être du texte' });
      }
      updates.description = description;
    }
    if (req.body.document_type !== undefined) {
      if (typeof req.body.document_type !== 'string' || !req.body.document_type.trim()) {
        if (file) fs.rmSync(file.path, { force: true });
        return res.status(400).json({ error: 'Le type de document est invalide' });
      }
      updates.document_type = req.body.document_type.trim();
    }
    if (req.body.active !== undefined) {
      if (typeof req.body.active !== 'boolean' && req.body.active !== 'true' && req.body.active !== 'false') {
        if (file) fs.rmSync(file.path, { force: true });
        return res.status(400).json({ error: 'Le statut du modèle est invalide' });
      }
      updates.active = req.body.active === true || req.body.active === 'true';
    }
    if (file && !['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.mimetype.toLowerCase())) {
      fs.rmSync(file.path, { force: true });
      return res.status(400).json({ error: 'Importez un document Word ou PDF comme référence.' });
    }
    if (!Object.keys(updates).length && !file) {
      return res.status(400).json({ error: 'Aucune modification à enregistrer' });
    }
    const current = await repo.getTemplate(req.tenantContext, req.params.id);
    if (!current) {
      if (file) fs.rmSync(file.path, { force: true });
      return res.status(404).json({ error: 'Modèle introuvable' });
    }
    if (!current.active && updates.active !== true) {
      if (file) fs.rmSync(file.path, { force: true });
      return res.status(409).json({ error: 'Ce modèle est désactivé. Réactivez-le avant de le modifier.' });
    }

    if (file) {
      const content = fs.readFileSync(file.path);
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${Date.now()}_${path.basename(file.originalname)}`,
        content,
        mimeType: file.mimetype
      });
      savedReferenceKey = saved.key;
      fs.rmSync(file.path, { force: true });
      updates.storage_url = saved.storageUrl;
      updates.storage_key = saved.key;
      updates.mime_type = file.mimetype;
      updates.version = (current.version || 1) + 1;
    } else if (
      current.mime_type === 'text/markdown' &&
      updates.description !== undefined &&
      updates.description !== current.description
    ) {
      const saved = await storageProvider.save({
        directory: 'templates',
        filename: `${Date.now()}_template.md`,
        content: Buffer.from(updates.description, 'utf8'),
        mimeType: 'text/markdown'
      });
      savedReferenceKey = saved.key;
      updates.storage_url = saved.storageUrl;
      updates.storage_key = saved.key;
      updates.mime_type = 'text/markdown';
      updates.version = (current.version || 1) + 1;
    }

    const updated = await repo.updateTemplate(req.tenantContext, req.params.id, updates);
    savedReferenceKey = null;
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'template_changed',
      description: `Modèle de document "${updated.name}" (v${updated.version}) modifié`,
      details: { template_id: updated.id, name: updated.name, version: updated.version }
    }).catch(() => { });
    return res.json({ template: updated });
  } catch (err: any) {
    if (file) fs.rmSync(file.path, { force: true });
    if (savedReferenceKey) await storageProvider.delete(savedReferenceKey).catch(() => { });
    return res.status(500).json({ error: err?.message });
  }
});

app.delete('/api/templates/:id', authenticate, requireCap('template.manage'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const current = await repo.getTemplate(req.tenantContext, req.params.id);
    if (!current) return res.status(404).json({ error: 'Modèle introuvable' });
    if (current.active) {
      const updated = await repo.updateTemplate(req.tenantContext, req.params.id, { active: false });
      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: null,
        type_action: 'template_changed',
        description: `Modèle de document "${updated.name}" désactivé`,
        details: { template_id: updated.id, active: false, version: updated.version }
      }).catch(() => { });
    }
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'La suppression du modèle a échoué' });
  }
});

app.get('/api/templates/:id/download', authenticate, requireCap('template.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const template = await repo.getTemplate(req.tenantContext, req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Modèle introuvable' });
    }

    const key = template.storage_key || template.storage_url;
    if (storageProvider.driver === 's3') {
      const signedUrl = await storageProvider.getSignedUrl(key, 900);
      return res.redirect(302, signedUrl);
    }

    res.setHeader('Content-Type', template.mime_type || 'application/octet-stream');
    const ext = template.mime_type === 'application/pdf' ? 'pdf' : template.mime_type === 'text/markdown' ? 'md' : template.mime_type === 'application/msword' ? 'doc' : 'docx';
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(template.name)}.${ext}"`);
    const stream = await storageProvider.getStream(key);
    if (!stream) {
      return res.status(404).json({ error: 'Contenu du modèle introuvable sur le stockage' });
    }
    return stream.pipe(res);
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

    const typeFichier = (req.body.type_fichier || (file.mimetype.startsWith('image/') ? 'photo_note' : 'document_reference')) as any;
    // Rule: inclure_ia is false by default for documents/agendas, true only for audio_source and photo_note
    const inclureIa = req.body.inclure_ia !== undefined
      ? (req.body.inclure_ia === 'true' || req.body.inclure_ia === true)
      : (typeFichier === 'audio_source' || typeFichier === 'photo_note');

    // Persist file via StorageProvider
    const fileContent = fs.readFileSync(file.path);
    const saved = await storageProvider.save({
      directory: 'attachments',
      filename: `${req.params.id}_${Date.now()}_${path.basename(file.originalname)}`,
      content: fileContent,
      mimeType: file.mimetype
    });
    fs.rmSync(file.path, { force: true });

    let attachment;
    try {
      attachment = await repo.addFichierSession(req.tenantContext, {
        reunion_id: meeting.reunion.id,
        type_fichier: typeFichier,
        nom_fichier: file.originalname,
        storage_url: saved.storageUrl,
        storage_key: saved.key,
        taille_octets: file.size,
        mime_type: file.mimetype,
        inclure_ia: inclureIa
      });
    } catch (dbErr) {
      await storageProvider.delete(saved.key).catch(() => { });
      throw dbErr;
    }

    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: meeting.reunion.id,
      type_action: 'attachment_added',
      description: `Pièce jointe "${file.originalname}" ajoutée (inclure dans l'IA: ${inclureIa ? 'Oui' : 'Non'})`,
      details: { filename: file.originalname, type: typeFichier, size: file.size, inclure_ia: inclureIa, storage_key: saved.key }
    }).catch(() => { });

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

// Download / stream file directly with access control
app.get('/api/meetings/:id/files/:fileId/download', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const file = await repo.getFichierSession(req.tenantContext, req.params.fileId);
    if (!file || file.reunion_id !== req.params.id) {
      return res.status(404).json({ error: 'Fichier introuvable' });
    }

    const key = file.storage_key || file.storage_url;
    if (storageProvider.driver === 's3') {
      const signedUrl = await storageProvider.getSignedUrl(key, 900);
      return res.redirect(302, signedUrl);
    }

    // Local storage driver: stream directly with Content-Disposition
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.nom_fichier)}"`);
    const stream = await storageProvider.getStream(key);
    if (!stream) {
      return res.status(404).json({ error: 'Contenu du fichier introuvable sur le stockage' });
    }
    return stream.pipe(res);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Alias for general file download
app.get('/api/files/:fileId/download', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const file = await repo.getFichierSession(req.tenantContext, req.params.fileId);
    if (!file) {
      return res.status(404).json({ error: 'Fichier introuvable' });
    }

    const key = file.storage_key || file.storage_url;
    if (storageProvider.driver === 's3') {
      const signedUrl = await storageProvider.getSignedUrl(key, 900);
      return res.redirect(302, signedUrl);
    }

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.nom_fichier)}"`);
    const stream = await storageProvider.getStream(key);
    if (!stream) {
      return res.status(404).json({ error: 'Contenu du fichier introuvable sur le stockage' });
    }
    return stream.pipe(res);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.get('/api/meetings/:id/files/:fileId', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const file = await repo.getFichierSession(req.tenantContext, req.params.fileId);
    if (!file || file.reunion_id !== req.params.id) {
      return res.status(404).json({ error: 'Fichier introuvable' });
    }

    const key = file.storage_key || file.storage_url;
    if (storageProvider.driver === 's3') {
      const signedUrl = await storageProvider.getSignedUrl(key, 900);
      return res.redirect(302, signedUrl);
    }

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.nom_fichier)}"`);

    const stream = await storageProvider.getStream(key);
    if (!stream) {
      return res.status(404).json({ error: 'Contenu du fichier introuvable sur le stockage' });
    }
    return stream.pipe(res);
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
    }).catch(() => { });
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
      }).catch(() => { });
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
  let templateDirectory: string | undefined;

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

    let selectedTemplate;
    if (req.body.document_template_id) {
      const id = req.body.document_template_id;
      if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(400).json({ error: 'Sélectionnez un modèle enregistré par votre organisation.' });
      }
      selectedTemplate = await repo.getTemplate(tenantContext, id);
      if (!selectedTemplate || !selectedTemplate.active) {
        files.forEach(f => fs.rmSync(f.path, { force: true }));
        return res.status(400).json({ error: 'Le modèle choisi est indisponible pour votre organisation.' });
      }
    }
    const title = req.body.titre_reunion || req.body.title || 'Séance de travail';
    const platform = req.body.platform || 'other';
    const typeCanal = req.body.type_canal || (req.body.source === 'magnetophone_web' ? 'magnetophone_web' : ['web_upload', 'manual_import'].includes(req.body.source) ? 'import_fichier' : 'extension_chrome');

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
    }).catch(() => { });

    // 2. Persist media file as attachment if provided
    if (mediaFile) {
      const audioBuffer = fs.readFileSync(mediaFile.path);
      const savedAudio = await storageProvider.save({
        directory: 'audio',
        filename: `${reunion.id}_recording.${extensionForMime(mediaFile.mimetype) || 'webm'}`,
        content: audioBuffer,
        mimeType: mediaFile.mimetype
      });

      try {
        await repo.addFichierSession(tenantContext, {
          reunion_id: reunion.id,
          type_fichier: 'audio_source',
          nom_fichier: mediaFile.originalname || 'recording.webm',
          storage_url: savedAudio.storageUrl,
          storage_key: savedAudio.key,
          taille_octets: mediaFile.size,
          mime_type: mediaFile.mimetype,
          inclure_ia: true
        });
      } catch (dbErr) {
        await storageProvider.delete(savedAudio.key).catch(() => { });
        throw dbErr;
      }

      await repo.addAuditEvent(tenantContext, {
        reunion_id: reunion.id,
        type_action: 'audio_added',
        description: `Enregistrement audio téléversé (${(mediaFile.size / 1024 / 1024).toFixed(1)} Mo)`,
        details: { mime: mediaFile.mimetype, size: mediaFile.size, storage_url: savedAudio.storageUrl, storage_key: savedAudio.key }
      }).catch(() => { });
    }

    // Persist photo notes if provided
    for (const pf of photoFiles) {
      const photoBuffer = fs.readFileSync(pf.path);
      const savedPhoto = await storageProvider.save({
        directory: 'attachments',
        filename: `${reunion.id}_${Date.now()}_${path.basename(pf.originalname)}`,
        content: photoBuffer,
        mimeType: pf.mimetype
      });
      try {
        await repo.addFichierSession(tenantContext, {
          reunion_id: reunion.id,
          type_fichier: 'photo_note',
          nom_fichier: pf.originalname,
          storage_url: savedPhoto.storageUrl,
          storage_key: savedPhoto.key,
          taille_octets: pf.size,
          mime_type: pf.mimetype,
          inclure_ia: true
        });
      } catch (dbErr) {
        await storageProvider.delete(savedPhoto.key).catch(() => { });
        throw dbErr;
      }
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

        let referenceFile: ForwardFile | undefined;
        if (selectedTemplate) {
          templateDirectory = await fs.promises.mkdtemp(path.join(tmpUploadDir, 'template-'));
          referenceFile = await storedTemplateFile(selectedTemplate, templateDirectory);
        }
        await forwardToN8n(
          config,
          {
            session_id: reunion.id,
            meeting_id: req.body.meeting_id || reunion.id,
            organisation_nom: (await repo.getOrganisation(tenantContext.orgId))?.nom || '',
            titre_reunion: title,
            title,
            date_reunion: new Date(reunion.date_reunion).toISOString(),
            is_confidentiel: String(reunion.is_confidentiel),
            participants: JSON.stringify(participants),
            platform,
            capture_mode: 'audio',
            mime_type: mediaFile?.mimetype || '',
            template_name: selectedTemplate?.name,
            template_url: selectedTemplate && storageProvider.driver === 's3' ? await storageProvider.getSignedUrl(selectedTemplate.storage_key || selectedTemplate.storage_url, 900) : undefined,
            template_mime_type: selectedTemplate?.mime_type,
            template_description: selectedTemplate?.description || undefined,
            source: reunion.source,
            type_canal: typeCanal
          },
          forwardMediaFile,
          forwardPhotos,
          referenceFile
        );

        await repo.updateReunionStatus(tenantContext, reunion.id, 'TRAITEMENT_IA');

        await repo.addAuditEvent(tenantContext, {
          reunion_id: reunion.id,
          type_action: 'processing_started',
          description: 'Transmission au pipeline n8n effectuée avec succès',
          details: { platform, source: reunion.source }
        }).catch(() => { });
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
  } finally {
    if (templateDirectory) await fs.promises.rm(templateDirectory, { recursive: true, force: true });
  }
});

/**
 * POST /api/meetings/:id/process
 * Triggers n8n processing for an existing meeting, verifying audio existence and collecting files.
 */
app.post('/api/meetings/:id/process', authenticate, requireCap('meeting.create'), async (req, res) => {
  let processingDir: string | undefined;
  try {
    const repo = getMeetingRepository();
    const details = await repo.getReunion(req.tenantContext, req.params.id);
    if (!details) {
      return res.status(404).json({ error: 'Réunion introuvable' });
    }

    const { reunion, compte_rendu, files, template } = details;
    if (reunion.statut === 'VALIDE' || compte_rendu?.date_validation) {
      const error = new OfficialReportLockedError();
      return res.status(409).json({ error: error.message, code: error.code });
    }
    const audioAttachment = files.find(f => f.type_fichier === 'audio_source' || f.type_fichier === 'audio');

    // Strict validation: audio is required to launch AI processing
    if (!audioAttachment) {
      return res.status(400).json({
        error: 'Aucun enregistrement audio rattaché à cette réunion. Enregistrez ou déposez un fichier audio avant de lancer le traitement.'
      });
    }

    if (config.n8nWebhookUrl) {
      processingDir = await fs.promises.mkdtemp(path.join(tmpUploadDir, 'processing-'));
      const materialize = async (file: typeof audioAttachment): Promise<ForwardFile> => {
        const stream = await storageProvider.getStream(file.storage_key || file.storage_url);
        if (!stream) throw new HttpError(404, 'STORAGE_FILE_NOT_FOUND', `Contenu du fichier introuvable: ${file.nom_fichier}`);
        const localPath = path.join(processingDir!, crypto.randomUUID());
        await pipeline(stream, fs.createWriteStream(localPath));
        return { path: localPath, mimeType: file.mime_type || 'application/octet-stream', filename: file.nom_fichier };
      };
      const forwardMediaFile = await materialize(audioAttachment);
      const eligiblePhotos: ForwardFile[] = [];
      for (const file of files.filter(f => f.type_fichier === 'photo_note' && f.inclure_ia !== false)) {
        eligiblePhotos.push(await materialize(file));
      }

      const referenceFile = template ? await storedTemplateFile(template, processingDir) : undefined;
      await forwardToN8n(
        config,
        {
          session_id: reunion.id,
          meeting_id: reunion.external_meeting_id || reunion.id,
          organisation_nom: (await repo.getOrganisation(req.tenantContext.orgId))?.nom || '',
          titre_reunion: reunion.titre,
          title: reunion.titre,
          date_reunion: new Date(reunion.date_reunion).toISOString(),
          is_confidentiel: String(reunion.is_confidentiel),
          participants: JSON.stringify(reunion.participants),
          platform: reunion.platform,
          capture_mode: 'audio',
          template_name: template?.name,
          template_url: template && storageProvider.driver === 's3' ? await storageProvider.getSignedUrl(template.storage_key || template.storage_url, 900) : undefined,
          template_mime_type: template?.mime_type,
          template_description: template?.description || undefined,
          source: reunion.source,
          type_canal: reunion.type_canal
        },
        forwardMediaFile,
        eligiblePhotos,
        referenceFile
      );

      await repo.updateReunionStatus(req.tenantContext, reunion.id, 'TRAITEMENT_IA');

      await repo.addAuditEvent(req.tenantContext, {
        reunion_id: reunion.id,
        type_action: 'processing_started',
        description: 'Traitement IA initié par l\'utilisateur',
        details: { audio_file: audioAttachment.nom_fichier, template: template?.name }
      }).catch(() => { });
    }

    if (processingDir) {
      await fs.promises.rm(processingDir, { recursive: true, force: true });
      processingDir = undefined;
    }
    return res.json({
      success: true,
      session_id: reunion.id,
      statut: 'TRAITEMENT_IA',
      message: 'Traitement n8n initié'
    });
  } catch (err: any) {
    return res.status(err instanceof HttpError ? err.status : 500).json({ error: err?.message });
  } finally {
    if (processingDir) await fs.promises.rm(processingDir, { recursive: true, force: true });
  }
});

/* ========================================================================== */
/* n8n BIDIRECTIONAL CALLBACK                                                */
/* ========================================================================== */

const n8nCallbackHandler = async (req: express.Request, res: express.Response) => {
  const secretHeader = (req.headers['x-reunitool-callback-secret'] || req.headers['x-webhook-secret']) as string | undefined;

  if (process.env.NODE_ENV === 'production' && !config.n8nCallbackSecret) {
    return res.status(500).json({ error: 'Secret de callback non configuré sur le serveur de production' });
  }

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

    await repo.addAuditEvent({ orgId: result.orgId, userId: '', role: 'super_admin' }, {
      reunion_id: result.reunionId,
      type_action: 'ai_result_received',
      description: status === 'SUCCESS' ? 'Compte rendu structuré et actions reçus de l\'IA' : 'Échec du traitement IA',
      details: { status }
    }).catch(() => { });

    console.log(`[REUNItool Callback] Successfully processed callback for session ${session_id} (status: ${status})`);
    return res.json({
      success: true,
      session_id,
      reunion_id: result.reunionId,
      message: 'Compte rendu et tâches Kanban enregistrés en base'
    });
  } catch (err: any) {
    if (err instanceof OfficialReportLockedError) return res.status(409).json({ error: err.message, code: err.code });
    console.error(`[REUNItool Callback Error]`, err);
    if (err?.message?.includes('inconnu')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: err?.message || 'Erreur lors du traitement du callback' });
  }
};

app.post('/api/v1/n8n/callback', n8nCallbackHandler);
app.post('/api/meetings/process/callback', n8nCallbackHandler);

/* ========================================================================== */
/* DASHBOARD METRICS                                                          */
/* ========================================================================== */

app.get('/api/dashboard/metrics', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const metrics = await repo.getDashboardMetrics(req.tenantContext);
    return res.json(metrics);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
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

app.get('/api/meetings/:id/export', authenticate, requireCap('meeting.read'), async (req, res) => {
  try {
    const repo = getMeetingRepository();
    const details = await repo.getReunion(req.tenantContext, req.params.id);
    if (!details) {
      return res.status(404).json({ error: 'Réunion introuvable' });
    }

    const files = await repo.listFichiersSession(req.tenantContext, req.params.id);
    const auditEvents = await repo.listAuditEvents(req.tenantContext, req.params.id);

    const exportData = {
      reunion: details.reunion,
      compte_rendu: details.compte_rendu || null,
      actions: details.kanban || [],
      pieces_jointes: files || [],
      evenements_audit: auditEvents || [],
      export_genere_le: new Date().toISOString(),
      export_genere_par: req.tenantContext.userId
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="export_reunion_${details.reunion.id}.json"`);
    return res.json(exportData);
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
        date: new Date(reunion.date_reunion).toISOString().slice(0, 10),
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
        document_url: compte_rendu?.gdoc_url || compte_rendu?.docx_storage_url,
        created_at: reunion.created_at,
        source: reunion.source as any,
        capture_mode: 'audio',
        document_template_id: reunion.document_template_id,
        error_message: reunion.processing_error
      };

      return res.json({
        ...meeting,
        statut: reunion.statut,
        compte_rendu_version: compte_rendu?.version,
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
      }).catch(() => { });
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
    }).catch(() => { });

    return res.json({ success: true, compte_rendu: updatedCr });
  } catch (err: any) {
    if (err instanceof OfficialReportLockedError) return res.status(409).json({ error: err.message, code: err.code });
    if (err?.message?.includes('introuvable')) {
      return res.status(404).json({ error: err.message });
    }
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
    }).catch(() => { });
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

app.get('/api/audit', authenticate, requireCap('audit.read'), async (req, res) => {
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

app.post('/api/extension/pairing-code', authenticate, async (req, res) => {
  try {
    const result = await tokenStore.createPairingCode({
      orgId: req.tenantContext.orgId,
      userId: req.tenantContext.userId
    });
    const repo = getMeetingRepository();
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'extension_pairing_created',
      description: 'Code de jumelage extension généré',
      details: { expires_at: result.expiresAt }
    }).catch(() => { });
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Erreur lors de la génération du code de jumelage' });
  }
});

app.post('/api/extension/pair', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkPairingRateLimit(clientIp)) {
    return res.status(429).json({ error: 'Trop de tentatives de jumelage. Veuillez réessayer dans 15 minutes.' });
  }

  const { code, label } = req.body;
  if (!code) return res.status(400).json({ error: 'Code de jumelage requis' });

  try {
    const result = await tokenStore.redeemPairingCode(code, label || 'Chrome Extension');
    if (!result) {
      const repo = getMeetingRepository();
      await repo.addAuditEvent({ orgId: '', userId: '', role: 'super_admin' }, {
        reunion_id: null,
        type_action: 'extension_pairing_failed',
        description: 'Tentative de jumelage extension échouée (code invalide ou expiré)',
        details: { ip: clientIp }
      }).catch(() => { });
      return res.status(401).json({ error: 'Code de jumelage invalide ou expiré' });
    }

    resetPairingRateLimit(clientIp);

    const repo = getMeetingRepository();
    await repo.addAuditEvent({ orgId: result.record.orgId, userId: result.record.userId, role: 'agent' }, {
      reunion_id: null,
      type_action: 'extension_paired',
      description: `Extension jumelée avec succès (${label || 'Chrome Extension'})`,
      details: { tokenId: result.record.id, label: label || 'Chrome Extension' }
    }).catch(() => { });

    return res.json({ success: true, token: result.token });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Erreur lors du jumelage' });
  }
});

app.get('/api/extension/tokens', authenticate, async (req, res) => {
  try {
    const isOrgView = req.query.all === 'true' || req.query.scope === 'org';
    if (isOrgView && can(req.tenantContext, 'extension.manage')) {
      const tokens = await tokenStore.listForOrg(req.tenantContext);
      return res.json(tokens);
    }
    const tokens = await tokenStore.listForUser(req.tenantContext);
    return res.json(tokens);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

app.delete('/api/extension/tokens/:id', authenticate, async (req, res) => {
  try {
    const tokenId = req.params.id;
    let ok = false;
    if (can(req.tenantContext, 'extension.manage')) {
      ok = await tokenStore.revokeForOrg(req.tenantContext, tokenId);
    } else {
      ok = await tokenStore.revokeForUser(req.tenantContext, tokenId);
    }

    if (!ok) {
      return res.status(404).json({ error: 'Jeton introuvable ou non autorisé' });
    }

    const repo = getMeetingRepository();
    await repo.addAuditEvent(req.tenantContext, {
      reunion_id: null,
      type_action: 'extension_token_revoked',
      description: 'Jeton extension révoqué',
      details: { tokenId }
    }).catch(() => { });

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// All file downloads and media streams must pass through authenticated routes (/api/meetings/:id/files/:fileId/download or /api/files/:fileId/download).
// Public /uploads static exposure is strictly forbidden for confidential ministerial assets.

// Production static frontend serving
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

async function startServer() {
  validateProductionConfig(config);
  await initDatabaseRepository();
  const serverPort = config.port || 3001;
  app.listen(serverPort, '0.0.0.0', () => {
    console.log(`Reunitool server running on http://0.0.0.0:${serverPort}`);
    console.log(`n8n intake: ${config.n8nWebhookUrl ? 'configured' : 'missing'}`);
    console.log(`n8n callback: ${config.n8nCallbackSecret ? 'secured with secret' : 'open'}`);
    console.log(`Database: ${config.databaseUrl ? 'PostgreSQL' : 'in-memory / local fallback'}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  void startServer().catch(async err => {
    console.error('[REUNItool Startup Failure]', err);
    const { closeDatabasePool } = await import('./server/db/pool');
    await closeDatabasePool();
    process.exitCode = 1;
  });
}

export { app };
