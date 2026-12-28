# Podcast-Rooms

**A live video room for podcasts** - Bring up to six people together on camera, using RØDE CallMe separately for audio.

[![Version](https://img.shields.io/badge/version-1.5.0-red)](#-installation)
[![Video](https://img.shields.io/badge/video-Daily-red)](https://www.daily.co/)
[![Audio](https://img.shields.io/badge/audio-R%C3%98DE%20CallMe-red)](https://callme.rode.com/)

> **Before public launch:** Configure and verify the Vercel firewall rule. See [Before launch](#before-launch).

---

## 📋 Table of Contents

- [✨ Features](#-features)
- [🚀 Installation](#-installation)
- [🔧 Setup](#-setup)
- [🎥 Live Video Workflow](#-live-video-workflow)
- [💻 Development](#-development)
- [❓ FAQ](#-faq)
- [⚠️ Important Notes](#important-notes)

---

## ✨ Features

### The Room

- **Private Invites** - Hosts create rooms and share a link that lets guests join without typing a password.
- **Optional Room Codes** - Hosts can choose a six-character code using letters and numbers for guests to enter on the home page.
- **Up to Six People** - New rooms support six participants; older five-person rooms keep their original limit.
- **Camera Choice** - Find and select a camera before joining, or change it in room settings.
- **Video Quality** - Requests 4K at 30 fps from the camera and uses Daily's quality-optimized sending profile when possible.
- **CallMe Audio** - Use RØDE CallMe separately for audio; the video room does not use a microphone.
- **Room Chat** - Participants can exchange temporary messages while in the room.

### Live Video Room

- **OBS-Friendly View** - Use full screen and hide controls and participant labels for an optional external OBS recording.
- **Restore Controls** - Press C on the focused video stage or tap the stage on a touchscreen.
- **Host Controls** - A separate host password protects room creation and ending.
- **No In-Site Recording** - The site provides live video and chat only; recording with separate software or equipment is outside the site.

---

## 🚀 Installation

### Run Locally

1. **Download** `podcast-room-1.5.0.zip` from the project's releases folder and extract it, or use the project source.
2. **Install** dependencies with `npm install`.
3. **Configure** a copy of `.env.example` named `.env.local` with your Daily API key and distinct host and guest passwords.
4. **Start** the site with `npm run dev` and open the local address it displays.

You need Node.js, npm and a Daily account. Restart the local server after changing `.env.local`. Never share or commit that file.

---

## 🔧 Setup

### Before launch

1. Create a Daily account. The host creates private six-person rooms from the home page; check Daily's room limits, costs and privacy information. The join endpoint refuses to issue tokens if a room is not private or its capacity is not five or six. Previously created five-person rooms remain limited to five; create a new room for six.
2. Deploy this project to Vercel. Set `DAILY_API_KEY`, `ROOM_PASSWORD` (for older password-based links), and `HOST_PASSWORD` as sensitive server-side environment variables. Use different, unique randomly generated passwords of 20–256 characters for guests and hosts. Redeploy after changing them; never put passwords or the API key in client-side environment variables. `DAILY_ROOM_NAME` is optional legacy API support.
3. To enable room codes, create an Upstash Redis database and set its `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as sensitive server-side environment variables on Vercel and, for local development, in `.env.local`. Redeploy or restart after changes. Keep the same database configured while code-enabled rooms exist. Do not expose the token to browsers. Links still work without Upstash, but code creation and lookup fail if it is missing or unavailable.
4. Configure and verify the Vercel Firewall/WAF rate limit described below before making the site public. Code lookups also have a shared, fail-closed limit of 10 attempts per minute across all users, including successful attempts; one busy or abusive client can temporarily block everyone. This does not protect other API endpoints. Six-character codes are much easier to guess than links and should be unpredictable, shared privately, and used only when this risk is acceptable. Monitor abuse, use HTTPS, and rotate credentials if compromised. Anyone with a private invite link or active code can join that room and forward it; there is no waiting room or per-user account. End the room to invalidate its invite and code; rotating the Daily API key invalidates all invite links and existing codes. Older links without an invite still require the shared guest password, which should be shared through a separate secure channel. A host password can create or end any host-created room. Daily meeting tokens expire for joining after one hour, but do not eject someone already connected.
5. Review the [privacy policy](legal.html#privacy) for the data handled by the site and its providers. This site carries live video through Daily, does not record or store room media, and does not offer an in-site recording feature. Daily, Vercel and Upstash manage their own service logs and retention under their published policies and account settings.
6. Enable Vercel Web Analytics for the project if desired. It is loaded only when a visitor opts in; the choice is stored in local storage and can be changed through Cookie settings. Analytics events strip query strings and fragments so room IDs are not included in event URLs. Vercel hosting may process technical request data as described in its privacy notice. Only use images and other material you have rights to use.
7. Test with actual guests and equipment before hosting a live session. Daily room creation and invite access have been tested, but the complete camera, RØDE, Vercel, OBS and multi-person workflow has not.

### Vercel rate limit

The firewall rule is configured in the Vercel dashboard, not by this repository, and is not active until it is published and verified for the deployed project. In the project's **Firewall** section, choose **Configure**, create a custom rule and set:

- **Request Path** starts with `/api/` (covering join, create-room and end-room).
- **Rate Limit**, fixed window: **20 requests per 60 seconds**, keyed by **IP**.
- Exceeded action: **Too Many Requests (429)**, not Log.

Save the rule, select **Review Changes**, and **Publish**. Test on the deployed project that requests under the limit succeed and excess requests return 429; check the Firewall overview to confirm the rule matched. Keep the site restricted until this is verified. Clients sharing an IP also share the allowance. Vercel tracks counters per region, so the limit is not a global cap or a replacement for monitoring. Review current plan limits and pricing in [Vercel's rate-limiting documentation](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).

---

## 🎥 Live Video Workflow

1. On the home page, choose **Host a room**, enter your name, host password, optional six-character code and optional CallMe ID, and acknowledge the live-session notice. Codes can contain letters and numbers and are not case-sensitive. They must be unique among active rooms; if one is taken, choose another. Creating the room takes you into it automatically. Open **Invite** to copy the private link or code; the code is only displayed in the creating browser tab until it is refreshed, so copy it first. Guests can open the link directly, or choose **Join a room** and paste the link or enter the code, then join with their name and acknowledge the live-session notice. The link grants access without the guest password and displays the CallMe ID if provided. Guests joining by code do **not** receive the CallMe ID: share the ID and RØDE CallMe browser invitation with them separately. The ID does not connect audio automatically. Never share the host password or post the invite or code publicly. Older room-specific links without an invite still require the guest password. If joining fails after creation, the room remains open and its invite stays available in the lobby; select **Join a room** and use **Enter the room** to retry rather than creating another room.
2. Before joining, guests can choose **Find cameras** and select a camera. The browser may ask permission and briefly activate a camera while checking; the check stops the camera afterward and does not send video. The selected camera stays off when joining until the guest turns it on. Cameras can also be changed under Settings in the room. Verify your RØDECaster Video is recognized as the intended browser camera.
   If a camera cannot start because another app is using it, release the camera in that app or use its virtual camera output. For OBS, put the desired cameras in an OBS scene, start **Virtual Camera**, then select **OBS Virtual Camera** on the site. This sends the OBS scene as one video feed, not separate participants. Avoid including the room itself in that scene to prevent a video feedback loop. A camera appearing in the list does not guarantee it can be opened.
3. RØDE documents **three CallMe channels on CallMe Pro**. Six people on video can therefore exceed the available CallMe channels if more than three guests need independent remote audio. Arrange and test an additional audio path where needed. See [RØDE's CallMe guide](https://help.rode.com/hc/en-us/articles/13066073631119-Getting-Started-with-R%C3%98DE-CallME).
4. If you choose to record externally, use OBS or separate equipment to capture the browser window/display at the desired output resolution and route audio from your RØDECaster Duo separately. Recording is not a feature of this site. Select Full screen and Hide controls in the room. Press **C** to restore the controls; the video stage must have focus, so click it first if needed. On a touchscreen, tap the stage instead. Video tiles show the full incoming frame without cropping, so black bars can appear when its aspect ratio differs from the tile. The site cannot remove black bars or restore image area already missing from the camera or OBS feed. A browser's full-screen notifications, display scaling, OBS capture behavior, and camera framing can still affect the recording; test the final output.
5. To end the session for everyone, select “End room (host)” in the room or “End room” in host tools on the invitation page, and enter the host password. The room is deleted and its invite link and code stop working. “Leave room” only disconnects you. Rooms do not automatically expire: if a host loses the link, the room remains open until deleted through Daily. Creating another room does not close an earlier one. If ending reports a cleanup error, retry with the same room and host password; Daily may already have deleted the room. If the room is deleted outside the app, the next code lookup checks Daily and removes the stale mapping; until then the code remains reserved. If creation reports incomplete cleanup, check both Daily and Upstash before retrying. Failed creation reservations expire after ten minutes.
6. Configure Stream Deck actions in OBS as usual. This site does not directly integrate with OBS or Stream Deck. Chat is ephemeral and visible only to participants currently in the room; it is not a private or persisted messaging service.

The video room does not request or transmit microphone audio or play room audio. CallMe is a separate service and needs its own microphone access. If an older page offers room audio, refresh it before joining.

The site requests 3840×2160 video at 30 fps from the camera and uses Daily's quality-optimized sending profile. These are preferences, not guarantees: camera capabilities, browser, Daily, network conditions and the number of participants affect the actual resolution and frame rate. Daily's adaptive bitrate can limit transmitted video to 720p even when the camera captures at 4K. Higher-quality video uses more device resources and bandwidth, and may need a steady wired connection, especially alongside CallMe and OBS. Test the final recording with all participants.

### Controls

| Control | Action |
|---------|--------|
| **Camera** | Turn your selected camera on or off |
| **Settings** | Choose a camera |
| **Invite** | Copy the room link or the host's code from the creating tab |
| **Full screen** | Enter or exit full screen |
| **Hide controls** | Remove controls and participant labels for an external capture |
| **C / tap** | Restore hidden controls with C when the stage is focused, or tap on a touchscreen |
| **Leave room** | Disconnect yourself without ending the room |
| **End room (host)** | Close the room for everyone using the host password |

---

## 💻 Development

### Tech Stack

- **Frontend**: JavaScript + Vite
- **Video**: Daily
- **Audio**: RØDE CallMe separately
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

The local server runs the same room API handlers as Vercel. `DAILY_API_KEY`, `ROOM_PASSWORD` and `HOST_PASSWORD` must be configured on the server; passwords must be different and 20–256 characters long. `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are required for room codes. `DAILY_ROOM_NAME` is optional legacy support. Camera access generally requires HTTPS or localhost.

---

## ❓ FAQ

**Does a guest need to type a password?**  
New private invite links grant access to their room without a password. Older links still require the shared guest password.

**Does the site use my microphone?**  
The video room does not use your microphone. RØDE CallMe is separate and needs its own microphone access.

**Does checking cameras turn mine on?**  
The browser may briefly activate a camera to list devices. The check stops it afterward and sends no video. The camera starts off when you join.

**Does leaving close the room?**  
No. A host must use **End room** to close the invite and disconnect everyone.

**Can I share a local invite with remote guests?**  
No. A localhost link works only on your own computer; deploy the site before inviting remote guests.

---

<a id="important-notes"></a>

## ⚠️ Important Notes

- Anyone with a private invite link or active room code can join and forward it. Codes are easier to guess; share access only with intended guests.
- Vercel's firewall rule is not enabled by this repository. Configure and verify it before public launch.
- The site does not record or store call media. Anyone using separate recording software or equipment is responsible for that recording and any required notice or permissions.
- The live-session acknowledgement is checked during joining but is not saved as a consent record.
- The site is independent and is not affiliated with RØDE, Daily, Vercel or OBS.

---

**Built for live podcast video.**
