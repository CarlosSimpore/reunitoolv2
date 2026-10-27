import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function listen(server: http.Server) {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}
async function close(server: http.Server) {
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
}

test('stored S3 audio is forwarded on reprocessing with the authenticated organisation metadata', async () => {
  const objects = new Map<string, Buffer>();
  const storage = http.createServer(async (req, res) => {
    const key = (req.url || '').split('?')[0];
    if (req.method === 'PUT') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      objects.set(key, Buffer.concat(chunks));
      res.writeHead(200, { ETag: '"test"' }); res.end();
    } else if (objects.has(key)) {
      const content = objects.get(key)!;
      res.writeHead(200, { 'Content-Length': content.length, 'Content-Type': 'audio/webm' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } else { res.writeHead(404); res.end(); }
  });
  const intakes: FormData[] = [];
  const intake = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    intakes.push(await new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type']! } }).formData());
    res.writeHead(200); res.end('{}');
  });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reunitool-s3-processing-'));
  let appServer: http.Server | undefined;
  try {
    const endpoint = await listen(storage);
    const webhook = await listen(intake);
    Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: '', DATA_DIR: dataDir,
      STORAGE_DRIVER: 's3', STORAGE_ENDPOINT: endpoint, STORAGE_BUCKET: 'recordings',
      STORAGE_ACCESS_KEY: 'test', STORAGE_SECRET_KEY: 'test', N8N_MEETING_WEBHOOK_URL: webhook });
    const { app } = await import('../server');
    appServer = http.createServer(app);
    const base = await listen(appServer);
    const registration = await fetch(`${base}/api/auth/register-org`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ org_nom: 'Direction des Finances', org_sigle: 'DF', nom: 'Admin', prenom: 'Test', email: 's3@test.invalid', password: 'ProductionTest123!' }) });
    assert.equal(registration.status, 201, await registration.clone().text());
    const cookie = registration.headers.get('set-cookie')!.split(';')[0];
    const referenceText = '%PDF-1.4 Reference du compte rendu';
    const reference = new FormData(); reference.set('nom','Référence de présentation'); reference.set('description','Conserver les rubriques décisions et actions.'); reference.set('file',new Blob([referenceText],{type:'application/pdf'}),'reference.pdf');
    const modelResponse = await fetch(`${base}/api/templates`,{method:'POST',headers:{cookie},body:reference});
    assert.equal(modelResponse.status,201);
    const {template} = await modelResponse.json();
    const audio = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
    const form = new FormData();
    form.set('file', new Blob([audio], { type: 'audio/webm' }), 'recording.webm');
    form.set('title', 'Budget');
    form.set('document_template_id',template.id);
    const created = await fetch(`${base}/api/meetings/process`, { method: 'POST', headers: { cookie }, body: form });
    assert.equal(created.status, 200, await created.clone().text());
    const { session_id } = await created.json();
    const processed = await fetch(`${base}/api/meetings/${session_id}/process`, { method: 'POST', headers: { cookie } });
    assert.equal(processed.status, 200, await processed.clone().text());
    assert.equal(intakes.length, 2);
    const storedAudio = intakes[1].get('audio_file') as File | null;
    assert.ok(storedAudio, 'reprocessing must include stored audio_file');
    assert.deepEqual(new Uint8Array(await storedAudio.arrayBuffer()), audio);
    for (const data of intakes) {
      assert.equal(data.get('organisation_nom'), 'Direction des Finances');
      assert.equal(data.get('session_id'), session_id);
      assert.equal(data.get('titre_reunion'), 'Budget');
      const forwardedReference = data.get('template_file') as File | null;
      assert.ok(forwardedReference, 'the private template must be provided as bytes to n8n');
      assert.equal(await forwardedReference.text(),referenceText);
      assert.equal(data.get('template_description'),'Conserver les rubriques décisions et actions.');
    }
    const locked = await fetch(`${base}/api/meetings/${session_id}/compte-rendu`, { method: 'PATCH', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ synthese_executive: 'Official', lockOfficial: true }) });
    assert.equal(locked.status, 200, await locked.clone().text());
    const forbidden = await fetch(`${base}/api/meetings/${session_id}/process`, { method: 'POST', headers: { cookie } });
    assert.equal(forbidden.status, 409, await forbidden.clone().text());
    assert.equal((await forbidden.json()).code, 'OFFICIAL_REPORT_LOCKED');
    assert.equal(intakes.length, 2, 'a validated report must not trigger another n8n intake');
    const preserved = await fetch(`${base}/api/meetings/${session_id}`, { headers: { cookie } });
    assert.equal((await preserved.json()).statut, 'VALIDE');
    assert.equal(fs.readdirSync(path.join(dataDir, 'tmp')).length, 0, 'processing temporary files are removed');
  } finally {
    if (appServer) await close(appServer);
    await close(storage); await close(intake);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
