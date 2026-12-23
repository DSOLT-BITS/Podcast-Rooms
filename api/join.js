import { dailyHeaders, invitePattern, roomInvite, roomPattern, samePassword } from '../server/room.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const { DAILY_API_KEY: key, DAILY_ROOM_NAME: legacyRoom, ROOM_PASSWORD: password } = process.env;
  const { name, password: supplied, consent, room, invite, websiteAudio } = req.body || {};
  if (room !== undefined && (typeof room !== 'string' || !roomPattern.test(room))) {
    return res.status(400).json({ error: 'This room link is invalid. Ask the host for a new link.' });
  }
  const roomName = room || legacyRoom;
  if (!key || !roomName || !password || password.length < 20 || password.length > 256 ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(roomName)) {
    console.error('Room configuration is missing or invalid.');
    return res.status(503).json({ error: 'The room is not configured. Contact the host.' });
  }
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 40 || consent !== true) {
    return res.status(400).json({ error: 'Enter your name and confirm the recording acknowledgement.' });
  }
  if (websiteAudio !== undefined && typeof websiteAudio !== 'boolean') {
    return res.status(400).json({ error: 'Invalid room audio selection.' });
  }
  if (websiteAudio === true) {
    return res.status(400).json({ error: 'Room audio is no longer available. Refresh the page and use RØDE CallMe for audio.' });
  }
  if (invite !== undefined) {
    if (typeof invite !== 'string' || !invitePattern.test(invite) || !roomPattern.test(roomName) ||
        !samePassword(invite, roomInvite(key, roomName))) {
      return res.status(401).json({ error: 'This invite link is invalid. Ask the host for a new link.' });
    }
  } else {
    if (typeof supplied !== 'string' || supplied.length > 256) {
      return res.status(400).json({ error: 'Enter the room password.' });
    }
    if (!samePassword(supplied, password)) {
      return res.status(401).json({ error: 'Incorrect room password.' });
    }
  }

  try {
    const headers = dailyHeaders(key);
    const roomResponse = await fetch(`https://api.daily.co/v1/rooms/${encodeURIComponent(roomName)}`, { headers });
    if (roomResponse.status === 404) {
      return res.status(404).json({ error: 'This room is no longer available. Ask the host for a new link.' });
    }
    if (!roomResponse.ok) throw new Error(`Daily room lookup failed: ${roomResponse.status}`);
    const room = await roomResponse.json();
    const roomUrl = new URL(room.url);
    if (room.privacy !== 'private' || ![5, 6].includes(room.config?.max_participants) ||
        roomUrl.protocol !== 'https:' || !roomUrl.hostname.endsWith('.daily.co') ||
        roomUrl.username || roomUrl.password || roomUrl.search || roomUrl.hash ||
        ![`/${roomName}`, `/${roomName}/`].includes(roomUrl.pathname)) {
      console.error('Daily room must be private and configured for five or six participants.');
      return res.status(503).json({ error: 'Room security settings need attention. Contact the host.' });
    }
    const tokenResponse = await fetch('https://api.daily.co/v1/meeting-tokens', {
      method: 'POST',
      headers,
      body: JSON.stringify({ properties: {
        room_name: roomName,
        user_name: name.trim(),
        exp: Math.floor(Date.now() / 1000) + 3600,
        start_audio_off: true,
        start_video_off: true,
        enable_screenshare: false,
        permissions: { canSend: ['video'], canAdmin: false }
      } })
    });
    if (!tokenResponse.ok) throw new Error(`Daily token request failed: ${tokenResponse.status}`);
    const { token } = await tokenResponse.json();
    if (typeof token !== 'string' || !token) throw new Error('Daily returned an invalid token.');
    return res.status(200).json({
      url: room.url,
      token,
      ...(roomPattern.test(roomName) ? { invite: roomInvite(key, roomName) } : {})
    });
  } catch (error) {
    console.error('Unable to prepare room:', error);
    return res.status(502).json({ error: 'Could not connect to the video service. Try again or contact the host.' });
  }
}
