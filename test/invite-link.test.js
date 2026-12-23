import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteFragment, readCallmeId } from '../src/invite-link.js';

test('preserves a CallMe ID alongside the room invite', () => {
  const fragment = inviteFragment('private-invite', 'ID + & 123');
  const params = new URLSearchParams(fragment);
  assert.equal(params.get('invite'), 'private-invite');
  assert.deepEqual(readCallmeId(`#${fragment}`), { value: 'ID + & 123', invalid: false });
});

test('supports existing links and reports invalid CallMe IDs', () => {
  assert.equal(inviteFragment('private-invite', ''), 'invite=private-invite');
  assert.deepEqual(readCallmeId('#invite=private-invite'), { value: '', invalid: false });
  assert.deepEqual(readCallmeId('#callme=%20%20'), { value: '', invalid: true });
  assert.deepEqual(readCallmeId(`#callme=${'a'.repeat(101)}`), { value: '', invalid: true });
});
