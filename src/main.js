import Daily from '@daily-co/daily-js';
import { inject } from '@vercel/analytics';
import { postJson } from './api.js';
import { cameraErrorMessage, findCameras, mergeCameras } from './cameras.js';
import { inviteFragment, isInvite, isManagedRoom, parseInviteLink, readCallmeId } from './invite-link.js';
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
const initialCallmeId = readCallmeId(location.hash);
let callmeId = initialCallmeId.value;
let invalidCallmeId = initialCallmeId.invalid;
let call;
let statusTimer;
let endingRoom = false;
let lobbyBusy = false;
let refreshRequired = false;
let hostRoomCode = '';
let hostCodeRoom = null;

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

function setLobbyBusy(busy) {
  lobbyBusy = busy;
  $('#join-button').disabled = busy || refreshRequired;
  $('#open-invite-button').disabled = busy;
  $('#open-code-button').disabled = busy;
  $('#create-room-button').disabled = busy || refreshRequired;
  $('#check-cameras').disabled = busy;
  $('#choose-host').disabled = busy;
  $('#choose-join').disabled = busy;
}

$('#check-cameras').addEventListener('click', async () => {
  if (lobbyBusy) return;
  const select = $('#lobby-camera');
  const message = $('#camera-check-status');
  const previous = select.value;
  setLobbyBusy(true);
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
    message.textContent = 'Choose a camera. It stays off until you turn it on in the room; being listed does not guarantee it can start.';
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
    setLobbyBusy(false);
  }
});

function roomLink() {
  const url = new URL('/', location.origin);
  if (roomId !== null) url.searchParams.set('room', roomId);
  url.hash = inviteFragment(invite, callmeId);
  return url.href;
}

function updateRoomSelection() {
  const managed = isManagedRoom(roomId);
  const hasInvite = managed && invite !== null;
  $('#join-instructions').hidden = managed;
  $('#open-invite-form').hidden = managed;
  $('#open-code-form').hidden = managed;
  $('#join-form').hidden = !managed;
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
  const canShareCode = managed && hostCodeRoom === roomId && Boolean(hostRoomCode);
  $('#lobby-code-section').hidden = !canShareCode;
  $('#room-code-section').hidden = !canShareCode;
  $('#lobby-room-code').value = canShareCode ? hostRoomCode : '';
  $('#room-code-display').textContent = canShareCode ? hostRoomCode : '';
  $('#callme-id-section').hidden = !managed || !callmeId;
  $('#callme-id').textContent = managed ? callmeId : '';
  $('#callme-id-error').textContent = managed && invalidCallmeId
    ? 'The CallMe ID in this link is invalid. Ask the host for their CallMe details.'
    : '';
  $('#invite-help').textContent = hasInvite
    ? 'Anyone with this link can join. The room stays open until a host ends it.'
    : 'This older link also requires the guest password. The room stays open until a host ends it.';
}

function selectLobbyAction(action) {
  $('#host-tools').hidden = action !== 'host';
  $('#join-options').hidden = action !== 'join';
  $('#choose-host').setAttribute('aria-expanded', String(action === 'host'));
  $('#choose-join').setAttribute('aria-expanded', String(action === 'join'));
}

for (const action of ['host', 'join']) {
  $(`#choose-${action}`).addEventListener('click', () => {
    const expanded = $(`#choose-${action}`).getAttribute('aria-expanded') === 'true';
    selectLobbyAction(expanded ? null : action);
  });
}

$('#open-invite-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#guest-invite-link');
  const error = $('#guest-invite-error');
  let destination;
  try {
    destination = parseInviteLink(input.value, location.origin);
  } catch (problem) {
    error.textContent = problem.message;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  error.textContent = '';
  input.removeAttribute('aria-invalid');
  location.assign(destination);
});

$('#guest-invite-link').addEventListener('input', () => {
  $('#guest-invite-error').textContent = '';
  $('#guest-invite-link').removeAttribute('aria-invalid');
});

$('#open-code-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (lobbyBusy) return;
  const input = $('#guest-room-code');
  const error = $('#guest-code-error');
  error.textContent = '';
  setLobbyBusy(true);
  try {
    const result = await postJson('/api/join-code', { roomCode: input.value });
    if (!isManagedRoom(result.room) || !isInvite(result.invite)) throw new Error('The server returned an invalid room.');
    setRoomId(result.room, result.invite, '');
    input.value = '';
    $('#room-indicator').textContent = 'Room selected. Enter your name to join. Ask your host for CallMe details.';
    $('#name').focus();
  } catch (problem) {
    console.error(problem);
    error.textContent = problem.message || 'Could not check the room code.';
  } finally {
    setLobbyBusy(false);
  }
});

