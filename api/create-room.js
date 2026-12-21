import { randomUUID } from 'node:crypto';
import { dailyHeaders, hostConfig, roomInvite, samePassword } from '../server/room.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const config = hostConfig();
  if (!config) {
    console.error('Host or room credentials are missing, too short, or identical.');
    return res.status(503).json({ error: 'Host access is not configured. Set DAILY_API_KEY and distinct HOST_PASSWORD and ROOM_PASSWORD values of 20–256 characters on the server.' });
  }
  const password = req.body?.hostPassword;
  if (typeof password !== 'string' || password.length > 256 || !samePassword(password, config.hostPassword)) {
    return res.status(401).json({ error: 'Incorrect host password.' });
  }
  const roomName = `podcast-${randomUUID().replace(/-/g, '')}`;
  try {
    const response = await fetch('https://api.daily.co/v1/rooms', {
      method: 'POST',
      headers: dailyHeaders(config.key),
      body: JSON.stringify({
        name: roomName,
        privacy: 'private',
        properties: { max_participants: 6, start_audio_off: true, start_video_off: true, enable_screenshare: false }
      })
    });
    if (!response.ok) throw new Error(`Daily room creation failed: ${response.status}`);
    const created = await response.json();
    if (created.name !== roomName || created.privacy !== 'private') throw new Error('Daily returned an invalid room.');
    return res.status(200).json({ room: roomName, invite: roomInvite(config.key, roomName) });
  } catch (error) {
    console.error('Unable to create room:', error);
    return res.status(502).json({ error: 'Could not create the room. Try again or check Daily.' });
  }
}
