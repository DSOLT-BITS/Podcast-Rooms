import Daily from '@daily-co/daily-js';
import { inject } from '@vercel/analytics';
import { postJson } from './api.js';
import { findCameras } from './cameras.js';
import './style.css';

const $ = (selector) => document.querySelector(selector);
const lobby = $('#lobby');
const footer = $('#footer');
const header = $('.site-header');
const room = $('#room');
const grid = $('#video-grid');
const status = $('#room-status');
let roomId = new URLSearchParams(location.search).get('room');
let invite = new URLSearchParams(location.hash.slice(1)).get('invite');
let call;
let statusTimer;
let endingRoom = false;

function setPasswordVisible(button, visible) {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  input.type = visible ? 'text' : 'password';
  button.textContent = visible ? 'Hide' : 'Show';
  button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${button.dataset.passwordLabel}`);
}

document.querySelectorAll('.password-toggle').forEach((button) => {
  button.hidden = false;
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    setPasswordVisible(button, input.type === 'password');
  });
});

function clearPassword(id) {
  document.getElementById(id).value = '';
  setPasswordVisible(document.querySelector(`.password-toggle[aria-controls="${id}"]`), false);
}

$('#check-cameras').addEventListener('click', async () => {
  const button = $('#check-cameras');
  const select = $('#lobby-camera');
  const message = $('#camera-check-status');
  const previous = select.value;
  button.disabled = true;
  $('#join-button').disabled = true;
  select.disabled = true;
  select.replaceChildren(new Option('Checking cameras...', ''));
  message.textContent = 'Checking cameras...';
  try {
    const cameras = await findCameras(navigator.mediaDevices);
    if (!cameras.length) {
      select.replaceChildren(new Option('No cameras found', ''));
      message.textContent = 'No cameras found. Connect a camera and try again.';
      return;
    }
    select.replaceChildren();
    cameras.forEach((camera, index) => select.add(new Option(camera.label || `Camera ${index + 1}`, camera.deviceId)));
    if (cameras.some((camera) => camera.deviceId === previous)) select.value = previous;
    select.disabled = false;
    message.textContent = 'Choose a camera. It will stay off until you turn it on in the room.';
  } catch (error) {
    console.error('Unable to check cameras:', error);
    select.replaceChildren(new Option('Camera check failed', ''));
    message.textContent = error.name === 'NotAllowedError'
      ? 'Camera access was denied. Allow it in your browser and try again.'
      : error.name === 'NotFoundError'
        ? 'No cameras found. Connect a camera and try again.'
        : !navigator.mediaDevices?.getUserMedia || !navigator.mediaDevices?.enumerateDevices
          ? 'Camera access is unavailable. Use HTTPS or localhost.'
          : 'Unable to check cameras. Check your camera connection and browser permissions.';
  } finally {
    button.disabled = false;
    $('#join-button').disabled = false;
  }
});

function isManagedRoom(value) {
  return typeof value === 'string' && /^podcast-[a-f0-9]{32}$/.test(value);
}

function isInvite(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function roomLink() {
  const url = new URL('/', location.origin);
  if (roomId !== null) url.searchParams.set('room', roomId);
  if (invite !== null) url.hash = new URLSearchParams({ invite }).toString();
  return url.href;
}

function updateRoomSelection() {
  const managed = isManagedRoom(roomId);
  const hasInvite = managed && invite !== null;
  $('#room-indicator').hidden = roomId === null;
  $('#room-indicator').textContent = managed
    ? hasInvite
      ? 'Room selected. Enter your name to join.'
      : 'Room selected. Enter the shared guest password to join.'
    : 'This room link is invalid. Ask the host for a new link.';
  $('#password-entry').hidden = hasInvite;
  $('#password').required = !hasInvite;
  $('#room-invite').hidden = !managed;
  $('#end-room').hidden = !managed;
  $('#invite-link').value = managed ? roomLink() : '';
  $('#invite-help').textContent = hasInvite
    ? 'Anyone with this link can join. The room stays open until a host ends it.'
    : 'This older link also requires the guest password. The room stays open until a host ends it.';
}

function setRoomId(value, access = null) {
  roomId = value;
  invite = access;
  const url = new URL(location.href);
  if (value === null) url.searchParams.delete('room');
  else url.searchParams.set('room', value);
  url.hash = access === null ? '' : new URLSearchParams({ invite: access }).toString();
  history.replaceState(null, '', url);
  updateRoomSelection();
}

updateRoomSelection();

function announce(message) {
  status.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.textContent = ''; }, 5000);
}

function setPanel(name, open) {
  $(`#${name}`).hidden = !open;
  $(`#${name}-toggle`).setAttribute('aria-expanded', String(open));
}

