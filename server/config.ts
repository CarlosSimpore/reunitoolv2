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
  nocodbApiUrl?: string;
  nocodbApiToken?: string;
  nocodbSort: string;
  basicAuthUser?: string;
  basicAuthPassword?: string;
  defaultTenantOrgId: string;
  defaultTenantUserId: string;
  defaultTenantRole: 'super_admin' | 'directeur_cabinet' | 'charge_mission' | 'agent';
  /** Max size of a single multipart upload (web upload / extension audio). */
  maxUploadBytes: number;
  /** Max size of one chunked batch (extension video). */
  maxBatchBytes: number;
  /** Max total size of a chunked recording session (extension video). */
  maxSessionBytes: number;
  /** Allowed chrome-extension:// origins. Empty = any chrome-extension origin (token still required). */
  allowedExtensionOrigins: string[];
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
  return {
    port: Number(env.PORT) || 3001,
    dataDir: path.resolve(cwd, env.DATA_DIR || 'data'),
    distDir: path.resolve(cwd, 'dist'),
    databaseUrl: clean(env.DATABASE_URL),
    n8nWebhookUrl: clean(env.N8N_MEETING_WEBHOOK_URL),
    n8nWebhookSecret: clean(env.N8N_WEBHOOK_SECRET),
    n8nCallbackSecret: clean(env.N8N_CALLBACK_SECRET),
    n8nTimeoutMs: Number(env.N8N_TIMEOUT_MS) || 10 * 60 * 1000,
    nocodbApiUrl: clean(env.NOCODB_API_URL)?.replace(/\/+$/, ''),
    nocodbApiToken: clean(env.NOCODB_API_TOKEN),
    nocodbSort: env.NOCODB_SORT || '-Id',
    basicAuthUser: env.BASIC_AUTH_USER || undefined,
    basicAuthPassword: env.BASIC_AUTH_PASSWORD || undefined,
    defaultTenantOrgId: env.DEFAULT_ORG_ID || '11111111-1111-1111-1111-111111111111',
    defaultTenantUserId: env.DEFAULT_USER_ID || '22222222-2222-2222-2222-222222222222',
    defaultTenantRole: (env.DEFAULT_USER_ROLE as any) || 'directeur_cabinet',
    maxUploadBytes: mb(env.MAX_UPLOAD_MB, 300),
    maxBatchBytes: mb(env.MAX_BATCH_MB, 25),
    maxSessionBytes: mb(env.MAX_VIDEO_SESSION_MB, 600),
    allowedExtensionOrigins: (env.EXTENSION_ORIGINS || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
  };
}
