import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

export async function runMigrations(databaseUrl?: string): Promise<{ applied: string[]; skipped: string[] }> {
  const dbUrl = databaseUrl || process.env.DATABASE_URL;

  if (!dbUrl) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[Migration Failure] DATABASE_URL is missing in production environment');
    }
    console.log('[Migration Info] DATABASE_URL not set; skipping PostgreSQL migrations in local development mode.');
    return { applied: [], skipped: [] };
  }

  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    // 1. Ensure migrations tracking table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // 2. Read existing migrations
    const res = await client.query(`SELECT name FROM schema_migrations;`);
    const appliedSet = new Set<string>(res.rows.map(r => r.name));

    // 3. Find migration files
    const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
    if (!fs.existsSync(migrationsDir)) {
      throw new Error(`Migrations directory not found: ${migrationsDir}`);
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    const applied: string[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      if (appliedSet.has(file)) {
        skipped.push(file);
        continue;
      }

      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      console.log(`[Migration] Applying ${file}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(`INSERT INTO schema_migrations (name) VALUES ($1);`, [file]);
        await client.query('COMMIT');
        applied.push(file);
        console.log(`[Migration] Applied ${file} successfully.`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`[Migration Error] Failed to apply ${file}:`, err);
        throw err;
      }
    }

    console.log(`[Migration Complete] ${applied.length} applied, ${skipped.length} already up-to-date.`);
    return { applied, skipped };
  } finally {
    client.release();
    await pool.end();
  }
}

// Direct execution CLI entrypoint
if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations()
    .then(() => {
      process.exit(0);
    })
    .catch(err => {
      console.error('[Migration Fatal]', err);
      process.exit(1);
    });
}