function drawParticipants() {
  if (!call) return;
  const participants = Object.values(call.participants()).filter((p) => p.local || p.session_id);
  grid.dataset.count = String(participants.length);
  const active = new Set();
  for (const participant of participants) {
    const id = participant.session_id;
    active.add(id);
    let tile = Array.from(grid.children).find((element) => element.dataset.id === id);
    if (!tile) {
      tile = document.createElement('div');
      tile.className = 'video-tile';
      tile.dataset.id = id;
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      const placeholder = document.createElement('div');
      placeholder.className = 'video-placeholder';
      const initial = document.createElement('span');
      placeholder.append(initial);
      const label = document.createElement('span');
      label.className = 'participant-label';
      tile.append(video, placeholder, label);
      grid.append(tile);
    }
    const name = participant.user_name || 'Guest';
    const track = participant.tracks?.video?.persistentTrack;
    const video = tile.querySelector('video');
    const currentTrack = video.srcObject?.getVideoTracks()[0];
    if (track !== currentTrack) video.srcObject = track ? new MediaStream([track]) : null;
    const visible = participant.tracks?.video?.state === 'playable' && Boolean(track);
    video.hidden = !visible;
    tile.querySelector('.video-placeholder').hidden = visible;
    tile.querySelector('.video-placeholder span').textContent = name.trim().charAt(0).toUpperCase() || 'G';
    tile.querySelector('.participant-label').textContent = participant.local ? `${name} (you)` : name;
  }
  for (const tile of Array.from(grid.children)) {
    if (!active.has(tile.dataset.id)) tile.remove();
  }
  $('#camera').textContent = call.localVideo() ? 'Camera on' : 'Camera off';
  $('#camera').setAttribute('aria-pressed', String(Boolean(call.localVideo())));
}

function showLobby() {
  room.hidden = true;
  lobby.hidden = false;
  footer.hidden = false;
  header.hidden = false;
  grid.replaceChildren();
  $('#messages').replaceChildren();
  $('#control-bar').hidden = false;
  room.classList.remove('clean');
  setPanel('chat', false);
  setPanel('settings', false);
  $('#cookie-banner').hidden = analyticsChoice() !== null;
  $('#join-button').disabled = false;
  $('#join-button').firstChild.textContent = 'Enter the room ';
}

async function leaveRoom() {
  const current = call;
  call = null;
  if (document.fullscreenElement) await document.exitFullscreen();
  if (current) await current.destroy();
  showLobby();
}

$('#join-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#join-button');
  const error = $('#join-error');
  error.textContent = '';
  button.disabled = true;
  $('#check-cameras').disabled = true;
  button.firstChild.textContent = 'Joining ';
  try {
    const result = await postJson('/api/join', {
      name: $('#name').value.trim(),
      ...(invite !== null && isManagedRoom(roomId) ? { invite } : { password: $('#password').value }),
      consent: $('#consent').checked,
      ...(roomId !== null ? { room: roomId } : {})
    });
    if (isManagedRoom(roomId) && isInvite(result.invite)) setRoomId(roomId, result.invite);
    clearPassword('password');
    const selectedCamera = $('#lobby-camera').value;
    call = Daily.createCallObject({
      audioSource: false,
      startAudioOff: true,
      startVideoOff: true,
      dailyConfig: { alwaysIncludeMicInPermissionPrompt: false },
      ...(selectedCamera ? { videoSource: selectedCamera } : {})
    });
    for (const eventName of ['participant-joined', 'participant-updated', 'participant-left', 'track-started', 'track-stopped']) {
      call.on(eventName, drawParticipants);
    }
    call.on('app-message', ({ data, fromId }) => {
      if (data?.type !== 'chat' || typeof data.text !== 'string') return;
      const sender = Object.values(call.participants()).find((p) => p.session_id === fromId);
      addMessage(sender?.user_name || 'Guest', data.text.slice(0, 500));
    });
    call.on('error', (event) => announce(event.errorMsg || 'A video error occurred. Check your camera and connection.'));
    call.on('left-meeting', () => {
      if (!call) return;
      const endedByHost = endingRoom;
      leaveRoom().then(() => {
        if (!endedByHost) $('#join-error').textContent = 'The video session ended. The host may have closed the room.';
      }).catch((error) => { console.error(error); $('#join-error').textContent = 'Could not leave cleanly. Refresh the page.'; });
    });
    await call.join({ url: result.url, token: result.token });
    lobby.hidden = true;
    footer.hidden = true;
    header.hidden = true;
    room.hidden = false;
    $('#cookie-banner').hidden = true;
    drawParticipants();
    announce('You are in the room. Turn on your camera when ready.');
  } catch (problem) {
    console.error(problem);
    if (call) {
      const failedCall = call;
      call = null;
      await failedCall.destroy();
    }
    error.textContent = problem.message || 'Unable to join. Please try again.';
    button.disabled = false;
    button.firstChild.textContent = 'Enter the room ';
  } finally {
    $('#check-cameras').disabled = false;
  }
});

