import test from 'node:test';
import assert from 'node:assert/strict';
import createRoom from '../api/create-room.js';
import joinCode from '../api/join-code.js';
import endRoom from '../api/end-room.js';

const originalFetch = globalThis.fetch;
const hostPassword = 'host password for code testing';
const code = '012345';
const room = 'podcast-0123456789abcdef0123456789abcdef';
const codeKey = `podcast:code:${'a'.repeat(64)}`;
const storeUrl = 'https://test.upstash.io';

function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}
function request(body) { return { method: 'POST', body }; }
function storeResponse(result) {
  return { ok: true, headers: new Headers(), text: async () => JSON.stringify({ result }) };
}
function failedStoreResponse(status) {
  return { ok: false, status, headers: new Headers(), text: async () => JSON.stringify({ error: 'test failure' }) };
}

test.beforeEach(() => {
  Object.assign(process.env, {
    DAILY_API_KEY: 'test-key',
    ROOM_PASSWORD: 'guest password for code testing',
    HOST_PASSWORD: hostPassword,
    UPSTASH_REDIS_REST_URL: storeUrl,
    UPSTASH_REDIS_REST_TOKEN: 'test-token'
  });
});
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('creates an optional code without exposing its digits to the store and rejects duplicates', async () => {
  let createdRoom;
  const commands = [];
  globalThis.fetch = async (url, options) => {
    if (url === storeUrl) {
      const command = JSON.parse(options.body);
      commands.push(command);
      assert.equal(new Headers(options.headers).get('authorization'), 'Bearer test-token');
      assert.equal(options.body.includes(code), false);
      return storeResponse(1);
    }
    assert.equal(url, 'https://api.daily.co/v1/rooms');
    const body = JSON.parse(options.body);
    createdRoom = body.name;
    return { ok: true, json: async () => ({ name: body.name, privacy: 'private' }) };
  };
  let res = response();
  await createRoom(request({ hostPassword, roomCode: code }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.room, createdRoom);
  assert.equal(commands.length, 2);
  assert.equal(commands[0][0], 'eval');
  assert.equal(commands[1][0], 'eval');
  assert.equal(commands[0][3], commands[1][3]);
  assert.equal(commands[0][4], `podcast:room:${createdRoom}`);
  assert.equal(commands[0][5], createdRoom);

  globalThis.fetch = async (url) => {
    assert.equal(url, storeUrl);
    return storeResponse(0);
  };
  res = response();
  await createRoom(request({ hostPassword, roomCode: code }), res);
  assert.equal(res.statusCode, 409);
});

test('letter and number codes match regardless of case and cannot be duplicated', async () => {
  let savedKey;
  let creating = true;
  globalThis.fetch = async (url, options) => {
    if (url === storeUrl) {
      const args = JSON.parse(options.body);
      if (args[3] === 'podcast:code-attempts') {
        assert.equal(args[4], savedKey);
        return storeResponse([1, room]);
      }
      if (!creating) {
        assert.equal(args[3], savedKey);
        return storeResponse(0);
      }
      if (!savedKey) savedKey = args[3];
      else assert.equal(args[3], savedKey);
      return storeResponse(1);
    }
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      return { ok: true, json: async () => ({ name: body.name, privacy: 'private' }) };
    }
    return { ok: true };
  };
  let res = response();
  await createRoom(request({ hostPassword, roomCode: 'aB12cD' }), res);
  assert.equal(res.statusCode, 200);
  res = response();
  await joinCode(request({ roomCode: 'Ab12Cd' }), res);
  assert.equal(res.statusCode, 200);
  creating = false;
  res = response();
  await createRoom(request({ hostPassword, roomCode: 'AB12CD' }), res);
  assert.equal(res.statusCode, 409);
});

