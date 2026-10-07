import test from 'node:test';
import assert from 'node:assert/strict';
import { mapNocoDbRecordToMeeting, normalizeStatus, deriveMeetingSource, isSafeHttpUrl } from '../shared/nocodb-mapping';

test('NocoDB Mapping - maps standard record correctly', () => {
  const rawRecord = {
    Id: '42',
    session_id: 'meet-test-123',
    external_meeting_id: 'ext-999',
    Titre: 'Comité de Direction',
    Date_Seance: '2026-10-07',
    Canal: 'Direction Générale',
    Plateforme: 'Google Meet',
    Participants: 'Carlos Simpore, Éléonore Vance',
    Synthese: 'Validation des objectifs Q4.',
    Decisions: JSON.stringify([{ id: 'd1', decision: 'Budget validé' }]),
    recommandations: JSON.stringify([{ id: 'r1', recommendation: 'Lancer le déploiement', status: 'todo' }]),
    Is_Confidentiel: 1,
    statut: 'completed',
    lien_docs: 'https://docs.google.com/document/d/xyz/edit',
    capture_mode: 'audio',
    Source: 'chrome_extension'
  };

  const meeting = mapNocoDbRecordToMeeting(rawRecord);

  assert.equal(meeting.id, '42');
  assert.equal(meeting.session_id, 'meet-test-123');
  assert.equal(meeting.external_meeting_id, 'ext-999');
  assert.equal(meeting.title, 'Comité de Direction');
  assert.equal(meeting.platform, 'google_meet');
  assert.deepEqual(meeting.participants, ['Carlos Simpore', 'Éléonore Vance']);
  assert.equal(meeting.summary, 'Validation des objectifs Q4.');
  assert.equal(meeting.decisions.length, 1);
  assert.equal(meeting.decisions[0].decision, 'Budget validé');
  assert.equal(meeting.recommendations.length, 1);
  assert.equal(meeting.recommendations[0].recommendation, 'Lancer le déploiement');
  assert.equal(meeting.confidential, true);
  assert.equal(meeting.status, 'completed');
  assert.equal(meeting.document_url, 'https://docs.google.com/document/d/xyz/edit');
  assert.equal(meeting.source, 'audio_recording');
  assert.equal(meeting.capture_mode, 'audio');
});

test('NocoDB Mapping - handles missing fields safely without inventing data', () => {
  const minimalRecord = {
    Id: '100',
    Titre: 'Séance minimale'
  };

  const meeting = mapNocoDbRecordToMeeting(minimalRecord);

  assert.equal(meeting.id, '100');
  assert.equal(meeting.title, 'Séance minimale');
  assert.equal(meeting.summary, '');
  assert.equal(meeting.transcript, '');
  assert.equal(meeting.transcript_segments, undefined);
  assert.deepEqual(meeting.decisions, []);
  assert.deepEqual(meeting.recommendations, []);
  assert.equal(meeting.confidential, false);
  assert.equal(meeting.document_url, undefined);
});

test('NocoDB Mapping - normalizes status and safe URLs', () => {
  assert.equal(normalizeStatus('pret', true), 'completed');
  assert.equal(normalizeStatus('Terminé', true), 'completed');
  assert.equal(normalizeStatus('echec', false), 'failed');
  assert.equal(normalizeStatus('en_cours', false), 'processing');

  assert.equal(isSafeHttpUrl('https://docs.google.com/doc'), true);
  assert.equal(isSafeHttpUrl('http://example.com'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

