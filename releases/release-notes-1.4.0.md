# Podcast-Rooms v1.4.0 Release Notes

**Release Date:** December 22, 2026

## Overview

A video-only podcast room with a refreshed home page, private invite links, and separate RØDE CallMe audio.

## Features and Changes

- **Host or Join**: The home page offers separate choices for hosts and guests. Guests without a link are directed to ask their host for one.
- **Private Invites**: Hosts create rooms with their host password and share an invite link. Guests opening a new invite can join with their name and recording acknowledgement.
- **CallMe ID**: Hosts can optionally include a CallMe ID in the invite link for guests to see. Share the separate CallMe browser link if needed.
- **CallMe Audio Only**: Optional room audio and its phone and microphone controls have been removed. The video room does not request or transmit microphone audio.
- **Camera Quality**: The site requests 1080p at 30 fps and uses Daily's quality-optimized sending profile when supported.
- **Recording View**: Use full screen, hide controls, and press C or tap the video stage to restore them.

## Compatibility

- Older room-specific links without an invite continue to require the guest password. The home page no longer provides password-only entry without a room link.
- People using an older page that requests room audio must refresh and use CallMe instead.
- The CallMe ID is included in the private invite link; anyone with the link can see and forward it.

## Package Information

- **Version**: 1.4.0
- **Archive**: `podcast-room-1.4.0.zip`
- **Requirements**: Node.js and npm for local development, plus a Daily account and a supported browser.

## Known Limitations

- Actual video quality depends on camera, browser, Daily, network conditions and participant count. Daily's adaptive bitrate can limit transmitted video to 720p even when the camera captures at 1080p.
- CallMe is a separate service; a CallMe ID does not automatically connect audio. Its available channels may limit how many guests can use it independently.
- The Vercel Firewall rate-limit rule is not enabled by this release; configure and verify it before public launch.
- Recording retention and sharing practices remain undecided, and the draft legal policies need review.
- Real camera quality, RØDE hardware, CallMe, OBS and the deployed multi-person workflow still need end-to-end testing.
- Rooms do not automatically close when empty; a host must end them.

## Installation

Extract `podcast-room-1.4.0.zip`, install dependencies and configure the server credentials. See `README.md` for setup and recording instructions.

**Previous Version:** v1.3.0
