import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import http from 'node:http';
import { once } from 'node:events';

test('Vite loads local server credentials and serves the room API', async () => {
  const project = process.cwd();
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'podcast-room-test-'));
  const envFile = join(temporaryDirectory, '.env.local');
  const keys = ['DAILY_API_KEY', 'ROOM_PASSWORD', 'HOST_PASSWORD', 'DAILY_ROOM_NAME', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  let vite;
  let server;
  try {
    await writeFile(envFile, [
      'DAILY_API_KEY=test-key',
      'ROOM_PASSWORD=local guest password for testing',
      'HOST_PASSWORD=local host password for testing',
      'UPSTASH_REDIS_REST_URL=https://test.upstash.io',
      'UPSTASH_REDIS_REST_TOKEN=test-token'
    ].join('\n'));
    for (const key of keys) delete process.env[key];
    process.chdir(temporaryDirectory);
    vite = await createServer({
      configFile: resolve(project, 'vite.config.js'),
      root: temporaryDirectory,
      cacheDir: resolve(project, 'node_modules', '.vite'),
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, watch: null }
    });
    server = http.createServer(vite.middlewares);
    assert.equal(process.env.UPSTASH_REDIS_REST_URL, 'https://test.upstash.io');
    assert.equal(process.env.UPSTASH_REDIS_REST_TOKEN, 'test-token');
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const response = await new Promise((resolveResponse, reject) => {
      const req = http.request({
        host: '127.0.0.1', port: server.address().port, path: '/api/create-room', method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => resolveResponse({ status: res.statusCode, body }));
      });
      req.on('error', reject);
      req.end(JSON.stringify({ hostPassword: 'wrong-password' }));
    });
    assert.equal(response.status, 401);
    assert.match(JSON.parse(response.body).error, /Incorrect host password/);
  } finally {
    if (server) await new Promise((done, reject) => server.close((error) => error ? reject(error) : done()));
    if (vite) await vite.close();
    process.chdir(project);
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    await unlink(envFile);
    await rmdir(temporaryDirectory);
  }
});
