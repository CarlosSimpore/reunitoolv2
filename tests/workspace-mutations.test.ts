import test from 'node:test';
import assert from 'node:assert/strict';
import { mutateWorkspaceJson } from '../src/lib/workspace-mutations';

test('workspace mutations reject denied and failed HTTP responses before returning success', async () => {
  for (const status of [401, 403, 409, 500]) {
    await assert.rejects(
      mutateWorkspaceJson('/api/meetings/example/compte-rendu', { lockOfficial: true }, async () =>
        new Response(JSON.stringify({ error: 'Validation refusée' }), { status })),
      /Validation refusée/
    );
  }
});

test('workspace mutations preserve network failures and tolerate non-JSON error pages', async () => {
  await assert.rejects(mutateWorkspaceJson('/api/example', {}, async () => { throw new Error('Connexion interrompue'); }), /Connexion interrompue/);
  await assert.rejects(mutateWorkspaceJson('/api/example', {}, async () => new Response('<html>Unavailable</html>', { status: 503 })), /503/);
});

test('workspace mutation rejects an application-level failure even with HTTP 200', async () => {
  await assert.rejects(mutateWorkspaceJson('/api/kanban/example', { statut: 'TERMINE' }, async () => Response.json({ success: false })), /enregistrée/);
});

test('workspace mutation sends the intended authenticated change and returns server version', async () => {
  const result = await mutateWorkspaceJson<{ version: number }>('/api/example', { synthese_executive: 'Texte relu' }, async (url, options) => {
    assert.equal(url, '/api/example');
    assert.equal(options?.method, 'PATCH');
    assert.equal(options?.credentials, 'include');
    assert.deepEqual(JSON.parse(String(options?.body)), { synthese_executive: 'Texte relu' });
    return Response.json({ version: 4 });
  });
  assert.equal(result?.version, 4);
});
