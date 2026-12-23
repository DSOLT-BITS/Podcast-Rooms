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
