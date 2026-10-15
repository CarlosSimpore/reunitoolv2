import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { app } from '../server';
import {
  isAuthorizedSender,
  isTrustedApiUrl,
  validatePairingCodeFormat,
  DEFAULT_TRUSTED_API_URL,
  TRUSTED_ORIGINS
} from '../chrome-extension/security';
import {
  CHROME_EXTENSION_ID,
  CHROME_WEBSTORE_URL,
  SUPPORTED_PLATFORMS,
  checkExtensionStatus,
  connectExtensionWithOneClick
} from '../src/lib/extension-bridge';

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

test('1. Page web ne reçoit jamais raw token : /api/extension/pairing-code délivre uniquement un code court temporaire', async () => {
  // Obtain dev session cookie with valid test user
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dircab@sante.gouv.fr', password: 'Password123!' })
  });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get('set-cookie');
  assert.ok(cookie);

  // Call pairing-code endpoint
  const codeRes = await fetch(`${baseUrl}/api/extension/pairing-code`, {
    method: 'POST',
    headers: { cookie: cookie! }
  });
  assert.equal(codeRes.status, 200);
  const codeData = await codeRes.json();

  // MUST contain short-lived code
  assert.ok(codeData.code, 'Must return a pairing code');
  assert.ok(codeData.expiresAt, 'Must return an expiration timestamp');
  // MUST NEVER return raw extension token to the web caller
  assert.equal(codeData.token, undefined, 'Web page MUST NOT receive the extension token');
  assert.equal(codeData.token_hash, undefined, 'Web page MUST NOT receive token hash');
});