test('rejects codes with symbols, spaces, non-ASCII letters, or incorrect length', async () => {
  globalThis.fetch = async () => { throw new Error('Invalid codes must not reach a provider'); };
  for (const roomCode of ['ABC12', 'ABC1234', 'ABC12!', 'ABC12 ', 'ABC12é', 'ABC123\n']) {
    let res = response();
    await createRoom(request({ hostPassword, roomCode }), res);
    assert.equal(res.statusCode, 400, JSON.stringify(roomCode));
    res = response();
    await joinCode(request({ roomCode }), res);
    assert.equal(res.statusCode, 400, JSON.stringify(roomCode));
  }
});

test('rejects invalid codes and fails closed if code storage is unavailable', async () => {
  globalThis.fetch = async () => { throw new Error('Storage unavailable'); };
  let res = response();
  await createRoom(request({ hostPassword, roomCode: '12345' }), res);
  assert.equal(res.statusCode, 400);
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  res = response();
  await createRoom(request({ hostPassword, roomCode: code }), res);
  assert.equal(res.statusCode, 503);
  res = response();
  await joinCode(request({ roomCode: code }), res);
  assert.equal(res.statusCode, 503);
  process.env.UPSTASH_REDIS_REST_URL = storeUrl;
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
  res = response();
  await joinCode(request({ roomCode: code }), res);
  assert.equal(res.statusCode, 502);
});

test('code lookup checks the room, throttles attempts, and cleans up ended rooms', async () => {
  let roomExists = true;
  let limited = false;
  const commands = [];
  globalThis.fetch = async (url, options) => {
    if (url === storeUrl) {
      const args = JSON.parse(options.body);
      commands.push(args);
      if (args[0] === 'get') return storeResponse(codeKey);
      if (args[3] === 'podcast:code-attempts') return storeResponse(limited ? [-1, ''] : [1, room]);
      return storeResponse(1);
    }
    assert.ok(url.endsWith(`/rooms/${room}`));
    return roomExists ? { ok: true } : { ok: false, status: 404 };
  };
  let res = response();
  await joinCode(request({ roomCode: code }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.room, room);
  assert.match(res.body.invite, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  limited = true;
  res = response();
  await joinCode(request({ roomCode: code }), res);
  assert.equal(res.statusCode, 429);
  assert.equal(res.headers['Retry-After'], '60');
  limited = false;
  roomExists = false;
  res = response();
  await joinCode(request({ roomCode: code }), res);
  assert.equal(res.statusCode, 404);
  assert.equal(commands.at(-2)[0], 'get');
  assert.equal(commands.at(-1)[0], 'eval');
});

test('failed activation rolls back the Daily room and code reservation', async () => {
  const calls = [];
  let createdRoom;
  globalThis.fetch = async (url, options) => {
    if (url === storeUrl) {
      const args = JSON.parse(options.body);
      calls.push(args[0]);
      if (args[0] === 'get') return storeResponse(codeKey);
      if (calls.length === 2) return failedStoreResponse(503);
      return storeResponse(1);
    }
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      createdRoom = body.name;
      return { ok: true, json: async () => ({ name: body.name, privacy: 'private' }) };
    }
    assert.equal(options.method, 'DELETE');
    assert.ok(url.endsWith(`/rooms/${createdRoom}`));
    return { ok: true };
  };
  const res = response();
  await createRoom(request({ hostPassword, roomCode: code }), res);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(calls, ['eval', 'eval', 'get', 'eval']);
});

test('ending can retry code cleanup after Daily has already deleted the room', async () => {
  let attempt = 0;
  globalThis.fetch = async (url, options) => {
    if (url === storeUrl) {
      if (attempt === 1) return failedStoreResponse(503);
      return storeResponse(JSON.parse(options.body)[0] === 'get' ? codeKey : 1);
    }
    assert.equal(options.method, 'DELETE');
    attempt++;
    return attempt === 1
      ? { ok: true, json: async () => ({ deleted: true, name: room }) }
      : { ok: false, status: 404 };
  };
  let res = response();
  await endRoom(request({ room, hostPassword }), res);
  assert.equal(res.statusCode, 502);
  assert.match(res.body.error, /Retry/);
  res = response();
  await endRoom(request({ room, hostPassword }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ended: true });
});
