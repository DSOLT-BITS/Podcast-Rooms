import { randomUUID } from 'node:crypto';
import { dailyHeaders, hostConfig, roomInvite, samePassword } from '../server/room.js';
import { activateRoomCode, codeStoreConfig, isRoomCode, removeRoomCode, reserveRoomCode } from '../server/room-codes.js';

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
  const code = req.body?.roomCode;
  if (code !== undefined && code !== '' && !isRoomCode(code)) {
    return res.status(400).json({ error: 'Room code must be exactly six letters or numbers.' });
  }
  const roomName = `podcast-${randomUUID().replace(/-/g, '')}`;
  let store;
  let reserved = false;
  let roomCreated = false;
  try {
    if (code) {
      store = codeStoreConfig();
      if (!store) return res.status(503).json({ error: 'Room codes are not configured. Contact the site administrator.' });
      reserved = await reserveRoomCode(store, config.key, code, roomName);
      if (!reserved) return res.status(409).json({ error: 'That room code is already in use. Choose another code.' });
    }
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
    roomCreated = true;
    const created = await response.json();
    if (created.name !== roomName || created.privacy !== 'private') throw new Error('Daily returned an invalid room.');
    if (reserved) await activateRoomCode(store, config.key, code, roomName);
    return res.status(200).json({ room: roomName, invite: roomInvite(config.key, roomName) });
  } catch (error) {
    console.error('Unable to create room:', error);
    let cleanupFailed = false;
    if (roomCreated) {
      try {
        const deleted = await fetch(`https://api.daily.co/v1/rooms/${encodeURIComponent(roomName)}`, {
          method: 'DELETE', headers: dailyHeaders(config.key)
        });
        if (!deleted.ok && deleted.status !== 404) throw new Error(`Daily room cleanup failed: ${deleted.status}`);
      } catch (cleanupError) {
        cleanupFailed = true;
        console.error('Unable to clean up room after creation failed:', cleanupError);
      }
    }
    if (reserved) {
      try { await removeRoomCode(store, roomName); }
      catch (cleanupError) {
        cleanupFailed = true;
        console.error('Unable to clean up room code after creation failed:', cleanupError);
      }
    }
    return res.status(502).json({ error: cleanupFailed
      ? 'Could not create the room or complete cleanup. Check Daily and room-code storage before retrying.'
      : 'Could not create the room. Try again or check Daily and room-code storage.' });
  }
}
