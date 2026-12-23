export function isManagedRoom(value) {
  return typeof value === 'string' && /^podcast-[a-f0-9]{32}$/.test(value);
}

export function isInvite(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function parseInviteLink(value, origin) {
  let url;
  try {
    url = new URL(value.trim());
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new Error('Enter the complete invite link from your host.');
  }
  if (url.origin !== origin || url.username || url.password || url.pathname !== '/') {
    throw new Error('This link is not for this site. Ask your host for an invite link.');
  }
  const room = url.searchParams.get('room');
  const invite = new URLSearchParams(url.hash.slice(1)).get('invite');
  if (!isManagedRoom(room) || (invite !== null && !isInvite(invite))) {
    throw new Error('This invite link is invalid. Ask your host for a new link.');
  }
  return url.href;
}

export function inviteFragment(invite, callmeId) {
  const params = new URLSearchParams();
  if (invite !== null) params.set('invite', invite);
  if (callmeId) params.set('callme', callmeId);
  return params.toString();
}

export function readCallmeId(hash) {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('callme');
  if (value === null) return { value: '', invalid: false };
  if (!value.trim() || value.length > 100) return { value: '', invalid: true };
  return { value, invalid: false };
}
