export async function findCameras(mediaDevices) {
  if (!mediaDevices?.getUserMedia || !mediaDevices?.enumerateDevices) {
    throw new Error('Camera access is unavailable. Use HTTPS or localhost.');
  }

  let stream;
  try {
    stream = await mediaDevices.getUserMedia({ video: true, audio: false });
  } catch (error) {
    if (!['NotReadableError', 'AbortError', 'OverconstrainedError'].includes(error?.name)) throw error;
  }

  try {
    const devices = await mediaDevices.enumerateDevices();
    return mergeCameras([], devices);
  } finally {
    stream?.getTracks?.().forEach((track) => track.stop());
  }
}

export function mergeCameras(primaryDevices, nativeDevices) {
  const cameras = new Map();
  for (const device of [...(primaryDevices || []), ...(nativeDevices || [])]) {
    if (device?.kind !== 'videoinput' || !device.deviceId) continue;
    const existing = cameras.get(device.deviceId);
    cameras.set(device.deviceId, existing
      ? { ...existing, label: existing.label || device.label || '' }
      : { kind: 'videoinput', deviceId: device.deviceId, label: device.label || '' });
  }
  return [...cameras.values()];
}

export function cameraErrorMessage(error) {
  if (['cam-in-use', 'cam-mic-in-use'].includes(error?.type) || error?.name === 'NotReadableError') {
    return 'Camera could not start and may be in use. Close other apps using it, or start OBS Virtual Camera and select it in Settings.';
  }
  if (error?.type === 'permissions' || error?.name === 'NotAllowedError') {
    return 'Camera access was denied. Allow camera access in your browser and try again.';
  }
  if (error?.type === 'not-found' || error?.name === 'NotFoundError') {
    return 'Camera not found. Check its connection and select an available camera in Settings.';
  }
  if (error?.type === 'constraints' || error?.name === 'OverconstrainedError') {
    return 'Camera could not start with the requested video settings. Try another camera.';
  }
  return 'Camera could not start. Check its connection, browser permissions, and whether another app is using it.';
}
