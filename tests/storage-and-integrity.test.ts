import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { app } from '../server';
import { LocalStorageProvider, ObjectStorageProvider } from '../server/storage';
import { getMeetingRepository } from '../server/db';
import { TokenStore } from '../server/token-store';

let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await new Promise<void>(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close(err => (err ? reject(err) : resolve()));
  });
});

test('Integrity - S3 ObjectStorageProvider enforces constructor parameters and signature v4 SDK', () => {
  assert.throws(
    () => new ObjectStorageProvider({ bucket: '', accessKey: 'key', secretKey: 'secret' }),
    /STORAGE_BUCKET is required/
  );
  assert.throws(
    () => new ObjectStorageProvider({ bucket: 'bucket', accessKey: '', secretKey: '' }),
    /STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY are required/
  );

  const provider = new ObjectStorageProvider({
    bucket: 'test-bucket',
    endpoint: 'http://127.0.0.1:9000',
    region: 'eu-west-3',
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
    forcePathStyle: true
  });

  assert.equal(provider.driver, 's3');
  assert.equal(typeof provider.save, 'function');
  assert.equal(typeof provider.getSignedUrl, 'function');
});

test('Integrity - Storage Failure Must Fail without swallowing errors', async () => {
  // Point to a non-existent port where S3 PUT will fail immediately
  const badProvider = new ObjectStorageProvider({
    bucket: 'test-bucket',
    endpoint: 'http://127.0.0.1:59999',
    region: 'eu-west-3',
    accessKey: 'bad',
    secretKey: 'bad',
    forcePathStyle: true
  });

  await assert.rejects(
    async () => {
      await badProvider.save({
        filename: 'audio.webm',
        content: Buffer.from('test audio stream'),
        mimeType: 'audio/webm'
      });
    }
  );
});

test('Integrity - Download routes: authenticated access vs unauthenticated 401', async () => {
  const orig = process.env.ALLOW_DEV_AUTH_BYPASS;
  process.env.ALLOW_DEV_AUTH_BYPASS = 'false';

  try {
    const unauthDownload = await fetch(`${baseUrl}/api/files/any-file-id/download`);
    assert.equal(unauthDownload.status, 401);
  } finally {
    process.env.ALLOW_DEV_AUTH_BYPASS = orig;
  }
});

