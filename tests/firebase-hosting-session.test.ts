import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import * as cookie from 'cookie';

// A separate test process exercises the same configuration a Hosting deployment uses.
process.env.NODE_ENV = 'test';
process.env.ALLOW_DEV_AUTH_BYPASS = 'false';
process.env.SESSION_COOKIE_NAME = '__session';
process.env.DATABASE_URL = '';

const { app } = await import('../server');
const { initDatabaseRepository } = await import('../server/db');
const { loadConfig } = await import('../server/config');
let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await initDatabaseRepository();
  await new Promise<void>(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

test('Hosting session logs in, authenticates and revokes only the configured cookie', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dircab@sante.gouv.fr', password: 'Password123!' })
  });
  assert.equal(login.status, 200);
  const header = login.headers.get('set-cookie');
  assert.ok(header);
  assert.ok(header.startsWith('__session='), 'Login must issue the configured Hosting cookie');
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Lax/i);
  const token = cookie.parseCookie(header).__session;
  assert.ok(token);

  const legacy = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: `reunitool_session=${token}` } });
  assert.equal(legacy.status, 401);
  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: `__session=${token}` } });
  assert.equal(me.status, 200);
  assert.match(me.headers.get('cache-control') || '', /no-store/i);

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST', headers: { Cookie: `__session=${token}` }
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') || '', /^__session=;/);
  assert.match(logout.headers.get('set-cookie') || '', /Max-Age=0/i);
  const afterLogout = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: `__session=${token}` } });
  assert.equal(afterLogout.status, 401);
  assert.match(afterLogout.headers.get('cache-control') || '', /no-store/i);
});

test('Hosting registration returns the configured session cookie', async () => {
  const register = await fetch(`${baseUrl}/api/auth/register-org`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      org_nom: 'Organisation test Hosting', org_sigle: 'HOST',
      prenom: 'Samira', nom: 'Test', email: `hosting-${Date.now()}@example.test`,
      password: 'SecurePassword123!'
    })
  });
  assert.equal(register.status, 201, await register.text());
  assert.ok((register.headers.get('set-cookie') || '').startsWith('__session='), 'Registration must issue the configured Hosting cookie');
  assert.match(register.headers.get('cache-control') || '', /no-store/i);
});

test('the Hosting cookie is Secure in production', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'dircab@sante.gouv.fr', password: 'Password123!' })
    });
    assert.equal(response.status, 200);
    const header = response.headers.get('set-cookie') || '';
    assert.ok(header.startsWith('__session='));
    assert.match(header, /(?:^|;)\s*Secure(?:;|$)/i);
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=Lax/i);
  } finally {
    process.env.NODE_ENV = previousNodeEnv;
  }
});

test('cookie configuration accepts only the two supported names', () => {
  assert.equal(loadConfig({}).sessionCookieName, 'reunitool_session');
  assert.equal(loadConfig({ SESSION_COOKIE_NAME: '__session' }).sessionCookieName, '__session');
  assert.throws(() => loadConfig({ SESSION_COOKIE_NAME: 'unexpected' }), /SESSION_COOKIE_NAME/);
});
