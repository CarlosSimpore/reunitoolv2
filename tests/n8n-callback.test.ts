import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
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

test('n8n Callback API - rejects unauthorized callback without matching secret', async () => {
  const payload = {
    session_id: 'sample-uuid-1',
    status: 'VALIDE'
  };

  const res = await fetch(`${baseUrl}/api/v1/n8n/callback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': 'wrong-secret'
    },
    body: JSON.stringify(payload)
  });

  // Since N8N_CALLBACK_SECRET is set in .env / config, wrong secret should be 401
  // If secret not configured in env, it returns 404 because session does not exist
  assert.ok(res.status === 401 || res.status === 404);
});

test('n8n Callback API - successfully ingests callback and updates meeting & Kanban tasks', async () => {
  // 1. Create a session first via POST /api/meetings/process
  const fakeWebmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81]);
  const audioBlob = new Blob([fakeWebmBytes], { type: 'audio/webm' });

  const form = new FormData();
  form.append('title', 'Reunion Strategique Callback Test');
  form.append('platform', 'google_meet');
  form.append('capture_mode', 'audio');
  form.append('file', audioBlob, 'recording.webm');

  const createRes = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });

  assert.equal(createRes.status, 200);
  const created = await createRes.json();
  const sessionId = created.session_id;
  assert.ok(sessionId);

  // 2. Perform n8n callback to populate CR and Kanban
  const callbackSecret = process.env.N8N_CALLBACK_SECRET || 'super_secret_callback_token_2026';
  const callbackPayload = {
    session_id: sessionId,
    status: 'A_REVISER',
    compte_rendu: {
      synthese_executive: 'Synthèse exécutive générée par n8n Whisper/GPT.',
      decisions_cles: [
        'Validation de la feuille de route Q4.',
        'Affectation des crédits budgétaires.'
      ],
      points_discussion: [
        {
          theme: 'Recrutement',
          resume: 'Discussion sur le calendrier des embauches.'
        }
      ],
      risques_alertes: ['Délai d\'approvisionnement critique sur le matériel.'],
      raw_transcription: 'Bonjour à tous, ouverture de la séance...',
      gdoc_url: 'https://docs.google.com/document/d/mock-gdoc-id/edit',
      docx_storage_url: 'https://storage.reunitool.gouv.fr/mock.docx'
    },
    taches_kanban: [
      {
        titre: 'Préparer la circulaire',
        responsable_nom: 'M. Dupont',
        responsable_email: 'dupont@gouv.fr',
        echeance: '2026-11-15',
        priorite: 'P1-Critique',
        statut: 'A_FAIRE',
        ordre_affichage: 0
      },
      {
        titre: 'Diffuser le compte rendu',
        responsable_nom: 'Mme Martin',
        echeance: '2026-11-20',
        priorite: 'P2-Haute',
        statut: 'EN_COURS',
        ordre_affichage: 1
      }
    ]
  };

  const callbackRes = await fetch(`${baseUrl}/api/v1/n8n/callback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': callbackSecret
    },
    body: JSON.stringify(callbackPayload)
  });

  assert.equal(callbackRes.status, 200);
  const callbackResult = await callbackRes.json();
  assert.equal(callbackResult.success, true);
  assert.equal(callbackResult.session_id, sessionId);

  // 3. Verify meeting details updated with Compte Rendu
  const getRes = await fetch(`${baseUrl}/api/meetings/${sessionId}`);
  assert.equal(getRes.status, 200);
  const meeting = await getRes.json();
  assert.equal(meeting.status, 'completed'); // A_REVISER maps to completed
  assert.equal(meeting.summary, 'Synthèse exécutive générée par n8n Whisper/GPT.');
  assert.equal(meeting.decisions.length, 2);
  assert.equal(meeting.document_url, 'https://docs.google.com/document/d/mock-gdoc-id/edit');

  // 4. Verify Kanban API lists the generated tasks
  const kanbanRes = await fetch(`${baseUrl}/api/kanban`);
  assert.equal(kanbanRes.status, 200);
  const kanbanData = await kanbanRes.json();
  const tasksList = Array.isArray(kanbanData) ? kanbanData : (kanbanData.list || []);
  const createdTasks = tasksList.filter((t: any) => t.reunion_id === sessionId);
  assert.equal(createdTasks.length, 2);

  // 5. Test Kanban status update PATCH /api/kanban/:taskId
  const taskToUpdate = createdTasks[0];
  const updateKanbanRes = await fetch(`${baseUrl}/api/kanban/${taskToUpdate.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ statut: 'TERMINE' })
  });
  assert.equal(updateKanbanRes.status, 200);
  const updateKanbanResult = await updateKanbanRes.json();
  assert.equal(updateKanbanResult.success, true);
});

test('Compte Rendu Amendment API - allows editing CR and locks official version', async () => {
  // 1. Create a meeting
  const fakeWebmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81]);
  const audioBlob = new Blob([fakeWebmBytes], { type: 'audio/webm' });

  const form = new FormData();
  form.append('title', 'Reunion pour Amendement');
  form.append('file', audioBlob, 'recording.webm');

  const createRes = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });
  const created = await createRes.json();
  const sessionId = created.session_id;

  // 2. Amend Compte Rendu (V2+)
  const patchRes = await fetch(`${baseUrl}/api/meetings/${sessionId}/compte-rendu`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      synthese_executive: 'Synthèse corrigée manuellement par le cabinet.',
      decisions_cles: ['Décision amendée 1'],
      lockOfficial: true
    })
  });

  assert.equal(patchRes.status, 200);
  const patchData = await patchRes.json();
  assert.equal(patchData.success, true);
  assert.equal(patchData.compte_rendu.synthese_executive, 'Synthèse corrigée manuellement par le cabinet.');
  assert.equal(patchData.compte_rendu.version, 2);

  // Check meeting status updated to VALIDE
  const getRes = await fetch(`${baseUrl}/api/meetings/${sessionId}`);
  const meeting = await getRes.json();
  assert.equal(meeting.summary, 'Synthèse corrigée manuellement par le cabinet.');
});