$('#camera').addEventListener('click', async () => {
  try {
    await call.setLocalVideo(!call.localVideo());
    drawParticipants();
  } catch (error) {
    console.error(error);
    announce('Camera could not be changed. Check browser permissions and your device.');
  }
});

async function loadCameras() {
  const select = $('#camera-select');
  const { devices } = await call.enumerateDevices();
  const cameras = devices.filter((device) => device.kind === 'videoinput');
  select.replaceChildren();
  if (!cameras.length) {
    select.add(new Option('No cameras found', ''));
    return;
  }
  cameras.forEach((device, index) => select.add(new Option(device.label || `Camera ${index + 1}`, device.deviceId)));
  const { camera } = await call.getInputDevices();
  const selected = camera?.deviceId;
  if (selected) select.value = selected;
}

$('#settings-toggle').addEventListener('click', async () => {
  const open = $('#settings').hidden;
  setPanel('settings', open);
  if (open) {
    setPanel('chat', false);
    try { await loadCameras(); } catch (error) { console.error(error); announce('Unable to list cameras.'); }
  }
});
$('#camera-select').addEventListener('change', async (event) => {
  try { await call.setInputDevicesAsync({ videoDeviceId: event.target.value }); }
  catch (error) { console.error(error); announce('Could not switch cameras.'); }
});
$('#chat-toggle').addEventListener('click', () => {
  const open = $('#chat').hidden;
  setPanel('chat', open);
  if (open) setPanel('settings', false);
});
document.querySelectorAll('.close-panel').forEach((button) => {
  button.addEventListener('click', () => setPanel(button.dataset.panel, false));
});

function addMessage(name, text) {
  const item = document.createElement('div');
  const sender = document.createElement('strong');
  const content = document.createElement('p');
  sender.textContent = name;
  content.textContent = text;
  item.append(sender, content);
  $('#messages').append(item);
  item.scrollIntoView({ block: 'nearest' });
}
$('#chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#message');
  const text = input.value.trim();
  if (!text) return;
  try {
    call.sendAppMessage({ type: 'chat', text });
    addMessage('You', text);
    input.value = '';
  } catch (error) { console.error(error); announce('Message could not be sent.'); }
});
$('#share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(roomLink());
    announce(invite !== null
      ? 'Invite copied. Anyone with the link can join. Share the CallMe link separately.'
      : 'Room link copied. Share the password and CallMe link separately.');
  } catch (error) { console.error(error); announce('Could not copy the link. Copy the address from your browser.'); }
});

$('#create-room-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#create-room-button');
  $('#host-error').textContent = '';
  $('#host-status').textContent = '';
  button.disabled = true;
  button.textContent = 'Creating room...';
  try {
    const result = await postJson('/api/create-room', { hostPassword: $('#host-password').value });
    if (!isManagedRoom(result.room) || !isInvite(result.invite)) throw new Error('The server returned an invalid room link.');
    clearPassword('host-password');
    setRoomId(result.room, result.invite);
    $('#join-error').textContent = '';
    $('#host-status').textContent = 'Room created. Copy the private invite link to share with your guests.';
  } catch (error) {
    console.error(error);
    $('#host-error').textContent = error.message || 'Could not create the room.';
  } finally {
    button.disabled = false;
    button.textContent = 'Create room';
  }
});

