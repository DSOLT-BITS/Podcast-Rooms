import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { devApiMiddleware } from '../server/dev-api.js';

const originalFetch = globalThis.fetch;
const hostPassword = 'host password for local testing';
let server;
let port;

function request(path, { method = 'POST', body = '{}' } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, path, method,
      headers: { 'Content-Type': 'application/json' }
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test.before(async () => {
  server = http.createServer((req, res) => {
    devApiMiddleware(req, res, () => { res.statusCode = 404; res.end(); });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  port = server.address().port;
});
test.after(async () => {
  globalThis.fetch = originalFetch;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});
test.beforeEach(() => {
  Object.assign(process.env, {
    DAILY_API_KEY: 'test-key',
    ROOM_PASSWORD: 'guest password for local testing',
    HOST_PASSWORD: hostPassword
  });
});
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('local create-room route invokes the real handler and returns JSON', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.daily.co/v1/rooms');
    const room = JSON.parse(options.body);
    assert.equal(room.privacy, 'private');
    assert.equal(room.properties.max_participants, 6);
    return { ok: true, json: async () => ({ name: room.name, privacy: 'private' }) };
  };
  const result = await request('/api/create-room', { body: JSON.stringify({ hostPassword }) });
  assert.equal(result.status, 200);
  assert.match(result.headers['content-type'], /^application\/json/);
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.match(JSON.parse(result.body).room, /^podcast-[a-f0-9]{32}$/);
});

test('local API surfaces missing configuration and rejects invalid requests', async () => {
  delete process.env.HOST_PASSWORD;
  let result = await request('/api/create-room');
  assert.equal(result.status, 503);
  assert.match(JSON.parse(result.body).error, /HOST_PASSWORD/);
  result = await request('/api/create-room', { body: '{' });
  assert.equal(result.status, 400);
  result = await request('/api/create-room', { body: 'x'.repeat(16 * 1024 + 1) });
  assert.equal(result.status, 413);
  result = await request('/api/create-room', { method: 'GET', body: '' });
  assert.equal(result.status, 405);
  assert.equal(result.headers.allow, 'POST');
});

test('local server registers the room-code lookup route', async () => {
  const result = await request('/api/join-code', { method: 'GET', body: '' });
  assert.equal(result.status, 405);
  assert.equal(result.headers.allow, 'POST');
});
