import test from 'node:test';
import assert from 'node:assert/strict';
import { postJson } from '../src/api.js';

const originalFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('shows an actionable error for empty or non-JSON server responses', async () => {
  for (const [body, status] of [['', 404], ['<html>Not found</html>', 200]]) {
    globalThis.fetch = async () => new Response(body, { status });
    await assert.rejects(postJson('/api/create-room', {}), new RegExp(`invalid response \\(HTTP ${status}\\).*server API`, 'i'));
  }
});

test('preserves useful server errors and returns successful results', async () => {
  globalThis.fetch = async () => Response.json({ error: 'Incorrect host password.' }, { status: 401 });
  await assert.rejects(postJson('/api/create-room', {}), /Incorrect host password/);
  globalThis.fetch = async () => Response.json({ room: 'example' });
  assert.deepEqual(await postJson('/api/create-room', {}), { room: 'example' });
});

test('explains rate limiting even when the firewall response is not JSON', async () => {
  for (const body of ['', '<html>Too Many Requests</html>']) {
    globalThis.fetch = async () => new Response(body, { status: 429 });
    await assert.rejects(postJson('/api/join', {}), /Too many requests.*wait/i);
  }
});
