# Podcast-Rooms v1.5.0 Release Notes

**Release Date:** December 22, 2026

## Changes

- Hosts can optionally choose a unique six-character room code using letters and numbers when creating a room. Codes are not case-sensitive.
- Guests can enter a code or paste an invite link on the home page.
- The in-room **Invite** panel offers the link and, in the creating browser tab, the room code.
- Ending a room invalidates its code and link; leaving does not end a room.
- Code lookups use shared Upstash Redis storage and a shared rate limit.
- Camera capture now requests 4K at 30 fps when supported; the transmitted stream may adapt to a lower resolution based on device, network and room conditions.
- Clarified that the site provides live video and chat only; it does not record or store call media, and external recording is outside the site.

## Setup and security

- Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` on the server to enable codes. Existing invite links remain available without them.
- Six-character codes are easier to guess than links. Choose unpredictable codes and share them privately. The shared limit allows 10 code lookups per minute across all users; Vercel WAF is still required for all API routes.
- The code is shown only in the creating tab until it is refreshed. Copy it before refreshing.
- Guests joining by code do not receive the CallMe ID. Share CallMe details separately.
- If ending reports a code-cleanup error, retry ending with the same room and host password.

## Verification and limitations

- Automated tests and the production build passed. Browser checks used mocked API responses, and the Redis scripts were checked with a local Lua emulator.
- A live Upstash/Daily deployment and complete multi-person, CallMe, camera and OBS workflow still need testing.
- Rooms do not automatically close when empty; a host must end each room.

## Package

- **Version:** 1.5.0
- **Archive:** `podcast-room-1.5.0.zip`
- **Previous version:** 1.4.0
