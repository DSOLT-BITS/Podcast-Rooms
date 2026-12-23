import { dailyHeaders, hostConfig, roomPattern, samePassword } from '../server/room.js';
import { codeStoreConfig, removeRoomCode } from '../server/room-codes.js';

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
  const { hostPassword, room } = req.body || {};
  if (typeof hostPassword !== 'string' || hostPassword.length > 256 || !samePassword(hostPassword, config.hostPassword)) {
    return res.status(401).json({ error: 'Incorrect host password.' });
  }
  if (typeof room !== 'string' || !roomPattern.test(room)) {
    return res.status(400).json({ error: 'This room link cannot be ended here.' });
  }
  try {
    const response = await fetch(`https://api.daily.co/v1/rooms/${encodeURIComponent(room)}`, {
      method: 'DELETE', headers: dailyHeaders(config.key)
    });
    if (response.status === 404) {
      const store = codeStoreConfig();
      if (store && await removeRoomCode(store, room)) return res.status(200).json({ ended: true });
      return res.status(404).json({ error: 'This room has already ended or no longer exists.' });
    }
    if (!response.ok) throw new Error(`Daily room deletion failed: ${response.status}`);
    const result = await response.json();
    if (result.deleted !== true || result.name !== room) throw new Error('Daily did not confirm room deletion.');
    const store = codeStoreConfig();
    if (store) await removeRoomCode(store, room);
    return res.status(200).json({ ended: true });
  } catch (error) {
    console.error('Unable to end room:', error);
    return res.status(502).json({ error: 'Could not finish ending the room. Retry or check Daily and room-code storage.' });
  }
}