test('2. PAIR_WITH_CODE transmet seulement le code sans token ni apiUrl arbitraire', async () => {
  // Check validatePairingCodeFormat accepts valid short codes
  assert.equal(validatePairingCodeFormat('123456'), '123456');
  assert.equal(validatePairingCodeFormat('ABCD-EFGH'), 'ABCD-EFGH');

  // Rejects empty, too long (tokens), or non-string codes
  assert.equal(validatePairingCodeFormat(''), null);
  assert.equal(validatePairingCodeFormat(null), null);
  assert.equal(validatePairingCodeFormat(undefined), null);
  assert.equal(validatePairingCodeFormat('a'.repeat(64)), null, 'Long strings like raw tokens must be rejected as pairing codes');

  // Test that connectExtensionWithOneClick forwards ONLY { type: "PAIR_WITH_CODE", code }
  let capturedMessage: any = null;
  (globalThis as any).window = {
    chrome: {
      runtime: {
        sendMessage: (_extId: string, message: any, cb: (res: any) => void) => {
          capturedMessage = message;
          cb({ success: true, paired: true });
        }
      }
    }
  };

  // Mock fetch for /api/extension/pairing-code
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url: any) => {
    if (String(url).includes('/api/extension/pairing-code')) {
      return new Response(JSON.stringify({ code: 'CODE-9999' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return originalFetch(url);
  };

  try {
    const result = await connectExtensionWithOneClick('test-extension-id');
    assert.equal(result.success, true);
    assert.ok(capturedMessage);
    assert.equal(capturedMessage.type, 'PAIR_WITH_CODE');
    assert.equal(capturedMessage.code, 'CODE-9999');
    assert.equal(capturedMessage.token, undefined, 'Payload must not contain token');
    assert.equal(capturedMessage.apiUrl, undefined, 'Payload must not contain arbitrary apiUrl');
  } finally {
    globalThis.fetch = originalFetch;
    delete (globalThis as any).window;
  }
});

test('3. Sender externe non autorisé est strictement rejeté', () => {
  assert.equal(isAuthorizedSender('https://malicious-site.com'), false);
  assert.equal(isAuthorizedSender('https://phishing.gouv.fr.evil.com'), false);
  assert.equal(isAuthorizedSender('https://random.gouv.fr'), false);
  assert.equal(isAuthorizedSender('http://localhost:8080'), false);
  assert.equal(isAuthorizedSender(''), false);
  assert.equal(isAuthorizedSender(undefined), false);

  // Exact authorized origins only
  assert.equal(isAuthorizedSender('https://reunitool.example.gov.bf/app'), true);
  assert.equal(isAuthorizedSender('http://localhost:3000/'), true);
  assert.equal(isAuthorizedSender('http://127.0.0.1:3000/settings'), true);
});

test('4. Wildcard *.gouv.fr absent du manifest.json', () => {
  const manifestPath = path.resolve(process.cwd(), 'chrome-extension/manifest.json');
  const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
  const manifest = JSON.parse(manifestContent);

  assert.ok(manifest.externally_connectable, 'externally_connectable must be defined');
  const matches: string[] = manifest.externally_connectable.matches || [];

  for (const match of matches) {
    assert.ok(
      !match.includes('*.gouv.fr'),
      `Wildcard *.gouv.fr is forbidden in externally_connectable: found "${match}"`
    );
  }
  assert.ok(matches.includes('https://reunitool.example.gov.bf/*'));
});

test('5. ApiUrl externe arbitraire impossible', () => {
  assert.equal(isTrustedApiUrl('http://attacker.com'), false);
  assert.equal(isTrustedApiUrl('https://evil-proxy.org'), false);
  assert.equal(isTrustedApiUrl('http://localhost:3001'), true);
  assert.equal(isTrustedApiUrl('https://reunitool.example.gov.bf'), true);
  assert.equal(DEFAULT_TRUSTED_API_URL, 'http://localhost:3001');
});

test('6. Token présent mais backend 401 → paired=false', async () => {
  // Test with invalid token against /api/auth/me
  const res = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { 'X-Reunitool-Token': 'invalid-or-revoked-token-12345' }
  });
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.ok(data.error);
});

test('7. Token valide → paired=true', async () => {
  // 1. Generate code via authenticated session
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dircab@sante.gouv.fr', password: 'Password123!' })
  });
  const cookie = loginRes.headers.get('set-cookie');

  const codeRes = await fetch(`${baseUrl}/api/extension/pairing-code`, {
    method: 'POST',
    headers: { cookie: cookie! }
  });
  const { code } = await codeRes.json();

  // 2. Extension redeems code
  const pairRes = await fetch(`${baseUrl}/api/extension/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, label: 'Test Extension Pair' })
  });
  assert.equal(pairRes.status, 200);
  const pairData = await pairRes.json();
  assert.ok(pairData.token);

  // 3. Extension verifies token with /api/auth/me
  const authMeRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { 'X-Reunitool-Token': pairData.token }
  });
  assert.equal(authMeRes.status, 200);
  const authMeData = await authMeRes.json();
  assert.equal(authMeData.authenticated, true);
  assert.equal(authMeData.user.email, 'dircab@sante.gouv.fr');
});

test('8. Extension ID manquant ne produit pas faux statut installé', async () => {
  // When extension ID is null, checkExtensionStatus must immediately report installed=false without attempting messaging
  const status = await checkExtensionStatus(null);
  assert.equal(status.installed, false);
  assert.equal(status.configured, false);
  assert.equal(status.paired, false);
});

test('9. Web Store URL manquante ne renvoie pas vers une page générique', () => {
  // When VITE_CHROME_WEBSTORE_URL is absent, CHROME_WEBSTORE_URL must be null, not generic https://chromewebstore.google.com
  if (!process.env.VITE_CHROME_WEBSTORE_URL) {
    assert.equal(CHROME_WEBSTORE_URL, null, 'Must be null when not configured');
  }
});

test('10. Google Meet, Zoom et Microsoft Teams toujours supportés', () => {
  // Verify supported platforms list
  assert.ok(SUPPORTED_PLATFORMS.includes('Google Meet'));
  assert.ok(SUPPORTED_PLATFORMS.includes('Zoom'));
  assert.ok(SUPPORTED_PLATFORMS.includes('Microsoft Teams'));

  // Verify manifest content scripts match all 3 platforms
  const manifestPath = path.resolve(process.cwd(), 'chrome-extension/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const contentMatches: string[] = manifest.content_scripts[0].matches;

  assert.ok(contentMatches.some(m => m.includes('meet.google.com')));
  assert.ok(contentMatches.some(m => m.includes('zoom.us')));
  assert.ok(contentMatches.some(m => m.includes('teams.microsoft.com') || m.includes('teams.cloud.microsoft')));
});

