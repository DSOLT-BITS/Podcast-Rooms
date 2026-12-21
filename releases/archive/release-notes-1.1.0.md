# Podcast Room 1.1.0

## What's new

- Hosts can create a private six-person room from the home page and share its invite link. Existing five-person rooms remain limited to five.
- A separate host password protects room creation and ending. New private invite links let guests join without typing a password; older links still use the shared guest password.
- Hosts can end a room for everyone. Rooms stay open until a host ends them.
- In the video room, hide controls for recording and press C to bring them back.
- The local development server now runs the room API and reports configuration errors clearly.
- Password fields have show/hide controls and are masked again after use.
- Rate-limit responses explain when to retry, and the setup instructions describe the required Vercel Firewall rule.
- Policy drafts include the operator's supplied details; recording retention and sharing still need decisions and legal review.
- The home page includes a link to RØDE CallMe that opens in a new tab.
- Guests can check and select a camera before joining; it stays off in the room until they turn it on.

## Before going live

- Configure Daily and Vercel, including separate `HOST_PASSWORD` and `ROOM_PASSWORD` values.
- Apply rate limits to the join, create-room, and end-room endpoints.
- Complete and review the draft legal policies.
- Test with your Daily account, RØDE equipment, CallMe, OBS, and guests. Live integrations have not been verified.

See the README for setup and recording instructions.
