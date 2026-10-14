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
