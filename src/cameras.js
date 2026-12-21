export async function findCameras(mediaDevices) {
  if (!mediaDevices?.getUserMedia || !mediaDevices?.enumerateDevices) {
    throw new Error('Camera access is unavailable. Use HTTPS or localhost.');
  }

  const stream = await mediaDevices.getUserMedia({ video: true, audio: false });
  try {
    const devices = await mediaDevices.enumerateDevices();
    return devices.filter((device) => device.kind === 'videoinput' && device.deviceId);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}