$('#copy-invite').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(roomLink());
    $('#host-status').textContent = invite !== null
      ? 'Invite link copied. Anyone with the link can join.'
      : 'Room link copied. Share the guest password separately.';
  } catch (error) {
    console.error(error);
    $('#host-error').textContent = 'Could not copy the link. Select and copy it from the field above.';
  }
});

function openEndDialog() {
  if (!isManagedRoom(roomId)) return;
  $('#end-room-error').textContent = '';
  clearPassword('end-host-password');
  $('#end-room-dialog').showModal();
}
$('#end-room').addEventListener('click', openEndDialog);
$('#end-room-lobby').addEventListener('click', openEndDialog);
$('#cancel-end').addEventListener('click', () => $('#end-room-dialog').close());
$('#end-room-dialog').addEventListener('cancel', (event) => {
  if (endingRoom) event.preventDefault();
});
$('#end-room-dialog').addEventListener('close', () => clearPassword('end-host-password'));
$('#end-room-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#confirm-end');
  $('#end-room-error').textContent = '';
  button.disabled = true;
  $('#cancel-end').disabled = true;
  endingRoom = true;
  try {
    await postJson('/api/end-room', { room: roomId, hostPassword: $('#end-host-password').value });
    let cleanupFailed = false;
    if (call) {
      try { await leaveRoom(); }
      catch (error) { console.error('Room ended, but local cleanup failed:', error); cleanupFailed = true; showLobby(); }
    }
    $('#end-room-dialog').close();
    setRoomId(null);
    $('#join-error').textContent = '';
    $('#host-tools').open = true;
    $('#host-status').textContent = cleanupFailed
      ? 'Room ended, but this page could not disconnect cleanly. Refresh the page.'
      : 'Room ended. The invite link no longer works.';
  } catch (error) {
    console.error(error);
    $('#end-room-error').textContent = error.message || 'Could not end the room.';
  } finally {
    endingRoom = false;
    button.disabled = false;
    $('#cancel-end').disabled = false;
  }
});
$('#fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (error) { console.error(error); announce('Full screen is unavailable in this browser.'); }
});
document.addEventListener('fullscreenchange', () => {
  $('#fullscreen').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
});
$('#hide-controls').addEventListener('click', () => {
  setPanel('chat', false);
  setPanel('settings', false);
  $('#control-bar').hidden = true;
  room.classList.add('clean');
  $('#stage').focus();
});
$('#stage').addEventListener('pointerdown', () => {
  if ($('#control-bar').hidden) $('#stage').focus();
});
$('#stage').addEventListener('keydown', (event) => {
  if (!event.altKey && !event.ctrlKey && !event.metaKey &&
      event.key.toLowerCase() === 'c' && $('#control-bar').hidden) {
    event.preventDefault();
    $('#control-bar').hidden = false;
    room.classList.remove('clean');
    $('#hide-controls').focus();
  }
});
$('#leave').addEventListener('click', () => {
  leaveRoom().catch((error) => { console.error(error); announce('Could not leave cleanly. Refresh the page.'); });
});

const consentKey = 'podcast-room-analytics';
function analyticsChoice() {
  try { return localStorage.getItem(consentKey); } catch { return null; }
}
function saveChoice(value) {
  try {
    localStorage.setItem(consentKey, value);
    location.reload();
  } catch (error) {
    console.error(error);
    $('#cookie-banner p').textContent = 'Your choice could not be saved. Check your browser storage settings.';
  }
}
if (analyticsChoice() === 'accepted') inject({ beforeSend: (event) => {
  const url = new URL(event.url, location.origin);
  url.search = '';
  url.hash = '';
  return { ...event, url: url.href };
} });
$('#cookie-banner').hidden = analyticsChoice() !== null;
$('#cookie-settings').addEventListener('click', () => { $('#cookie-banner').hidden = false; });
$('#accept-analytics').addEventListener('click', () => saveChoice('accepted'));
$('#decline-analytics').addEventListener('click', () => saveChoice('declined'));
