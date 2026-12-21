# Podcast-Rooms v1.2.0 Release Notes

**Release Date:** December 21, 2026

## Overview

A video-only podcast room for up to six people, with private invites, separate RØDE CallMe audio and a clean view for OBS recordings.

## ✨ Features

- **Private Rooms**: Hosts create and end rooms using a separate host password and join automatically after creation.
- **Password-Free Invites**: New invite links let guests join their room without typing a password. Older links still use the guest password.
- **Camera Selection**: Guests can check and select a camera before joining; it stays off in the room until turned on.
- **Video Quality**: The site requests 720p at 30 fps and uses Daily's quality-optimized sending profile when supported.
- **CallMe Link**: The home page opens RØDE CallMe in a new tab for separate audio.
- **Recording View**: Use full screen, hide controls and press C to bring them back.

## 🐛 Fixes & Improvements

- The local development server runs the room API and displays useful configuration errors.
- Password fields have show/hide controls and are masked again after use.
- Rate-limit responses explain when to wait and retry.

## 📦 Package Information

- **Package Name**: Podcast-Rooms
- **Version**: 1.2.0
- **Archive**: `podcast-room-1.2.0.zip`
- **Requirements**: Node.js and npm for local development, plus a Daily account and a supported browser.

## 🔧 Technical Details

- `api\` and `server\`: Room lifecycle, authorization and local API middleware.
- `src\`: Video room, camera selection, controls and styles.
- `test\`: API, room and camera regression tests.
- `legal.html`: Draft policies and recording information.

## 📋 Known Limitations

- The Vercel Firewall rate-limit rule is not enabled by this release; configure and verify it before public launch.
- Recording retention and sharing practices remain undecided, and the draft legal policies need review.
- Daily room creation and invite access have been tested. Actual camera access, guests, RØDE hardware, CallMe, OBS and the deployed site still need end-to-end testing.
- Actual video quality depends on camera, browser, Daily, network conditions and participant count; higher-quality video requires more bandwidth.

## 🚀 Installation

Extract `podcast-room-1.2.0.zip`, install dependencies and configure the server credentials. See `README.md` for setup and recording instructions.

## 📞 Support

For issues or feature requests, visit [Podcast-Rooms on GitHub](https://github.com/DSOLT-BITS/Podcast-Rooms).

---

**Previous Version:** v1.1.0
