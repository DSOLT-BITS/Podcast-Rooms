import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/join.js';

const originalFetch = globalThis.fetch;
const config = {
  DAILY_API_KEY: 'test-key',
  DAILY_ROOM_NAME: 'studio',
  ROOM_PASSWORD: 'a sufficiently long password'
};

function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}
function request(body = {}) {
  return { method: 'POST', body: { name: ' Guest ', password: config.ROOM_PASSWORD, consent: true, ...body } };
}
function mockDaily(room = {}) {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith('/rooms/studio')) {
      return { ok: true, json: async () => ({ privacy: 'private', url: 'https://test.daily.co/studio', config: { max_participants: 5 }, ...room }) };
    }
    return { ok: true, json: async () => ({ token: 'test-token' }) };
  };
  return requests;
}

test.beforeEach(() => { Object.assign(process.env, config); });
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('requires a valid password and live-session acknowledgement without contacting Daily', async () => {
  const requests = mockDaily();
  for (const body of [{ password: 'wrong' }, { consent: false }, { name: ' '.repeat(3) }]) {
    const res = response();
    await handler(request(body), res);
    assert.ok([400, 401].includes(res.statusCode));
  }
  assert.equal(requests.length, 0);
});

test('fails closed if the room is public or has the wrong capacity', async () => {
  for (const room of [{ privacy: 'public' }, { config: { max_participants: 7 } }]) {
    const requests = mockDaily(room);
    const res = response();
    await handler(request(), res);
    assert.equal(res.statusCode, 503);
    assert.equal(requests.length, 1);
  }
});

test('issues a room-scoped video-only expiring token for a private five-person room', async () => {
  const requests = mockDaily();
  const res = response();
  await handler(request(), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { url: 'https://test.daily.co/studio', token: 'test-token' });
  assert.equal(res.headers['Cache-Control'], 'no-store');
  const properties = JSON.parse(requests[1].options.body).properties;
  assert.equal(properties.room_name, 'studio');
  assert.equal(properties.user_name, 'Guest');
  assert.deepEqual(properties.permissions.canSend, ['video']);
  assert.equal(properties.start_audio_off, true);
  assert.ok(properties.exp > Date.now() / 1000 && properties.exp <= Date.now() / 1000 + 3600);
});

test('rejects room audio requests from older clients and accepts video-only requests', async () => {
  const requests = mockDaily();
  let res = response();
  await handler(request({ websiteAudio: true }), res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /refresh.*CallMe/i);
  assert.equal(requests.length, 0);
  res = response();
  await handler(request({ websiteAudio: false }), res);
  assert.equal(res.statusCode, 200);
  const properties = JSON.parse(requests[1].options.body).properties;
  assert.deepEqual(properties.permissions.canSend, ['video']);
  assert.equal(properties.start_audio_off, true);
  assert.equal(properties.permissions.canAdmin, false);
});

test('rejects invalid room audio selections without contacting Daily', async () => {
  const requests = mockDaily();
  for (const websiteAudio of ['true', 1, null]) {
    const res = response();
    await handler(request({ websiteAudio }), res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(requests.length, 0);
});

test('reports configuration and provider failures without returning a token', async () => {
  process.env.ROOM_PASSWORD = 'short';
  let res = response();
  await handler(request(), res);
  assert.equal(res.statusCode, 503);
  process.env.ROOM_PASSWORD = config.ROOM_PASSWORD;
  globalThis.fetch = async () => ({ ok: false, status: 500 });
  res = response();
  await handler(request(), res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.token, undefined);
});
