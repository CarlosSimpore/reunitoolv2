import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function runChild(code: string, env: NodeJS.ProcessEnv, timeoutMs = 9000) {
  return new Promise<{ code: number | null; output: string; timedOut: boolean }>(resolve => {
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
      env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe']
    });
    let output = '';
    let timedOut = false;
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, timeoutMs);
    child.on('exit', code => { clearTimeout(timer); resolve({ code, output, timedOut }); });
  });
}

test('production repository never silently returns a local fallback before initialization', async () => {
  const result = await runChild(`
    const { getMeetingRepository } = await import('./server/db/index.ts');
    try { getMeetingRepository(); process.exitCode = 2; }
    catch (err) { if (!/initializ|ready/i.test(err.message)) throw err; }
  `, { NODE_ENV: 'production', DATABASE_URL: '' });
  assert.equal(result.code, 0, result.output);
});

test('production exits without listening when PostgreSQL cannot initialize', async () => {
  const dataDir = mkdtempSync(path.join(os.tmpdir(), 'reunitool-startup-'));
  try {
    const result = await runChild(`await import('./server.ts')`, {
      NODE_ENV: 'production', PORT: '49197', DATA_DIR: dataDir,
      DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/unused',
      PUBLIC_APP_URL: 'https://production.example.test', STORAGE_DRIVER: 's3',
      STORAGE_BUCKET: 'test', STORAGE_ACCESS_KEY: 'test', STORAGE_SECRET_KEY: 'test',
      N8N_MEETING_WEBHOOK_URL: 'https://pipeline.example.test/webhook',
      N8N_WEBHOOK_SECRET: 'test', N8N_CALLBACK_SECRET: 'test',
      EXTENSION_ORIGINS: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop'
    });
    assert.equal(result.timedOut, false, result.output);
    assert.equal(result.code, 1, result.output);
    assert.doesNotMatch(result.output, /server running on/);
  } finally { rmSync(dataDir, { recursive: true, force: true }); }
});

test('database authentication failures return an API error without terminating the server', async () => {
  const dataDir = mkdtempSync(path.join(os.tmpdir(), 'reunitool-auth-failure-'));
  try {
    const result = await runChild(`
      const assert = await import('node:assert/strict');
      const { app } = await import('./server.ts');
      const server = app.listen(0, '127.0.0.1');
      await new Promise(resolve => server.once('listening', resolve));
      process.env.NODE_ENV = 'production';
      try {
        const health = await fetch('http://127.0.0.1:' + server.address().port + '/api/health');
        assert.equal(health.status, 503);
        assert.equal((await health.json()).database, 'unavailable');
        const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/auth/me', {
          headers: { 'x-reunitool-token': 'rtx_unavailable-database-test' }
        });
        assert.equal(response.status, 503);
        assert.equal((await response.json()).error, 'Service temporairement indisponible');
      } finally { await new Promise(resolve => server.close(resolve)); }
    `, { NODE_ENV: 'test', DATABASE_URL: '', STORAGE_DRIVER: 'local', DATA_DIR: dataDir });
    assert.equal(result.timedOut, false, result.output);
    assert.equal(result.code, 0, result.output);
  } finally { rmSync(dataDir, { recursive: true, force: true }); }
});