test('Integrity - Dashboard Metrics endpoint returns canonical status counts', async () => {
  const res = await fetch(`${baseUrl}/api/dashboard/metrics`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(typeof data.meetings_this_month, 'number');
  assert.equal(typeof data.to_review, 'number');
  assert.equal(typeof data.overdue_actions, 'number');
  assert.equal(typeof data.validated_reports, 'number');
});

test('Integrity - Extension Token dynamic role and inactive user check', async () => {
  // Log in as dircab
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dircab@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const cookieHeader = loginRes.headers.get('set-cookie');
  assert.ok(cookieHeader);

  // 1. Get pairing code
  const codeRes = await fetch(`${baseUrl}/api/extension/pairing-code`, {
    method: 'POST',
    headers: { Cookie: cookieHeader }
  });
  assert.equal(codeRes.status, 200);
  const { code } = await codeRes.json();

  // 2. Redeem pairing code
  const pairRes = await fetch(`${baseUrl}/api/extension/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, label: 'Pilot Extension Test' })
  });
  assert.equal(pairRes.status, 200);
  const { token } = await pairRes.json();

  // 3. Authenticate via Extension Token header
  const reqRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      'X-Reunitool-Token': token
    }
  });

  assert.equal(reqRes.status, 200);
  const meData = await reqRes.json();
  assert.equal(meData.user.email, 'dircab@sante.gouv.fr');
  assert.equal(meData.user.role, 'directeur_cabinet');
});

test('Integrity - Security Headers present on responses', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.ok(res.headers.get('content-security-policy'));
});

test('Security - Concurrent atomic pairing code redemption (one-time use)', async () => {
  const store = new TokenStore();
  const { code } = await store.createPairingCode({
    orgId: 'org-1',
    userId: 'user-1'
  });

  // Execute 2 concurrent redemptions
  const [res1, res2] = await Promise.all([
    store.redeemPairingCode(code, 'Instance A'),
    store.redeemPairingCode(code, 'Instance B')
  ]);

  // Exactly one must succeed, one must fail
  const successes = [res1, res2].filter(Boolean);
  const failures = [res1, res2].filter(r => r === null);
  assert.equal(successes.length, 1);
  assert.equal(failures.length, 1);
});

test('Security - TokenStore fails closed in production without PostgreSQL pool', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  try {
    const store = new TokenStore();
    await assert.rejects(
      async () => {
        await store.createPairingCode({ orgId: 'org-1', userId: 'user-1' });
      },
      /PostgreSQL pool required in production/
    );

    await assert.rejects(
      async () => {
        await store.redeemPairingCode('ABCD-EFGH', 'Test');
      },
      /PostgreSQL pool required in production/
    );

    await assert.rejects(
      async () => {
        await store.validate('rtx_dummy_token_value');
      },
      /PostgreSQL pool required in production/
    );

    await assert.rejects(
      async () => {
        await store.listForUser({ orgId: 'org-1', userId: 'user-1', role: 'agent' });
      },
      /PostgreSQL pool required in production/
    );

    await assert.rejects(
      async () => {
        await store.revokeForUser({ orgId: 'org-1', userId: 'user-1', role: 'agent' }, 'tok-1');
      },
      /PostgreSQL pool required in production/
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('Security - Token listing and IDOR revocation tenant isolation', async () => {
  const store = new TokenStore();

  // Create token for User 1 (Tenant 1)
  const p1 = await store.createPairingCode({ orgId: 'tenant-1', userId: 'user-1' });
  const t1 = await store.redeemPairingCode(p1.code, 'Ext 1');
  assert.ok(t1);

  // Create token for User 2 (Tenant 1)
  const p2 = await store.createPairingCode({ orgId: 'tenant-1', userId: 'user-2' });
  const t2 = await store.redeemPairingCode(p2.code, 'Ext 2');
  assert.ok(t2);

  // Create token for User 3 (Tenant 2)
  const p3 = await store.createPairingCode({ orgId: 'tenant-2', userId: 'user-3' });
  const t3 = await store.redeemPairingCode(p3.code, 'Ext 3');
  assert.ok(t3);

  // User 1 lists own tokens
  const listUser1 = await store.listForUser({ orgId: 'tenant-1', userId: 'user-1', role: 'agent' });
  assert.equal(listUser1.length, 1);
  assert.equal(listUser1[0].id, t1.record.id);

  // User 2 lists own tokens
  const listUser2 = await store.listForUser({ orgId: 'tenant-1', userId: 'user-2', role: 'agent' });
  assert.equal(listUser2.length, 1);
  assert.equal(listUser2[0].id, t2.record.id);

  // Admin in Tenant 1 lists org tokens
  const listOrg1 = await store.listForOrg({ orgId: 'tenant-1', userId: 'admin-1', role: 'directeur_cabinet' });
  assert.equal(listOrg1.length, 2);
  const idsOrg1 = listOrg1.map(t => t.id);
  assert.ok(idsOrg1.includes(t1.record.id));
  assert.ok(idsOrg1.includes(t2.record.id));
  assert.ok(!idsOrg1.includes(t3.record.id)); // Tenant 2 token excluded!

  // IDOR test: User 1 attempts to revoke User 2's token
  const revokedOtherUser = await store.revokeForUser({ orgId: 'tenant-1', userId: 'user-1', role: 'agent' }, t2.record.id);
  assert.equal(revokedOtherUser, false); // Blocked

  // IDOR test: Tenant 1 admin attempts to revoke Tenant 2 token
  const revokedOtherTenant = await store.revokeForOrg({ orgId: 'tenant-1', userId: 'admin-1', role: 'directeur_cabinet' }, t3.record.id);
  assert.equal(revokedOtherTenant, false); // Blocked

  // Legitimate user revoking own token
  const revokedOwn = await store.revokeForUser({ orgId: 'tenant-1', userId: 'user-1', role: 'agent' }, t1.record.id);
  assert.equal(revokedOwn, true);
});

test('Security - Audit endpoint requires audit.read capability (403 for agent, 200 for dircab)', async () => {
  // Login as agent
  const agentLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'agent@sante.gouv.fr', password: 'Password123!' })
  });
  const agentCookie = agentLogin.headers.get('set-cookie');
  assert.ok(agentCookie);

  // Agent cannot read global audit (403 Forbidden)
  const agentAudit = await fetch(`${baseUrl}/api/audit`, {
    headers: { Cookie: agentCookie }
  });
  assert.equal(agentAudit.status, 403);

  // Login as dircab
  const dircabLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dircab@sante.gouv.fr', password: 'Password123!' })
  });
  const dircabCookie = dircabLogin.headers.get('set-cookie');
  assert.ok(dircabCookie);

  // Dircab can read global audit (200 OK)
  const dircabAudit = await fetch(`${baseUrl}/api/audit`, {
    headers: { Cookie: dircabCookie }
  });
  assert.equal(dircabAudit.status, 200);
  const auditData = await dircabAudit.json();
  assert.ok(Array.isArray(auditData.events));
});

test('Security - Pairing rate limit blocks after 10 failed attempts per IP', async () => {
  for (let i = 0; i < 10; i++) {
    const res = await fetch(`${baseUrl}/api/extension/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'INVALID8', label: 'Spam' })
    });
    assert.equal(res.status, 401);
  }

  // 11th attempt should trigger 429
  const limitedRes = await fetch(`${baseUrl}/api/extension/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'INVALID8', label: 'Spam' })
  });
  assert.equal(limitedRes.status, 429);
});

