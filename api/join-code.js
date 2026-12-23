import { dailyHeaders, hostConfig, roomInvite, roomPattern } from '../server/room.js';
import { codeStoreConfig, findRoomCode, isRoomCode, removeRoomCode } from '../server/room-codes.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const code = req.body?.roomCode;
  if (!isRoomCode(code)) {
    return res.status(400).json({ error: 'Enter the six-character room code using letters or numbers.' });
  }
  const config = hostConfig();
  if (!config) return res.status(503).json({ error: 'Room access is not configured. Contact the host.' });
  try {
    const store = codeStoreConfig();
    if (!store) return res.status(503).json({ error: 'Room codes are not configured. Ask the host for an invite link.' });
    const result = await findRoomCode(store, config.key, code);
    if (result.limited) {
      res.setHeader('Retry-After', '60');
      return res.status(429).json({ error: 'Too many code attempts. Please wait a moment and try again.' });
    }
    if (!result.room) return res.status(404).json({ error: 'That room code is unavailable. Check it or ask the host for a new one.' });
    if (!roomPattern.test(result.room)) throw new Error('Room-code storage returned an invalid room.');
    const roomResponse = await fetch(`https://api.daily.co/v1/rooms/${encodeURIComponent(result.room)}`, {
      headers: dailyHeaders(config.key)
    });
    if (roomResponse.status === 404) {
      await removeRoomCode(store, result.room);
      return res.status(404).json({ error: 'That room code is unavailable. Ask the host for a new one.' });
    }
    if (!roomResponse.ok) throw new Error(`Daily room lookup failed: ${roomResponse.status}`);
    return res.status(200).json({ room: result.room, invite: roomInvite(config.key, result.room) });
  } catch (error) {
    console.error('Unable to look up room code:', error);
    return res.status(502).json({ error: 'Could not check the room code. Try again or ask the host for an invite link.' });
  }
}
