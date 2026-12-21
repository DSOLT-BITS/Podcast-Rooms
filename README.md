# Podcast-Rooms

**A podcast room for OBS** - Bring up to six people together on camera, using RØDE CallMe or optional room audio.

[![Version](https://img.shields.io/badge/version-1.3.0-red)](#-installation)
[![Video](https://img.shields.io/badge/video-Daily-red)](https://www.daily.co/)
[![Audio](https://img.shields.io/badge/audio-R%C3%98DE%20CallMe-red)](https://callme.rode.com/)

> **Not ready for public launch:** The Vercel firewall rule and legal review are still required. See [Before launch](#before-launch).

---

## 📋 Table of Contents

- [✨ Features](#-features)
- [🚀 Installation](#-installation)
- [🔧 Setup](#-setup)
- [🎮 Recording Workflow](#-recording-workflow)
- [💻 Development](#-development)
- [❓ FAQ](#-faq)
- [⚠️ Important Notes](#important-notes)

---

## ✨ Features

### The Room

- **Private Invites** - Hosts create rooms and share a link that lets guests join without typing a password.
- **Up to Six People** - New rooms support six participants; older five-person rooms keep their original limit.
- **Camera Choice** - Find and select a camera before joining, or change it in room settings.
- **Video Quality** - Requests 720p at 30 fps from the camera and uses Daily's quality-optimized sending profile when possible.
- **Audio Choice** - Use RØDE CallMe separately, or opt into room audio for phone guests and the host's audio bridge. The microphone starts off.
- **Room Chat** - Participants can exchange temporary messages while in the room.

### Recording

- **OBS-Friendly View** - Use full screen and hide controls and participant labels for recording.
- **Restore Controls** - Press C on the focused video stage or tap the stage on a touchscreen.
- **Host Controls** - A separate host password protects room creation and ending.

---

## 🚀 Installation

### Run Locally

1. **Download** `podcast-room-1.3.0.zip` from the project's releases folder and extract it, or use the project source.
2. **Install** dependencies with `npm install`.
3. **Configure** a copy of `.env.example` named `.env.local` with your Daily API key and distinct host and guest passwords.
4. **Start** the site with `npm run dev` and open the local address it displays.

You need Node.js, npm and a Daily account. Restart the local server after changing `.env.local`. Never share or commit that file.

---

## 🔧 Setup

### Before launch

1. Create a Daily account. The host creates private six-person rooms from the home page; check Daily's room limits, costs, and recording settings. The join endpoint refuses to issue tokens if a room is not private or its capacity is not five or six. Previously created five-person rooms remain limited to five; create a new room for six.
2. Deploy this project to Vercel. Set `DAILY_API_KEY`, `ROOM_PASSWORD` (for older password-based links), and `HOST_PASSWORD` as sensitive server-side environment variables. Use different, unique randomly generated passwords of 20–256 characters for guests and hosts. Redeploy after changing them; never put passwords or the API key in client-side environment variables. `DAILY_ROOM_NAME` is optional and retains compatibility with an existing private five- or six-person room when no invite link is supplied.
3. Configure and verify the Vercel Firewall/WAF rate limit described below before making the site public. This application does not implement distributed rate limiting: without it, an attacker can repeatedly guess passwords or consume Daily API quota. Monitor abuse, use HTTPS, and rotate credentials if compromised. Anyone with a new private invite link can join that room and forward the link; keep it private. There is no waiting room or per-user account. End the room to invalidate its invite; rotating the Daily API key invalidates all invite links. Older links without an invite still require the shared guest password, which should be shared through a separate secure channel. A host password can create or end any host-created room. Daily meeting tokens expire for joining after one hour, but do not eject someone already connected.
4. Finalize the recording retention and sharing practices in `legal.html`, verify provider retention and international transfers, and have counsel review the policies, recording consent, refunds, and accessibility requirements before launch. The checkbox is an acknowledgement, not a stored consent record, and may not meet the requirements of your jurisdiction. The host must obtain and document any necessary consent separately.
5. Enable Vercel Web Analytics for the project if desired. It is loaded only when a visitor opts in; the choice is stored in local storage and can be changed through Cookie settings. Analytics events strip query strings and fragments so room IDs are not included in event URLs. Hosting and provider request logs may still contain room links; verify actual provider behavior, disclosures, retention, consent requirements, and international transfers for your deployment. No review or endorsement content is included. Only use images and other material you have rights to use.
6. Test with actual guests and equipment before recording. Daily room creation and invite access have been tested, but the complete camera, RØDE, Vercel, OBS and multi-person workflow has not.

### Vercel rate limit

The firewall rule is configured in the Vercel dashboard, not by this repository, and is not active until it is published and verified for the deployed project. In the project's **Firewall** section, choose **Configure**, create a custom rule and set:

- **Request Path** starts with `/api/` (covering join, create-room and end-room).
- **Rate Limit**, fixed window: **20 requests per 60 seconds**, keyed by **IP**.
- Exceeded action: **Too Many Requests (429)**, not Log.

Save the rule, select **Review Changes**, and **Publish**. Test on the deployed project that requests under the limit succeed and excess requests return 429; check the Firewall overview to confirm the rule matched. Keep the site restricted until this is verified. Clients sharing an IP also share the allowance. Vercel tracks counters per region, so the limit is not a global cap or a replacement for monitoring. Review current plan limits and pricing in [Vercel's rate-limiting documentation](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).

---

## 🎮 Recording Workflow

1. On the home page, open “Hosting? Create a room,” enter your name and host password, and confirm the recording acknowledgement. Creating the room takes you into it automatically. Use **Copy invite** to send the private link only to your guests. It grants access to that room without the guest password. Share the RØDE CallMe invitation separately. Never share the host password or post the invite link publicly. Existing links without an invite still require the guest password. If joining fails after creation, the room remains open and its invite stays available in the lobby; use **Enter the room** to retry rather than creating another room.
2. Before joining, guests can choose **Find cameras** and select a camera. The browser may ask permission and briefly activate a camera while checking; the check stops the camera afterward and does not send video. The selected camera stays off when joining until the guest turns it on. Cameras can also be changed under Settings in the room. Verify your RØDECaster Video is recognized as the intended browser camera.
3. RØDE documents **three CallMe channels on CallMe Pro**. Six people on video can therefore exceed the available CallMe channels if more than three guests need independent remote audio. Arrange and test an additional audio path where needed. See [RØDE's CallMe guide](https://help.rode.com/hc/en-us/articles/13066073631119-Getting-Started-with-R%C3%98DE-CallME).
4. In OBS, capture the browser window/display at the desired output resolution and route audio from your RØDECaster Duo separately. Select Full screen and Hide controls in the room. Press **C** to restore the controls; the video stage must have focus, so click it first if needed. On a touchscreen, tap the stage instead. A browser's own full-screen notifications, display scaling, OBS capture behavior, aspect ratio, and individual camera framing can still affect the recording. Test the final output; cropping is not guaranteed to be unnecessary.
5. To end the session for everyone, select “End room (host)” in the room or “End room” in host tools on the invitation page, and enter the host password. The room is deleted and the invite link stops working. “Leave room” only disconnects you. Rooms do not automatically expire: if a host loses the link, the room remains open until deleted through Daily. Creating another room does not close an earlier one. If room creation fails after Daily creates it, check the Daily dashboard for an unwanted room.
6. Configure Stream Deck actions in OBS as usual. This site does not directly integrate with OBS or Stream Deck. Chat is ephemeral and visible only to participants currently in the room; it is not a private or persisted messaging service.

### Phone guests and room audio

1. A phone guest who cannot use CallMe alongside the room can select **Use room audio** before joining. The host operating the audio bridge must select the same option before creating or joining the room. Other guests can keep using CallMe with the option unchecked.
2. Room audio starts with the microphone off. Select **Microphone off** in the room to turn it on and grant browser permission when prompted. Select it again to mute. If room sound is blocked by the browser, select **Enable room sound**. Use **Settings** to choose an available microphone or bridge input; device labels may appear only after permission is granted. To change the room-audio choice, leave and rejoin.
3. Room audio and CallMe do **not** connect automatically. The host must route room audio into the CallMe mix and send the CallMe/host mix back to the room using a separate mix-minus that excludes the room-audio return. Configure this with the available mixer and computer routing; this site does not provide the bridge. Use headphones and test both directions, levels, feedback, synchronization and the OBS recording with the actual equipment before recording.

Without room audio selected, this site does not request or transmit microphone audio or play room audio. CallMe is a separate service and needs its own microphone access.

The site requests 1280×720 video at 30 fps and uses Daily's quality-optimized sending profile. These are preferences, not guarantees: camera capabilities, browser, Daily, network conditions and the number of participants affect the actual resolution and frame rate. Higher-quality video uses more bandwidth and may need a steady wired connection, especially alongside CallMe and OBS. Test the final recording with all participants.

### Controls

| Control | Action |
|---------|--------|
| **Camera** | Turn your selected camera on or off |
| **Microphone** | Turn room audio's microphone on or off when room audio was selected |
| **Enable room sound** | Retry room-audio playback if the browser blocks it |
| **Settings** | Choose a camera and, when room audio is selected, a microphone input |
| **Copy invite** | Copy the current room link |
| **Full screen** | Enter or exit full screen |
| **Hide controls** | Remove controls and participant labels for recording |
| **C / tap** | Restore hidden controls with C when the stage is focused, or tap on a touchscreen |
| **Leave room** | Disconnect yourself without ending the room |
| **End room (host)** | Close the room for everyone using the host password |

---

## 💻 Development

### Tech Stack

- **Frontend**: JavaScript + Vite
- **Video**: Daily
- **Audio**: RØDE CallMe separately, or optional Daily room audio
- **Deployment**: Vercel serverless functions

### Project Structure

```text
api\          Room creation, joining and ending
server\       Shared room logic and local API middleware
src\          Frontend code and styles
test\         API and camera tests
releases\     Release ZIP and notes
```

### Commands

```powershell
npm install
npm run dev
npm test
npm run build
```

The local server runs the same room API handlers as Vercel. `DAILY_API_KEY`, `ROOM_PASSWORD` and `HOST_PASSWORD` must be configured on the server; passwords must be different and 20–256 characters long. `DAILY_ROOM_NAME` is optional legacy support. Camera access generally requires HTTPS or localhost.

---

## ❓ FAQ

**Does a guest need to type a password?**  
New private invite links grant access to their room without a password. Older links still require the shared guest password.

**Does the site use my microphone?**  
Only if you select room audio before joining and turn on the microphone in the room. Otherwise use RØDE CallMe separately, which needs its own microphone access.

**Does checking cameras turn mine on?**  
The browser may briefly activate a camera to list devices. The check stops it afterward and sends no video. The camera starts off when you join.

**Does leaving close the room?**  
No. A host must use **End room** to close the invite and disconnect everyone.

**Can I share a local invite with remote guests?**  
No. A localhost link works only on your own computer; deploy the site before inviting remote guests.

---

<a id="important-notes"></a>

## ⚠️ Important Notes

- Anyone with a private invite link can join that room and forward the link. Share it only with intended guests.
- Vercel's firewall rule is not enabled by this repository. Configure and verify it before public launch.
- The [privacy, terms and other policies](legal.html) are drafts. Recording retention and sharing still need decisions and legal review.
- The recording acknowledgement is not stored as a consent record; obtain and document any required consent separately.
- The site is independent and is not affiliated with RØDE, Daily, Vercel or OBS.

---

**Built for podcast recording.**
