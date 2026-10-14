import { Pool } from 'pg';
import dotenv from 'dotenv';
import { createStorageProvider } from '../server/storage';

dotenv.config();

export async function runRetentionPurge(databaseUrl?: string): Promise<{ purgedCount: number; errors: string[] }> {
  const dbUrl = databaseUrl || process.env.DATABASE_URL;

  if (!dbUrl) {
    console.log('[Retention Info] DATABASE_URL not configured; skipping retention job in local/fallback mode.');
    return { purgedCount: 0, errors: [] };
  }

  const pool = new Pool({ connectionString: dbUrl });
  const storage = createStorageProvider(process.env);
  const errors: string[] = [];
  let purgedCount = 0;

  try {
    const client = await pool.connect();
    try {
      // Find organisations with retention policy configured
      const orgsRes = await client.query(`
        SELECT id, nom, audio_retention_days
        FROM organisations
        WHERE audio_retention_days IS NOT NULL AND audio_retention_days > 0;
      `);

      for (const org of orgsRes.rows) {
        const days = org.audio_retention_days;
        console.log(`[Retention Job] Processing organisation "${org.nom}" (${days} days retention)...`);

        const filesRes = await client.query(`
          SELECT f.id, f.nom_fichier, f.storage_url, f.storage_key, f.reunion_id, f.created_at
          FROM fichiers_session f
          JOIN reunions r ON r.id = f.reunion_id
          WHERE r.organisation_id = $1
            AND f.type_fichier IN ('audio_source', 'audio')
            AND f.created_at < NOW() - ($2 || ' days')::interval;
        `, [org.id, days]);

        for (const file of filesRes.rows) {
          const keyToDelete = file.storage_key || file.storage_url;
          console.log(`[Retention Purge] Purging expired audio: ${file.nom_fichier} (key: ${keyToDelete})`);

          try {
            await storage.delete(keyToDelete);
          } catch (storageErr: any) {
            console.warn(`[Retention Storage Warning] Could not delete object ${keyToDelete}:`, storageErr?.message);
          }

          try {
            await client.query(`DELETE FROM fichiers_session WHERE id = $1;`, [file.id]);
            await client.query(`
              INSERT INTO evenements_audit (reunion_id, organisation_id, type_action, description, details)
              VALUES ($1, $2, 'retention_purge', $3, $4);
            `, [
              file.reunion_id,
              org.id,
              `Suppression automatique de l'enregistrement audio expiré "${file.nom_fichier}" (${days} jours)`,
              JSON.stringify({ file_id: file.id, key: keyToDelete, retention_days: days })
            ]);
            purgedCount++;
          } catch (dbErr: any) {
            errors.push(`Failed to remove DB record for ${file.id}: ${dbErr?.message}`);
          }
        }
      }

      console.log(`[Retention Job Complete] Purged ${purgedCount} expired audio file(s).`);
      return { purgedCount, errors };
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runRetentionPurge()
    .then(res => {
      console.log(`Job finished with ${res.purgedCount} purged files, ${res.errors.length} errors.`);
      process.exit(0);
    })
    .catch(err => {
      console.error('[Retention Job Fatal]', err);
      process.exit(1);
    });
}

