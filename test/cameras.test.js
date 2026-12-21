import test from 'node:test';
import assert from 'node:assert/strict';
import { findCameras } from '../src/cameras.js';

test('finds selectable cameras without requesting audio and stops the check stream', async () => {
  let stopped = 0;
  const devices = {
    async getUserMedia(constraints) {
      assert.deepEqual(constraints, { video: true, audio: false });
      return { getTracks: () => [{ stop: () => { stopped++; } }] };
    },
    async enumerateDevices() {
      return [
        { kind: 'audioinput', deviceId: 'mic', label: 'Microphone' },
        { kind: 'videoinput', deviceId: 'cam', label: 'Camera' },
        { kind: 'videoinput', deviceId: '', label: '' }
      ];
    }
  };
  assert.deepEqual(await findCameras(devices), [{ kind: 'videoinput', deviceId: 'cam', label: 'Camera' }]);
  assert.equal(stopped, 1);
});

test('stops the check stream when listing devices fails', async () => {
  let stopped = false;
  const devices = {
    async getUserMedia() { return { getTracks: () => [{ stop: () => { stopped = true; } }] }; },
    async enumerateDevices() { throw new Error('device list failed'); }
  };
  await assert.rejects(findCameras(devices), /device list failed/);
  assert.equal(stopped, true);
});

test('reports unavailable camera access and permission denial', async () => {
  await assert.rejects(findCameras(undefined), /HTTPS or localhost/);
  const denied = new Error('denied');
  const devices = {
    async getUserMedia() { throw denied; },
    async enumerateDevices() { throw new Error('should not be called'); }
  };
  await assert.rejects(findCameras(devices), (error) => error === denied);
});
