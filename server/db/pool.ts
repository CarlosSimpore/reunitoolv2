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

export async function runMigrations(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  const res = await client.query(`SELECT name FROM schema_migrations;`);
  const appliedSet = new Set<string>(res.rows.map(r => r.name));

  const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
  if (!fs.existsSync(migrationsDir)) return;

  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    }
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
