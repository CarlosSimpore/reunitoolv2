import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Pool } from 'pg';
import { withTenantContext, verifyProductionDatabase } from '../server/db/pool';
import { PostgresMeetingRepository } from '../server/db/repository';
import { runMigrations as migrateRelease } from '../scripts/migrate';

// Dedicated integration URL only: creates a disposable database and role, never alters its source DB.
test('real PostgreSQL: least-privilege auth, tenant isolation, callback and immutable audit', {
  skip: !process.env.PRODUCTION_TEST_DATABASE_URL
}, async () => {
  const suffix = crypto.randomBytes(6).toString('hex');
  const name = `reunitool_test_${suffix}`;
  const role = `reunitool_app_${suffix}`;
  const password = crypto.randomBytes(24).toString('hex');
  const admin = new Pool({ connectionString: process.env.PRODUCTION_TEST_DATABASE_URL });
  let database: Pool | undefined;
  let runtime: Pool | undefined;
  try {
    await admin.query(`CREATE DATABASE ${name}`);
    await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT`);
    const url = new URL(process.env.PRODUCTION_TEST_DATABASE_URL!);
    url.pathname = `/${name}`;
    database = new Pool({ connectionString: url.toString() });
    database.on('error', () => {});
    const previousRole = process.env.DATABASE_APP_USER;
    process.env.DATABASE_APP_USER = role;
    try {
      const migrated = await migrateRelease(url.toString());
      assert.ok(migrated.applied.length >= 10);
      const repeated = await migrateRelease(url.toString());
      assert.equal(repeated.applied.length, 0);
    } finally {
      if (previousRole === undefined) delete process.env.DATABASE_APP_USER;
      else process.env.DATABASE_APP_USER = previousRole;
    }
    const client = await database.connect();
    try { await assert.rejects(verifyProductionDatabase(client), /unprivileged/); }
    finally { client.release(); }
    // Deliberately grant TRUNCATE so the trigger, rather than a missing grant, proves immutability.
    await database.query(`GRANT TRUNCATE ON evenements_audit TO ${role}`);
    url.username = role;
    url.password = password;
    runtime = new Pool({ connectionString: url.toString() });
    runtime.on('error', () => {});
    await assert.rejects(runtime.query("INSERT INTO schema_migrations(name) VALUES('forged.sql')"), /permission denied/);
    const ready = await runtime.connect();
    try { await verifyProductionDatabase(ready); } finally { ready.release(); }
    const repo = new PostgresMeetingRepository(runtime);
    const org = await repo.createOrganisation({ nom: 'Tenant A', sigle: 'TA' });
    const other = await repo.createOrganisation({ nom: 'Tenant B', sigle: 'TB' });
    const user = await repo.createUser({ organisation_id: org.id, nom: 'Admin', prenom: 'Test', email: `${suffix}@test.invalid`, password_hash: 'hash', role: 'directeur_cabinet' });
    const context = { orgId: org.id, userId: user.id, role: 'directeur_cabinet' as const };
    const foreign = { orgId: other.id, userId: '', role: 'directeur_cabinet' as const };
    assert.equal((await repo.findUserByEmail(user.email))?.id, user.id);
    assert.equal((await repo.getUserById(user.id))?.id, user.id);
    await repo.createSession(user.id, suffix, new Date(Date.now() + 60000).toISOString());
    assert.equal((await repo.getSessionWithUser(suffix))?.user.id, user.id);
    assert.equal(await repo.getSessionWithUser('unknown'), null);
    await repo.updateUserPassword(user.id, 'new-hash');
    assert.equal((await repo.findUserByEmail(user.email))?.password_hash, 'new-hash');
    const meeting = await repo.createReunion(context, { titre: 'Confidential', is_confidentiel: true, external_meeting_id: 'provider-external', ordre_du_jour: 'Budget', date_reunion: '2030-05-20T14:30:00Z' });
    assert.equal(await repo.getReunion(foreign, meeting.id), null);
    assert.equal(await repo.getReunion({ ...context, role: 'agent' }, meeting.id), null);
    assert.equal((await runtime.query('SELECT id FROM reunions')).rowCount, 0);
    assert.equal((await runtime.query('SELECT id FROM utilisateurs')).rowCount, 0);
    const callback = await repo.saveN8nCallbackData(meeting.id, { session_id: meeting.id, status: 'SUCCESS', data: { compte_rendu: { synthese_executive: 'Result' }, kanban_actions: [{ action: 'Publish', responsable: 'Alice', statut: 'A_FAIRE' }] } } as any);
    assert.equal(callback.success, true);
    const projected = (await repo.listReunions(context)).list.find(row => row.session_id === meeting.id)!;
    assert.equal(projected.id, meeting.id);
    assert.equal(projected.statut, 'A_REVISER');
    assert.equal(projected.ordre_du_jour, 'Budget');
    assert.equal(projected.date, '2030-05-20');
    assert.equal(projected.recommendations[0]?.recommendation, 'Publish');
    assert.equal(projected.recommendations[0]?.responsible, 'Alice');
    assert.equal((projected as any).compte_rendu_version, 1);
    assert.equal((await repo.getReunion(context, meeting.id))?.compte_rendu?.synthese_executive, 'Result');
    await repo.addAuditEvent(context, { reunion_id: meeting.id, type_action: 'user_created', description: 'Preserve history' });
    await assert.rejects(withTenantContext(runtime, context, c => c.query("UPDATE evenements_audit SET description = 'tampered'")), /immuable|interdite/i);
    await assert.rejects(withTenantContext(runtime, context, c => c.query('DELETE FROM evenements_audit')), /immuable|interdite/i);
    await assert.rejects(runtime.query('TRUNCATE evenements_audit'), /immuable|interdite/i);
    assert.equal((await repo.listAuditEvents(context, meeting.id)).length, 1);
    assert.equal((await repo.listAuditEvents(foreign, meeting.id)).length, 0);
    await repo.updateCompteRendu(context, meeting.id, { synthese_executive: 'Official', lockOfficial: true });
    await assert.rejects(repo.updateCompteRendu(context, meeting.id, { synthese_executive: 'Tampered' }), { code: 'OFFICIAL_REPORT_LOCKED' });
    await assert.rejects(repo.saveN8nCallbackData(meeting.id, { session_id: meeting.id, status: 'SUCCESS', data: { compte_rendu: { synthese_executive: 'Replay' } } } as any), { code: 'OFFICIAL_REPORT_LOCKED' });
    assert.equal((await repo.getReunion(context, meeting.id))?.compte_rendu?.synthese_executive, 'Official');
    await repo.updateUserStatus(context, user.id, false);
    assert.equal(await repo.getSessionWithUser(suffix), null);
  } finally {
    await runtime?.end();
    await database?.end();
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.query(`DROP ROLE IF EXISTS ${role}`);
    await admin.end();
  }
});
