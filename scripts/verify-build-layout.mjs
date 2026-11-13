import assert from 'node:assert/strict';
import fs from 'node:fs';

// Express exposes dist/ as static files. Server bundles must be elsewhere.
assert.ok(fs.existsSync('dist/index.html'), 'Frontend build is missing');
assert.ok(!fs.existsSync('dist/server.js'), 'Backend bundle must not be in the public directory');
assert.ok(!fs.existsSync('dist/migrate.js'), 'Migration bundle must not be in the public directory');
assert.ok(fs.existsSync('build/server/server.js'), 'Backend bundle is missing');
console.log('Build layout: frontend and backend bundles are separated.');
