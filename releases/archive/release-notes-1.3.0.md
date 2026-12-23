# Podcast-Rooms v1.3.0 Release Notes

**Release Date:** December 21, 2026

## Overview

A podcast room for up to six people, with private invites, OBS-friendly video and optional room audio for phone guests and an audio bridge.

## ✨ Features

- **Optional Room Audio**: Phone guests and the host's audio bridge can opt into Daily audio before joining. Microphones start off and must be turned on manually.
- **CallMe Choice**: Other guests can continue using RØDE CallMe separately without enabling room audio.
- **Audio Controls**: Turn the microphone on or off, choose an available input, and retry playback if the browser blocks room sound.
- **Private Rooms**: Hosts create and end rooms using a separate host password and join automatically after creation.
- **Camera Quality**: The site requests 720p at 30 fps and uses Daily's quality-optimized sending profile when supported.
- **Recording View**: Use full screen, hide controls, and press C or tap the video stage to restore them.

## 🐛 Fixes & Improvements

- Video-only participants do not request or transmit microphone audio or play room audio.
- The recording workflow and draft privacy policy describe the optional microphone and audio bridge.
- Camera selection and private, password-free invitations remain available.

## 📦 Package Information

- **Package Name**: Podcast-Rooms
- **Version**: 1.3.0
- **Archive**: `podcast-room-1.3.0.zip`
- **Requirements**: Node.js and npm for local development, plus a Daily account and a supported browser.

## 🔧 Technical Details

- `api\` and `server\`: Room lifecycle, authorization and local API middleware.
- `src\`: Video room, optional audio, camera selection, controls and styles.
- `test\`: API, room, audio and camera regression tests.
- `legal.html`: Draft policies and recording information.

## 📋 Known Limitations

- Room audio and CallMe do not connect automatically. The host must configure and test a two-way bridge with a mix-minus to prevent feedback.
- The Vercel Firewall rate-limit rule is not enabled by this release; configure and verify it before public launch.
- Recording retention and sharing practices remain undecided, and the draft legal policies need review.
- Phone audio, real microphone permissions, RØDE hardware, CallMe, OBS and the deployed multi-person workflow still need end-to-end testing.
- Actual video quality depends on camera, browser, Daily, network conditions and participant count.

## 🚀 Installation

Extract `podcast-room-1.3.0.zip`, install dependencies and configure the server credentials. See `README.md` for setup and recording instructions.

## 📞 Support

For issues or feature requests, visit [Podcast-Rooms on GitHub](https://github.com/DSOLT-BITS/Podcast-Rooms).

---

**Previous Version:** v1.2.0
