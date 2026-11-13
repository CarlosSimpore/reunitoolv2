import assert from 'node:assert/strict';
import fs from 'node:fs';

// Only exercise a local Hosting emulator: never send this smoke test to a real site.
const base = new URL(process.env.HOSTING_EMULATOR_URL || 'http://127.0.0.1:5000');
if (base.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) {
  throw new Error('HOSTING_EMULATOR_URL must be a local HTTP address');
}

const request = pathname => fetch(new URL(pathname, base));
const index = await request('/');
assert.equal(index.status, 200);
assert.match(index.headers.get('content-type') || '', /text\/html/i);
assert.match(index.headers.get('content-security-policy') || '', /default-src 'self'/);
assert.equal(index.headers.get('x-frame-options'), 'DENY');
assert.match(await index.text(), /id="root"/);

const spa = await request('/route-fictive');
assert.equal(spa.status, 200);
assert.match(spa.headers.get('content-type') || '', /text\/html/i);

const asset = fs.readdirSync('build/hosting/assets').find(name => name.endsWith('.js'));
assert.ok(asset, 'No JavaScript asset: run npm run build:hosting first');
const assetResponse = await request(`/assets/${encodeURIComponent(asset)}`);
assert.equal(assetResponse.status, 200);
assert.match(assetResponse.headers.get('cache-control') || '', /immutable/i);

for (const internalFile of ['/server.js', '/migrate.js']) {
  const response = await request(internalFile);
  // The SPA fallback may answer 200, but it must never serve a server bundle.
  assert.ok(response.status === 404 || /text\/html/i.test(response.headers.get('content-type') || ''));
}

console.log('Hosting local : frontend, SPA, en-têtes et cache vérifiés ; aucun bundle serveur servi.');
