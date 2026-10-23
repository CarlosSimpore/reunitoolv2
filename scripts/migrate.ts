import { Pool } from 'pg';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';
import { runMigrations as applyMigrations } from '../server/db/pool';

dotenv.config();

/** Used by both the deployment job and CLI; the app never receives admin credentials. */
export async function runMigrations(databaseUrl?: string): Promise<{ applied: string[]; skipped: string[] }> {
  const production = process.env.NODE_ENV === 'production';
  const dbUrl = databaseUrl || (production ? process.env.DATABASE_ADMIN_URL : process.env.DATABASE_URL);
  if (!dbUrl) {
    if (production) throw new Error('DATABASE_ADMIN_URL is required for the production migration job');
    console.log('[Migration] DATABASE_URL not set; local migrations skipped.');
    return { applied: [], skipped: [] };
  }
  const pool = new Pool({ connectionString: dbUrl, connectionTimeoutMillis: 10000 });
  try {
    const client = await pool.connect();
    try {
      if (production) {
        const admin = await client.query('SELECT rolsuper FROM pg_roles WHERE rolname = current_user');
        if (!admin.rows[0]?.rolsuper) throw new Error('Migration administrator must own the SECURITY DEFINER identity functions and bypass FORCE RLS; use the separate database administrator');
      }
      const result = await applyMigrations(client);
      const appRole = process.env.DATABASE_APP_USER || (production ? 'reunitool_app' : undefined);
      if (appRole) {
        if (!/^[a-z_][a-z0-9_]{0,62}$/.test(appRole)) throw new Error('Invalid DATABASE_APP_USER');
        const role = `"${appRole}"`;
        // Provision grants on every deployment, including newly migrated tables.
        await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
        await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role}`);
        await client.query(`GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${role}`);
        await client.query(`REVOKE ALL ON schema_migrations FROM ${role}`);
        await client.query(`GRANT SELECT ON schema_migrations TO ${role}`);
        await client.query(`GRANT EXECUTE ON FUNCTION auth_user_by_email(TEXT), auth_user_by_id(UUID), auth_user_for_session(TEXT), callback_meeting_context(TEXT) TO ${role}`);
      }
      console.log(`[Migration] ${result.applied.length} applied, ${result.skipped.length} already applied.`);
      return result;
    } finally { client.release(); }
  } finally { await pool.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runMigrations().catch(err => { console.error('[Migration Failure]', err.message); process.exitCode = 1; });
}
