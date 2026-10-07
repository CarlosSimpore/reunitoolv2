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

test('Multipart Proxy - rejects unsupported MIME type', async () => {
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
  const found = listData.list.find((m: any) => m.id === 'meet-test-audio-1');
  assert.ok(found);
  assert.equal(found.title, 'Audio Session Test');
  assert.equal(found.capture_mode, 'audio');
});

test('Multipart Proxy - accepts video WebM and queues job with video capture mode', async () => {
  const fakeWebmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81]);
  const videoBlob = new Blob([fakeWebmBytes], { type: 'video/webm' });

  const form = new FormData();
  form.append('title', 'Video Session Test');
  form.append('platform', 'google_meet');
  form.append('capture_mode', 'video');
  form.append('meeting_id', 'meet-test-video-1');
  form.append('file', videoBlob, 'video_recording.webm');

  const res = await fetch(`${baseUrl}/api/meetings/process`, {
    method: 'POST',
    body: form
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.meeting_id, 'meet-test-video-1');

  // Verify meeting is found via GET /api/meetings/:id
  const getRes = await fetch(`${baseUrl}/api/meetings/meet-test-video-1`);
  assert.equal(getRes.status, 200);
  const meeting = await getRes.json();
  assert.equal(meeting.capture_mode, 'video');
  assert.equal(meeting.title, 'Video Session Test');
});

