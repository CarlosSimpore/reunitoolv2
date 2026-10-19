import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import * as cookie from 'cookie';
import { app } from '../server';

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

test('Auth API - rejects invalid credentials', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dircab@sante.gouv.fr',
      password: 'WrongPassword999!'
    })
  });

  assert.equal(res.status, 401);
  const data = await res.json();
  assert.match(data.error, /invalide/i);
});

test('Auth API - logs in successfully and returns HttpOnly session cookie', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dircab@sante.gouv.fr',
      password: 'Password123!'
    })
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.user.email, 'dircab@sante.gouv.fr');
  assert.equal(data.user.role, 'directeur_cabinet');

  // Verify Set-Cookie header contains reunitool_session
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie);
  assert.match(setCookie, /reunitool_session=/);
  assert.match(setCookie, /HttpOnly/i);

  // Parse cookie for subsequent tests
  const parsed = cookie.parseCookie(setCookie);
  const sessionToken = parsed['reunitool_session'];
  assert.ok(sessionToken);

  // Verify /api/auth/me works with this session cookie
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      Cookie: `reunitool_session=${sessionToken}`
    }
  });

  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.authenticated, true);
  assert.equal(meData.user.role, 'directeur_cabinet');
  assert.ok(meData.capabilities.includes('meeting.validate'));
});

test('Role Authorization - enforces capabilities (agent cannot manage users, super_admin can)', async () => {
  // 1. Log in as agent
  const agentLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'agent@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const agentCookie = agentLogin.headers.get('set-cookie')!;
  const agentSession = cookie.parseCookie(agentCookie)['reunitool_session'];

  // Agent tries to access /api/users -> 403 Forbidden
  const agentUsersRes = await fetch(`${baseUrl}/api/users`, {
    headers: { Cookie: `reunitool_session=${agentSession}` }
  });
  assert.equal(agentUsersRes.status, 403);

  // 2. Log in as super_admin
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@reunitool.gouv.fr',
      password: 'Password123!'
    })
  });
  const adminCookie = adminLogin.headers.get('set-cookie')!;
  const adminSession = cookie.parseCookie(adminCookie)['reunitool_session'];

  // Super admin accesses /api/users -> 200 OK
  const adminUsersRes = await fetch(`${baseUrl}/api/users`, {
    headers: { Cookie: `reunitool_session=${adminSession}` }
  });
  assert.equal(adminUsersRes.status, 200);
  const usersData = await adminUsersRes.json();
  assert.ok(Array.isArray(usersData.users));
  assert.ok(usersData.users.length >= 4);
});

test('Anti-Spoofing - client cannot spoof tenant org or role via headers', async () => {
  // Log in as agent
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'agent@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const sessionToken = cookie.parseCookie(loginRes.headers.get('set-cookie')!)['reunitool_session'];

  // Agent attempts to elevate role or switch org via headers
  const spoofRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      Cookie: `reunitool_session=${sessionToken}`,
      'X-Tenant-Org-Id': '99999999-9999-9999-9999-999999999999',
      'X-Tenant-Role': 'super_admin'
    }
  });

  assert.equal(spoofRes.status, 200);
  const data = await spoofRes.json();
  // Role and Org MUST be derived strictly from the session user, ignoring spoofed headers
  assert.equal(data.user.role, 'agent');
  assert.equal(data.user.organisation_id, '11111111-1111-1111-1111-111111111111');
});

test('Document Templates - creates and lists organization templates', async () => {
  // Log in as directeur_cabinet (has template.manage capability)
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dircab@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const sessionToken = cookie.parseCookie(loginRes.headers.get('set-cookie')!)['reunitool_session'];

  // Create a template
  const createRes = await fetch(`${baseUrl}/api/templates`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `reunitool_session=${sessionToken}`
    },
    body: JSON.stringify({
      name: 'Modèle PV Sécurité Sanitaire',
      description: 'Format officiel de PV de crise',
      storage_url: 'https://storage.reunitool.gouv.fr/templates/pv_crise.docx'
    })
  });

  assert.equal(createRes.status, 201);
  const createData = await createRes.json();
  assert.equal(createData.template.name, 'Modèle PV Sécurité Sanitaire');

  // List templates
  const listRes = await fetch(`${baseUrl}/api/templates`, {
    headers: { Cookie: `reunitool_session=${sessionToken}` }
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.ok(listData.templates.some((t: any) => t.name === 'Modèle PV Sécurité Sanitaire'));
});

