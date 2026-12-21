import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const roomPattern = /^podcast-[a-f0-9]{32}$/;
export const invitePattern = /^[A-Za-z0-9_-]{43}$/;

export function roomInvite(key, room) {
  return createHmac('sha256', key).update('podcast-room-invite-v1:').update(room).digest('base64url');
}

export function samePassword(a, b) {
  const digest = (value) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function hostConfig() {
  const { DAILY_API_KEY: key, ROOM_PASSWORD: guestPassword, HOST_PASSWORD: hostPassword } = process.env;
  if (!key || !guestPassword || guestPassword.length < 20 || guestPassword.length > 256 ||
      !hostPassword || hostPassword.length < 20 || hostPassword.length > 256 ||
      samePassword(guestPassword, hostPassword)) return null;
  return { key, hostPassword };
}

export function dailyHeaders(key) {
  return { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
}
