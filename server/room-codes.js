import { createHmac } from 'node:crypto';

export function isRoomCode(value) {
  return typeof value === 'string' && value.length === 6 && /^[A-Za-z0-9]+$/.test(value);
}

const reserveScript = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('SET', KEYS[1], 'pending:' .. ARGV[1], 'EX', 600)
redis.call('SET', KEYS[2], KEYS[1], 'EX', 600)
return 1
`;
const activateScript = `
if redis.call('GET', KEYS[1]) ~= 'pending:' .. ARGV[1] or redis.call('GET', KEYS[2]) ~= KEYS[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[1])
redis.call('PERSIST', KEYS[2])
return 1
`;
const removeScript = `
local current = redis.call('GET', KEYS[1])
if current == ARGV[1] or current == 'pending:' .. ARGV[1] then redis.call('DEL', KEYS[1]) end
if redis.call('GET', KEYS[2]) == KEYS[1] then redis.call('DEL', KEYS[2]) end
return 1
`;
const lookupScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], 60) end
if count > 10 then return {-1, ''} end
local room = redis.call('GET', KEYS[2])
if not room or string.sub(room, 1, 8) == 'pending:' then return {0, ''} end
return {1, room}
`;

export function codeStoreConfig() {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  if (!url && !token) return null;
  if (!url || !token) throw new Error('Room-code storage is not fully configured.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.upstash.io') ||
      parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') {
    throw new Error('Room-code storage URL is invalid.');
  }
  return { url: parsed.href, token };
}

function codeKey(key, code) {
  const digest = createHmac('sha256', key).update('podcast-room-code-v1:').update(code.toUpperCase()).digest('hex');
  return `podcast:code:${digest}`;
}

function roomKey(room) {
  return `podcast:room:${room}`;
}

async function command(config, args) {
  const response = await fetch(config.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  if (!response.ok) throw new Error(`Room-code storage request failed (HTTP ${response.status}).`);
  const body = await response.json();
  if (!body || typeof body !== 'object' || !Object.hasOwn(body, 'result')) {
    throw new Error('Room-code storage returned an invalid response.');
  }
  return body.result;
}

export async function reserveRoomCode(config, key, code, room) {
  const result = await command(config, ['EVAL', reserveScript, 2, codeKey(key, code), roomKey(room), room]);
  if (result !== 0 && result !== 1) throw new Error('Room-code reservation returned an invalid response.');
  return result === 1;
}

export async function activateRoomCode(config, key, code, room) {
  const result = await command(config, ['EVAL', activateScript, 2, codeKey(key, code), roomKey(room), room]);
  if (result !== 1) throw new Error('Room-code reservation expired or could not be activated.');
}

export async function removeRoomCode(config, room) {
  const reverse = roomKey(room);
  const storedCodeKey = await command(config, ['GET', reverse]);
  if (storedCodeKey === null) return false;
  if (typeof storedCodeKey !== 'string' || !/^podcast:code:[a-f0-9]{64}$/.test(storedCodeKey)) {
    throw new Error('Room-code storage returned an invalid room mapping.');
  }
  const result = await command(config, ['EVAL', removeScript, 2, storedCodeKey, reverse, room]);
  if (result !== 1) throw new Error('Room-code cleanup returned an invalid response.');
  return true;
}

export async function findRoomCode(config, key, code) {
  const result = await command(config, ['EVAL', lookupScript, 2, 'podcast:code-attempts', codeKey(key, code)]);
  if (!Array.isArray(result) || ![-1, 0, 1].includes(result[0]) || typeof result[1] !== 'string') {
    throw new Error('Room-code lookup returned an invalid response.');
  }
  return { limited: result[0] === -1, room: result[0] === 1 ? result[1] : null };
}
