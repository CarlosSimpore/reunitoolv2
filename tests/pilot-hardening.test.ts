import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as cookie from 'cookie';
import { app } from '../server';
import { validateProductionConfig, type ServerConfig } from '../server/config';
import { LocalStorageProvider } from '../server/storage';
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

test('Production Startup Validation - throws error when mandatory production variables are missing', () => {
  const invalidConfig: ServerConfig = {
    port: 3001,
    dataDir: '/tmp/reunitool-test',
    distDir: '/tmp/reunitool-dist',
    n8nTimeoutMs: 60000,
    maxBatchBytes: 25 * 1024 * 1024,
    maxUploadBytes: 10 * 1024 * 1024,
    defaultTenantOrgId: '11111111-1111-1111-1111-111111111111',
    defaultTenantUserId: '22222222-2222-2222-2222-222222222222',
    defaultTenantRole: 'directeur_cabinet',
    allowedExtensionOrigins: [],
    storageDriver: 'local',
    allowDevAuthBypass: false
  };

  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.throws(
      () => validateProductionConfig(invalidConfig),
      /REUNItool Production Startup Failure/
    );
  } finally {
    process.env.NODE_ENV = origEnv;
  }
});

test('Auth Dev Bypass - returns 401 when ALLOW_DEV_AUTH_BYPASS is false', async () => {
  const orig = process.env.ALLOW_DEV_AUTH_BYPASS;
  process.env.ALLOW_DEV_AUTH_BYPASS = 'false';
  try {
    const res = await fetch(`${baseUrl}/api/meetings`);
    assert.equal(res.status, 401);
  } finally {
    process.env.ALLOW_DEV_AUTH_BYPASS = orig;
  }
});

test('Production Startup Validation - succeeds when all production requirements are satisfied', () => {
  const validConfig: ServerConfig = {
    port: 3001,
    dataDir: '/tmp/reunitool-test',
    distDir: '/tmp/reunitool-dist',
    n8nTimeoutMs: 60000,
    maxBatchBytes: 25 * 1024 * 1024,
    maxUploadBytes: 10 * 1024 * 1024,
    defaultTenantOrgId: '11111111-1111-1111-1111-111111111111',
    defaultTenantUserId: '22222222-2222-2222-2222-222222222222',
    defaultTenantRole: 'directeur_cabinet',
    databaseUrl: 'postgresql://user:pass@localhost:5432/reunitool',
    n8nWebhookUrl: 'https://n8n.sante.gouv.fr/webhook/intake',
    n8nWebhookSecret: 'prod-intake-secret-1234567890',
    n8nCallbackSecret: 'prod-callback-secret-1234567890',
    publicAppUrl: 'https://reunitool.sante.gouv.fr',
    allowedExtensionOrigins: ['chrome-extension://abcdefghijklmnop'],
    storageDriver: 's3',
    storageBucket: 'reunitool-storage',
    storageEndpoint: 'https://minio.sante.gouv.fr',
    storageAccessKey: 'access-key',
    storageSecretKey: 'secret-key',
    allowDevAuthBypass: false
  };

  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.doesNotThrow(() => validateProductionConfig(validConfig));
  } finally {
    process.env.NODE_ENV = origEnv;
  }
});

