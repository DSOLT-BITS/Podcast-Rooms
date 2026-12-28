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