test('Extension Pairing - derives tenant from authenticated user session', async () => {
  // Log in as dircab
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dircab@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const sessionToken = cookie.parseCookie(loginRes.headers.get('set-cookie')!)['reunitool_session'];

  // 1. Request pairing code from authenticated web session
  const codeRes = await fetch(`${baseUrl}/api/extension/pairing-code`, {
    method: 'POST',
    headers: { Cookie: `reunitool_session=${sessionToken}` }
  });
  assert.equal(codeRes.status, 200);
  const codeData = await codeRes.json();
  assert.ok(codeData.code);

  // 2. Extension redeems pairing code
  const pairRes = await fetch(`${baseUrl}/api/extension/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: codeData.code,
      label: 'Chrome Extension Test'
    })
  });
  assert.equal(pairRes.status, 200);
  const pairData = await pairRes.json();
  assert.ok(pairData.token);
  assert.match(pairData.token, /^rtx_/);

  // 3. Extension calls /api/auth/me with X-Reunitool-Token
  const extMeRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      'X-Reunitool-Token': pairData.token
    }
  });
  assert.equal(extMeRes.status, 200);
  const extMeData = await extMeRes.json();
  assert.equal(extMeData.authenticated, true);
  // Bounded to dircab!
  assert.equal(extMeData.user.email, 'dircab@sante.gouv.fr');
  assert.equal(extMeData.user.role, 'directeur_cabinet');
});

test('Auth API - logout terminates session', async () => {
  // Log in
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'agent@sante.gouv.fr',
      password: 'Password123!'
    })
  });
  const sessionToken = cookie.parseCookie(loginRes.headers.get('set-cookie')!)['reunitool_session'];

  // Logout
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: `reunitool_session=${sessionToken}` }
  });
  assert.equal(logoutRes.status, 200);

  // Trying to use old session returns 401 (in production or when session deleted)
  const repo = (await import('../server/db')).getMeetingRepository();
  const sessionInDb = await repo.getSessionWithUser(
    (await import('node:crypto')).createHash('sha256').update(sessionToken!).digest('hex')
  );
  assert.equal(sessionInDb, null);
});

test('Organization Registration - creates organization, structure and admin without mock', async () => {
  const payload = {
    org_nom: 'Ministère de la Transition Digitale',
    org_sigle: 'MTDP',
    org_secteur: 'Technologies & Innovation',
    structure_nom: 'Direction de la Gouvernance Numérique',
    structure_sigle: 'DGN',
    nom: 'Ouédraogo',
    prenom: 'Salif',
    email: 'salif.ouedraogo@numerique.gouv.bf',
    password: 'SuperSecuredPassword2026!'
  };

  const res = await fetch(`${baseUrl}/api/auth/register-org`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.user.email, 'salif.ouedraogo@numerique.gouv.bf');
  assert.equal(data.user.role, 'directeur_cabinet');
  assert.equal(data.organisation.nom, 'Ministère de la Transition Digitale');
  assert.equal(data.organisation.sigle, 'MTDP');
  assert.ok(data.structure.id);
  assert.equal(data.structure.nom, 'Direction de la Gouvernance Numérique');
  assert.equal(data.user.structure_id, data.structure.id);

  // Verify Set-Cookie header contains session
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie);
  assert.match(setCookie, /reunitool_session=/);
  assert.match(setCookie, /HttpOnly/i);

  // Duplicate email registration rejected
  const dupRes = await fetch(`${baseUrl}/api/auth/register-org`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.equal(dupRes.status, 409);
});

test('Structures Management - allows managing directions and assigning users to structures', async () => {
  // 1. Log in as Salif (registered admin of MTDP)
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'salif.ouedraogo@numerique.gouv.bf',
      password: 'SuperSecuredPassword2026!'
    })
  });
  assert.equal(loginRes.status, 200);
  const sessionToken = cookie.parseCookie(loginRes.headers.get('set-cookie')!)['reunitool_session'];

  // 2. List initial structures
  const listRes = await fetch(`${baseUrl}/api/structures`, {
    headers: { Cookie: `reunitool_session=${sessionToken}` }
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.ok(Array.isArray(listData.structures));
  assert.equal(listData.structures.length, 1);
  assert.equal(listData.structures[0].nom, 'Direction de la Gouvernance Numérique');

  // 3. Create a second structure
  const createStructRes = await fetch(`${baseUrl}/api/structures`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `reunitool_session=${sessionToken}`
    },
    body: JSON.stringify({
      nom: 'Direction de la Cybersécurité et de la Souveraineté',
      sigle: 'DCS',
      description: 'Protection des infrastructures critiques'
    })
  });
  assert.equal(createStructRes.status, 201);
  const structData = await createStructRes.json();
  assert.ok(structData.structure.id);
  assert.equal(structData.structure.sigle, 'DCS');

  // 4. Create an agent user in the newly created structure
  const createUserRes = await fetch(`${baseUrl}/api/users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `reunitool_session=${sessionToken}`
    },
    body: JSON.stringify({
      nom: 'Sawadogo',
      prenom: 'Fatou',
      email: 'fatou.sawadogo@numerique.gouv.bf',
      role: 'agent',
      structure_id: structData.structure.id,
      password: 'AgentPassword2026!'
    })
  });
  assert.equal(createUserRes.status, 201);
  const userData = await createUserRes.json();
  assert.equal(userData.user.structure_id, structData.structure.id);

  // 5. List users and check structure name is populated
  const usersRes = await fetch(`${baseUrl}/api/users`, {
    headers: { Cookie: `reunitool_session=${sessionToken}` }
  });
  assert.equal(usersRes.status, 200);
  const usersListData = await usersRes.json();
  const createdUser = usersListData.users.find((u: any) => u.email === 'fatou.sawadogo@numerique.gouv.bf');
  assert.ok(createdUser);
  assert.equal(createdUser.structure_id, structData.structure.id);
  assert.equal(createdUser.structure_nom, 'Direction de la Cybersécurité et de la Souveraineté');
});

