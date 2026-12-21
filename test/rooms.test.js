import test from 'node:test';
import assert from 'node:assert/strict';
import createRoom from '../api/create-room.js';
import endRoom from '../api/end-room.js';
import join from '../api/join.js';

const originalFetch = globalThis.fetch;
const hostPassword = 'a different host password 123';
const guestPassword = 'a long guest room password 123';
const room = 'podcast-0123456789abcdef0123456789abcdef';

function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}
function request(body) { return { method: 'POST', body }; }

test.beforeEach(() => {
  Object.assign(process.env, { DAILY_API_KEY: 'test-key', ROOM_PASSWORD: guestPassword, HOST_PASSWORD: hostPassword });
});
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('only a distinct host password can create a private six-person room', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.equal(url, 'https://api.daily.co/v1/rooms');
    assert.match(body.name, /^podcast-[a-f0-9]{32}$/);
    assert.equal(body.privacy, 'private');
    assert.equal(body.properties.max_participants, 6);
    assert.equal(body.properties.start_audio_off, true);
    return { ok: true, json: async () => ({ name: body.name, privacy: 'private' }) };
  };
  let res = response();
  await createRoom(request({ hostPassword: guestPassword }), res);
  assert.equal(res.statusCode, 401);
  assert.equal(calls, 0);
  res = response();
  await createRoom(request({ hostPassword }), res);
  assert.equal(res.statusCode, 200);
  assert.match(res.body.room, /^podcast-[a-f0-9]{32}$/);
  assert.match(res.body.invite, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  process.env.HOST_PASSWORD = guestPassword;
  res = response();
  await createRoom(request({ hostPassword: guestPassword }), res);
  assert.equal(res.statusCode, 503);
  assert.equal(calls, 1);
});

test('a private invite grants access only to its room and still requires acknowledgement', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    if (url === 'https://api.daily.co/v1/rooms') {
      const body = JSON.parse(options.body);
      return { ok: true, json: async () => ({ name: body.name, privacy: 'private' }) };
    }
    if (url.includes('/rooms/')) {
      const name = url.split('/').pop();
      return { ok: true, json: async () => ({ privacy: 'private', url: `https://test.daily.co/${name}`, config: { max_participants: 6 } }) };
    }
    return { ok: true, json: async () => ({ token: 'test-token' }) };
  };
  const created = response();
  await createRoom(request({ hostPassword }), created);
  const { room: invitedRoom, invite } = created.body;
  const otherRoom = 'podcast-ffffffffffffffffffffffffffffffff';
  const before = calls;
  for (const body of [
    { room: invitedRoom, name: 'Guest', invite: 'invalid', consent: true },
    { room: otherRoom, name: 'Guest', invite, consent: true },
    { room: invitedRoom, name: 'Guest', invite, consent: false },
    { room: invitedRoom, name: 'Guest', consent: true }
  ]) {
    const res = response();
    await join(request(body), res);
    assert.ok([400, 401].includes(res.statusCode));
  }
  assert.equal(calls, before);
  let res = response();
  await join(request({ room: invitedRoom, name: 'Guest', invite, consent: true }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.invite, invite);
  assert.equal(res.body.token, 'test-token');
  process.env.DAILY_API_KEY = 'rotated-key';
  res = response();
  await join(request({ room: invitedRoom, name: 'Guest', invite, consent: true }), res);
  assert.equal(res.statusCode, 401);
});

test('a guest with the shared password joins only the room in their invitation', async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith(`/rooms/${room}`)) {
      return { ok: true, json: async () => ({ privacy: 'private', url: `https://test.daily.co/${room}`, config: { max_participants: 6 } }) };
    }
    return { ok: true, json: async () => ({ token: 'test-token' }) };
  };
  let res = response();
  await join(request({ room: '../other', name: 'Guest', password: guestPassword, consent: true }), res);
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
  res = response();
  await join(request({ room, name: 'Guest', password: guestPassword, consent: true }), res);
  assert.equal(res.statusCode, 200);
  assert.match(res.body.invite, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(JSON.parse(calls[1].options.body).properties.room_name, room);
});

test('accepts a Daily room URL with a trailing slash but rejects extra URL parameters', async () => {
  for (const [suffix, expectedStatus] of [['/', 200], ['?unexpected=value', 503]]) {
    globalThis.fetch = async (url) => url.endsWith(`/rooms/${room}`)
      ? { ok: true, json: async () => ({ privacy: 'private', url: `https://test.daily.co/${room}${suffix}`, config: { max_participants: 6 } }) }
      : { ok: true, json: async () => ({ token: 'test-token' }) };
    const res = response();
    await join(request({ room, name: 'Guest', password: guestPassword, consent: true }), res);
    assert.equal(res.statusCode, expectedStatus);
  }
});

test('ending requires host authorization and deletes only a generated room', async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ deleted: true, name: room }) };
  };
  let res = response();
  await endRoom(request({ room, hostPassword: guestPassword }), res);
  assert.equal(res.statusCode, 401);
  res = response();
  await endRoom(request({ room: 'some-other-room', hostPassword }), res);
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
  res = response();
  await endRoom(request({ room, hostPassword }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ended: true });
  assert.equal(calls[0].options.method, 'DELETE');
  assert.ok(calls[0].url.endsWith(`/rooms/${room}`));
});

test('a missing or failed room is reported without issuing a token or claiming it ended', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  let res = response();
  await join(request({ room, name: 'Guest', password: guestPassword, consent: true }), res);
  assert.equal(res.statusCode, 404);
  res = response();
  await endRoom(request({ room, hostPassword }), res);
  assert.equal(res.statusCode, 404);
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  res = response();
  await createRoom(request({ hostPassword }), res);
  assert.equal(res.statusCode, 502);
});
