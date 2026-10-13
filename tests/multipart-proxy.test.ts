import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../server';

let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await new Promise<void>(resolve => {
    // Listen on dynamic ephemeral port for testing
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

test('Multipart Proxy - rejects empty file', async () => {
  const form = new FormData();
  form.append('event', 'meeting.recording.ready');
  form.append('platform', 'google_meet');
  form.append('title', 'Empty Audio Test');
  // 0-byte file
  const emptyBlob = new Blob([], { type: 'audio/webm' });
  form.append('file', emptyBlob, 'empty.webm');

  const res = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });

  assert.equal(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /vide|empty/i);
});

test('Multipart Proxy - rejects unsupported MIME type for recording', async () => {
  const form = new FormData();
  form.append('title', 'Bad MIME Test');
  const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
  form.append('file', pdfBlob, 'doc.pdf');

  const res = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });

  assert.equal(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /Type MIME non supporté/i);
});

test('Multipart Proxy - accepts audio WebM and queues job', async () => {
  // WebM container header: 0x1A 0x45 0xDF 0xA3
  const fakeWebmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81]);
  const audioBlob = new Blob([fakeWebmBytes], { type: 'audio/webm' });

  const form = new FormData();
  form.append('title', 'Audio Session Test');
  form.append('platform', 'google_meet');
  form.append('capture_mode', 'audio');
  form.append('meeting_id', 'meet-test-audio-1');
  form.append('file', audioBlob, 'recording.webm');

  const res = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.meeting_id, 'meet-test-audio-1');
  assert.equal(data.status, 'processing');

  // Verify meeting is listed
  const listRes = await fetch(`${baseUrl}/api/meetings`);
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  const found = listData.list.find((m: any) => m.id === 'meet-test-audio-1' || m.external_meeting_id === 'meet-test-audio-1');
  assert.ok(found);
  assert.equal(found.title, 'Audio Session Test');
  assert.equal(found.capture_mode, 'audio');
});

test('Meeting Attachments - attaches document reference to existing meeting', async () => {
  // 1. Create a meeting first
  const fakeWebmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81]);
  const audioBlob = new Blob([fakeWebmBytes], { type: 'audio/webm' });

  const form = new FormData();
  form.append('title', 'Meeting With Files');
  form.append('file', audioBlob, 'recording.webm');

  const createRes = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });
  const created = await createRes.json();
  const meetingId = created.session_id;

  // 2. Attach a PDF document reference to this meeting
  const attachForm = new FormData();
  const docBlob = new Blob(['%PDF-1.4 Mock document content'], { type: 'application/pdf' });
  attachForm.append('file', docBlob, 'note_cadrage.pdf');
  attachForm.append('type_fichier', 'document_reference');

  const attachRes = await fetch(`${baseUrl}/api/meetings/${meetingId}/files`, {
    method: 'POST',
    body: attachForm
  });

  assert.equal(attachRes.status, 201);
  const attachData = await attachRes.json();
  assert.ok(attachData.attachment);
  assert.equal(attachData.attachment.nom_fichier, 'note_cadrage.pdf');
  assert.equal(attachData.attachment.reunion_id, meetingId);

  // 3. List attachments for this meeting
  const filesRes = await fetch(`${baseUrl}/api/meetings/${meetingId}/files`);
  assert.equal(filesRes.status, 200);
  const filesData = await filesRes.json();
  assert.ok(Array.isArray(filesData.files));
  const attachedFile = filesData.files.find((f: any) => f.nom_fichier === 'note_cadrage.pdf');
  assert.ok(attachedFile);
});
