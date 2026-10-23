// server/db/index.ts
import { getDatabasePool, checkDatabaseHealth, runMigrations, verifyProductionDatabase } from './pool';
import { PostgresMeetingRepository, type IMeetingRepository } from './repository';
import { FallbackMeetingRepository } from './fallback-store';

let repositoryInstance: IMeetingRepository | null = null;
let fallbackInstance: FallbackMeetingRepository | null = null;

export async function initDatabaseRepository(): Promise<IMeetingRepository> {
  if (repositoryInstance) return repositoryInstance;

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && !process.env.DATABASE_URL) {
    throw new Error('[REUNItool Database] Fatal: DATABASE_URL is required in production mode (silent fallback disabled).');
  }

  const pool = getDatabasePool();
  if (pool) {
    try {
      const client = await pool.connect();
      try {
        console.log('[REUNItool Database] Connected to PostgreSQL. Checking migrations...');
        if (isProd) await verifyProductionDatabase(client);
        else await runMigrations(client);
        console.log('[REUNItool Database] Migrations checked / applied.');
        repositoryInstance = new PostgresMeetingRepository(pool);
        return repositoryInstance;
      } finally {
        client.release();
      }
    } catch (err: any) {
      if (isProd) {
        throw new Error(`[REUNItool Database] Fatal: PostgreSQL connection failed in production: ${err?.message || err}`);
      }
      console.warn('[REUNItool Database] PostgreSQL connection error:', err?.message || err);
      console.warn('[REUNItool Database] Falling back to high-fidelity In-Memory / Local Repository');
    }
  } else {
    console.log('[REUNItool Database] DATABASE_URL not configured; using In-Memory / Local Repository');
  }

  if (!fallbackInstance) {
    fallbackInstance = new FallbackMeetingRepository();
  }
  repositoryInstance = fallbackInstance;
  return repositoryInstance;
}

export function getMeetingRepository(): IMeetingRepository {
  if (!repositoryInstance) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[REUNItool Database] Repository is not initialized; production database is not ready.');
    }
    if (!fallbackInstance) {
      fallbackInstance = new FallbackMeetingRepository();
    }
    return fallbackInstance;
  }
  return repositoryInstance;
}

export { checkDatabaseHealth };
export * from './types';
export * from './repository';

export { OfficialReportLockedError } from './errors';
