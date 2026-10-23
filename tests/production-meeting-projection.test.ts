import test from 'node:test';
import assert from 'node:assert/strict';
import { FallbackMeetingRepository } from '../server/db/fallback-store';

test('meeting list preserves canonical identity, validation state, agenda, template and actions', async () => {
  const repo = new FallbackMeetingRepository();
  const context = { orgId: '11111111-1111-1111-1111-111111111111', userId: '22222222-2222-2222-2222-222222222222', role: 'directeur_cabinet' as const };
  const template = await repo.createTemplate(context, { name: 'Template', document_type: 'REUNION_STANDARD', storage_url: 'private.docx', mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  const meeting = await repo.createReunion(context, { titre: 'Budget', date_reunion: '2030-05-20T14:30:00.000Z', external_meeting_id: 'external-provider-id', ordre_du_jour: 'Finances', document_template_id: template.id });
  await repo.saveN8nCallbackData(meeting.id, { session_id: meeting.id, status: 'SUCCESS', data: { compte_rendu: { synthese_executive: 'Budget report' }, kanban_actions: [{ action: 'Publish', responsable: 'Alice', echeance: '2030-06-01', priorite: 'P1-Haute', statut: 'A_FAIRE' }] } } as any);
  const list = await repo.listReunions(context);
  const item = list.list.find(row => row.session_id === meeting.id)!;
  assert.equal(item.id, meeting.id);
  assert.equal(item.external_meeting_id, 'external-provider-id');
  assert.equal(item.statut, 'A_REVISER');
  assert.equal(item.date, '2030-05-20');
  assert.equal(item.ordre_du_jour, 'Finances');
  assert.equal(item.document_template_id, template.id);
  assert.equal(item.recommendations[0]?.recommendation, 'Publish');
  assert.equal(item.recommendations[0]?.responsible, 'Alice');
  assert.equal(item.recommendations[0]?.status, 'todo');
  await repo.updateCompteRendu(context, meeting.id, { synthese_executive: 'Official', lockOfficial: true });
  const validated = (await repo.listReunions(context)).list.find(row => row.id === meeting.id)!;
  assert.equal(validated.statut, 'VALIDE');
  assert.equal(validated.summary, 'Official');
  assert.ok((validated as any).compte_rendu_version >= 2);
  await assert.rejects(repo.updateCompteRendu(context, meeting.id, { synthese_executive: 'Tampered' }), { code: 'OFFICIAL_REPORT_LOCKED' });
  await assert.rejects(repo.saveN8nCallbackData(meeting.id, { session_id: meeting.id, status: 'SUCCESS', data: { compte_rendu: { synthese_executive: 'Replay' } } } as any), { code: 'OFFICIAL_REPORT_LOCKED' });
  assert.equal((await repo.getReunion(context, meeting.id))?.compte_rendu?.synthese_executive, 'Official');
});

test('API rejects edits to a validated report with HTTP 409', async () => {
  const { app } = await import('../server');
  const { getMeetingRepository } = await import('../server/db');
  const repo = getMeetingRepository();
  const context = { orgId: '11111111-1111-1111-1111-111111111111', userId: '22222222-2222-2222-2222-222222222222', role: 'directeur_cabinet' as const };
  const meeting = await repo.createReunion(context, { titre: 'API Lock' });
  await repo.updateCompteRendu(context, meeting.id, { synthese_executive: 'Official', lockOfficial: true });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const response = await fetch(`${base}/api/meetings/${meeting.id}/compte-rendu`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ synthese_executive: 'Tampered' }) });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'OFFICIAL_REPORT_LOCKED');
    assert.equal((await repo.getReunion(context, meeting.id))?.compte_rendu?.synthese_executive, 'Official');
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});
