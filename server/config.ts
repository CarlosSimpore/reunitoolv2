import path from 'node:path';

export interface ServerConfig {
  port: number;
  dataDir: string;
  distDir: string;
  databaseUrl?: string;
  n8nWebhookUrl?: string;
  n8nWebhookSecret?: string;
  n8nCallbackSecret?: string;
  n8nTimeoutMs: number;
  basicAuthUser?: string;
  basicAuthPassword?: string;
  defaultTenantOrgId: string;
  defaultTenantUserId: string;
  defaultTenantRole: 'super_admin' | 'directeur_cabinet' | 'charge_mission' | 'agent';
  /** Max size of a single multipart upload (web audio / extension audio / meeting attachments). */
  maxUploadBytes: number;
  /** Max size of one chunked batch. */
  maxBatchBytes: number;
  /** Allowed chrome-extension:// origins. In production, must be explicitly specified (no wildcard). */
  allowedExtensionOrigins: string[];
  /** Storage driver: 'local' in dev/test, 's3' in production */
  storageDriver: 'local' | 's3';
  storageBucket?: string;
  storageEndpoint?: string;
  storageAccessKey?: string;
  storageSecretKey?: string;
  storageRegion?: string;
  storageForcePathStyle?: boolean;
  publicAppUrl?: string;
  /** Firebase Hosting forwards only __session; existing deployments keep their original name. */
  sessionCookieName?: 'reunitool_session' | '__session';
  /** Dev auth bypass: only allowed when NODE_ENV !== 'production' AND ALLOW_DEV_AUTH_BYPASS=true */
  allowDevAuthBypass: boolean;
}

export function isPlaceholder(value?: string): boolean {
  return !value || value.includes('your-domain.com') || value.startsWith('your_');
}

function mb(value: string | undefined, fallbackMb: number): number {
  const n = Number(value);
  return (Number.isFinite(n) && n > 0 ? n : fallbackMb) * 1024 * 1024;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, cwd = process.cwd()): ServerConfig {
  const clean = (v?: string) => (isPlaceholder(v) ? undefined : v);
  const isProd = env.NODE_ENV === 'production';
  const rawOrigins = (env.EXTENSION_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const storageDriver = (env.STORAGE_DRIVER || (isProd ? 's3' : 'local')).toLowerCase() === 's3' ? 's3' : 'local';
  const sessionCookieName = env.SESSION_COOKIE_NAME || 'reunitool_session';
  if (sessionCookieName !== 'reunitool_session' && sessionCookieName !== '__session') {
    throw new Error('SESSION_COOKIE_NAME must be reunitool_session or __session');
  }

  return {
    port: Number(env.PORT) || 3001,
    dataDir: path.resolve(cwd, env.DATA_DIR || 'data'),
    distDir: path.resolve(cwd, 'dist'),
    databaseUrl: clean(env.DATABASE_URL),
    n8nWebhookUrl: clean(env.N8N_MEETING_WEBHOOK_URL),
    n8nWebhookSecret: clean(env.N8N_WEBHOOK_SECRET),
    n8nCallbackSecret: clean(env.N8N_CALLBACK_SECRET),
    n8nTimeoutMs: Number(env.N8N_TIMEOUT_MS) || 10 * 60 * 1000,
    basicAuthUser: env.BASIC_AUTH_USER || undefined,
    basicAuthPassword: env.BASIC_AUTH_PASSWORD || undefined,
    defaultTenantOrgId: env.DEFAULT_ORG_ID || '11111111-1111-1111-1111-111111111111',
    defaultTenantUserId: env.DEFAULT_USER_ID || '22222222-2222-2222-2222-222222222222',
    defaultTenantRole: (env.DEFAULT_USER_ROLE as any) || 'directeur_cabinet',
    maxUploadBytes: mb(env.MAX_UPLOAD_MB, 300),
    maxBatchBytes: mb(env.MAX_BATCH_MB, 25),
    allowedExtensionOrigins: rawOrigins,
    storageDriver,
    storageBucket: clean(env.STORAGE_BUCKET),
    storageEndpoint: clean(env.STORAGE_ENDPOINT),
    storageAccessKey: clean(env.STORAGE_ACCESS_KEY),
    storageSecretKey: clean(env.STORAGE_SECRET_KEY),
    storageRegion: clean(env.STORAGE_REGION) || 'eu-west-3',
    storageForcePathStyle: env.STORAGE_FORCE_PATH_STYLE !== 'false',
    publicAppUrl: clean(env.PUBLIC_APP_URL),
    sessionCookieName,
    allowDevAuthBypass: !isProd && env.ALLOW_DEV_AUTH_BYPASS === 'true'
  };
}

/**
 * Validates that all production invariants are satisfied.
 * Throws descriptive startup error if any required configuration is missing.
 */
export function validateProductionConfig(config: ServerConfig, env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;

  const errors: string[] = [];

  if (!config.databaseUrl) {
    errors.push('DATABASE_URL is missing (PostgreSQL is required in production)');
  }
  if (!config.n8nWebhookUrl) {
    errors.push('N8N_MEETING_WEBHOOK_URL is missing (n8n pipeline endpoint is required in production)');
  }
  if (!config.n8nWebhookSecret) {
    errors.push('N8N_WEBHOOK_SECRET is missing (outbound intake authentication is required in production)');
  }
  if (!config.n8nCallbackSecret) {
    errors.push('N8N_CALLBACK_SECRET is missing (inbound callback authentication is required in production)');
  }
  const appUrl = config.publicAppUrl || env.PUBLIC_APP_URL;
  if (!appUrl) {
    errors.push('PUBLIC_APP_URL is missing (public application URL is required in production)');
  } else if (!appUrl.startsWith('https://')) {
    errors.push('PUBLIC_APP_URL must use https:// in production (http:// is prohibited)');
  }
  if (config.storageDriver === 'local') {
    errors.push('STORAGE_DRIVER=local is not permitted in production. Must configure STORAGE_DRIVER=s3 with valid S3/MinIO bucket');
  } else if (config.storageDriver === 's3') {
    if (!config.storageBucket) {
      errors.push('STORAGE_BUCKET is required when STORAGE_DRIVER=s3');
    }
    if (!config.storageAccessKey) {
      errors.push('STORAGE_ACCESS_KEY is required when STORAGE_DRIVER=s3');
    }
    if (!config.storageSecretKey) {
      errors.push('STORAGE_SECRET_KEY is required when STORAGE_DRIVER=s3');
    }
  }

  // In production, EXTENSION_ORIGINS must be non-empty and have no wildcards
  if (!config.allowedExtensionOrigins || config.allowedExtensionOrigins.length === 0) {
    errors.push('EXTENSION_ORIGINS must be configured with at least one extension origin in production');
  } else if (config.allowedExtensionOrigins.some(origin => origin.includes('*') || origin === 'chrome-extension://')) {
    errors.push('EXTENSION_ORIGINS must not contain wildcards in production (must be exact chrome-extension://<id>)');
  }

  if (errors.length > 0) {
    const msg = `[REUNItool Production Startup Failure]\n` + errors.map(e => `  - ${e}`).join('\n');
    throw new Error(msg);
  }
}