function setRoomId(value, access = null, callme = value === null ? '' : callmeId) {
  if (value === null) {
    hostRoomCode = '';
    hostCodeRoom = null;
  }
  roomId = value;
  invite = access;
  callmeId = callme;
  invalidCallmeId = false;
  const url = new URL(location.href);
  if (value === null) url.searchParams.delete('room');
  else url.searchParams.set('room', value);
  url.hash = inviteFragment(access, callmeId);
  history.replaceState(null, '', url);
  updateRoomSelection();
}

updateRoomSelection();
if (roomId !== null) selectLobbyAction('join');

function announce(message, duration = 5000) {
  status.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.textContent = ''; }, duration);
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
    if (!active.has(tile.dataset.id)) {
      tile.remove();
    }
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
  setPanel('invite', false);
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

async function enterRoom({ name, consent, password, createdByHost = false }) {
  const result = await postJson('/api/join', {
    name,
    ...(invite !== null && isManagedRoom(roomId) ? { invite } : { password }),
    consent,
    ...(roomId !== null ? { room: roomId } : {})
  });
  if (isManagedRoom(roomId) && isInvite(result.invite)) setRoomId(roomId, result.invite);
  clearPassword('password');
  try {
    const selectedCamera = $('#lobby-camera').value;
    call = Daily.createCallObject({
      audioSource: false,
      startAudioOff: true,
      startVideoOff: true,
      dailyConfig: { alwaysIncludeMicInPermissionPrompt: false },
      inputSettings: {
        video: { settings: { width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } } }
      },
      sendSettings: { video: 'quality-optimized' },
      // Daily merges the selected camera into the input settings in this order.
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
    call.on('camera-error', ({ error }) => {
      console.error('Unable to access a media device:', error);
      announce(cameraErrorMessage(error), 15000);
      drawParticipants();
    });
    call.on('left-meeting', () => {
      if (!call) return;
      const endedByHost = endingRoom;
      leaveRoom().then(() => {
        if (!endedByHost) $('#join-error').textContent = 'The video session ended. The host may have closed the room.';
      }).catch((error) => { console.error(error); $('#join-error').textContent = 'Could not leave cleanly. Refresh the page.'; });
    });
    await call.join({ url: result.url, token: result.token });
    selectLobbyAction('join');
    lobby.hidden = true;
    footer.hidden = true;
    header.hidden = true;
    room.hidden = false;
    $('#cookie-banner').hidden = true;
    drawParticipants();
    announce(createdByHost
      ? 'Room created. Use Invite to share it with your guests.'
      : 'You are in the room. Turn on your camera when ready.');
  } catch (problem) {
    if (call) {
      const failedCall = call;
      call = null;
      try {
        await failedCall.destroy();
      } catch (cleanupError) {
        console.error('Unable to clean up the failed video connection:', cleanupError);
        refreshRequired = true;
        showLobby();
        throw new Error('Could not join or clean up the video connection. Refresh the page before retrying.');
      }
    }
    showLobby();
    throw problem;
  }
}

$('#join-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (lobbyBusy || refreshRequired) return;
  const button = $('#join-button');
  const error = $('#join-error');
  error.textContent = '';
  setLobbyBusy(true);
  button.firstChild.textContent = 'Joining ';
  try {
    await enterRoom({
      name: $('#name').value.trim(),
      consent: $('#consent').checked,
      password: $('#password').value
    });
  } catch (problem) {
    console.error(problem);
    error.textContent = problem?.message || 'Unable to join. Please try again.';
    button.firstChild.textContent = 'Enter the room ';
  } finally {
    setLobbyBusy(false);
  }
});

$('#camera').addEventListener('click', async () => {
  try {
    await call.setLocalVideo(!call.localVideo());
    drawParticipants();
  } catch (error) {
    console.error(error);
    announce(cameraErrorMessage(error), 15000);
  }
});

function fillDeviceSelect(select, devices, selected, fallback, emptyMessage) {
  select.replaceChildren();
  select.disabled = devices.length === 0;
  if (!devices.length) {
    select.add(new Option(emptyMessage, ''));
    return;
  }
  devices.forEach((device, index) => select.add(new Option(device.label || `${fallback} ${index + 1}`, device.deviceId)));
  if (selected && devices.some((device) => device.deviceId === selected)) select.value = selected;
}

async function loadDevices() {
  const { devices } = await call.enumerateDevices();
  const { camera } = await call.getInputDevices();
  let nativeDevices = [];
  try {
    nativeDevices = await navigator.mediaDevices?.enumerateDevices?.() || [];
  } catch (error) {
    console.error('Unable to enumerate native camera devices:', error);
  }
  fillDeviceSelect(
    $('#camera-select'),
    mergeCameras(devices, nativeDevices),
    camera?.deviceId,
    'Camera',
    'No cameras found'
  );
}