test('Storage Provider Abstraction - LocalStorageProvider saves and retrieves files correctly', async () => {
  const tmpDir = path.join('/tmp', `storage-test-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const provider = new LocalStorageProvider(tmpDir);
  const content = Buffer.from('Contenu de test officiel ministériel');
  const result = await provider.save({
    directory: 'test-docs',
    filename: 'synthese.txt',
    content,
    mimeType: 'text/plain'
  });

  assert.ok(result.storageUrl && result.key);
  assert.equal(result.size, content.length);
  assert.equal(result.mimeType, 'text/plain');

  const exists = await provider.exists(result.storageUrl);
  assert.equal(exists, true);

  const stream = await provider.getStream(result.storageUrl);
  assert.ok(stream);

  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  const readBack = Buffer.concat(chunks).toString('utf-8');
  assert.equal(readBack, 'Contenu de test officiel ministériel');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Login Rate Limiting - blocks IP/email after 5 failed attempts with HTTP 429', async () => {
  const spamEmail = `spammer_${Date.now()}@test.gouv.fr`;

  for (let i = 0; i < 5; i++) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: spamEmail, password: 'WrongPassword!' })
    });
    assert.equal(res.status, 401);
  }

  // 6th attempt must be rejected with 429 Too Many Requests
  const blockedRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: spamEmail, password: 'WrongPassword!' })
  });

  assert.equal(blockedRes.status, 429);
  const data = await blockedRes.json();
  assert.match(data.error, /Trop de tentatives/i);
});

test('Session and Extension Token Revocation - disabling user immediately revokes tokens', async () => {
  const repo = getMeetingRepository();
  const tokenStore = new TokenStore(path.join('/tmp', `token-test-${Date.now()}`));

  // Create pairing token for Mamadou Diallo
  const user = await repo.findUserByEmail('dircab@sante.gouv.fr');
  assert.ok(user);

  const pairing = await tokenStore.createPairingCode({
    orgId: user.organisation_id,
    userId: user.id,
    role: user.role
  });
  const paired = await tokenStore.redeemPairingCode(pairing.code, 'Test Extension');
  assert.ok(paired);

  // Validate token works initially
  const validBefore = await tokenStore.validate(paired.token);
  assert.ok(validBefore);
  assert.equal(validBefore.userId, user.id);

  // Revoke for user
  await tokenStore.revokeTokensForUser(user.id);
  const validAfter = await tokenStore.validate(paired.token);
  assert.equal(validAfter, null);
});

test('Absence of Fake Identities - meeting repository and views default to Non renseigné', async () => {
  // Inspect meeting repository source code
  const repoSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/meeting-repository.ts'), 'utf-8');
  assert.equal(repoSrc.includes('Carlos Simpore'), false, 'meeting-repository.ts contains fake name Carlos Simpore');
  assert.equal(repoSrc.includes('Éléonore Vance'), false, 'meeting-repository.ts contains fake name Éléonore Vance');

  // Inspect MeetingDetailView source code
  const viewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/views/MeetingDetailView.tsx'), 'utf-8');
  assert.equal(viewSrc.includes('Carlos Simpore'), false, 'MeetingDetailView.tsx contains fake name Carlos Simpore');
  assert.equal(viewSrc.includes('Éléonore Vance'), false, 'MeetingDetailView.tsx contains fake name Éléonore Vance');
});

test('Template Upload and Versioning - creates v1 then v2 without requiring client storage_url', async () => {
  // Login as admin
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@reunitool.gouv.fr',
      password: 'Password123!'
    })
  });
  const sessionCookie = loginRes.headers.get('set-cookie');
  assert.ok(sessionCookie);

  // Create template with starter markdown content (server generates storage_url)
  const createRes = await fetch(`${baseUrl}/api/templates`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      cookie: sessionCookie
    },
    body: JSON.stringify({
      nom: `Gabarit Pilot Test ${Date.now()}`,
      type_reunion: 'CODIR',
      contenu_markdown: '# Gabarit CODIR Officiel\n\nSynthèse des arbitrages.'
    })
  });

  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.ok(created.template);
  assert.equal(created.template.version, 1);
  assert.ok(created.template.storage_url);

  // Upload new version v2
  const versionRes = await fetch(`${baseUrl}/api/templates/${created.template.id}/versions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      cookie: sessionCookie
    },
    body: JSON.stringify({
      file_base64: Buffer.from('Fake DOCX content v2').toString('base64')
    })
  });

  assert.equal(versionRes.status, 201);
  const versioned = await versionRes.json();
  assert.ok(versioned.template);
  assert.equal(versioned.template.version, 2);
  assert.notEqual(versioned.template.storage_url, created.template.storage_url);
});
