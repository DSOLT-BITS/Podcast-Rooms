import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteFragment, parseInviteLink, readCallmeId } from '../src/invite-link.js';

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

test('accepts same-site invites and preserves their access and CallMe details', () => {
  const origin = 'https://podcast.example';
  const room = 'podcast-0123456789abcdef0123456789abcdef';
  const link = `${origin}/?room=${room}#invite=${'a'.repeat(43)}&callme=ID+123`;
  assert.equal(parseInviteLink(`  ${link}  `, origin), link);
  assert.equal(parseInviteLink(`${origin}/?room=${room}`, origin), `${origin}/?room=${room}`);
});

test('rejects malformed, other-site and invalid room links', () => {
  const origin = 'https://podcast.example';
  const room = 'podcast-0123456789abcdef0123456789abcdef';
  for (const link of [
    'not a link',
    `https://other.example/?room=${room}`,
    `${origin}/legal.html?room=${room}`,
    `${origin}/?room=invalid`,
    `${origin}/?room=${room}#invite=invalid`
  ]) {
    assert.throws(() => parseInviteLink(link, origin), /invite link|link is not for this site/i);
  }
});