$('#settings-toggle').addEventListener('click', async () => {
  const open = $('#settings').hidden;
  setPanel('settings', open);
  if (open) {
    setPanel('chat', false);
    setPanel('invite', false);
    try { await loadDevices(); } catch (error) { console.error(error); announce('Unable to list input devices.'); }
  }
});
$('#camera-select').addEventListener('change', async (event) => {
  try { await call.setInputDevicesAsync({ videoDeviceId: event.target.value }); }
  catch (error) { console.error(error); announce(cameraErrorMessage(error), 15000); }
});
$('#chat-toggle').addEventListener('click', () => {
  const open = $('#chat').hidden;
  setPanel('chat', open);
  if (open) {
    setPanel('settings', false);
    setPanel('invite', false);
  }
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
$('#invite-toggle').addEventListener('click', () => {
  const open = $('#invite').hidden;
  setPanel('invite', open);
  if (open) {
    setPanel('settings', false);
    setPanel('chat', false);
  }
});
$('#copy-room-invite').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(roomLink());
    announce(invite !== null
      ? 'Invite copied. Anyone with the link can join. Share the CallMe link separately.'
      : 'Room link copied. Share the password and CallMe link separately.');
  } catch (error) { console.error(error); announce('Could not copy the link. Copy the address from your browser.'); }
});

async function copyCode(lobbyCopy = false) {
  try {
    await navigator.clipboard.writeText(hostRoomCode);
    if (lobbyCopy) $('#host-status').textContent = 'Room code copied. Share it privately and send CallMe details separately.';
    else announce('Room code copied. Share it privately and send CallMe details separately.');
  } catch (error) {
    console.error(error);
    if (lobbyCopy) $('#host-error').textContent = 'Could not copy the code. Select and copy it from the field above.';
    else announce('Could not copy the code. Copy it from the Invite panel.');
  }
}
$('#copy-room-code').addEventListener('click', () => copyCode());
$('#copy-lobby-code').addEventListener('click', () => copyCode(true));

$('#create-room-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (lobbyBusy || refreshRequired) return;
  const button = $('#create-room-button');
  const hostName = $('#host-name').value.trim();
  const hostCallmeId = $('#host-callme-id').value.trim();
  const code = $('#host-room-code').value.toUpperCase();
  const hostConsent = $('#host-consent').checked;
  $('#host-error').textContent = '';
  $('#host-status').textContent = '';
  if (!hostName) {
    $('#host-error').textContent = 'Enter your name before creating the room.';
    $('#host-name').focus();
    return;
  }
  if (!hostConsent) {
    $('#host-error').textContent = 'Confirm the live-session notice before creating the room.';
    $('#host-consent').focus();
    return;
  }
  setLobbyBusy(true);
  button.textContent = 'Creating room...';
  let created = false;
  try {
    const result = await postJson('/api/create-room', { hostPassword: $('#host-password').value, roomCode: code });
    if (!isManagedRoom(result.room) || !isInvite(result.invite)) throw new Error('The server returned an invalid room link.');
    clearPassword('host-password');
    hostRoomCode = code;
    hostCodeRoom = result.room;
    setRoomId(result.room, result.invite, hostCallmeId);
    created = true;
    $('#name').value = hostName;
    $('#consent').checked = hostConsent;
    $('#host-name').value = '';
    $('#host-callme-id').value = '';
    $('#host-room-code').value = '';
    $('#host-consent').checked = false;
    $('#join-error').textContent = '';
    $('#host-status').textContent = 'Room created. Share the private invite link or room code with your guests.';
    button.textContent = 'Joining room...';
    await enterRoom({ name: hostName, consent: hostConsent, createdByHost: true });
  } catch (error) {
    console.error(error);
    $('#host-error').textContent = created
      ? `Room created, but you could not join. ${error?.message || 'Please try again.'}`
      : error?.message || 'Could not create the room.';
    if (created) $('#host-status').textContent = refreshRequired
      ? 'The room is still open. Refresh the page before retrying, or copy the invite below.'
      : 'The room is still open. Select Join a room to retry or copy the invite below.';
  } finally {
    setLobbyBusy(false);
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
    selectLobbyAction('host');
    $('#host-status').textContent = cleanupFailed
      ? 'Room ended, but this page could not disconnect cleanly. Refresh the page.'
      : 'Room ended. The invite link and room code no longer work.';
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
  setPanel('invite', false);
  $('#control-bar').hidden = true;
  room.classList.add('clean');
  $('#stage').focus();
});
function showControls() {
  $('#control-bar').hidden = false;
  room.classList.remove('clean');
  $('#hide-controls').focus();
}

$('#stage').addEventListener('pointerdown', (event) => {
  if ($('#control-bar').hidden) {
    if (event.pointerType === 'touch') showControls();
    else $('#stage').focus();
  }
});
$('#stage').addEventListener('keydown', (event) => {
  if (!event.altKey && !event.ctrlKey && !event.metaKey &&
      event.key.toLowerCase() === 'c' && $('#control-bar').hidden) {
    event.preventDefault();
    showControls();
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
