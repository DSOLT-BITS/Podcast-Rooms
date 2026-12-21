export class RoomAudioPlayback {
  constructor({ onBlockedChange, onError, createStream = (track) => new MediaStream([track]) }) {
    this.blocked = new Set();
    this.onBlockedChange = onBlockedChange;
    this.onError = onError;
    this.createStream = createStream;
  }

  setTrack(element, track) {
    const current = element.srcObject?.getAudioTracks()[0] || null;
    if (current === track) return;
    this.remove(element);
    if (track) {
      element.srcObject = this.createStream(track);
      void this.play(element);
    }
  }

  async play(element) {
    const stream = element.srcObject;
    if (!stream) return;
    try {
      await element.play();
      if (element.srcObject !== stream) return;
      this.blocked.delete(element);
    } catch (error) {
      if (element.srcObject !== stream) return;
      this.blocked.add(element);
      this.onError(error);
    }
    this.onBlockedChange(this.blocked.size > 0);
  }

  async retry() {
    await Promise.all(Array.from(this.blocked, (element) => this.play(element)));
  }

  remove(element) {
    element.pause();
    element.srcObject = null;
    this.blocked.delete(element);
    this.onBlockedChange(this.blocked.size > 0);
  }
}
