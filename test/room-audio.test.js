import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomAudioPlayback } from '../src/room-audio.js';

const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

function setup(play = async () => {}) {
  const states = [];
  const errors = [];
  const audio = { srcObject: null, paused: 0, play, pause() { this.paused++; } };
  const playback = new RoomAudioPlayback({
    onBlockedChange: (blocked) => states.push(blocked),
    onError: (error) => errors.push(error),
    createStream: (track) => ({ getAudioTracks: () => [track] })
  });
  return { audio, playback, states, errors };
}

test('plays remote audio and detaches it when the track ends', async () => {
  let plays = 0;
  const { audio, playback } = setup(async () => { plays++; });
  const track = { id: 'remote-audio' };
  playback.setTrack(audio, track);
  await nextTurn();
  assert.equal(plays, 1);
  assert.equal(audio.srcObject.getAudioTracks()[0], track);
  playback.setTrack(audio, track);
  assert.equal(plays, 1);
  playback.setTrack(audio, null);
  assert.equal(audio.srcObject, null);
  assert.ok(audio.paused > 0);
});

test('reports blocked playback and retries after a user action', async () => {
  let attempts = 0;
  const { audio, playback, states, errors } = setup(async () => {
    if (++attempts === 1) throw new Error('autoplay blocked');
  });
  playback.setTrack(audio, { id: 'remote-audio' });
  await nextTurn();
  assert.equal(states.at(-1), true);
  assert.match(errors[0].message, /autoplay blocked/);
  await playback.retry();
  assert.equal(attempts, 2);
  assert.equal(states.at(-1), false);
});

test('ignores a stale playback failure after the participant leaves', async () => {
  let rejectPlay;
  const { audio, playback, states, errors } = setup(() => new Promise((resolve, reject) => { rejectPlay = reject; }));
  playback.setTrack(audio, { id: 'remote-audio' });
  playback.remove(audio);
  rejectPlay(new Error('interrupted'));
  await nextTurn();
  assert.equal(audio.srcObject, null);
  assert.equal(states.at(-1), false);
  assert.equal(errors.length, 0);
});
