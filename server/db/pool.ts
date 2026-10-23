// server/db/pool.ts
import { Pool, PoolClient } from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import type { TenantContext } from './types';

let pool: Pool | null = null;
let isConnected = false;

export function getDatabasePool(connectionString?: string): Pool | null {
  if (pool) return pool;
  const connStr = connectionString || process.env.DATABASE_URL;
  if (!connStr) return null;

  try {
    pool = new Pool({
      connectionString: connStr,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });

    pool.on('error', (err) => {
      console.error('[PostgreSQL Pool Error]', err);
    });

    return pool;
  } catch (err) {
    console.warn('[PostgreSQL Pool Init Failed]', err);
    return null;
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  const p = getDatabasePool();
  if (!p) return false;
  try {
    const res = await p.query('SELECT 1');
    isConnected = res.rowCount === 1;
    return isConnected;
  } catch {
    isConnected = false;
    return false;
  }
}

export function migrationFiles(): { dir: string; files: string[] } {
  const dir = path.resolve(process.cwd(), 'db/migrations');
  if (!fs.existsSync(dir)) throw new Error(`Migrations directory not found: ${dir}`);
  const files = fs.readdirSync(dir).filter(file => file.endsWith('.sql')).sort();
  if (!files.length) throw new Error('No database migrations found');
  return { dir, files };
}

export async function verifyProductionDatabase(client: PoolClient): Promise<void> {
  const role = await client.query(`SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname = current_user`);
  const permissions = role.rows[0];
  if (!permissions || Object.values(permissions).some(Boolean)) {
    throw new Error('Production DATABASE_URL must use an unprivileged role without SUPERUSER, BYPASSRLS, CREATEROLE or CREATEDB');
  }
  const owned = await client.query(`SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) LIMIT 1`);
  if (owned.rowCount) throw new Error('Production application role must not own database tables; use the migration role separately');
  const { files } = migrationFiles();
  const applied = await client.query('SELECT name FROM schema_migrations');
  const names = new Set(applied.rows.map(row => row.name));
  const missing = files.filter(file => !names.has(file));
  if (missing.length) throw new Error(`Database migrations required before startup: ${missing.join(', ')}`);
}

export async function closeDatabasePool(): Promise<void> {
  const current = pool;
  pool = null;
  if (current) await current.end();
}

export async function runMigrations(client: PoolClient): Promise<{ applied: string[]; skipped: string[] }> {
  const { dir, files } = migrationFiles();
  // Serialize competing deployment/startup processes before reading the ledger.
  await client.query('SELECT pg_advisory_lock(724187031)');
  const applied: string[] = [];
  const skipped: string[] = [];
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY, executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`);
    const res = await client.query('SELECT name FROM schema_migrations');
    const appliedSet = new Set<string>(res.rows.map(row => row.name));
    for (const file of files) {
      if (appliedSet.has(file)) { skipped.push(file); continue; }
      await client.query('BEGIN');
      try {
        await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        applied.push(file);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      }
    }
    return { applied, skipped };
  } finally {
    await client.query('SELECT pg_advisory_unlock(724187031)');
  }
}

/**
 * Executes a callback within a database transaction, setting RLS session variables:
 * - app.current_org_id
 * - app.current_user_id
 * - app.current_role
 */
export async function withTenantContext<T>(
  p: Pool,
  context: TenantContext,
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await p.connect();
  try {
    await client.query('BEGIN');

    // Set PostgreSQL session variables for RLS
    if (context.orgId) {
      await client.query(`SELECT set_config('app.current_org_id', $1, true)`, [context.orgId]);
    }
    if (context.userId) {
      await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [context.userId]);
    }
    if (context.role) {
      await client.query(`SELECT set_config('app.current_role', $1, true)`, [context.role]);
    }

    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
