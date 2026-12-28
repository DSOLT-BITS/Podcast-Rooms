import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraErrorMessage, findCameras, mergeCameras } from '../src/cameras.js';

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

test('lists cameras when the check stream is busy or unavailable', async () => {
  const busy = new Error('device busy');
  busy.name = 'NotReadableError';
  const devices = {
    async getUserMedia() { throw busy; },
    async enumerateDevices() {
      return [
        { kind: 'videoinput', deviceId: 'obs', label: 'OBS Virtual Camera' },
        { kind: 'videoinput', deviceId: 'rode-1', label: 'RØDE Caster Camera 1' },
        { kind: 'videoinput', deviceId: 'rode-1', label: 'RØDE Caster Camera 1' }
      ];
    }
  };
  assert.deepEqual(await findCameras(devices), [
    { kind: 'videoinput', deviceId: 'obs', label: 'OBS Virtual Camera' },
    { kind: 'videoinput', deviceId: 'rode-1', label: 'RØDE Caster Camera 1' }
  ]);
});

test('merges Daily and native cameras without duplicate device ids', () => {
  const cameras = mergeCameras(
    [{ kind: 'videoinput', deviceId: 'obs', label: 'OBS' }],
    [
      { kind: 'videoinput', deviceId: 'obs', label: 'OBS Virtual Camera' },
      { kind: 'videoinput', deviceId: 'rode', label: 'RØDE Caster Camera' },
      { kind: 'audioinput', deviceId: 'mic', label: 'Microphone' }
    ]
  );
  assert.deepEqual(cameras, [
    { kind: 'videoinput', deviceId: 'obs', label: 'OBS' },
    { kind: 'videoinput', deviceId: 'rode', label: 'RØDE Caster Camera' }
  ]);
});

test('distinguishes cameras in use from permission and other errors', () => {
  assert.match(cameraErrorMessage({ type: 'cam-in-use' }), /in use.*OBS Virtual Camera/);
  assert.match(cameraErrorMessage({ name: 'NotReadableError' }), /in use.*OBS Virtual Camera/);
  assert.match(cameraErrorMessage({ type: 'permissions' }), /denied/);
  assert.match(cameraErrorMessage({ type: 'not-found' }), /not found/);
  assert.match(cameraErrorMessage({ type: 'constraints' }), /video settings/);
  assert.match(cameraErrorMessage({}), /could not start/);
});
